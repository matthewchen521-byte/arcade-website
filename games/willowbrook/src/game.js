import { TILE_SIZE, VIEW_W, VIEW_H, KEYS } from './constants.js';
import { Player } from './player.js';
import { Camera } from './camera.js';
import { Input } from './input.js';
import { getZone } from './worldData.js';
import { drawZone, tryMove, collidesAt } from './tiles.js';
import { spawnEnemies, drawCharacter, drawHealthBar } from './entities.js';
import { npcSprite } from './worldData.js';
import { talkToNpc, registerKill } from './dialogue.js';
import { itemDef } from './items.js';
import { saveGame, loadGame, hasSave } from './save.js';
import { sfx, unlockAudio } from './audio.js';
import { drawMinimap } from './minimap.js';
import * as UI from './ui.js';

const RESPAWN_TIME = 28;
const INTERACT_RANGE = 46;
const ATTACK_COOLDOWN = 0.38;
const ATTACK_RANGE = 30;
const BOW_COOLDOWN = 0.5;
const ARROW_SPEED_DEFAULT = 440;
const ARROW_LIFE = 1.1;
const ARROW_HIT_RADIUS = 7;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input();
    this.camera = new Camera(VIEW_W, VIEW_H);
    this.player = null;
    this.zone = null;
    this.enemiesByZone = new Map();
    this.floaters = []; // floating combat text
    this.projectiles = [];
    this.started = false;
    this.deathHandled = false;
    this.deathTimer = 0;
    this.portalCooldown = 0;
    this.lastTime = 0;
    this.autosaveTimer = 0;
    this.swingTimer = 0;

    UI.initUI({
      getPlayer: () => this.player,
      onNewGame: () => this.newGame(),
      onContinue: () => this.continueGame(),
      onUseItem: (id) => { this.player.useConsumable(id); sfx.pickup(); },
      onEquipItem: (id) => { this.player.equip(id); },
      onBuy: (id) => this.buyItem(id),
      onSellAll: (id) => this.sellAll(id),
    });
    UI.setContinueEnabled(hasSave());

    window.addEventListener('keydown', () => unlockAudio(), { once: true });
    window.addEventListener('click', () => unlockAudio(), { once: true });

    requestAnimationFrame((t) => this.loop(t));
  }

  newGame() {
    this.player = new Player();
    unlockAudio();
    this.enemiesByZone = new Map();
    this.loadZone('village', 18, 14, { push: false });
    UI.hideStart();
    UI.showHUD();
    this.started = true;
    this.deathHandled = false;
    UI.toast('Welcome to Willowbrook. Find Elder Rowan in the village square.', 'quest');
  }

  continueGame() {
    const data = loadGame();
    if (!data) return;
    this.player = Player.deserialize(data);
    unlockAudio();
    this.enemiesByZone = new Map();
    const tileX = Math.round(this.player.x / TILE_SIZE);
    const tileY = Math.round(this.player.y / TILE_SIZE);
    this.loadZone(this.player.zone, tileX, tileY, { push: false, keepPos: true });
    UI.hideStart();
    UI.showHUD();
    this.started = true;
    this.deathHandled = false;
    UI.toast('Welcome back, hero.', 'quest');
  }

  loadZone(zoneId, tx, ty, opts = {}) {
    this.zone = getZone(zoneId);
    if (!this.enemiesByZone.has(zoneId)) {
      this.enemiesByZone.set(zoneId, spawnEnemies(this.zone));
    }
    this.player.zone = zoneId;
    this.player.x = tx * TILE_SIZE + TILE_SIZE / 2;
    this.player.y = ty * TILE_SIZE + TILE_SIZE / 2;
    this.camera.follow(this.player, this.zone);
    UI.setZoneTitle(this.zone.name);
    this.portalCooldown = 0.6;
    this.projectiles = [];
  }

  get enemies() {
    return this.enemiesByZone.get(this.zone.id) || [];
  }

  buyItem(itemId) {
    const def = itemDef(itemId);
    if (!def || this.player.gold < def.price) return;
    this.player.gold -= def.price;
    this.player.addItem(itemId, 1);
    sfx.gold();
    UI.updateHUD(this.player);
    UI.toast(`Bought ${def.name}`, 'gold');
  }

  sellAll(itemId) {
    const def = itemDef(itemId);
    const qty = this.player.inventory[itemId] || 0;
    if (qty <= 0) return;
    this.player.gold += qty * def.price;
    delete this.player.inventory[itemId];
    sfx.gold();
    UI.updateHUD(this.player);
    UI.toast(`Sold ${qty}x ${def.name}`, 'gold');
  }

  loop(ts) {
    const dt = Math.min(0.05, (ts - (this.lastTime || ts)) / 1000);
    this.lastTime = ts;
    if (this.started) this.update(dt);
    this.render();
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const p = this.player;

    if (this.portalCooldown > 0) this.portalCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;

    const panelOpen = UI.anyPanelOpen();

    if (!p.alive) {
      this.handleDeath(dt);
    } else if (!panelOpen) {
      this.handleMovement(dt);
      this.handleAttack();
      this.handleInteraction();
    }

    for (const e of this.enemies) e.update(dt, this.zone, p);
    this.updateProjectiles(dt);

    if (p.alive) this.handlePickups();
    if (p.alive && !panelOpen) this.handlePortals();

    for (const f of this.floaters) f.life -= dt;
    this.floaters = this.floaters.filter((f) => f.life > 0);

    UI.updateHUD(p);

    this.autosaveTimer += dt;
    if (this.autosaveTimer > 12) { this.autosaveTimer = 0; saveGame(p); }
  }

  handleMovement(dt) {
    const p = this.player;
    const v = this.input.vector();
    p.moving = v.x !== 0 || v.y !== 0;
    if (p.moving) p.facing = { x: v.x, y: v.y };
    const dx = v.x * p.speed * dt;
    const dy = v.y * p.speed * dt;
    const moved = tryMove(this.zone, p.x, p.y, dx, dy, p.size);
    p.x = moved.x; p.y = moved.y;
    this.camera.follow(p, this.zone);
  }

  handleAttack() {
    const p = this.player;
    if (!this.input.wasPressed(KEYS.ATTACK)) return;
    if (p.attackTimer > 0) return;

    const weapon = itemDef(p.weapon);
    if (weapon?.ranged) {
      this.fireArrow(weapon);
      return;
    }

    p.attackTimer = ATTACK_COOLDOWN;
    this.swingTimer = 0.18;
    sfx.swing();

    const hbx = p.x + p.facing.x * 22;
    const hby = p.y + p.facing.y * 22;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - hbx, e.y - hby);
      if (d < ATTACK_RANGE + e.size / 2) this.hitEnemy(e, p.atk);
    }
  }

  fireArrow(weapon) {
    const p = this.player;
    p.attackTimer = BOW_COOLDOWN;
    sfx.bowShot();
    const len = Math.hypot(p.facing.x, p.facing.y) || 1;
    const dx = p.facing.x / len, dy = p.facing.y / len;
    this.projectiles.push({
      x: p.x + dx * 20, y: p.y + dy * 20,
      vx: dx * (weapon.projectileSpeed || ARROW_SPEED_DEFAULT),
      vy: dy * (weapon.projectileSpeed || ARROW_SPEED_DEFAULT),
      damage: p.atk, life: ARROW_LIFE,
    });
  }

  updateProjectiles(dt) {
    for (const a of this.projectiles) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.life -= dt;
      if (a.life <= 0) { a.dead = true; continue; }
      if (collidesAt(this.zone, a.x, a.y, ARROW_HIT_RADIUS)) { a.dead = true; continue; }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - a.x, e.y - a.y);
        if (d < ARROW_HIT_RADIUS + e.size / 2) {
          this.hitEnemy(e, a.damage);
          a.dead = true;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((a) => !a.dead);
  }

  hitEnemy(e, dmg) {
    const wasDead = e.dead;
    const dealt = e.takeDamage(dmg);
    this.floaters.push({ x: e.x, y: e.y - e.size / 2, text: `-${dealt}`, life: 0.7, color: '#ffdb5c' });
    sfx.hit();
    if (!wasDead && e.dead) this.handleEnemyDeath(e);
  }

  handleEnemyDeath(e) {
    const p = this.player;
    const goldGain = e.def.gold[0] + Math.floor(Math.random() * (e.def.gold[1] - e.def.gold[0] + 1));
    p.gold += goldGain;
    const levelUps = p.gainXp(e.def.xp);
    const events = registerKill(p, e.type);

    UI.toast(`${e.def.name} defeated! +${e.def.xp} XP, +${goldGain}g`, e.boss ? 'level' : '');
    sfx.enemyDeath();
    if (e.boss) {
      sfx.bossRoar();
      p.defeatedBosses[e.type] = true;
      UI.toast('The cave trembles as the Troll falls. Something in the room glows...', 'level');
    }

    for (const ev of events) {
      if (ev.type === 'questProgress') {
        UI.toast(`Quest: ${ev.quest.name} (${ev.progress}/${ev.quest.count})`, 'quest');
      }
    }
    for (const lv of levelUps) {
      sfx.levelUp();
      UI.toast(`Level Up! You are now level ${lv}.`, 'level');
    }
    saveGame(p);
  }

  handleInteraction() {
    const p = this.player;
    let nearestNpc = null, nearestNpcDist = Infinity;
    for (const npc of this.zone.npcs) {
      const nx = npc.x * TILE_SIZE + TILE_SIZE / 2, ny = npc.y * TILE_SIZE + TILE_SIZE / 2;
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d < INTERACT_RANGE && d < nearestNpcDist) { nearestNpc = npc; nearestNpcDist = d; }
    }

    let nearestChest = null, nearestChestDist = Infinity;
    for (const chest of this.zone.chests) {
      if (this.isChestOpened(chest)) continue;
      if (chest.guarded && !p.defeatedBosses[chest.unlockedBy]) continue;
      const cx = chest.x * TILE_SIZE + TILE_SIZE / 2, cy = chest.y * TILE_SIZE + TILE_SIZE / 2;
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < INTERACT_RANGE && d < nearestChestDist) { nearestChest = chest; nearestChestDist = d; }
    }

    if (nearestNpc) {
      UI.showInteractPrompt(true, `Talk to ${nearestNpc.name}`);
      if (this.input.wasPressed(KEYS.INTERACT)) this.talk(nearestNpc);
    } else if (nearestChest) {
      UI.showInteractPrompt(true, 'Open Chest');
      if (this.input.wasPressed(KEYS.INTERACT)) this.openChest(nearestChest);
    } else {
      UI.showInteractPrompt(false);
    }

    if (this.input.wasPressed(KEYS.INVENTORY)) UI.toggleInventory();
    if (this.input.wasPressed(KEYS.QUESTS)) UI.toggleQuestLog();
    if (this.input.wasPressed(KEYS.ESCAPE)) UI.closeAllPanels();
  }

  talk(npc) {
    const result = talkToNpc(npc, this.player);
    for (const ev of result.events || []) {
      if (ev.type === 'questStarted') UI.toast(`New quest: ${ev.quest.name}`, 'quest');
      if (ev.type === 'questComplete') {
        sfx.quest();
        UI.toast(`Quest complete: ${ev.quest.name}`, 'quest');
        for (const lv of ev.levelUps) { sfx.levelUp(); UI.toast(`Level Up! You are now level ${lv}.`, 'level'); }
      }
      if (ev.type === 'victory') { UI.showVictory(); }
    }
    UI.showDialogue(result);
    saveGame(this.player);
  }

  chestKey(chest) { return `${this.zone.id}:chest:${chest.id}`; }
  isChestOpened(chest) { return this.player.collectedIds.has(this.chestKey(chest)); }

  openChest(chest) {
    this.player.collectedIds.add(this.chestKey(chest));
    this.player.addItem(chest.itemId, 1);
    sfx.pickup();
    UI.toast(`Found: ${itemDef(chest.itemId)?.name ?? chest.itemId}!`, 'gold');
    saveGame(this.player);
  }

  handlePickups() {
    const p = this.player;
    for (const pk of this.zone.pickups) {
      if (p.collectedIds.has(`${this.zone.id}:${pk.id}`)) continue;
      const px = pk.x * TILE_SIZE + TILE_SIZE / 2, py = pk.y * TILE_SIZE + TILE_SIZE / 2;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < 22) {
        p.collectedIds.add(`${this.zone.id}:${pk.id}`);
        p.addItem(pk.itemId, 1);
        sfx.pickup();
        UI.toast(`Picked up ${itemDef(pk.itemId)?.name ?? pk.itemId}`, '');
      }
    }
  }

  handlePortals() {
    if (this.portalCooldown > 0) return;
    const p = this.player;
    const half = p.size / 2;
    for (const portal of this.zone.portals) {
      const rx = portal.rect.x * TILE_SIZE, ry = portal.rect.y * TILE_SIZE;
      const rw = portal.rect.w * TILE_SIZE, rh = portal.rect.h * TILE_SIZE;
      if (p.x + half > rx && p.x - half < rx + rw && p.y + half > ry && p.y - half < ry + rh) {
        sfx.portal();
        this.loadZone(portal.toZone, portal.toX, portal.toY);
        UI.toast(`Entering ${this.zone.name}`, '');
        break;
      }
    }
  }

  handleDeath(dt) {
    if (!this.deathHandled) {
      this.deathHandled = true;
      this.deathTimer = 0;
      UI.showDeath();
      sfx.death();
    }
    this.deathTimer += dt;
    if (this.deathTimer > 2.2) {
      this.player.respawn('village', 18, 14);
      this.loadZone('village', 18, 14);
      UI.hideDeath();
      UI.toast('You wake up back in Willowbrook...', '');
      this.deathHandled = false;
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (!this.started || !this.zone) return;

    const cam = this.camera;
    drawZone(ctx, this.zone, cam.x, cam.y, VIEW_W, VIEW_H);

    // portals glow
    for (const portal of this.zone.portals) {
      const cx = (portal.rect.x + portal.rect.w / 2) * TILE_SIZE - cam.x;
      const cy = (portal.rect.y + portal.rect.h / 2) * TILE_SIZE - cam.y;
      const r = Math.max(portal.rect.w, portal.rect.h) * TILE_SIZE / 2;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      grad.addColorStop(0, 'rgba(140,210,255,0.35)');
      grad.addColorStop(1, 'rgba(140,210,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // pickups
    for (const pk of this.zone.pickups) {
      if (this.player.collectedIds.has(`${this.zone.id}:${pk.id}`)) continue;
      const sx = pk.x * TILE_SIZE + TILE_SIZE / 2 - cam.x;
      const sy = pk.y * TILE_SIZE + TILE_SIZE / 2 - cam.y;
      const bob = Math.sin(performance.now() / 300 + pk.x) * 3;
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌿', sx, sy + bob);
    }

    // chests
    for (const chest of this.zone.chests) {
      if (chest.guarded && !this.player.defeatedBosses[chest.unlockedBy]) continue;
      const sx = chest.x * TILE_SIZE + TILE_SIZE / 2 - cam.x;
      const sy = chest.y * TILE_SIZE + TILE_SIZE / 2 - cam.y;
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.isChestOpened(chest) ? '📭' : '🎁', sx, sy + 8);
    }

    // npcs
    for (const npc of this.zone.npcs) {
      const sx = npc.x * TILE_SIZE + TILE_SIZE / 2 - cam.x;
      const sy = npc.y * TILE_SIZE + TILE_SIZE / 2 - cam.y;
      const sprite = npcSprite(npc.id);
      drawCharacter(ctx, sx, sy, 26, sprite.color, sprite.outline, {});
      ctx.fillStyle = '#fff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(npc.name, sx, sy - 24);
    }

    // enemies
    for (const e of this.enemies) {
      const sx = e.x - cam.x, sy = e.y - cam.y;
      if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) continue;
      if (e.dead && e.deadTimer > 1) continue;
      ctx.save();
      if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deadTimer);
      drawCharacter(ctx, sx, sy, e.size, e.def.color, e.def.outline, { flash: e.hitFlash > 0, boss: e.boss, facing: e.facing });
      ctx.restore();
      if (!e.dead && e.hp < e.maxHp) drawHealthBar(ctx, sx, sy - e.size / 2 - 10, e.boss ? 50 : 28, e.hp, e.maxHp);
      if (e.telegraph > 0) {
        e.telegraph -= 1 / 60;
        ctx.strokeStyle = 'rgba(255,80,80,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sy, e.size / 2 + 10, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // player
    const p = this.player;
    const psx = p.x - cam.x, psy = p.y - cam.y;
    drawCharacter(ctx, psx, psy, p.size, '#e8c07a', '#8a5f2a', { flash: p.invulnTimer > 0, facing: p.facing });
    if (this.swingTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      const ang = Math.atan2(p.facing.y, p.facing.x);
      ctx.beginPath();
      ctx.arc(psx, psy, 26, ang - 0.9, ang + 0.9);
      ctx.stroke();
    }

    // arrows
    for (const a of this.projectiles) {
      const sx = a.x - cam.x, sy = a.y - cam.y;
      const ang = Math.atan2(a.vy, a.vx);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.strokeStyle = '#e9d8a6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, 0); ctx.lineTo(9, 0);
      ctx.stroke();
      ctx.fillStyle = '#e9d8a6';
      ctx.beginPath();
      ctx.moveTo(9, 0); ctx.lineTo(4, -3.5); ctx.lineTo(4, 3.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a2f2f';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-6, 0); ctx.lineTo(-10, 3); ctx.stroke();
      ctx.restore();
    }

    // floating combat text
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px sans-serif';
    for (const f of this.floaters) {
      const t = 1 - f.life / 0.7;
      ctx.globalAlpha = Math.max(0, f.life / 0.7);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - t * 22);
      ctx.globalAlpha = 1;
    }

    drawMinimap(document.getElementById('minimap'), this.zone, this.player, this.enemies, this.zone.npcs);
  }
}

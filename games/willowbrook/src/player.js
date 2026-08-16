import { TILE_SIZE } from './constants.js';
import { itemDef } from './items.js';

export class Player {
  constructor() {
    this.x = 18 * TILE_SIZE;
    this.y = 13 * TILE_SIZE;
    this.size = 22;
    this.speed = 130;
    this.dir = 'down';
    this.moving = false;

    this.level = 1;
    this.xp = 0;
    this.xpToNext = 50;
    this.maxHp = 50;
    this.hp = 50;
    this.baseAtk = 5;
    this.baseDef = 0;
    this.gold = 25;

    this.weapon = 'rusty_sword';
    this.armor = null;

    this.inventory = { potion: 2, bread: 1 };

    this.quests = {}; // id -> { status: 'active'|'complete', progress: n }
    this.zone = 'village';
    this.collectedIds = new Set();
    this.defeatedBosses = {};

    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.invulnTimer = 0;
    this.alive = true;
  }

  get atk() {
    const w = this.weapon ? itemDef(this.weapon) : null;
    return this.baseAtk + (w?.atk ?? 0) + this.level * 1;
  }

  get def() {
    const a = this.armor ? itemDef(this.armor) : null;
    return this.baseDef + (a?.def ?? 0);
  }

  addItem(id, qty = 1) {
    this.inventory[id] = (this.inventory[id] || 0) + qty;
  }

  removeItem(id, qty = 1) {
    if (!this.inventory[id]) return false;
    this.inventory[id] -= qty;
    if (this.inventory[id] <= 0) delete this.inventory[id];
    return true;
  }

  useConsumable(id) {
    const def = itemDef(id);
    if (!def || def.type !== 'consumable' || !this.inventory[id]) return false;
    this.hp = Math.min(this.maxHp, this.hp + def.heal);
    this.removeItem(id, 1);
    return true;
  }

  equip(id) {
    const def = itemDef(id);
    if (!def || !this.inventory[id]) return false;
    if (def.type === 'weapon') this.weapon = id;
    else if (def.type === 'armor') this.armor = id;
    else return false;
    return true;
  }

  gainXp(amount) {
    this.xp += amount;
    const levelUps = [];
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.45);
      this.maxHp += 10;
      this.hp = this.maxHp;
      this.baseAtk += 1;
      this.baseDef += 1;
      levelUps.push(this.level);
    }
    return levelUps;
  }

  takeDamage(amount) {
    if (this.invulnTimer > 0) return 0;
    const dmg = Math.max(1, Math.round(amount - this.def * 0.6));
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.4;
    if (this.hp <= 0) this.alive = false;
    return dmg;
  }

  respawn(zoneId, x, y) {
    this.hp = this.maxHp;
    this.alive = true;
    this.zone = zoneId;
    this.x = x * TILE_SIZE;
    this.y = y * TILE_SIZE;
  }

  serialize() {
    return {
      x: this.x, y: this.y, zone: this.zone,
      level: this.level, xp: this.xp, xpToNext: this.xpToNext,
      maxHp: this.maxHp, hp: this.hp, baseAtk: this.baseAtk, baseDef: this.baseDef,
      gold: this.gold, weapon: this.weapon, armor: this.armor,
      inventory: this.inventory, quests: this.quests,
      collected: Array.from(this.collectedIds),
      defeatedBosses: this.defeatedBosses,
    };
  }

  static deserialize(data) {
    const p = new Player();
    Object.assign(p, data);
    p.collectedIds = new Set(data.collected || []);
    return p;
  }
}

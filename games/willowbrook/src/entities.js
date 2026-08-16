import { TILE_SIZE } from './constants.js';
import { ENEMY_DEFS } from './worldData.js';
import { tryMove, collidesAt } from './tiles.js';
import { randInt, mulberry32 } from './rng.js';

let uid = 1;

export class Enemy {
  constructor(spawn) {
    this.uid = uid++;
    this.type = spawn.type;
    this.boss = !!spawn.boss;
    const def = ENEMY_DEFS[spawn.type];
    this.def = def;
    this.originX = spawn.x * TILE_SIZE + TILE_SIZE / 2;
    this.originY = spawn.y * TILE_SIZE + TILE_SIZE / 2;
    this.x = this.originX;
    this.y = this.originY;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.size = def.size;
    this.state = 'idle';
    this.stateTimer = randInt(mulberry32(spawn.x * 31 + spawn.y * 7 + 1), 0, 100) / 100;
    this.wanderTarget = null;
    this.attackCd = 0;
    this.hitFlash = 0;
    this.dead = false;
    this.deadTimer = 0;
    this.telegraph = 0;
    this.facing = { x: 0, y: 1 };
  }

  distTo(px, py) {
    return Math.hypot(this.x - px, this.y - py);
  }

  update(dt, zone, player) {
    if (this.dead) {
      this.deadTimer += dt;
      return;
    }
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;

    const distToPlayer = player.alive ? this.distTo(player.x, player.y) : Infinity;
    const wanderRange = this.boss ? 20 : 70;

    if (distToPlayer < this.def.aggro && player.alive) {
      this.state = 'chase';
    } else if (this.state === 'chase') {
      this.state = 'return';
    }

    let tx = this.x, ty = this.y;
    if (this.state === 'chase') {
      const atkRange = this.size / 2 + player.size / 2 + 6;
      if (distToPlayer > atkRange) {
        const ang = Math.atan2(player.y - this.y, player.x - this.x) + (this.def.erratic ? Math.sin(performance.now() / 150 + this.uid) * 0.5 : 0);
        const spd = this.def.speed;
        const dx = Math.cos(ang) * spd * dt;
        const dy = Math.sin(ang) * spd * dt;
        const moved = tryMove(zone, this.x, this.y, dx, dy, this.size);
        this.x = moved.x; this.y = moved.y;
        this.facing = { x: Math.cos(ang), y: Math.sin(ang) };
      } else if (this.attackCd <= 0) {
        if (this.boss) {
          this.telegraph = 0.5;
          this.attackCd = 1.6;
          setTimeoutSafe(() => {
            if (!this.dead && this.distTo(player.x, player.y) < atkRange + 20) {
              player.takeDamage(this.def.atk);
            }
          }, 500);
        } else {
          player.takeDamage(this.def.atk);
          this.attackCd = 1.0;
        }
      }
    } else if (this.state === 'return') {
      const d = this.distTo(this.originX, this.originY);
      if (d < 6) { this.state = 'idle'; }
      else {
        const ang = Math.atan2(this.originY - this.y, this.originX - this.x);
        const spd = this.def.speed * 0.8;
        const moved = tryMove(zone, this.x, this.y, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt, this.size);
        this.x = moved.x; this.y = moved.y;
      }
    } else {
      // idle wander
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.stateTimer = 1.5 + Math.random() * 2;
        if (Math.random() < 0.5) {
          const ang = Math.random() * Math.PI * 2;
          this.wanderTarget = {
            x: this.originX + Math.cos(ang) * wanderRange * Math.random(),
            y: this.originY + Math.sin(ang) * wanderRange * Math.random(),
          };
        } else {
          this.wanderTarget = null;
        }
      }
      if (this.wanderTarget) {
        const d = this.distTo(this.wanderTarget.x, this.wanderTarget.y);
        if (d > 4) {
          const ang = Math.atan2(this.wanderTarget.y - this.y, this.wanderTarget.x - this.x);
          const spd = this.def.speed * 0.35;
          const moved = tryMove(zone, this.x, this.y, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt, this.size);
          this.x = moved.x; this.y = moved.y;
        }
      }
    }
  }

  takeDamage(amount) {
    const dmg = Math.max(1, Math.round(amount - this.def.def));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 0.15;
    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      this.deadTimer = 0;
    }
    return dmg;
  }
}

function setTimeoutSafe(fn, ms) {
  setTimeout(fn, ms);
}

// If a spawn point landed on a solid tile (e.g. deep in a dense tree cluster),
// nudge it outward to the nearest walkable tile so the enemy isn't stuck embedded in scenery.
function clearSpawnPoint(zone, spawn) {
  const px = spawn.x * TILE_SIZE + TILE_SIZE / 2;
  const py = spawn.y * TILE_SIZE + TILE_SIZE / 2;
  if (!collidesAt(zone, px, py, TILE_SIZE * 0.6)) return spawn;
  for (let radius = 1; radius <= 6; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = spawn.x + dx, ty = spawn.y + dy;
        const cx = tx * TILE_SIZE + TILE_SIZE / 2, cy = ty * TILE_SIZE + TILE_SIZE / 2;
        if (!collidesAt(zone, cx, cy, TILE_SIZE * 0.6)) return { ...spawn, x: tx, y: ty };
      }
    }
  }
  return spawn;
}

export function spawnEnemies(zone) {
  return zone.enemySpawns.map((s) => new Enemy(clearSpawnPoint(zone, s)));
}

// ---- Rendering --------------------------------------------------------
export function drawCharacter(ctx, sx, sy, size, color, outline, opts = {}) {
  const r = size / 2;
  ctx.save();
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + r * 0.85, r * 0.8, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.flash) {
    ctx.filter = 'brightness(2) saturate(0.3)';
  }

  // body
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  roundRect(ctx, sx - r * 0.7, sy - r * 0.5, r * 1.4, r * 1.1, 5);
  ctx.fill(); ctx.stroke();

  // head
  ctx.beginPath();
  ctx.arc(sx, sy - r * 0.65, r * 0.55, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.filter = 'none';

  // eyes
  if (!opts.noFace) {
    ctx.fillStyle = '#20202a';
    const ex = opts.facing?.x > 0.3 ? 1.5 : opts.facing?.x < -0.3 ? -1.5 : 0;
    ctx.beginPath();
    ctx.arc(sx - 3 + ex, sy - r * 0.65, 1.6, 0, Math.PI * 2);
    ctx.arc(sx + 3 + ex, sy - r * 0.65, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.boss) {
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy - r * 1.15, 3, 0, Math.PI * 2);
    ctx.moveTo(sx - 6, sy - r * 1.0); ctx.lineTo(sx - 2, sy - r * 1.15);
    ctx.moveTo(sx + 6, sy - r * 1.0); ctx.lineTo(sx + 2, sy - r * 1.15);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHealthBar(ctx, sx, sy, w, hp, maxHp, color = '#e0475f') {
  const h = 5;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(sx - w / 2 - 1, sy - 1, w + 2, h + 2);
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(sx - w / 2, sy, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(sx - w / 2, sy, w * Math.max(0, hp / maxHp), h);
}

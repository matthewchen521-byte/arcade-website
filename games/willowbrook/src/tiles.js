import { TILE_SIZE, SOLID_TILES, TILE_COLORS } from './constants.js';

function tileAt(zone, tx, ty) {
  if (tx < 0 || ty < 0 || ty >= zone.tiles.length || tx >= zone.tiles[0].length) return SOLID_TILES.values().next().value;
  return zone.tiles[ty][tx];
}

export function isSolidTile(id) {
  return SOLID_TILES.has(id);
}

// Axis-aligned collision check for a square entity centered at (px, py) with given size.
export function collidesAt(zone, px, py, size) {
  const half = size / 2;
  const left = Math.floor((px - half) / TILE_SIZE);
  const right = Math.floor((px + half) / TILE_SIZE);
  const top = Math.floor((py - half) / TILE_SIZE);
  const bottom = Math.floor((py + half) / TILE_SIZE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (isSolidTile(tileAt(zone, tx, ty))) return true;
    }
  }
  return false;
}

export function tryMove(zone, x, y, dx, dy, size) {
  let nx = x + dx;
  if (!collidesAt(zone, nx, y, size)) x = nx; else nx = x;
  let ny = y + dy;
  if (!collidesAt(zone, x, ny, size)) y = ny;
  return { x, y };
}

const hashCache = new Map();
function hash2(x, y) {
  const key = x * 92821 + y;
  let v = hashCache.get(key);
  if (v === undefined) {
    v = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    hashCache.set(key, v);
  }
  return v;
}

export function drawZone(ctx, zone, camX, camY, viewW, viewH) {
  const startTx = Math.max(0, Math.floor(camX / TILE_SIZE));
  const startTy = Math.max(0, Math.floor(camY / TILE_SIZE));
  const endTx = Math.min(zone.width, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
  const endTy = Math.min(zone.height, Math.ceil((camY + viewH) / TILE_SIZE) + 1);

  for (let ty = startTy; ty < endTy; ty++) {
    for (let tx = startTx; tx < endTx; tx++) {
      const id = zone.tiles[ty][tx];
      const palette = TILE_COLORS[id] || ['#000'];
      const variant = palette[Math.floor(hash2(tx, ty) * palette.length)];
      const sx = tx * TILE_SIZE - camX;
      const sy = ty * TILE_SIZE - camY;
      ctx.fillStyle = variant;
      ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
      decorate(ctx, id, sx, sy, tx, ty);
    }
  }
}

function decorate(ctx, id, sx, sy, tx, ty) {
  const T = TILE_SIZE;
  switch (id) {
    case 1: { // tree
      ctx.fillStyle = '#4a3320';
      ctx.fillRect(sx + T / 2 - 3, sy + T / 2, 6, T / 2 - 2);
      ctx.beginPath();
      ctx.fillStyle = hash2(tx + 1, ty) > 0.5 ? '#2c6b38' : '#256030';
      ctx.arc(sx + T / 2, sy + T / 2 - 4, T / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 2: // water
    case 12: {
      if (id === 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const off = (hash2(tx, ty) * 6) | 0;
        ctx.moveTo(sx + 2, sy + 10 + off % 6);
        ctx.lineTo(sx + T - 2, sy + 10 + off % 6);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(sx, sy + 4, T, 3);
        ctx.fillRect(sx, sy + T - 7, T, 3);
      }
      break;
    }
    case 7: { // flower
      const cx = sx + T / 2, cy = sy + T / 2;
      ctx.fillStyle = hash2(tx, ty) > 0.5 ? '#ffb6d5' : '#fff3a0';
      for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#7a5a20';
      ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 8: { // tall grass
      ctx.strokeStyle = 'rgba(20,60,20,0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const bx = sx + 6 + i * 9 + (hash2(tx + i, ty) * 4 - 2);
        ctx.beginPath();
        ctx.moveTo(bx, sy + T - 2);
        ctx.lineTo(bx + 2, sy + T - 14);
        ctx.stroke();
      }
      break;
    }
    case 9: { // fence
      ctx.fillStyle = '#5a3a1f';
      ctx.fillRect(sx + 4, sy + 6, 4, T - 8);
      ctx.fillRect(sx + T - 8, sy + 6, 4, T - 8);
      ctx.fillRect(sx + 2, sy + T / 2 - 2, T - 4, 4);
      break;
    }
    case 13: { // house wall
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.strokeRect(sx + 1, sy + 1, T - 2, T - 2);
      break;
    }
    case 16: { // crystal
      ctx.fillStyle = '#9c6fd6';
      ctx.beginPath();
      ctx.moveTo(sx + T / 2, sy + 4);
      ctx.lineTo(sx + T - 6, sy + T - 6);
      ctx.lineTo(sx + 6, sy + T - 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 11: { // rock
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.arc(sx + T / 2, sy + T / 2, T / 2 - 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

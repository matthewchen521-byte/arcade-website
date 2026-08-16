import { TILE_SIZE } from './constants.js';

export function drawMinimap(canvas, zone, player, enemies, npcs) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const worldW = zone.width * TILE_SIZE, worldH = zone.height * TILE_SIZE;
  const scale = Math.min((w - 8) / worldW, (h - 8) / worldH);
  const ox = (w - worldW * scale) / 2, oy = (h - worldH * scale) / 2;
  const toMap = (x, y) => [ox + x * scale, oy + y * scale];

  ctx.fillStyle = zone.biome === 'cave' ? 'rgba(30,25,40,0.9)' : 'rgba(30,50,25,0.7)';
  ctx.fillRect(ox, oy, worldW * scale, worldH * scale);

  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(ox, oy, worldW * scale, worldH * scale);

  // portals
  ctx.fillStyle = '#63c2ff';
  for (const p of zone.portals) {
    const [x, y] = toMap((p.rect.x + p.rect.w / 2) * TILE_SIZE, (p.rect.y + p.rect.h / 2) * TILE_SIZE);
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  // npcs
  ctx.fillStyle = '#ffd873';
  for (const n of npcs) {
    const [x, y] = toMap(n.x * TILE_SIZE, n.y * TILE_SIZE);
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // enemies
  for (const e of enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.boss ? '#ff3b3b' : '#e0475f';
    const [x, y] = toMap(e.x, e.y);
    ctx.beginPath(); ctx.arc(x, y, e.boss ? 3.4 : 2, 0, Math.PI * 2); ctx.fill();
  }
  // player
  const [px, py] = toMap(player.x, player.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
}

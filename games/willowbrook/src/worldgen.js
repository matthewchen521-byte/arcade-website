import { mulberry32, randInt } from './rng.js';

// Builds a 2D tile grid (grid[y][x]) for a zone.
export function generateZone({
  width, height, seed, base, borderTile,
  scatters = [], clearRects = [], paths = [],
}) {
  const rand = mulberry32(seed);
  const grid = [];
  for (let y = 0; y < height; y++) {
    grid.push(new Array(width).fill(base));
  }

  if (borderTile !== undefined) {
    for (let x = 0; x < width; x++) {
      grid[0][x] = borderTile;
      grid[height - 1][x] = borderTile;
    }
    for (let y = 0; y < height; y++) {
      grid[y][0] = borderTile;
      grid[y][width - 1] = borderTile;
    }
  }

  for (const s of scatters) {
    const clusters = s.clusters ?? Math.max(1, Math.round((s.density ?? 0.05) * width * height / (s.clusterSize ?? 6) / 10));
    for (let c = 0; c < clusters; c++) {
      let cx = randInt(rand, 3, width - 4);
      let cy = randInt(rand, 3, height - 4);
      const steps = s.clusterSize ?? 6;
      for (let i = 0; i < steps; i++) {
        if (cx > 1 && cx < width - 1 && cy > 1 && cy < height - 1) {
          if (rand() < (s.chance ?? 0.85)) grid[cy][cx] = s.tile;
        }
        const dir = randInt(rand, 0, 3);
        if (dir === 0) cx++;
        else if (dir === 1) cx--;
        else if (dir === 2) cy++;
        else cy--;
        cx = Math.max(2, Math.min(width - 3, cx));
        cy = Math.max(2, Math.min(height - 3, cy));
      }
    }
  }

  for (const p of paths) {
    for (let i = 0; i < p.points.length - 1; i++) {
      rasterizeLine(grid, p.points[i], p.points[i + 1], p.tile, p.width ?? 2, width, height);
    }
  }

  for (const r of clearRects) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (y > 0 && y < height - 1 && x > 0 && x < width - 1) {
          grid[y][x] = r.tile;
        }
      }
    }
  }

  return grid;
}

function rasterizeLine(grid, [x0, y0], [x1, y1], tile, width, gw, gh) {
  let x = x0, y = y0;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  const half = Math.floor(width / 2);
  const stamp = (cx, cy) => {
    for (let oy = -half; oy <= half; oy++) {
      for (let ox = -half; ox <= half; ox++) {
        const nx = cx + ox, ny = cy + oy;
        if (nx > 0 && nx < gw - 1 && ny > 0 && ny < gh - 1) grid[ny][nx] = tile;
      }
    }
  };
  // eslint-disable-next-line no-constant-condition
  while (true) {
    stamp(x, y);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

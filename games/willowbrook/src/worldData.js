import { TILES } from './constants.js';
import { generateZone } from './worldgen.js';

export const ENEMY_DEFS = {
  slime: { name: 'Slime', hp: 18, atk: 3, def: 0, xp: 8, gold: [2, 5], speed: 40, aggro: 90, size: 20, color: '#4fd06a', outline: '#2f9146', xpRadius: 0 },
  wolf: { name: 'Wolf', hp: 30, atk: 7, def: 1, xp: 16, gold: [5, 10], speed: 85, aggro: 140, size: 24, color: '#8a8a95', outline: '#54545e' },
  bandit: { name: 'Bandit', hp: 40, atk: 9, def: 2, xp: 22, gold: [10, 20], speed: 70, aggro: 130, size: 24, color: '#7a4a3a', outline: '#4a2c22' },
  bat: { name: 'Cave Bat', hp: 14, atk: 4, def: 0, xp: 10, gold: [2, 6], speed: 100, aggro: 110, size: 18, color: '#5a4a7a', outline: '#332755', erratic: true },
  goblin: { name: 'Goblin', hp: 32, atk: 8, def: 2, xp: 19, gold: [8, 15], speed: 65, aggro: 130, size: 22, color: '#6a8a3a', outline: '#3f5522' },
  cave_troll: {
    name: 'Cave Troll', hp: 220, atk: 16, def: 4, xp: 150, gold: [80, 120],
    speed: 45, aggro: 220, size: 44, color: '#5c4a63', outline: '#332a38', boss: true,
  },
};

const NPC_SPRITE = {
  elder_rowan: { color: '#c9a86a', outline: '#8a6c3f' },
  merchant_mira: { color: '#d15a7a', outline: '#8a3550' },
  blacksmith_gareth: { color: '#7a7a85', outline: '#45454f' },
  villager_elin: { color: '#6fbf7a', outline: '#3d7a45' },
  villager_tomas: { color: '#6a9bd1', outline: '#3d5f8a' },
};

export function npcSprite(id) {
  return NPC_SPRITE[id] || { color: '#cccccc', outline: '#666666' };
}

// ---- VILLAGE ----------------------------------------------------------
const VILLAGE_W = 36, VILLAGE_H = 26;
function buildVillage() {
  const tiles = generateZone({
    width: VILLAGE_W, height: VILLAGE_H, seed: 101, base: TILES.GRASS, borderTile: TILES.TREE,
    scatters: [
      { tile: TILES.FLOWER, clusters: 14, clusterSize: 3, chance: 0.9 },
      { tile: TILES.TREE, clusters: 6, clusterSize: 3, chance: 0.6 },
    ],
    paths: [
      { points: [[18, 2], [18, 13], [18, 23]], tile: TILES.PATH, width: 3 },
      { points: [[2, 13], [34, 13]], tile: TILES.PATH, width: 3 },
      { points: [[18, 13], [16, 9]], tile: TILES.PATH, width: 2 },
      { points: [[18, 13], [20, 10]], tile: TILES.PATH, width: 2 },
      { points: [[18, 13], [13, 16]], tile: TILES.PATH, width: 2 },
    ],
    clearRects: [
      { x: 15, y: 11, w: 6, h: 5, tile: TILES.PATH },
      { x: 0, y: 11, w: 4, h: 5, tile: TILES.GRASS },
      { x: 32, y: 11, w: 4, h: 5, tile: TILES.GRASS },
      { x: 16, y: 0, w: 4, h: 3, tile: TILES.GRASS },
      // house footprints (decorative walls) with a clear doorway approach
      { x: 8, y: 6, w: 6, h: 5, tile: TILES.HOUSE_WALL },
      { x: 9, y: 7, w: 4, h: 3, tile: TILES.WOOD_FLOOR },
      { x: 22, y: 7, w: 6, h: 5, tile: TILES.HOUSE_WALL },
      { x: 23, y: 8, w: 4, h: 3, tile: TILES.WOOD_FLOOR },
      { x: 10, y: 17, w: 6, h: 5, tile: TILES.HOUSE_WALL },
      { x: 11, y: 18, w: 4, h: 3, tile: TILES.WOOD_FLOOR },
    ],
  });
  return {
    id: 'village', name: 'Willowbrook Village', width: VILLAGE_W, height: VILLAGE_H, tiles,
    ambient: '#ffffff', biome: 'town',
    npcs: [
      { id: 'elder_rowan', name: 'Elder Rowan', x: 18, y: 12, role: 'quest' },
      { id: 'merchant_mira', name: 'Merchant Mira', x: 21, y: 10, role: 'shop' },
      { id: 'blacksmith_gareth', name: 'Blacksmith Gareth', x: 12, y: 16, role: 'blacksmith' },
      { id: 'villager_elin', name: 'Elin', x: 24, y: 14, role: 'flavor', lines: [
        "The woods east of here get thick with slimes come summer.",
        "Elder Rowan practically raised half this village.",
        "Mira's potions saved my knees more times than I can count.",
      ] },
      { id: 'villager_tomas', name: 'Tomas', x: 14, y: 10, role: 'flavor', lines: [
        "Careful on Sunreach Plains. Bandits have been bold lately.",
        "They say something ancient sleeps under Shadowfang Cavern.",
        "Fine weather for standing around doing nothing, eh?",
      ] },
    ],
    enemySpawns: [],
    pickups: [],
    chests: [],
    portals: [
      { rect: { x: 33, y: 10, w: 3, h: 6 }, toZone: 'forest', toX: 3, toY: 18 },
      { rect: { x: 15, y: 0, w: 6, h: 2 }, toZone: 'plains', toX: 22, toY: 29 },
    ],
  };
}

// ---- FOREST -------------------------------------------------------------
const FOREST_W = 48, FOREST_H = 38;
function buildForest() {
  const tiles = generateZone({
    width: FOREST_W, height: FOREST_H, seed: 202, base: TILES.GRASS, borderTile: TILES.TREE,
    scatters: [
      { tile: TILES.TREE, clusters: 46, clusterSize: 7, chance: 0.8 },
      { tile: TILES.TALL_GRASS, clusters: 20, clusterSize: 5, chance: 0.85 },
      { tile: TILES.WATER, clusters: 3, clusterSize: 6, chance: 0.9 },
      { tile: TILES.FLOWER, clusters: 10, clusterSize: 3, chance: 0.8 },
    ],
    paths: [
      { points: [[1, 18], [12, 18], [12, 19], [30, 19], [44, 18]], tile: TILES.GRASS, width: 4 },
    ],
    clearRects: [
      { x: 1, y: 15, w: 5, h: 8, tile: TILES.GRASS },
      { x: 42, y: 14, w: 5, h: 9, tile: TILES.CAVE_FLOOR },
      { x: 43, y: 15, w: 3, h: 7, tile: TILES.ROCK },
      { x: 44, y: 16, w: 2, h: 5, tile: TILES.CAVE_FLOOR },
    ],
  });
  return {
    id: 'forest', name: 'Whispering Woods', width: FOREST_W, height: FOREST_H, tiles,
    ambient: '#cfe8c8', biome: 'forest',
    npcs: [],
    enemySpawns: [
      ...spawnRing('slime', 8, 10, 8, 14),
      ...spawnRing('slime', 18, 24, 8, 14),
      ...spawnRing('wolf', 30, 10, 6, 10),
      ...spawnRing('wolf', 8, 28, 6, 10),
      ...spawnRing('wolf', 34, 28, 6, 10),
    ],
    pickups: [
      { id: 'herb1', x: 6, y: 8, itemId: 'herb' },
      { id: 'herb2', x: 14, y: 30, itemId: 'herb' },
      { id: 'herb3', x: 26, y: 6, itemId: 'herb' },
      { id: 'herb4', x: 36, y: 32, itemId: 'herb' },
      { id: 'herb5', x: 20, y: 20, itemId: 'herb' },
    ],
    chests: [
      { id: 'forest_bow_chest', x: 16, y: 18, itemId: 'short_bow' },
    ],
    portals: [
      { rect: { x: 0, y: 15, w: 2, h: 8 }, toZone: 'village', toX: 32, toY: 13 },
      { rect: { x: 45, y: 16, w: 2, h: 5 }, toZone: 'cave', toX: 3, toY: 19 },
    ],
  };
}

// ---- PLAINS ---------------------------------------------------------------
const PLAINS_W = 46, PLAINS_H = 32;
function buildPlains() {
  const tiles = generateZone({
    width: PLAINS_W, height: PLAINS_H, seed: 303, base: TILES.GRASS, borderTile: TILES.TREE,
    scatters: [
      { tile: TILES.TALL_GRASS, clusters: 34, clusterSize: 8, chance: 0.85 },
      { tile: TILES.TREE, clusters: 10, clusterSize: 4, chance: 0.6 },
      { tile: TILES.FLOWER, clusters: 14, clusterSize: 3, chance: 0.85 },
      { tile: TILES.ROCK, clusters: 8, clusterSize: 3, chance: 0.7 },
    ],
    paths: [
      { points: [[22, 30], [22, 16], [22, 2]], tile: TILES.PATH, width: 3 },
    ],
    clearRects: [
      { x: 19, y: 27, w: 6, h: 4, tile: TILES.PATH },
      { x: 19, y: 0, w: 6, h: 3, tile: TILES.PATH },
    ],
  });
  return {
    id: 'plains', name: 'Sunreach Plains', width: PLAINS_W, height: PLAINS_H, tiles,
    ambient: '#fff3c9', biome: 'plains',
    npcs: [],
    enemySpawns: [
      ...spawnRing('bandit', 10, 10, 6, 10),
      ...spawnRing('bandit', 34, 10, 6, 10),
      ...spawnRing('bandit', 10, 24, 6, 10),
      ...spawnRing('bandit', 34, 24, 6, 10),
      ...spawnRing('bandit', 22, 16, 6, 10),
      ...spawnRing('bandit', 30, 20, 6, 8),
    ],
    pickups: [
      { id: 'gold1', x: 8, y: 6, itemId: 'herb' },
      { id: 'gold2', x: 38, y: 26, itemId: 'herb' },
    ],
    chests: [
      { id: 'plains_chest', x: 40, y: 6, itemId: 'iron_armor', opened: false },
    ],
    portals: [
      { rect: { x: 19, y: 29, w: 6, h: 2 }, toZone: 'village', toX: 18, toY: 3 },
    ],
  };
}

// ---- CAVE -------------------------------------------------------------
const CAVE_W = 40, CAVE_H = 40;
function buildCave() {
  const tiles = generateZone({
    width: CAVE_W, height: CAVE_H, seed: 404, base: TILES.CAVE_WALL, borderTile: TILES.CAVE_WALL,
    scatters: [],
    paths: [
      { points: [[2, 19], [10, 19], [10, 10], [20, 10], [20, 25], [30, 25], [30, 19], [36, 19]], tile: TILES.CAVE_FLOOR, width: 5 },
      { points: [[10, 19], [10, 30], [18, 30]], tile: TILES.CAVE_FLOOR, width: 4 },
    ],
    clearRects: [
      { x: 1, y: 16, w: 5, h: 6, tile: TILES.CAVE_FLOOR },
      { x: 31, y: 14, w: 8, h: 12, tile: TILES.CAVE_FLOOR }, // boss arena
      { x: 5, y: 8, w: 8, h: 6, tile: TILES.CAVE_FLOOR },
      { x: 16, y: 26, w: 8, h: 8, tile: TILES.CAVE_FLOOR },
    ],
  });
  // scatter some crystals for flavor without blocking the carved paths (paths applied after, so re-carve after crystals)
  const rand = mulberry32Local(505);
  for (let i = 0; i < 40; i++) {
    const x = 2 + Math.floor(rand() * (CAVE_W - 4));
    const y = 2 + Math.floor(rand() * (CAVE_H - 4));
    if (tiles[y][x] === TILES.CAVE_WALL && rand() < 0.15) tiles[y][x] = TILES.CRYSTAL;
  }
  return {
    id: 'cave', name: 'Shadowfang Cavern', width: CAVE_W, height: CAVE_H, tiles,
    ambient: '#3a2e4a', biome: 'cave',
    npcs: [],
    enemySpawns: [
      ...spawnRing('bat', 10, 10, 5, 8),
      ...spawnRing('bat', 20, 25, 5, 8),
      ...spawnRing('goblin', 8, 8, 5, 8),
      ...spawnRing('goblin', 18, 28, 5, 8),
      ...spawnRing('goblin', 20, 12, 5, 8),
      [{ type: 'cave_troll', x: 35, y: 19, boss: true }][0],
    ],
    pickups: [],
    chests: [
      { id: 'boss_chest', x: 36, y: 19, itemId: 'legendary_sword', guarded: true, unlockedBy: 'cave_troll' },
    ],
    portals: [
      { rect: { x: 0, y: 17, w: 2, h: 5 }, toZone: 'forest', toX: 42, toY: 18 },
    ],
  };
}

function mulberry32Local(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spawnRing(type, cx, cy, count, radius) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    out.push({ type, x: Math.round(cx + Math.cos(a) * (radius * 0.5)), y: Math.round(cy + Math.sin(a) * (radius * 0.5)) });
  }
  return out;
}

const builders = { village: buildVillage, forest: buildForest, plains: buildPlains, cave: buildCave };
const cache = {};
export function getZone(id) {
  if (!cache[id]) cache[id] = builders[id]();
  return cache[id];
}
export const ZONE_IDS = Object.keys(builders);

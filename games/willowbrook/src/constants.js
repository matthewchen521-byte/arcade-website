export const TILE_SIZE = 32;

export const TILES = {
  GRASS: 0,
  TREE: 1,
  WATER: 2,
  PATH: 3,
  SAND: 4,
  CAVE_FLOOR: 5,
  CAVE_WALL: 6,
  FLOWER: 7,
  TALL_GRASS: 8,
  FENCE: 9,
  WOOD_FLOOR: 10,
  ROCK: 11,
  BRIDGE: 12,
  HOUSE_WALL: 13,
  DOOR: 14,
  LAVA_ROCK: 15,
  CRYSTAL: 16,
};

export const SOLID_TILES = new Set([
  TILES.TREE,
  TILES.WATER,
  TILES.CAVE_WALL,
  TILES.FENCE,
  TILES.ROCK,
  TILES.HOUSE_WALL,
  TILES.LAVA_ROCK,
  TILES.CRYSTAL,
]);

export const TILE_COLORS = {
  [TILES.GRASS]: ['#3d7a34', '#468240', '#356e2d'],
  [TILES.TREE]: ['#1f5c2b', '#245e2d', '#1a4f25'],
  [TILES.WATER]: ['#2a5f8a', '#2f6893', '#255580'],
  [TILES.PATH]: ['#a98a5c', '#b0925f', '#a08152'],
  [TILES.SAND]: ['#d9c07a', '#dfc884', '#d1b871'],
  [TILES.CAVE_FLOOR]: ['#3a3440', '#403a47', '#332e39'],
  [TILES.CAVE_WALL]: ['#1c1922', '#211d29', '#17141c'],
  [TILES.FLOWER]: ['#4a8a3e', '#4a8a3e', '#4a8a3e'],
  [TILES.TALL_GRASS]: ['#33702b', '#357328', '#2f6a26'],
  [TILES.FENCE]: ['#7a5230', '#7a5230', '#7a5230'],
  [TILES.WOOD_FLOOR]: ['#8a6339', '#916b40', '#835c32'],
  [TILES.ROCK]: ['#5b5a5f', '#605f64', '#54535a'],
  [TILES.BRIDGE]: ['#9c723f', '#9c723f', '#9c723f'],
  [TILES.HOUSE_WALL]: ['#6b4a2f', '#6b4a2f', '#6b4a2f'],
  [TILES.DOOR]: ['#4a3320', '#4a3320', '#4a3320'],
  [TILES.LAVA_ROCK]: ['#3a1414', '#3a1414', '#3a1414'],
  [TILES.CRYSTAL]: ['#5a3a8a', '#623f94', '#52357c'],
};

export const KEYS = {
  UP: ['ArrowUp', 'KeyW'],
  DOWN: ['ArrowDown', 'KeyS'],
  LEFT: ['ArrowLeft', 'KeyA'],
  RIGHT: ['ArrowRight', 'KeyD'],
  ATTACK: ['Space'],
  INTERACT: ['KeyE'],
  INVENTORY: ['KeyI'],
  QUESTS: ['KeyQ'],
  ESCAPE: ['Escape'],
};

export const VIEW_W = 800;
export const VIEW_H = 600;

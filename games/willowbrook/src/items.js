export const ITEMS = {
  potion: {
    id: 'potion', name: 'Potion', type: 'consumable', heal: 30,
    desc: 'A fizzy red brew. Restores 30 HP.', price: 20, icon: '🧪', color: '#e0475f',
  },
  bread: {
    id: 'bread', name: 'Bread', type: 'consumable', heal: 12,
    desc: 'A hearty loaf. Restores 12 HP.', price: 8, icon: '🍞', color: '#c99354',
  },
  herb: {
    id: 'herb', name: 'Wild Herb', type: 'misc',
    desc: 'A fragrant herb. Merchants pay for these.', price: 5, icon: '🌿', color: '#5cb85c',
  },
  rusty_sword: {
    id: 'rusty_sword', name: 'Rusty Sword', type: 'weapon', atk: 2,
    desc: 'Your starting blade. Better than fists, barely.', price: 0, icon: '🗡️', color: '#9a9a9a',
  },
  iron_sword: {
    id: 'iron_sword', name: 'Iron Sword', type: 'weapon', atk: 6,
    desc: 'A dependable iron blade. +6 Attack.', price: 100, icon: '🗡️', color: '#c0c0c0',
  },
  steel_sword: {
    id: 'steel_sword', name: 'Steel Sword', type: 'weapon', atk: 11,
    desc: 'Forged by Gareth himself. +11 Attack.', price: 180, icon: '⚔️', color: '#e6e6e6',
  },
  legendary_sword: {
    id: 'legendary_sword', name: 'Sunfang', type: 'weapon', atk: 20,
    desc: 'A blade said to have slain a troll. +20 Attack.', price: 0, icon: '⚔️', color: '#ffd54a',
  },
  short_bow: {
    id: 'short_bow', name: "Forester's Bow", type: 'weapon', atk: 5, ranged: true, projectileSpeed: 460,
    desc: 'A simple hunting bow. +5 Attack. Fires arrows at range.', price: 0, icon: '🏹', color: '#8a6a3f',
  },
  hunter_bow: {
    id: 'hunter_bow', name: "Hunter's Bow", type: 'weapon', atk: 9, ranged: true, projectileSpeed: 480,
    desc: 'Well-balanced and reliable. +9 Attack. Fires arrows at range.', price: 70, icon: '🏹', color: '#a9784f',
  },
  war_bow: {
    id: 'war_bow', name: 'Warbow', type: 'weapon', atk: 15, ranged: true, projectileSpeed: 520,
    desc: "Gareth's masterwork bow. +15 Attack. Fires arrows at range.", price: 190, icon: '🏹', color: '#e6c05c',
  },
  leather_armor: {
    id: 'leather_armor', name: 'Leather Armor', type: 'armor', def: 4,
    desc: 'Simple but sturdy. +4 Defense.', price: 80, icon: '🛡️', color: '#a9784f',
  },
  iron_armor: {
    id: 'iron_armor', name: 'Iron Armor', type: 'armor', def: 8,
    desc: 'Heavy iron plating. +8 Defense.', price: 160, icon: '🛡️', color: '#b7b7b7',
  },
  wolf_charm: {
    id: 'wolf_charm', name: 'Wolf Fang Charm', type: 'armor', def: 2,
    desc: 'A charm of a wolf fang. +2 Defense.', price: 0, icon: '🦷', color: '#e8e0d0',
  },
};

export function itemDef(id) {
  return ITEMS[id];
}

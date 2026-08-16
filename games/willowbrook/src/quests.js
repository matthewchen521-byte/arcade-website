// Ordered quest chain. Each quest becomes available once the previous one is turned in.
export const QUEST_CHAIN = [
  {
    id: 'welcome',
    name: 'Welcome to Willowbrook',
    giver: 'elder_rowan',
    kind: 'talk',
    desc: 'Speak with Elder Rowan in the village square.',
    turnInText: 'Ah, a new face! Willowbrook welcomes you, traveler.',
    reward: { xp: 10, gold: 5 },
  },
  {
    id: 'pest_control',
    name: 'Pest Control',
    giver: 'elder_rowan',
    kind: 'kill',
    target: 'slime',
    count: 5,
    desc: 'Slimes have overrun the Whispering Woods. Thin their numbers (0/5).',
    turnInText: 'Fewer slimes already! The woods breathe easier.',
    reward: { xp: 30, gold: 20 },
  },
  {
    id: 'wolf_trouble',
    name: 'Wolf Trouble',
    giver: 'elder_rowan',
    kind: 'kill',
    target: 'wolf',
    count: 3,
    desc: 'A wolf pack is stalking travelers in the woods. Drive them off (0/3).',
    turnInText: 'The roads are safer now. Take this charm as thanks.',
    reward: { xp: 50, gold: 30, item: 'wolf_charm' },
  },
  {
    id: 'bandit_menace',
    name: 'Bandit Menace',
    giver: 'elder_rowan',
    kind: 'kill',
    target: 'bandit',
    count: 3,
    desc: 'Bandits are shaking down merchants on Sunreach Plains (0/3).',
    turnInText: 'Excellent work. The plains belong to honest folk again.',
    reward: { xp: 80, gold: 50 },
  },
  {
    id: 'into_the_depths',
    name: 'Into the Depths',
    giver: 'elder_rowan',
    kind: 'boss',
    target: 'cave_troll',
    count: 1,
    desc: 'A troll guards Shadowfang Cavern and something ancient within. End its reign.',
    turnInText: 'You... you actually did it. Willowbrook owes you everything.',
    reward: { xp: 150, gold: 100 },
    finalQuest: true,
  },
];

export function questById(id) {
  return QUEST_CHAIN.find((q) => q.id === id);
}

export function nextQuestFor(completedIds) {
  return QUEST_CHAIN.find((q) => !completedIds.includes(q.id));
}

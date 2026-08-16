import { QUEST_CHAIN, questById } from './quests.js';
import { pick } from './rng.js';
import { itemDef } from './items.js';

// Returns { speaker, lines: string[], events: [...], shop: id|null }
export function talkToNpc(npc, player) {
  if (npc.id === 'elder_rowan') return talkToElder(player);
  if (npc.id === 'merchant_mira') return { speaker: npc.name, lines: [
    "Welcome to my shop! Take a look at my wares.",
  ], shop: 'mira' };
  if (npc.id === 'blacksmith_gareth') return talkToBlacksmith(npc, player);
  if (npc.role === 'flavor') return { speaker: npc.name, lines: [pick(Math.random, npc.lines)] };
  return { speaker: npc.name, lines: ['...'] };
}

function completedIds(player) {
  return Object.keys(player.quests).filter((id) => player.quests[id].status === 'complete');
}

function talkToElder(player) {
  const done = completedIds(player);
  const events = [];

  // Find the first quest not yet complete.
  const current = QUEST_CHAIN.find((q) => !done.includes(q.id));

  if (!current) {
    return {
      speaker: 'Elder Rowan',
      lines: [
        'Willowbrook has never been safer, thanks to you.',
        'Go on now — the whole world is open to you, hero.',
      ],
    };
  }

  const state = player.quests[current.id];

  if (!state) {
    // Offer the quest.
    player.quests[current.id] = { status: 'active', progress: 0 };
    events.push({ type: 'questStarted', quest: current });
    if (current.kind === 'talk') {
      // Auto-completes just by talking.
      return completeQuest(player, current, events, true);
    }
    return { speaker: 'Elder Rowan', lines: [introLine(current), current.desc], events };
  }

  if (state.status === 'active') {
    if (state.progress >= (current.count ?? 1)) {
      return completeQuest(player, current, events, false);
    }
    return {
      speaker: 'Elder Rowan',
      lines: [current.desc.replace(/\(0\//, `(${state.progress}/`)],
      events,
    };
  }

  return { speaker: 'Elder Rowan', lines: ['Safe travels out there.'] };
}

function introLine(quest) {
  const lines = {
    pest_control: "Slimes are creeping in from the Whispering Woods. Could you thin them out?",
    wolf_trouble: "A wolf pack has been stalking the forest roads. Someone needs to drive them back.",
    bandit_menace: "Bandits are terrorizing Sunreach Plains. The plains folk need a hero.",
    into_the_depths: "Deep in Shadowfang Cavern lurks a troll guarding something ancient. Will you face it?",
  };
  return lines[quest.id] || quest.desc;
}

function completeQuest(player, quest, events, isFirst) {
  const state = player.quests[quest.id] || { status: 'active', progress: 0 };
  state.status = 'complete';
  player.quests[quest.id] = state;

  player.gold += quest.reward.gold || 0;
  const levelUps = player.gainXp(quest.reward.xp || 0);
  if (quest.reward.item) player.addItem(quest.reward.item, 1);
  events.push({ type: 'questComplete', quest, levelUps });

  const lines = [quest.turnInText];
  if (quest.reward.item) {
    lines.push(`Received: ${itemDef(quest.reward.item)?.name ?? quest.reward.item}`);
  }
  lines.push(`+${quest.reward.xp} XP, +${quest.reward.gold} gold`);

  if (quest.finalQuest) {
    lines.push('The realm rejoices — you have become a true hero of Willowbrook!');
    events.push({ type: 'victory' });
  } else {
    const next = QUEST_CHAIN[QUEST_CHAIN.indexOf(quest) + 1];
    if (next) {
      player.quests[next.id] = { status: 'active', progress: 0 };
      events.push({ type: 'questStarted', quest: next });
      lines.push(`New quest: ${next.name}`);
    }
  }
  return { speaker: 'Elder Rowan', lines, events };
}

function talkToBlacksmith(npc, player) {
  const wolfDone = player.quests['wolf_trouble']?.status === 'complete';
  if (wolfDone) {
    return {
      speaker: 'Blacksmith Gareth',
      lines: ["Heard you handled that wolf pack. You've earned the right to buy my finest steel."],
      shop: 'gareth',
    };
  }
  return {
    speaker: 'Blacksmith Gareth',
    lines: ["My good steel is for proven fighters only. Prove yourself first."],
  };
}

// Call whenever an enemy dies, to progress kill-quests.
export function registerKill(player, enemyType) {
  const events = [];
  for (const id of Object.keys(player.quests)) {
    const s = player.quests[id];
    if (s.status !== 'active') continue;
    const q = questById(id);
    if (!q || (q.kind !== 'kill' && q.kind !== 'boss')) continue;
    if (q.target !== enemyType) continue;
    s.progress = Math.min(q.count, (s.progress || 0) + 1);
    events.push({ type: 'questProgress', quest: q, progress: s.progress });
  }
  return events;
}

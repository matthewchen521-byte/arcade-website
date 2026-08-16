import { itemDef } from './items.js';
import { SHOPS } from './shops.js';
import { QUEST_CHAIN } from './quests.js';

const $ = (id) => document.getElementById(id);

let cb = {};
let dlg = { lines: [], idx: 0, shopId: null, speaker: '' };

export function initUI(callbacks) {
  cb = callbacks;

  $('btn-new-game').addEventListener('click', () => cb.onNewGame());
  $('btn-continue').addEventListener('click', () => cb.onContinue());
  $('dialogue-next').addEventListener('click', advanceDialogue);
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
  });
}

export function setContinueEnabled(hasSave) {
  $('btn-continue').disabled = !hasSave;
}

export function showStart() { $('start-screen').classList.remove('hidden'); }
export function hideStart() { $('start-screen').classList.add('hidden'); }
export function showHUD() { $('hud').classList.remove('hidden'); }

export function updateHUD(player) {
  $('hp-fill').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  $('hp-text').textContent = `${Math.max(0, Math.round(player.hp))}/${player.maxHp}`;
  $('xp-fill').style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;
  $('lvl-text').textContent = `Lv.${player.level}`;
  $('gold-text').textContent = player.gold;
}

export function setZoneTitle(name) { $('zone-title').textContent = name; }

export function toast(text, cls = '') {
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.textContent = text;
  $('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3700);
}

export function showInteractPrompt(show, label) {
  const el = $('interact-prompt');
  if (show) { el.textContent = label ? `Press E — ${label}` : 'Press E'; el.classList.remove('hidden'); }
  else el.classList.add('hidden');
}

export function anyPanelOpen() {
  return !$('dialogue-box').classList.contains('hidden')
    || !$('inventory-panel').classList.contains('hidden')
    || !$('quest-panel').classList.contains('hidden')
    || !$('death-screen').classList.contains('hidden')
    || !$('start-screen').classList.contains('hidden');
}

// ---- Dialogue -----------------------------------------------------------
export function showDialogue(result) {
  dlg = { lines: result.lines || [], idx: 0, shopId: result.shop || null, speaker: result.speaker || '' };
  $('dialogue-speaker').textContent = dlg.speaker;
  $('dialogue-shop').classList.add('hidden');
  $('inventory-panel').classList.add('hidden');
  $('quest-panel').classList.add('hidden');
  renderDialogueLine();
  $('dialogue-box').classList.remove('hidden');
}

function renderDialogueLine() {
  $('dialogue-text').textContent = dlg.lines[dlg.idx] ?? '';
  const isLast = dlg.idx >= dlg.lines.length - 1;
  if (isLast && dlg.shopId) {
    renderShop(dlg.shopId);
    $('dialogue-next').textContent = 'Close';
  } else if (isLast) {
    $('dialogue-next').textContent = 'Close';
  } else {
    $('dialogue-next').textContent = 'Continue ▸';
  }
}

function advanceDialogue() {
  const isLast = dlg.idx >= dlg.lines.length - 1;
  if (isLast) {
    $('dialogue-box').classList.add('hidden');
    $('dialogue-shop').classList.add('hidden');
    return;
  }
  dlg.idx += 1;
  renderDialogueLine();
}

function renderShop(shopId) {
  const shop = SHOPS[shopId];
  const box = $('dialogue-shop');
  box.innerHTML = '';
  const player = cb.getPlayer();

  for (const itemId of shop.sells) {
    const def = itemDef(itemId);
    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `<div><div class="name">${def.icon} ${def.name}</div><div class="price">${def.price}g</div></div>`;
    const buyBtn = document.createElement('button');
    buyBtn.className = 'btn';
    buyBtn.textContent = 'Buy';
    buyBtn.disabled = player.gold < def.price;
    buyBtn.addEventListener('click', () => { cb.onBuy(itemId); renderShop(shopId); });
    row.appendChild(buyBtn);
    box.appendChild(row);
  }

  if (shop.buysMisc && player.inventory.herb) {
    const row = document.createElement('div');
    row.className = 'shop-item shop-sell-all';
    row.innerHTML = `<div class="name">🌿 Sell all Herbs (x${player.inventory.herb})</div>`;
    const sellBtn = document.createElement('button');
    sellBtn.className = 'btn';
    sellBtn.textContent = `Sell (+${player.inventory.herb * 5}g)`;
    sellBtn.addEventListener('click', () => { cb.onSellAll('herb'); renderShop(shopId); });
    row.appendChild(sellBtn);
    box.appendChild(row);
  }
  box.classList.remove('hidden');
}

// ---- Inventory ------------------------------------------------------------
export function toggleInventory() {
  const panel = $('inventory-panel');
  if (!panel.classList.contains('hidden')) { panel.classList.add('hidden'); return; }
  $('dialogue-box').classList.add('hidden');
  $('quest-panel').classList.add('hidden');
  renderInventory();
  panel.classList.remove('hidden');
}

function renderInventory() {
  const player = cb.getPlayer();
  const equipRow = $('equip-row');
  const weapon = player.weapon ? itemDef(player.weapon) : null;
  const armor = player.armor ? itemDef(player.armor) : null;
  equipRow.innerHTML = `
    <div>Weapon: <span>${weapon ? weapon.icon + ' ' + weapon.name : 'None'}</span></div>
    <div>Armor: <span>${armor ? armor.icon + ' ' + armor.name : 'None'}</span></div>
    <div>ATK: <span>${player.atk}</span> &nbsp; DEF: <span>${player.def}</span></div>
  `;

  const grid = $('inventory-grid');
  grid.innerHTML = '';
  const ids = Object.keys(player.inventory).filter((id) => player.inventory[id] > 0);
  if (ids.length === 0) {
    grid.innerHTML = '<div style="color:#888; font-size:13px; grid-column: 1/-1;">Your bag is empty.</div>';
    return;
  }
  for (const id of ids) {
    const def = itemDef(id);
    const slot = document.createElement('div');
    slot.className = 'inv-slot';
    const equipped = (id === player.weapon) || (id === player.armor);
    slot.innerHTML = `
      <div class="icon">${def.icon}</div>
      <div class="name">${def.name}</div>
      <div class="qty">x${player.inventory[id]}</div>
      ${equipped ? '<span class="equipped-tag">EQUIPPED</span>' : ''}
    `;
    slot.title = def.desc;
    slot.addEventListener('click', () => {
      if (def.type === 'consumable') { cb.onUseItem(id); renderInventory(); updateHUD(player); }
      else if (def.type === 'weapon' || def.type === 'armor') { cb.onEquipItem(id); renderInventory(); }
    });
    grid.appendChild(slot);
  }
}

// ---- Quest log -----------------------------------------------------------
export function toggleQuestLog() {
  const panel = $('quest-panel');
  if (!panel.classList.contains('hidden')) { panel.classList.add('hidden'); return; }
  $('dialogue-box').classList.add('hidden');
  $('inventory-panel').classList.add('hidden');
  renderQuestLog();
  panel.classList.remove('hidden');
}

function renderQuestLog() {
  const player = cb.getPlayer();
  const list = $('quest-list');
  list.innerHTML = '';
  const started = QUEST_CHAIN.filter((q) => player.quests[q.id]);
  if (started.length === 0) {
    list.innerHTML = '<div style="color:#888;font-size:13px;">No quests yet. Find Elder Rowan in the village square.</div>';
    return;
  }
  for (const q of started) {
    const state = player.quests[q.id];
    const entry = document.createElement('div');
    entry.className = `quest-entry ${state.status === 'complete' ? 'complete' : ''}`;
    let desc = q.desc;
    if (q.count) desc = q.desc.replace(/\(0\//, `(${state.progress || 0}/`);
    entry.innerHTML = `
      <div class="qname">${q.name} <span class="qstatus">${state.status === 'complete' ? 'Complete' : 'Active'}</span></div>
      <div class="qdesc">${desc}</div>
    `;
    list.appendChild(entry);
  }
}

// ---- Screens --------------------------------------------------------------
export function closeAllPanels() {
  ['dialogue-box', 'inventory-panel', 'quest-panel'].forEach((id) => $(id).classList.add('hidden'));
}

export function showDeath() { $('death-screen').classList.remove('hidden'); }
export function hideDeath() { $('death-screen').classList.add('hidden'); }

export function showVictory() {
  const el = $('victory-banner');
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 6000);
}

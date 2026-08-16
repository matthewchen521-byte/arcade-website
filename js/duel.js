(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const GROUND_Y = 250;
  const ARENA_LEFT = 55, ARENA_RIGHT = 425;
  const MIN_GAP = 46;
  const KNOCKBACK_HIT = 22, KNOCKBACK_BLOCK = 10;
  const HIT_STUN = 0.28, BLOCK_STUN = 0.15;
  const MATCH_WINS = 2;
  const DEATH_ANIM_DURATION = 0.7;
  const SHIELD_BREAK_DURATION = 3.0;

  function sfx(name) { if (window.ArcadeSound) ArcadeSound.sfx[name](); }

  // sword swing angles, in radians, local to facing direction (0 = pointing straight forward)
  const SWING_RAISED = -1.15;   // wound up, raised behind/above the shoulder
  const SWING_IMPACT = 0.15;    // where the blade lands during the active hit window
  const SWING_FOLLOW = 0.95;    // follow-through after the hit connects
  const SWING_REST = 0.75;      // idle resting angle

  function easeOut(p) { return 1 - (1 - p) * (1 - p); }
  function easeIn(p) { return p * p; }
  function localToAbsoluteAngle(localAngle, facing) { return facing === 1 ? localAngle : Math.PI - localAngle; }

  const score1El = document.getElementById('score1');
  const score2El = document.getElementById('score2');
  const roundEl = document.getElementById('round');
  const modeLabelEl = document.getElementById('modeLabel');
  const fightersLabelEl = document.getElementById('fightersLabel');
  const startOverlay = document.getElementById('startOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const overTitle = document.getElementById('overTitle');
  const finalScoreEl = document.getElementById('finalScore');
  const pauseBtn = document.getElementById('pauseBtn');
  const modeSelectEl = document.getElementById('modeSelect');
  const modeDescEl = document.getElementById('modeDesc');
  const charDescEl = document.getElementById('charDesc');
  const p1GridEl = document.getElementById('p1CharGrid');
  const p2GridEl = document.getElementById('p2CharGrid');

  const MODES = [
    { id: 'classic', label: 'CLASSIC', desc: 'Fighter stats as designed. Best of 3 rounds wins the match.' },
    { id: 'suddendeath', label: 'SUDDEN DEATH', desc: 'One clean hit ends the round. Block or die.' },
    { id: 'frenzy', label: 'FRENZY', desc: 'Faster feet, faster blades. A frantic brawl.' },
  ];
  let currentMode = 'classic';

  // ---------- Character roster ----------
  const CHARACTERS = {
    knight: {
      id: 'knight', name: 'KNIGHT', icon: '🛡️',
      hp: 100, damage: 25, speed: 180, reach: 58,
      attackTotal: 0.32, activeStart: 0.10, activeEnd: 0.19,
      specialName: 'Shield Bash', specialCd: 3.0,
      specialDesc: 'Unblockable forward lunge.',
      lungeSpeed: 520, lungeDuration: 0.22,
    },
    ninja: {
      id: 'ninja', name: 'NINJA', icon: '🥷',
      hp: 75, damage: 16, speed: 255, reach: 50,
      attackTotal: 0.24, activeStart: 0.06, activeEnd: 0.13,
      specialName: 'Shadow Strike', specialCd: 3.2,
      specialDesc: 'Teleport past your foe and strike.',
      teleportRange: 230, teleportOffset: 34, dashDistance: 120,
    },
    berserker: {
      id: 'berserker', name: 'BERSERKER', icon: '🔥',
      hp: 115, damage: 32, speed: 150, reach: 64,
      attackTotal: 0.36, activeStart: 0.12, activeEnd: 0.22,
      specialName: 'Rage', specialCd: 8.0,
      specialDesc: '+50% damage & faster swings, but cannot block.',
      rageDuration: 4.0,
    },
    guardian: {
      id: 'guardian', name: 'GUARDIAN', icon: '🐢',
      hp: 135, damage: 15, speed: 140, reach: 58,
      attackTotal: 0.34, activeStart: 0.11, activeEnd: 0.20,
      specialName: 'Counter Stance', specialCd: 5.0,
      specialDesc: 'Auto-blocks and counters the next hit.',
      counterWindow: 0.5,
    },
  };
  const CHAR_LIST = Object.values(CHARACTERS);
  let p1CharId = 'knight', p2CharId = 'ninja';

  function computeBaseCfg(charId) {
    const base = CHARACTERS[charId];
    if (currentMode === 'suddendeath') return { ...base, maxHp: 1 };
    if (currentMode === 'frenzy') {
      return {
        ...base,
        speed: base.speed * 1.3,
        attackTotal: base.attackTotal * 0.72,
        activeStart: base.activeStart * 0.72,
        activeEnd: base.activeEnd * 0.72,
      };
    }
    return { ...base, maxHp: base.hp };
  }

  function liveCfg(f) {
    const c = { ...f.baseCfg };
    if (f.charId === 'berserker' && f.rageTimer > 0) {
      c.damage = Math.round(c.damage * 1.5);
      c.attackTotal = c.attackTotal * 0.7;
      c.activeStart = c.activeStart * 0.7;
      c.activeEnd = c.activeEnd * 0.7;
    }
    return c;
  }

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#ff9f1c');
      btn.addEventListener('click', () => {
        currentMode = m.id;
        buildModeSelect();
        resetMatch();
      });
      modeSelectEl.appendChild(btn);
    });
    modeDescEl.textContent = MODES.find(m => m.id === currentMode).desc;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
  }

  function buildCharGrid(container, player) {
    container.innerHTML = '';
    CHAR_LIST.forEach(c => {
      const selected = (player === 1 ? p1CharId : p2CharId) === c.id;
      const btn = document.createElement('button');
      btn.className = 'char-btn' + (selected ? ' active' : '');
      btn.style.setProperty('--cc', player === 1 ? '#00f6ff' : '#ff2e88');
      btn.innerHTML = `<span class="char-icon">${c.icon}</span><span>${c.name}</span>`;
      btn.addEventListener('click', () => {
        if (player === 1) p1CharId = c.id; else p2CharId = c.id;
        buildCharGrid(p1GridEl, 1);
        buildCharGrid(p2GridEl, 2);
        updateCharDesc();
        resetMatch();
      });
      container.appendChild(btn);
    });
  }

  function updateCharDesc() {
    const c1 = CHARACTERS[p1CharId], c2 = CHARACTERS[p2CharId];
    charDescEl.textContent = `P1 ${c1.name} — ${c1.specialName}: ${c1.specialDesc}  |  P2 ${c2.name} — ${c2.specialName}: ${c2.specialDesc}`;
    fightersLabelEl.textContent = `${c1.name[0]}${c1.name.slice(1).toLowerCase()} vs ${c2.name[0]}${c2.name.slice(1).toLowerCase()}`;
  }

  let p1, p2, wins1, wins2, round, running, paused, gameOver, roundPause, roundMessage, lastTs;
  let victoryTimer = 0, victoryElapsed = 0, victoryWinnerNum = 0;
  let confetti = [], speedLines = [];

  const VICTORY_DURATION = { classic: 2.4, suddendeath: 1.9, frenzy: 2.2 };

  function winnerFighter() { return victoryWinnerNum === 1 ? p1 : p2; }

  function spawnConfetti() {
    confetti = [];
    const colors = ['#ffe700', '#39ff14', '#00f6ff', '#ff2e88', '#ff9f1c', '#ffffff'];
    for (let i = 0; i < 70; i++) {
      confetti.push({
        x: Math.random() * W, y: -20 - Math.random() * 220,
        vy: 70 + Math.random() * 90, vx: (Math.random() - 0.5) * 50,
        rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 7,
        size: 4 + Math.random() * 4, color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  function spawnSpeedLines() {
    speedLines = [];
    for (let i = 0; i < 16; i++) {
      speedLines.push({ angle: Math.random() * Math.PI * 2, len: 40 + Math.random() * 60, speed: 200 + Math.random() * 200 });
    }
  }

  function startVictoryPhase() {
    victoryWinnerNum = wins1 > wins2 ? 1 : 2;
    victoryTimer = VICTORY_DURATION[currentMode] || 2.2;
    victoryElapsed = 0;
    roundMessage = '';
    sfx('win');
    if (currentMode === 'classic') spawnConfetti();
    if (currentMode === 'frenzy') spawnSpeedLines();
  }

  function drawVictoryEffect(dt) {
    const winner = winnerFighter();
    const cx = winner.x, cy = GROUND_Y - 40;

    if (currentMode === 'classic') {
      confetti.forEach(p => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vrot * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 4;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.6);
        ctx.restore();
      });
      ctx.fillStyle = '#ffe700';
      ctx.font = "16px 'Press Start 2P'";
      ctx.textAlign = 'center';
      ctx.shadowColor = '#ffe700';
      ctx.shadowBlur = 10;
      const bob = Math.sin(victoryElapsed * 4) * 3;
      ctx.fillText('VICTORY!', W / 2, 90 + bob);
      ctx.shadowBlur = 0;
    } else if (currentMode === 'suddendeath') {
      const flash = Math.max(0, 1 - victoryElapsed / 0.25);
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flash})`;
        ctx.fillRect(0, 0, W, H);
      }
      const vg = ctx.createRadialGradient(cx, cy, 20, cx, cy, W * 0.7);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(60,0,0,0.6)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);

      const p = Math.min(1, Math.max(0, (victoryElapsed - 0.15) / 0.4));
      if (p > 0) {
        const scale = easeOut(p);
        const shake = (1 - p) * 6;
        ctx.save();
        ctx.translate(W / 2 + (Math.random() - 0.5) * shake, H / 2 - 10 + (Math.random() - 0.5) * shake);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#ff2e88';
        ctx.font = "36px 'Press Start 2P'";
        ctx.textAlign = 'center';
        ctx.shadowColor = '#ff2e88';
        ctx.shadowBlur = 20;
        ctx.fillText('K.O.', 0, 0);
        ctx.restore();
        ctx.shadowBlur = 0;
      }
    } else if (currentMode === 'frenzy') {
      const strobe = Math.floor(victoryElapsed * 10) % 2 === 0;
      ctx.fillStyle = strobe ? 'rgba(255,80,0,0.10)' : 'rgba(0,180,255,0.08)';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      speedLines.forEach(l => {
        const grow = Math.min(1, victoryElapsed * 2);
        const r1 = 20 * grow, r2 = l.len * grow;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(l.angle) * r1, cy + Math.sin(l.angle) * r1);
        ctx.lineTo(cx + Math.cos(l.angle) * r2, cy + Math.sin(l.angle) * r2);
        ctx.stroke();
      });

      ctx.fillStyle = '#ff5500';
      ctx.font = "16px 'Press Start 2P'";
      ctx.textAlign = 'center';
      ctx.shadowColor = '#ff5500';
      ctx.shadowBlur = 12;
      ctx.fillText('RAMPAGE!', W / 2, 90);
      ctx.shadowBlur = 0;
    }
  }
  let keys = {};

  function makeFighter(x, facing, color, name, charId) {
    const baseCfg = computeBaseCfg(charId);
    return {
      x, facing, hp: baseCfg.maxHp, maxHp: baseCfg.maxHp, color, name, charId,
      reach: baseCfg.reach, baseCfg,
      state: 'idle', timer: 0, hasHit: false,
      specialTimer: 0, specialKind: null, rageTimer: 0,
      walkPhase: 0, isMoving: false, deathDir: facing,
      shieldIntegrity: 1, shieldBroken: false, shieldBreakTimer: 0,
    };
  }

  function resetRound() {
    p1 = makeFighter(150, 1, '#00f6ff', 'P1', p1CharId);
    p2 = makeFighter(330, -1, '#ff2e88', 'P2', p2CharId);
    roundPause = 0;
    roundMessage = '';
  }

  function resetMatch() {
    wins1 = 0; wins2 = 0; round = 1;
    running = false; paused = false; gameOver = false;
    victoryTimer = 0; victoryElapsed = 0; victoryWinnerNum = 0;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
    updateCharDesc();
    resetRound();
    updateStats();
    draw();
  }

  function updateStats() {
    score1El.textContent = wins1;
    score2El.textContent = wins2;
    roundEl.textContent = round;
  }

  function clampArena(x) { return Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, x)); }
  function other(f) { return f === p1 ? p2 : p1; }

  function applyHit(attacker, defender) {
    const aCfg = liveCfg(attacker);

    // Guardian counter-stance intercepts the hit entirely
    if (defender.state === 'special' && defender.specialKind === 'counter') {
      const dmg = Math.round(aCfg.damage * 1.5);
      attacker.hp = Math.max(0, attacker.hp - dmg);
      const pushDir = Math.sign(attacker.x - defender.x) || -attacker.facing;
      attacker.x = clampArena(attacker.x + pushDir * KNOCKBACK_HIT);
      sfx('clash');
      if (attacker.hp <= 0) {
        attacker.state = 'dying'; attacker.timer = 0; attacker.deathDir = pushDir;
      } else {
        attacker.state = 'hit'; attacker.timer = HIT_STUN;
      }
      return;
    }

    let dmg = aCfg.damage;
    let unblockable = false;
    if (attacker.state === 'special') {
      if (attacker.specialKind === 'lunge') { dmg = Math.round(aCfg.damage * 0.8); unblockable = true; }
      else if (attacker.specialKind === 'dash') { dmg = Math.round(aCfg.damage * 0.6); }
    }
    const pushDir = Math.sign(defender.x - attacker.x) || attacker.facing;

    if (defender.state === 'block' && !unblockable) {
      defender.state = 'blockstun';
      defender.timer = BLOCK_STUN;
      defender.x = clampArena(defender.x + pushDir * KNOCKBACK_BLOCK);
      defender.shieldIntegrity = Math.max(0, defender.shieldIntegrity - 0.22);
      sfx('block');
      if (defender.shieldIntegrity <= 0 && !defender.shieldBroken) {
        defender.shieldBroken = true;
        defender.shieldBreakTimer = SHIELD_BREAK_DURATION;
        sfx('shatter');
      }
    } else {
      defender.hp = Math.max(0, defender.hp - dmg);
      defender.x = clampArena(defender.x + pushDir * KNOCKBACK_HIT);
      sfx('clash');
      if (defender.hp <= 0) {
        defender.state = 'dying'; defender.timer = 0; defender.deathDir = pushDir;
      } else {
        defender.state = 'hit';
        defender.timer = HIT_STUN;
      }
    }
  }

  function activateSpecial(f) {
    const opp = other(f);
    const cd = CHARACTERS[f.charId];
    f.hasHit = false;
    f.specialTimer = cd.specialCd;

    if (f.charId === 'knight') {
      f.state = 'special'; f.timer = 0; f.specialKind = 'lunge';
    } else if (f.charId === 'ninja') {
      const dist = Math.abs(opp.x - f.x);
      if (dist <= cd.teleportRange) {
        f.x = clampArena(opp.x - f.facing * cd.teleportOffset);
      } else {
        f.x = clampArena(f.x + f.facing * cd.dashDistance);
      }
      f.state = 'special'; f.timer = 0; f.specialKind = 'dash';
    } else if (f.charId === 'berserker') {
      f.rageTimer = cd.rageDuration;
      // no state lock - stays idle, buff applies via liveCfg
    } else if (f.charId === 'guardian') {
      f.state = 'special'; f.timer = 0; f.specialKind = 'counter';
    }
    sfx('special');
  }

  function stepFighter(f, opp, input, dt) {
    if (f.state === 'dead') return;
    if (f.state === 'dying') {
      f.timer += dt;
      if (f.timer >= DEATH_ANIM_DURATION) {
        f.state = 'dead';
        resolveRound(f === p1 ? 2 : 1);
      }
      return;
    }
    if (f.specialTimer > 0) f.specialTimer = Math.max(0, f.specialTimer - dt);
    if (f.rageTimer > 0) f.rageTimer = Math.max(0, f.rageTimer - dt);
    if (f.shieldBroken) {
      f.shieldBreakTimer -= dt;
      if (f.shieldBreakTimer <= 0) {
        f.shieldBroken = false;
        f.shieldIntegrity = 1;
      }
    } else if (f.state !== 'block' && f.state !== 'blockstun' && f.shieldIntegrity < 1) {
      // shield slowly mends while it isn't actively raised
      f.shieldIntegrity = Math.min(1, f.shieldIntegrity + dt * 0.18);
    }

    f.facing = opp.x >= f.x ? 1 : -1;
    f.isMoving = false;

    if (f.state === 'hit' || f.state === 'blockstun') {
      f.timer -= dt;
      if (f.timer <= 0) f.state = 'idle';
      return;
    }

    if (f.state === 'special') {
      const cd = CHARACTERS[f.charId];
      f.timer += dt;
      if (f.specialKind === 'lunge') {
        if (f.timer < cd.lungeDuration) {
          const nx = clampArena(f.x + f.facing * cd.lungeSpeed * dt);
          if (Math.abs(nx - opp.x) >= MIN_GAP) f.x = nx;
        }
        if (!f.hasHit && f.timer >= cd.lungeDuration * 0.5 && f.timer <= cd.lungeDuration * 0.9) {
          const dist = Math.abs(opp.x - f.x);
          if (dist <= f.reach + 12 && opp.state !== 'dead' && opp.state !== 'dying') { f.hasHit = true; applyHit(f, opp); }
        }
        if (f.timer >= cd.lungeDuration) { f.state = 'idle'; f.timer = 0; }
      } else if (f.specialKind === 'dash') {
        if (!f.hasHit && f.timer >= 0.03) {
          const dist = Math.abs(opp.x - f.x);
          if (dist <= f.reach && opp.state !== 'dead' && opp.state !== 'dying') { f.hasHit = true; applyHit(f, opp); }
        }
        if (f.timer >= 0.18) { f.state = 'idle'; f.timer = 0; }
      } else if (f.specialKind === 'counter') {
        if (f.timer >= cd.counterWindow) { f.state = 'idle'; f.timer = 0; }
      }
      return;
    }

    if (f.state === 'attack') {
      const c = liveCfg(f);
      f.timer += dt;
      if (!f.hasHit && f.timer >= c.activeStart && f.timer <= c.activeEnd) {
        const dist = Math.abs(opp.x - f.x);
        if (dist <= f.reach && opp.state !== 'dead' && opp.state !== 'dying') {
          f.hasHit = true;
          applyHit(f, opp);
        }
      }
      if (f.timer >= c.attackTotal) { f.state = 'idle'; f.timer = 0; }
      return;
    }

    f.state = 'idle';

    if (input.block && f.rageTimer <= 0 && !f.shieldBroken) { f.state = 'block'; return; }
    if (input.special && f.specialTimer <= 0) { activateSpecial(f); return; }
    if (input.attack) { f.state = 'attack'; f.timer = 0; f.hasHit = false; sfx('swing'); return; }

    let dx = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (dx !== 0) {
      const nx = clampArena(f.x + dx * f.baseCfg.speed * dt);
      if (Math.abs(nx - opp.x) >= MIN_GAP) {
        f.x = nx;
        f.isMoving = true;
        f.walkPhase += dt * (f.baseCfg.speed / 15);
      }
    }
  }

  function resolveRound(winner) {
    if (winner === 1) { wins1++; roundMessage = 'PLAYER 1 WINS ROUND ' + round; }
    else { wins2++; roundMessage = 'PLAYER 2 WINS ROUND ' + round; }
    updateStats();
    sfx('score');
    roundPause = 1.5;
  }

  function endMatch() {
    running = false;
    gameOver = true;
    overTitle.textContent = (wins1 > wins2 ? 'PLAYER 1' : 'PLAYER 2') + ' WINS THE MATCH!';
    finalScoreEl.textContent = `${wins1} : ${wins2}`;
    overOverlay.classList.remove('hidden');
  }

  function drawFighter(f) {
    let bodyTop = GROUND_Y - 60;
    const flash = f.state === 'hit' && Math.floor(f.timer * 30) % 2 === 0;

    if (f.state === 'dying' || f.state === 'dead') {
      const p = f.state === 'dead' ? 1 : Math.min(1, f.timer / DEATH_ANIM_DURATION);
      const eased = easeOut(p);
      const fallDir = f.deathDir >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(f.x, GROUND_Y);
      ctx.rotate(fallDir * eased * (Math.PI / 2));
      ctx.globalAlpha = 1 - eased * 0.45;

      // legs
      ctx.strokeStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 6;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, 0); ctx.lineTo(-5, -22);
      ctx.moveTo(5, 0); ctx.lineTo(5, -22);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // torso
      ctx.fillStyle = f.color;
      ctx.fillRect(-11, -66, 22, 44);

      // head
      ctx.beginPath();
      ctx.arc(0, -76, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // dropped sword, lying beside the body
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -30);
      ctx.lineTo(fallDir * 32, -30);
      ctx.stroke();

      ctx.restore();
      return;
    }

    // shield broken: shatter burst on the moment of breaking, then a lingering crack marker
    if (f.shieldBroken) {
      const sx = f.x + f.facing * 18;
      const sy = bodyTop + 18;
      const sinceBreak = SHIELD_BREAK_DURATION - f.shieldBreakTimer;
      if (sinceBreak < 0.35) {
        const p = sinceBreak / 0.35;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#ff3333';
        ctx.shadowColor = '#ff3333';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 10 + p * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy - 12); ctx.lineTo(sx + 1, sy - 1); ctx.lineTo(sx - 4, sy + 3); ctx.lineTo(sx + 6, sy + 14);
      ctx.stroke();
      ctx.restore();
    }

    // victory dance: once the winner is clear of any mode-specific intro beat, they bust a move
    let dancing = false;
    if (victoryTimer > 0 && f === winnerFighter()) {
      if (currentMode === 'classic') dancing = true;
      else if (currentMode === 'suddendeath') dancing = victoryElapsed > 0.7;
      else if (currentMode === 'frenzy') dancing = victoryElapsed > VICTORY_DURATION.frenzy * 0.75;
    }
    const dancePhase = victoryElapsed * 8;

    // walking bob: a small bounce synced to the leg swing, only while actually moving (or dancing)
    let bob = f.isMoving ? Math.abs(Math.sin(f.walkPhase * 2)) * 2.5 : 0;
    let legSwing = f.isMoving ? Math.sin(f.walkPhase) * 9 : 0;
    let danceSway = 0;
    if (dancing) {
      bob = Math.abs(Math.sin(dancePhase)) * 7;
      legSwing = Math.sin(dancePhase) * 13;
      danceSway = Math.sin(dancePhase * 0.5) * 6;
    }
    bodyTop -= bob;

    ctx.save();
    ctx.translate(danceSway, 0);

    // rage aura
    if (f.rageTimer > 0) {
      ctx.strokeStyle = '#ff5500';
      ctx.shadowColor = '#ff5500';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, bodyTop + 12, 30 + Math.sin(performance.now() / 80) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // counter-stance bubble
    if (f.state === 'special' && f.specialKind === 'counter') {
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, bodyTop + 12, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // dash teleport flash
    if (f.state === 'special' && f.specialKind === 'dash' && f.timer < 0.1) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(f.x, bodyTop + 20, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // legs (scissor walk-cycle while moving, neutral stance otherwise)
    const hipY = GROUND_Y - 22 - bob;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 5;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.x - 5, hipY); ctx.lineTo(f.x - 6 + legSwing, GROUND_Y);
    ctx.moveTo(f.x + 5, hipY); ctx.lineTo(f.x + 6 - legSwing, GROUND_Y);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // torso
    ctx.fillStyle = flash ? '#ffffff' : f.color;
    ctx.fillRect(f.x - 11, bodyTop, 22, 44);

    // head
    ctx.beginPath();
    ctx.arc(f.x, bodyTop - 10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (f.state === 'block' || f.state === 'blockstun') {
      const sx = f.x + f.facing * 18;
      const sy = bodyTop + 18;
      const sw = 24, sh = 46, hw = sw / 2;
      const si = f.shieldIntegrity;

      ctx.save();
      ctx.globalAlpha = 0.15 + si * 0.85;

      // heater-shield silhouette: domed top, straight sides, tapering to a point at the bottom
      ctx.beginPath();
      ctx.moveTo(sx - hw, sy - sh * 0.30);
      ctx.lineTo(sx - hw, sy - sh * 0.05);
      ctx.quadraticCurveTo(sx - hw, sy + sh * 0.28, sx, sy + sh * 0.50);
      ctx.quadraticCurveTo(sx + hw, sy + sh * 0.28, sx + hw, sy - sh * 0.05);
      ctx.lineTo(sx + hw, sy - sh * 0.30);
      ctx.quadraticCurveTo(sx + hw, sy - sh * 0.48, sx, sy - sh * 0.40);
      ctx.quadraticCurveTo(sx - hw, sy - sh * 0.48, sx - hw, sy - sh * 0.30);
      ctx.closePath();

      const grad = ctx.createLinearGradient(sx - hw, sy - sh / 2, sx + hw, sy + sh / 2);
      grad.addColorStop(0, 'rgba(255,255,255,0.4)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.15)');
      grad.addColorStop(1, 'rgba(255,255,255,0.4)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 4 + si * 8;
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();

      // center spine
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sh * 0.38);
      ctx.lineTo(sx, sy + sh * 0.46);
      ctx.stroke();

      // boss (central rivet)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy - sh * 0.05, 3, 0, Math.PI * 2);
      ctx.fill();

      // battle-worn cracks appear as the shield weakens
      if (si < 0.55) {
        const crackAlpha = (0.55 - si) / 0.55;
        ctx.strokeStyle = `rgba(0,0,0,${0.5 * crackAlpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - hw * 0.4, sy - sh * 0.25);
        ctx.lineTo(sx - hw * 0.1, sy - sh * 0.02);
        ctx.lineTo(sx - hw * 0.5, sy + sh * 0.1);
        ctx.stroke();
        if (si < 0.3) {
          ctx.beginPath();
          ctx.moveTo(sx + hw * 0.5, sy - sh * 0.1);
          ctx.lineTo(sx + hw * 0.15, sy + sh * 0.08);
          ctx.lineTo(sx + hw * 0.4, sy + sh * 0.3);
          ctx.stroke();
        }
      }

      ctx.restore();
    } else if (!(f.state === 'special' && f.specialKind === 'counter')) {
      let len = f.reach, angle = SWING_REST, showTrail = false;

      if (f.state === 'attack') {
        const c = liveCfg(f);
        const t = f.timer;
        const windupEnd = c.activeStart, activeEnd = c.activeEnd;
        const midImpact = SWING_IMPACT + (SWING_FOLLOW - SWING_IMPACT) * 0.35;
        if (t < windupEnd) {
          const p = windupEnd > 0 ? t / windupEnd : 1;
          angle = SWING_RAISED + (SWING_IMPACT - SWING_RAISED) * easeOut(p);
          len = f.reach * (0.6 + 0.4 * p);
        } else if (t <= activeEnd) {
          const p = activeEnd > windupEnd ? (t - windupEnd) / (activeEnd - windupEnd) : 1;
          angle = SWING_IMPACT + (midImpact - SWING_IMPACT) * p;
          showTrail = true;
        } else {
          const p = Math.min(1, (t - activeEnd) / Math.max(0.001, c.attackTotal - activeEnd));
          angle = midImpact + (SWING_FOLLOW - midImpact) * easeIn(p);
          len = f.reach * (1 - 0.3 * p);
        }
      } else if (f.state === 'special') {
        if (f.specialKind === 'lunge') { angle = 0.05; len = f.reach + 12; }
        else { angle = 0.25; len = f.reach * 0.8; }
      } else {
        len = 24;
      }

      // victory pose: sword raised and pumped in time with the dance
      if (victoryTimer > 0 && f === winnerFighter()) {
        if (currentMode === 'classic') {
          angle = -1.35 + Math.sin(dancePhase) * 0.12;
          len = f.reach * 0.85;
        } else if (dancing) {
          angle = -1.1 + Math.abs(Math.sin(dancePhase)) * 0.5;
          len = f.reach * 0.8;
        }
      }

      const handX = f.x + f.facing * 10;
      const handY = bodyTop + 14;
      const absAngle = localToAbsoluteAngle(angle, f.facing);
      const tipX = handX + Math.cos(absAngle) * len;
      const tipY = handY + Math.sin(absAngle) * len;

      if (showTrail) {
        const absStart = localToAbsoluteAngle(SWING_IMPACT, f.facing);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(handX, handY, len * 0.9, absStart, absAngle, absAngle < absStart);
        ctx.stroke();
      }

      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineCap = 'butt';
    }

    // character icon above head
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(CHARACTERS[f.charId].icon, f.x, bodyTop - 22);

    ctx.restore();
  }

  function drawHealthBar(f, side) {
    const barW = 190, barH = 18;
    const x = side === 'left' ? 14 : W - 14 - barW;
    const y = 14;
    const pct = Math.max(0, f.hp / f.maxHp);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y, barW, barH);
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 8;
    if (side === 'left') ctx.fillRect(x, y, barW * pct, barH);
    else ctx.fillRect(x + barW * (1 - pct), y, barW * pct, barH);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barW, barH);
    ctx.fillStyle = '#fff';
    ctx.font = "10px 'Press Start 2P'";
    ctx.textAlign = side === 'left' ? 'left' : 'right';
    ctx.fillText(`${f.name} ${CHARACTERS[f.charId].name}`, side === 'left' ? x : x + barW, y + 32);

    const ready = f.specialTimer <= 0;
    ctx.font = "9px 'Press Start 2P'";
    ctx.fillStyle = ready ? '#39ff14' : '#666';
    const label = ready ? 'SPECIAL READY' : `SPECIAL ${f.specialTimer.toFixed(1)}s`;
    ctx.fillText(label, side === 'left' ? x : x + barW, y + 46);

    if (f.shieldBroken) {
      ctx.fillStyle = '#ff3333';
      ctx.fillText(`SHIELD BROKEN ${f.shieldBreakTimer.toFixed(1)}s`, side === 'left' ? x : x + barW, y + 58);
    }
  }

  function draw(dt) {
    dt = dt || 0;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x <= W; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

    ctx.strokeStyle = '#ff9f1c';
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y); ctx.lineTo(W, GROUND_Y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawHealthBar(p1, 'left');
    drawHealthBar(p2, 'right');

    const spinning = victoryTimer > 0 && currentMode === 'frenzy';
    [p1, p2].forEach(f => {
      if (spinning && f === winnerFighter()) {
        const spinProgress = 1 - Math.min(1, victoryElapsed / (VICTORY_DURATION.frenzy * 0.75));
        const spinAngle = spinProgress * spinProgress * Math.PI * 8;
        const pivotY = GROUND_Y - 35;
        ctx.save();
        ctx.translate(f.x, pivotY);
        ctx.rotate(spinAngle);
        ctx.translate(-f.x, -pivotY);
        drawFighter(f);
        ctx.restore();
      } else {
        drawFighter(f);
      }
    });

    if (victoryTimer > 0) drawVictoryEffect(dt);

    if (roundMessage) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(0, H / 2 - 26, W, 52);
      ctx.fillStyle = '#ffe700';
      ctx.font = "13px 'Press Start 2P'";
      ctx.textAlign = 'center';
      ctx.fillText(roundMessage, W / 2, H / 2 + 5);
    }
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    if (!paused) {
      if (victoryTimer > 0) {
        victoryTimer -= dt;
        victoryElapsed += dt;
        if (victoryTimer <= 0) { endMatch(); return; }
      } else if (roundPause > 0) {
        roundPause -= dt;
        if (roundPause <= 0) {
          if (wins1 >= MATCH_WINS || wins2 >= MATCH_WINS) {
            startVictoryPhase();
          } else {
            round++;
            resetRound();
            updateStats();
          }
        }
      } else {
        const input1 = { left: !!keys.p1left, right: !!keys.p1right, attack: !!keys.p1attack, block: !!keys.p1block, special: !!keys.p1special };
        const input2 = { left: !!keys.p2left, right: !!keys.p2right, attack: !!keys.p2attack, block: !!keys.p2block, special: !!keys.p2special };
        stepFighter(p1, p2, input1, dt);
        stepFighter(p2, p1, input2, dt);
      }
      draw(dt);
    } else {
      lastTs = ts;
    }
    requestAnimationFrame(loop);
  }

  function start() {
    startOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    running = true; paused = false;
    pauseBtn.textContent = 'PAUSE';
    lastTs = 0;
    sfx('start');
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    pauseBtn.textContent = paused ? 'RESUME' : 'PAUSE';
    sfx('pause');
  }

  const startKeys = ['a', 'd', 'w', 's', 'e', 'enter', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'];

  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'enter'].includes(k)) e.preventDefault();
    if (!running && !gameOver && startKeys.includes(k)) start();
    if (k === 'a') keys.p1left = true;
    else if (k === 'd') keys.p1right = true;
    else if (k === 'w') keys.p1attack = true;
    else if (k === 's') keys.p1block = true;
    else if (k === 'e') keys.p1special = true;
    else if (k === 'arrowleft') keys.p2left = true;
    else if (k === 'arrowright') keys.p2right = true;
    else if (k === 'arrowup') keys.p2attack = true;
    else if (k === 'arrowdown') keys.p2block = true;
    else if (k === 'enter') keys.p2special = true;
    else if (k === 'p') togglePause();
  });
  document.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'a') keys.p1left = false;
    else if (k === 'd') keys.p1right = false;
    else if (k === 'w') keys.p1attack = false;
    else if (k === 's') keys.p1block = false;
    else if (k === 'e') keys.p1special = false;
    else if (k === 'arrowleft') keys.p2left = false;
    else if (k === 'arrowright') keys.p2right = false;
    else if (k === 'arrowup') keys.p2attack = false;
    else if (k === 'arrowdown') keys.p2block = false;
    else if (k === 'enter') keys.p2special = false;
  });

  document.getElementById('startBtn').addEventListener('click', start);
  document.getElementById('restartBtn').addEventListener('click', () => { resetMatch(); start(); });
  document.getElementById('changeModeBtn').addEventListener('click', () => {
    resetMatch();
    overOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
  });
  pauseBtn.addEventListener('click', togglePause);

  buildModeSelect();
  buildCharGrid(p1GridEl, 1);
  buildCharGrid(p2GridEl, 2);
  resetMatch();
})();

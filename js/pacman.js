(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const CELL = 20, COLS = 19, ROWS = 21, TUNNEL_ROW = 10;

  const RAW_MAZE = [
    "###################",
    "#o...............o#",
    "#.###.#.....#.###.#",
    "#.###.#.....#.###.#",
    "#.................#",
    "#.###.##...##.###.#",
    "#.....##...##.....#",
    "#.................#",
    "#.#.##.......##.#.#",
    "#.#.##..# #..##.#.#",
    "........   ........",
    "#.......   .......#",
    "#.#.##.......##.#.#",
    "#.#.##.......##.#.#",
    "#.................#",
    "#.###.#.....#.###.#",
    "#.###.#.....#.###.#",
    "#.................#",
    "#.###.#.....#.###.#",
    "#o...............o#",
    "###################",
  ];

  const U = { x: 0, y: -1 }, D = { x: 0, y: 1 }, L = { x: -1, y: 0 }, R = { x: 1, y: 0 }, N = { x: 0, y: 0 };
  const DIRS = [U, D, L, R];

  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const livesEl = document.getElementById('lives');
  const levelEl = document.getElementById('level');
  const timeEl = document.getElementById('time');
  const timeRowEl = document.getElementById('timeRow');
  const modeLabelEl = document.getElementById('modeLabel');
  const startOverlay = document.getElementById('startOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const overTitle = document.getElementById('overTitle');
  const finalScoreEl = document.getElementById('finalScore');
  const pauseBtn = document.getElementById('pauseBtn');
  const modeSelectEl = document.getElementById('modeSelect');
  const modeDescEl = document.getElementById('modeDesc');

  const GAME_MODES = [
    { id: 'classic', label: 'CLASSIC', desc: '3 lives. Power pellets let you eat frightened ghosts.' },
    { id: 'hardcore', label: 'HARDCORE', desc: 'Only 1 life. Power pellets score points but ghosts stay deadly.' },
    { id: 'timeattack', label: 'TIME ATTACK', desc: 'Clear each maze before the clock runs out, or lose a life.' },
  ];
  let currentGameMode = 'classic';

  function hsKey() { return 'neonarcade_pacman_highscore_' + currentGameMode; }
  let highScore = 0;
  function loadHighScore() {
    highScore = parseInt(localStorage.getItem(hsKey()) || '0', 10);
    highScoreEl.textContent = highScore;
  }

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    GAME_MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentGameMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#ffe700');
      btn.addEventListener('click', () => {
        currentGameMode = m.id;
        buildModeSelect();
        loadHighScore();
        reset();
      });
      modeSelectEl.appendChild(btn);
    });
    modeDescEl.textContent = GAME_MODES.find(m => m.id === currentGameMode).desc;
    modeLabelEl.textContent = GAME_MODES.find(m => m.id === currentGameMode).label;
    timeRowEl.style.display = currentGameMode === 'timeattack' ? 'flex' : 'none';
  }

  function sfx(name, arg) { if (window.ArcadeSound) ArcadeSound.sfx[name](arg); }
  let wakaToggle = false;
  function chompSfx() {
    if (!window.ArcadeSound) return;
    wakaToggle = !wakaToggle;
    ArcadeSound.beep({ freq: wakaToggle ? 300 : 400, duration: 0.045, type: 'square', volume: 0.08 });
  }

  let maze, dotsTotal, dotsEaten, score, lives, level, running, paused, gameOver;
  let pacman, ghosts, frightTimer, frightDuration, modeIdx, modeElapsed, comboMultiplier;
  let deathPause, levelUpPause, lastTs, levelTimer;

  const TIME_ATTACK_SECONDS = 60;

  const MODE_SEQUENCE = [7, 20, 7, 20, 5, 20, 5, 999999]; // seconds, scatter/chase alternating starting scatter

  function isOpenFor(who, col, row) {
    if (row < 0 || row >= ROWS) return false;
    if (col < 0 || col >= COLS) return row === TUNNEL_ROW;
    if (maze[row][col] === '#') return false;
    if (col === 9 && row === 9) return who === 'ghost'; // ghost house door
    return true;
  }

  function cellAt(px, py) { return { col: Math.round(px / CELL), row: Math.round(py / CELL) }; }
  function aligned(e) { return e.x % CELL === 0 && e.y % CELL === 0; }

  function buildMaze() {
    maze = RAW_MAZE.map(row => row.split(''));
    dotsTotal = 0;
    for (const row of maze) for (const ch of row) if (ch === '.' || ch === 'o') dotsTotal++;
    dotsEaten = 0;
  }

  function makeGhost(name, color, homeCol, homeRow, scatterCol, scatterRow, releaseAt) {
    return {
      name, color,
      x: homeCol * CELL, y: homeRow * CELL,
      dir: U, state: 'house', releaseAt,
      scatterTarget: { col: scatterCol, row: scatterRow },
    };
  }

  function resetPositions() {
    pacman = { x: 9 * CELL, y: 16 * CELL, dir: N, wantDir: N, mouth: 0 };
    ghosts = [
      makeGhost('blinky', '#ff3b3b', 9, 8, 17, 1, 0),
      makeGhost('pinky', '#ffb8ff', 9, 10, 1, 1, 2),
      makeGhost('inky', '#00f6ff', 8, 10, 17, 19, 6),
      makeGhost('clyde', '#ff9f1c', 10, 10, 1, 19, 12),
    ];
    ghosts[0].state = 'active';
    frightTimer = 0;
    modeIdx = 0;
    modeElapsed = 0;
    comboMultiplier = 1;
    deathPause = 0;
    if (currentGameMode === 'timeattack') levelTimer = TIME_ATTACK_SECONDS;
  }

  function reset() {
    buildMaze();
    score = 0; level = 1;
    lives = currentGameMode === 'hardcore' ? 1 : 3;
    levelTimer = TIME_ATTACK_SECONDS;
    frightDuration = 7;
    running = false; paused = false; gameOver = false; levelUpPause = 0;
    modeLabelEl.textContent = GAME_MODES.find(m => m.id === currentGameMode).label;
    resetPositions();
    updateStats();
    draw();
  }

  function updateStats() {
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    levelEl.textContent = level;
    if (currentGameMode === 'timeattack') {
      timeEl.textContent = Math.max(0, Math.ceil(levelTimer));
    }
  }

  function currentGlobalMode() {
    let t = 0;
    for (let i = 0; i < MODE_SEQUENCE.length; i++) {
      t += MODE_SEQUENCE[i];
      if (modeElapsed < t) return i % 2 === 0 ? 'scatter' : 'chase';
    }
    return 'chase';
  }

  function computeTarget(g) {
    if (frightTimer > 0) return null;
    const mode = currentGlobalMode();
    if (mode === 'scatter') return g.scatterTarget;
    const pc = cellAt(pacman.x, pacman.y);
    if (g.name === 'blinky') return pc;
    if (g.name === 'pinky') return { col: pc.col + pacman.dir.x * 4, row: pc.row + pacman.dir.y * 4 };
    if (g.name === 'inky') {
      const blinky = ghosts.find(x => x.name === 'blinky');
      const bc = cellAt(blinky.x, blinky.y);
      const ahead = { col: pc.col + pacman.dir.x * 2, row: pc.row + pacman.dir.y * 2 };
      return { col: ahead.col * 2 - bc.col, row: ahead.row * 2 - bc.row };
    }
    if (g.name === 'clyde') {
      const gc = cellAt(g.x, g.y);
      const dist = Math.hypot(gc.col - pc.col, gc.row - pc.row);
      return dist > 8 ? pc : g.scatterTarget;
    }
    return pc;
  }

  function ghostDecide(g, col, row) {
    if (g.state === 'exiting') {
      if (g.x !== 9 * CELL) { g.dir = g.x < 9 * CELL ? R : L; }
      else if (g.y > 8 * CELL) { g.dir = U; }
      else { g.state = frightTimer > 0 ? 'frightened' : 'active'; }
      return;
    }
    if (g.state === 'eaten') {
      if (col === 9 && row === 9) { g.state = 'entering'; g.dir = D; return; }
      const target = { col: 9, row: 9 };
      chooseByTarget(g, col, row, target, true);
      return;
    }
    if (g.state === 'entering') {
      if (g.y < 10 * CELL) { g.dir = D; }
      else { g.state = 'house'; g.houseTimer = 0; }
      return;
    }
    // active or frightened
    const options = DIRS.filter(d => isOpenFor('ghost', col + d.x, row + d.y));
    let filtered = options.filter(d => !(d.x === -g.dir.x && d.y === -g.dir.y));
    if (filtered.length === 0) filtered = options;
    if (filtered.length === 0) return;

    if (g.state === 'frightened' || frightTimer > 0) {
      g.dir = filtered[Math.floor(Math.random() * filtered.length)];
      return;
    }
    const target = computeTarget(g);
    if (!target) { g.dir = filtered[Math.floor(Math.random() * filtered.length)]; return; }
    let best = null, bestDist = Infinity;
    for (const d of filtered) {
      const nc = col + d.x, nr = row + d.y;
      const dist = (nc - target.col) ** 2 + (nr - target.row) ** 2;
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    g.dir = best;
  }

  function chooseByTarget(g, col, row, target) {
    const options = DIRS.filter(d => isOpenFor('ghost', col + d.x, row + d.y));
    let filtered = options.filter(d => !(d.x === -g.dir.x && d.y === -g.dir.y));
    if (filtered.length === 0) filtered = options;
    let best = null, bestDist = Infinity;
    for (const d of filtered) {
      const nc = col + d.x, nr = row + d.y;
      const dist = (nc - target.col) ** 2 + (nr - target.row) ** 2;
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    g.dir = best || N;
  }

  function stepGhost(g, dt) {
    if (g.state === 'house') {
      g.houseTimer = (g.houseTimer || 0) + dt;
      if ((g.releaseAt !== undefined && gameTimeSinceReset >= g.releaseAt) || g.houseTimer > 8) {
        g.state = 'exiting';
      }
      return;
    }
    let speed = 2;
    if (g.state === 'frightened') speed = 1;
    else if (g.state === 'eaten') speed = 4;
    else if (g.state === 'entering') speed = 3;

    if (aligned(g)) {
      const col = g.x / CELL, row = g.y / CELL;
      ghostDecide(g, col, row);
    }
    if (g.dir.x || g.dir.y) {
      g.x += g.dir.x * speed;
      g.y += g.dir.y * speed;
      if (g.x < -CELL / 2) g.x = COLS * CELL - CELL / 2;
      if (g.x > COLS * CELL - CELL / 2) g.x = -CELL / 2;
    }
  }

  let gameTimeSinceReset = 0;

  function stepPacman() {
    const speed = 2;
    if (aligned(pacman)) {
      const col = pacman.x / CELL, row = pacman.y / CELL;
      if (isOpenFor('pac', col + pacman.wantDir.x, row + pacman.wantDir.y)) {
        pacman.dir = pacman.wantDir;
      }
      if (!isOpenFor('pac', col + pacman.dir.x, row + pacman.dir.y)) {
        pacman.dir = N;
      }
      // eat
      const cell = maze[row][col];
      if (cell === '.' || cell === 'o') {
        maze[row][col] = ' ';
        dotsEaten++;
        if (cell === '.') { score += 10; chompSfx(); }
        else {
          score += 50;
          activateFright();
          sfx('powerup');
        }
        updateStats();
        if (dotsEaten >= dotsTotal) { triggerLevelUp(); return; }
      }
    }
    if (pacman.dir.x || pacman.dir.y) {
      pacman.x += pacman.dir.x * speed;
      pacman.y += pacman.dir.y * speed;
      if (pacman.x < -CELL / 2) pacman.x = COLS * CELL - CELL / 2;
      if (pacman.x > COLS * CELL - CELL / 2) pacman.x = -CELL / 2;
    }
  }

  function activateFright() {
    if (currentGameMode === 'hardcore') return; // pellets score points only, no fright effect
    frightTimer = frightDuration;
    comboMultiplier = 1;
    ghosts.forEach(g => {
      if (g.state === 'active') {
        g.state = 'frightened';
        g.dir = { x: -g.dir.x, y: -g.dir.y };
      }
    });
  }

  function triggerLevelUp() {
    if (currentGameMode === 'timeattack') {
      score += Math.round(levelTimer) * 10;
      updateStats();
    }
    levelUpPause = 1.6;
    sfx('levelUp');
  }

  function doLevelUp() {
    level++;
    frightDuration = Math.max(3, 7 - (level - 1));
    levelTimer = TIME_ATTACK_SECONDS;
    buildMaze();
    resetPositions();
    updateStats();
  }

  function checkCollisions() {
    for (const g of ghosts) {
      if (g.state !== 'active' && g.state !== 'frightened') continue;
      const dx = g.x - pacman.x, dy = g.y - pacman.y;
      if (Math.hypot(dx, dy) < CELL * 0.6) {
        if (g.state === 'frightened') {
          g.state = 'eaten';
          score += 200 * comboMultiplier;
          comboMultiplier = Math.min(8, comboMultiplier * 2);
          updateStats();
          sfx('score');
        } else {
          loseLife();
          return;
        }
      }
    }
  }

  function loseLife() {
    lives--;
    updateStats();
    sfx('hit');
    if (lives <= 0) {
      endGame(false);
    } else {
      deathPause = 1.4;
    }
  }

  function endGame(won) {
    running = false;
    gameOver = true;
    sfx(won ? 'win' : 'lose');
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(hsKey(), highScore);
      highScoreEl.textContent = highScore;
    }
    overTitle.textContent = won ? 'YOU WIN!' : 'GAME OVER';
    finalScoreEl.textContent = `Score: ${score}`;
    overOverlay.classList.remove('hidden');
  }

  function update(dt) {
    gameTimeSinceReset += dt;

    if (levelUpPause > 0) {
      levelUpPause -= dt;
      if (levelUpPause <= 0) { doLevelUp(); gameTimeSinceReset = 0; }
      return;
    }
    if (deathPause > 0) {
      deathPause -= dt;
      if (deathPause <= 0) { resetPositions(); gameTimeSinceReset = 0; }
      return;
    }

    if (frightTimer > 0) {
      frightTimer -= dt;
      if (frightTimer <= 0) {
        frightTimer = 0;
        ghosts.forEach(g => { if (g.state === 'frightened') g.state = 'active'; });
      }
    } else {
      modeElapsed += dt;
    }

    if (currentGameMode === 'timeattack') {
      levelTimer -= dt;
      updateStats();
      if (levelTimer <= 0) {
        levelTimer = 0;
        loseLife();
        return;
      }
    }

    stepPacman();
    if (levelUpPause > 0 || deathPause > 0) { draw(); return; }
    ghosts.forEach(g => stepGhost(g, dt));
    checkCollisions();
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // maze walls
    ctx.strokeStyle = '#2233ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#2233ff';
    ctx.shadowBlur = 6;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (maze[r][c] === '#') {
          ctx.strokeRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        }
      }
    }
    ctx.shadowBlur = 0;

    // dots
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = maze[r][c];
        if (ch === '.') {
          ctx.fillStyle = '#ffe7b0';
          ctx.beginPath();
          ctx.arc(c * CELL + CELL / 2, r * CELL + CELL / 2, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'o') {
          ctx.fillStyle = '#ffe700';
          ctx.shadowColor = '#ffe700';
          ctx.shadowBlur = 8;
          const pulse = 4 + Math.sin(Date.now() / 150) * 1.2;
          ctx.beginPath();
          ctx.arc(c * CELL + CELL / 2, r * CELL + CELL / 2, pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }

    drawPacman();
    ghosts.forEach(drawGhost);

    if (levelUpPause > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, canvas.height / 2 - 30, canvas.width, 60);
      ctx.fillStyle = '#ffe700';
      ctx.font = "16px 'Press Start 2P'";
      ctx.textAlign = 'center';
      ctx.fillText(`LEVEL ${level + 1}!`, canvas.width / 2, canvas.height / 2 + 6);
    }
  }

  function drawPacman() {
    const cx = pacman.x + CELL / 2, cy = pacman.y + CELL / 2;
    pacman.mouth = (pacman.mouth + 0.18) % (Math.PI * 2);
    const openAmt = Math.abs(Math.sin(pacman.mouth)) * 0.28 * Math.PI;
    let baseAngle = 0;
    if (pacman.dir === L) baseAngle = Math.PI;
    else if (pacman.dir === U) baseAngle = -Math.PI / 2;
    else if (pacman.dir === D) baseAngle = Math.PI / 2;

    ctx.fillStyle = '#ffe700';
    ctx.shadowColor = '#ffe700';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, CELL / 2 - 1, baseAngle + openAmt, baseAngle - openAmt + Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawGhost(g) {
    if (g.state === 'house' && g.houseTimer === undefined) {}
    const cx = g.x + CELL / 2, cy = g.y + CELL / 2 + (g.state === 'house' ? Math.sin(Date.now() / 200) * 2 : 0);
    const r = CELL / 2 - 1;

    if (g.state !== 'eaten') {
      let color = g.color;
      if (g.state === 'frightened') {
        color = (frightTimer < 2 && Math.floor(Date.now() / 200) % 2 === 0) ? '#ffffff' : '#2233ff';
      }
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI, 0);
      ctx.lineTo(cx + r, cy + r);
      for (let i = 0; i < 3; i++) {
        const x1 = cx + r - (i * 2 + 1) * (r / 3);
        ctx.lineTo(x1, cy + r - (i % 2 === 0 ? 4 : 0));
      }
      ctx.lineTo(cx - r, cy + r);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // eyes
    const ex = g.dir.x, ey = g.dir.y;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 2, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g.state === 'frightened' && frightTimer >= 2 ? '#ff2e88' : '#1a1a4a';
    ctx.beginPath();
    ctx.arc(cx - 4 + ex * 1.5, cy - 2 + ey * 1.5, 1.6, 0, Math.PI * 2);
    ctx.arc(cx + 4 + ex * 1.5, cy - 2 + ey * 1.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    dt = Math.min(dt, 0.05);
    if (!paused) update(dt);
    draw();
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

  function setDir(x, y) {
    if (!running) return;
    pacman.wantDir = { x, y };
  }

  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!running && !gameOver && ['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)) start();
    if (k === 'arrowup' || k === 'w') setDir(0, -1);
    else if (k === 'arrowdown' || k === 's') setDir(0, 1);
    else if (k === 'arrowleft' || k === 'a') setDir(-1, 0);
    else if (k === 'arrowright' || k === 'd') setDir(1, 0);
    else if (k === 'p') togglePause();
  });


  document.getElementById('startBtn').addEventListener('click', start);
  document.getElementById('restartBtn').addEventListener('click', () => { reset(); start(); });
  document.getElementById('changeModeBtn').addEventListener('click', () => {
    reset();
    overOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
  });
  pauseBtn.addEventListener('click', togglePause);

  buildModeSelect();
  loadHighScore();
  reset();
})();

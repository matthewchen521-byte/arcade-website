(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const nextCanvas = document.getElementById('next');
  const nctx = nextCanvas.getContext('2d');

  const COLS = 10, ROWS = 20, CELL = 30;

  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const linesEl = document.getElementById('lines');
  const levelEl = document.getElementById('level');
  const timeEl = document.getElementById('time');
  const modeLabelEl = document.getElementById('modeLabel');
  const startOverlay = document.getElementById('startOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const overTitle = document.getElementById('overTitle');
  const finalScoreEl = document.getElementById('finalScore');
  const pauseBtn = document.getElementById('pauseBtn');
  const modeSelectEl = document.getElementById('modeSelect');
  const modeDescEl = document.getElementById('modeDesc');

  const MODES = [
    { id: 'marathon', label: 'MARATHON', desc: 'Classic endless play. Speed ramps up every 10 lines.' },
    { id: 'sprint40', label: 'SPRINT 40L', desc: 'Clear 40 lines as fast as you can. The clock is the enemy.' },
    { id: 'invisible', label: 'INVISIBLE', desc: 'Locked blocks fade from view. Play the stack from memory.' },
  ];
  let currentMode = 'marathon';

  const HS_KEY_PREFIX = 'neonarcade_tetris_highscore_';
  function hsKey() { return HS_KEY_PREFIX + currentMode; }
  let highScore = 0;
  function loadHighScore() {
    highScore = parseInt(localStorage.getItem(hsKey()) || '0', 10);
    highScoreEl.textContent = highScore;
  }

  const COLORS = {
    I: '#00f6ff', O: '#ffe700', T: '#b967ff', S: '#39ff14',
    Z: '#ff2e88', J: '#4d7dff', L: '#ff9f1c'
  };

  const SHAPES = {
    I: [[0,1],[1,1],[2,1],[3,1]],
    O: [[1,0],[2,0],[1,1],[2,1]],
    T: [[1,0],[0,1],[1,1],[2,1]],
    S: [[1,0],[2,0],[0,1],[1,1]],
    Z: [[0,0],[1,0],[1,1],[2,1]],
    J: [[0,0],[0,1],[1,1],[2,1]],
    L: [[2,0],[0,1],[1,1],[2,1]]
  };
  const KEYS = Object.keys(SHAPES);

  let board, current, next, score, lines, level, dropInterval, running, paused, gameOver, lastTime, acc, elapsed;

  function sfx(name, arg) { if (window.ArcadeSound) ArcadeSound.sfx[name](arg); }

  function newPiece() {
    const type = KEYS[Math.floor(Math.random() * KEYS.length)];
    const cells = SHAPES[type].map(([x, y]) => ({ x: x + 3, y }));
    return { type, cells, color: COLORS[type] };
  }

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#00f6ff');
      btn.addEventListener('click', () => {
        currentMode = m.id;
        buildModeSelect();
        loadHighScore();
        reset();
      });
      modeSelectEl.appendChild(btn);
    });
    modeDescEl.textContent = MODES.find(m => m.id === currentMode).desc;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
  }

  function reset() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    current = newPiece();
    next = newPiece();
    score = 0; lines = 0; level = 1; elapsed = 0;
    dropInterval = 800;
    running = false; paused = false; gameOver = false;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
    updateStats();
    draw();
    drawNext();
  }

  function updateStats() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
    const mm = Math.floor(elapsed / 60);
    const ss = Math.floor(elapsed % 60).toString().padStart(2, '0');
    timeEl.textContent = `${mm}:${ss}`;
  }

  function collides(cells) {
    return cells.some(({ x, y }) => x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x]));
  }

  function ghostDropOffset() {
    let dy = 0;
    while (!collides(current.cells.map(({ x, y }) => ({ x, y: y + dy + 1 })))) dy++;
    return dy;
  }

  function lockPiece() {
    current.cells.forEach(({ x, y }) => { if (y >= 0) board[y][x] = { color: current.color, t: performance.now() }; });
    clearLines();
    current = next;
    next = newPiece();
    drawNext();
    if (collides(current.cells)) {
      endGame(false);
    }
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y].every(c => c)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        y++;
      }
    }
    if (cleared > 0) {
      const points = [0, 100, 300, 500, 800][cleared] * level;
      score += points;
      lines += cleared;
      const oldLevel = level;
      level = 1 + Math.floor(lines / 10);
      dropInterval = Math.max(90, 800 - (level - 1) * 65);
      updateStats();
      sfx('lineClear', cleared);
      if (level > oldLevel) sfx('levelUp');
      if (currentMode === 'sprint40' && lines >= 40) {
        endGame(true);
      }
    }
  }

  function move(dx, dy) {
    const moved = current.cells.map(c => ({ x: c.x + dx, y: c.y + dy }));
    if (!collides(moved)) {
      current.cells = moved;
      draw();
      return true;
    }
    return false;
  }

  function rotate() {
    if (current.type === 'O') return;
    const pivot = current.cells[1];
    const rotated = current.cells.map(({ x, y }) => {
      const rx = pivot.x - (y - pivot.y);
      const ry = pivot.y + (x - pivot.x);
      return { x: rx, y: ry };
    });
    if (!collides(rotated)) {
      current.cells = rotated;
      draw();
      sfx('rotate');
    }
  }

  function hardDrop() {
    while (move(0, 1)) {}
    lockPiece();
    draw();
    sfx('thud');
  }

  function softDrop() {
    if (!move(0, 1)) {
      lockPiece();
    }
    draw();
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
    if (won && currentMode === 'sprint40') {
      overTitle.textContent = 'SPRINT COMPLETE!';
      const mm = Math.floor(elapsed / 60);
      const ss = Math.floor(elapsed % 60).toString().padStart(2, '0');
      finalScoreEl.textContent = `Time: ${mm}:${ss} — Score: ${score}`;
    } else {
      overTitle.textContent = 'GAME OVER';
      finalScoreEl.textContent = `Score: ${score}`;
    }
    overOverlay.classList.remove('hidden');
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x*CELL,0); ctx.lineTo(x*CELL,canvas.height); ctx.stroke(); }
    for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0,y*CELL); ctx.lineTo(canvas.width,y*CELL); ctx.stroke(); }

    const now = performance.now();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = board[y][x];
        if (!cell) continue;
        if (currentMode === 'invisible' && now - cell.t > 800) {
          drawFadedCell(ctx, x, y);
        } else {
          drawCell(ctx, x, y, cell.color);
        }
      }
    }

    if (current) {
      const dy = ghostDropOffset();
      if (dy > 0) {
        current.cells.forEach(({ x, y }) => { if (y + dy >= 0) drawGhostCell(ctx, x, y + dy, current.color); });
      }
      current.cells.forEach(({ x, y }) => { if (y >= 0) drawCell(ctx, x, y, current.color); });
    }
  }

  function drawCell(c, x, y, color) {
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 6;
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.15)';
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, 4);
  }

  function drawGhostCell(c, x, y, color) {
    c.fillStyle = color;
    c.globalAlpha = 0.14;
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.globalAlpha = 0.55;
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.strokeRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4);
    c.globalAlpha = 1;
  }

  function drawFadedCell(c, x, y) {
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.strokeStyle = 'rgba(255,255,255,0.1)';
    c.strokeRect(x * CELL + 1.5, y * CELL + 1.5, CELL - 3, CELL - 3);
  }

  function drawNext() {
    nctx.fillStyle = '#000';
    nctx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    const cells = SHAPES[next.type];
    const offX = next.type === 'I' ? 0 : 15, offY = 10;
    cells.forEach(([x, y]) => {
      nctx.fillStyle = COLORS[next.type];
      nctx.shadowColor = COLORS[next.type];
      nctx.shadowBlur = 6;
      nctx.fillRect(x * 20 + offX, y * 20 + offY, 18, 18);
      nctx.shadowBlur = 0;
    });
  }

  function loop(time) {
    if (!running) return;
    if (!paused) {
      if (!lastTime) lastTime = time;
      const delta = time - lastTime;
      lastTime = time;
      acc += delta;
      elapsed += delta / 1000;
      if (Math.floor(elapsed * 2) !== Math.floor((elapsed - delta/1000) * 2)) updateStats();
      if (acc > dropInterval) {
        acc = 0;
        softDrop();
      }
      if (currentMode === 'invisible') draw();
    } else {
      lastTime = time;
    }
    requestAnimationFrame(loop);
  }

  function start() {
    startOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    running = true; paused = false;
    pauseBtn.textContent = 'PAUSE';
    lastTime = 0; acc = 0;
    sfx('start');
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    pauseBtn.textContent = paused ? 'RESUME' : 'PAUSE';
    sfx('pause');
  }

  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (!running && !gameOver && ['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) { start(); return; }
    if (!running || paused) { if (k === 'p') togglePause(); return; }
    if (k === 'arrowleft') { if (move(-1, 0)) sfx('move'); }
    else if (k === 'arrowright') { if (move(1, 0)) sfx('move'); }
    else if (k === 'arrowdown') softDrop();
    else if (k === 'arrowup') rotate();
    else if (k === ' ') hardDrop();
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

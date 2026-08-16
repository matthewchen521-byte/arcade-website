(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const CELL = 20;
  const COLS = canvas.width / CELL;
  const ROWS = canvas.height / CELL;

  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const lengthEl = document.getElementById('length');
  const modeLabelEl = document.getElementById('modeLabel');
  const startOverlay = document.getElementById('startOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const finalScoreEl = document.getElementById('finalScore');
  const pauseBtn = document.getElementById('pauseBtn');
  const modeSelectEl = document.getElementById('modeSelect');
  const modeDescEl = document.getElementById('modeDesc');

  const MODES = [
    { id: 'classic', label: 'CLASSIC', desc: 'The original. Hit a wall or yourself and it\'s over.' },
    { id: 'wrap', label: 'NO WALLS', desc: 'Walls are gone — slide off one edge, appear on the other.' },
    { id: 'obstacles', label: 'OBSTACLES', desc: 'Classic rules, plus solid blocks scattered across the board.' },
  ];
  let currentMode = 'classic';

  const OBSTACLE_LAYOUT = [
    { x: 4, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 5 }, { x: 5, y: 5 },
    { x: 14, y: 4 }, { x: 15, y: 4 }, { x: 14, y: 5 }, { x: 15, y: 5 },
    { x: 4, y: 14 }, { x: 5, y: 14 }, { x: 4, y: 15 }, { x: 5, y: 15 },
    { x: 14, y: 14 }, { x: 15, y: 14 }, { x: 14, y: 15 }, { x: 15, y: 15 },
  ];

  const HS_KEY_PREFIX = 'neonarcade_snake_highscore_';
  function hsKey() { return HS_KEY_PREFIX + currentMode; }
  let highScore = 0;

  function loadHighScore() {
    highScore = parseInt(localStorage.getItem(hsKey()) || '0', 10);
    highScoreEl.textContent = highScore;
  }

  let snake, dir, nextDir, food, score, speedMs, running, paused, loopTimer, gameOver, obstacles;

  function sfx(name) { if (window.ArcadeSound) ArcadeSound.sfx[name](); }

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#39ff14');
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
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    speedMs = 130;
    running = false;
    paused = false;
    gameOver = false;
    obstacles = currentMode === 'obstacles' ? OBSTACLE_LAYOUT : [];
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
    placeFood();
    updateStats();
    draw();
  }

  function placeFood() {
    let valid = false;
    while (!valid) {
      food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      valid = !snake.some(s => s.x === food.x && s.y === food.y) &&
              !obstacles.some(o => o.x === food.x && o.y === food.y);
    }
  }

  function updateStats() {
    scoreEl.textContent = score;
    lengthEl.textContent = snake.length;
  }

  function start() {
    startOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    running = true;
    paused = false;
    pauseBtn.textContent = 'PAUSE';
    clearTimeout(loopTimer);
    sfx('start');
    tick();
  }

  function tick() {
    if (!running || paused) return;
    dir = nextDir;
    let head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (currentMode === 'wrap') {
      if (head.x < 0) head.x = COLS - 1;
      if (head.x >= COLS) head.x = 0;
      if (head.y < 0) head.y = ROWS - 1;
      if (head.y >= ROWS) head.y = 0;
    } else if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      return die();
    }

    if (snake.some(s => s.x === head.x && s.y === head.y) || obstacles.some(o => o.x === head.x && o.y === head.y)) {
      return die();
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += 10;
      speedMs = Math.max(60, speedMs - 2);
      placeFood();
      sfx('eat');
    } else {
      snake.pop();
    }

    updateStats();
    draw();
    loopTimer = setTimeout(tick, speedMs);
  }

  function die() {
    running = false;
    gameOver = true;
    sfx('lose');
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(hsKey(), highScore);
      highScoreEl.textContent = highScore;
    }
    finalScoreEl.textContent = `Score: ${score}`;
    overOverlay.classList.remove('hidden');
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(canvas.width, y * CELL); ctx.stroke();
    }

    // obstacles
    if (obstacles.length) {
      ctx.fillStyle = '#b967ff';
      ctx.shadowColor = '#b967ff';
      ctx.shadowBlur = 8;
      obstacles.forEach(o => ctx.fillRect(o.x * CELL + 1, o.y * CELL + 1, CELL - 2, CELL - 2));
      ctx.shadowBlur = 0;
    }

    // food
    ctx.fillStyle = '#ff2e88';
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // snake
    snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? '#39ff14' : `rgba(57,255,20,${Math.max(0.4, 1 - i * 0.03)})`;
      ctx.shadowColor = '#39ff14';
      ctx.shadowBlur = i === 0 ? 10 : 0;
      ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
    });
    ctx.shadowBlur = 0;
  }

  function setDir(x, y) {
    if (!running) return;
    if (dir.x === -x && dir.y === -y) return; // no reverse
    if (dir.x === x && dir.y === y) return;
    nextDir = { x, y };
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    pauseBtn.textContent = paused ? 'RESUME' : 'PAUSE';
    sfx('pause');
    if (!paused) tick();
  }

  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!running && !gameOver && ['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)) {
      start();
    }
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

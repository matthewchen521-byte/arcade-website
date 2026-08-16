(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const livesEl = document.getElementById('lives');
  const livesRowEl = document.getElementById('livesRow');
  const levelEl = document.getElementById('level');
  const levelRowEl = document.getElementById('levelRow');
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

  const MODES = [
    { id: 'classic', label: 'CLASSIC', desc: '3 lives, 3 levels. Clear every brick before you run out.' },
    { id: 'timeattack', label: 'TIME ATTACK', desc: '60 seconds on the clock. Bricks respawn — score as much as you can.' },
    { id: 'multiball', label: 'MULTIBALL', desc: 'Classic rules, but broken bricks sometimes spawn extra balls.' },
  ];
  let currentMode = 'classic';

  function hsKey() { return 'neonarcade_breakout_highscore_' + currentMode; }
  let highScore = 0;
  function loadHighScore() {
    highScore = parseInt(localStorage.getItem(hsKey()) || '0', 10);
    highScoreEl.textContent = highScore;
  }

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#ff2e88');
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
    timeRowEl.style.display = currentMode === 'timeattack' ? 'flex' : 'none';
    livesRowEl.style.display = currentMode === 'timeattack' ? 'none' : 'flex';
    levelRowEl.style.display = currentMode === 'timeattack' ? 'none' : 'flex';
  }

  const ROWS = 5, COLS = 8, BRICK_W = 52, BRICK_H = 18, BRICK_PAD = 6, BRICK_TOP = 50, BRICK_LEFT = (W - (COLS*(BRICK_W+BRICK_PAD)-BRICK_PAD))/2;
  const ROW_COLORS = ['#ff2e88','#ff9f1c','#ffe700','#39ff14','#00f6ff'];
  const TIME_ATTACK_SECONDS = 60;

  const PADDLE_W = 90, PADDLE_H = 14;
  let paddle, balls, bricks, score, lives, level, running, paused, gameOver, keysLeft, keysRight, timeLeft;

  function sfx(name) { if (window.ArcadeSound) ArcadeSound.sfx[name](); }
  function paddleSfx() { if (window.ArcadeSound) ArcadeSound.beep({ freq: 320, duration: 0.06, type: 'square', volume: 0.1 }); }

  function buildBricks() {
    bricks = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        bricks.push({
          x: BRICK_LEFT + c * (BRICK_W + BRICK_PAD),
          y: BRICK_TOP + r * (BRICK_H + BRICK_PAD),
          w: BRICK_W, h: BRICK_H,
          color: ROW_COLORS[r % ROW_COLORS.length],
          alive: true
        });
      }
    }
  }

  function makeBall(vxSign) {
    return {
      x: W / 2, y: H - 60, r: 7,
      vx: (vxSign || (Math.random() > 0.5 ? 1 : -1)) * (3.2 + level * 0.25),
      vy: -(3.6 + level * 0.25)
    };
  }

  function resetBalls() {
    balls = [makeBall()];
  }

  function reset() {
    paddle = { x: W / 2 - PADDLE_W / 2, y: H - 30, w: PADDLE_W, h: PADDLE_H };
    score = 0; level = 1;
    lives = 3;
    timeLeft = TIME_ATTACK_SECONDS;
    running = false; paused = false; gameOver = false;
    keysLeft = false; keysRight = false;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
    buildBricks();
    resetBalls();
    updateStats();
    draw();
  }

  function updateStats() {
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    levelEl.textContent = level;
    if (currentMode === 'timeattack') timeEl.textContent = Math.max(0, Math.ceil(timeLeft));
  }

  function nextLevel() {
    level++;
    buildBricks();
    resetBalls();
    updateStats();
    sfx('levelUp');
  }

  function loseLife() {
    if (currentMode === 'timeattack') {
      resetBalls();
      return;
    }
    lives--;
    updateStats();
    if (lives <= 0) {
      endGame(false);
    } else {
      sfx('thud');
      resetBalls();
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
    overTitle.textContent = currentMode === 'timeattack' ? "TIME'S UP!" : (won ? 'YOU WIN!' : 'GAME OVER');
    finalScoreEl.textContent = `Score: ${score}`;
    overOverlay.classList.remove('hidden');
  }

  function updateBall(ball) {
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx *= -1; sfx('bounce'); }
    if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx *= -1; sfx('bounce'); }
    if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy *= -1; sfx('bounce'); }

    if (ball.y + ball.r > H) return 'lost';

    if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y + ball.r <= paddle.y + paddle.h + 8 &&
        ball.x >= paddle.x && ball.x <= paddle.x + paddle.w) {
      const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const speed = Math.hypot(ball.vx, ball.vy);
      const angle = hitPos * (Math.PI / 3);
      ball.vx = speed * Math.sin(angle);
      ball.vy = -Math.abs(speed * Math.cos(angle));
      ball.y = paddle.y - ball.r;
      paddleSfx();
    }

    for (const b of bricks) {
      if (!b.alive) continue;
      if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w && ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
        b.alive = false;
        score += 10;
        const overlapX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
        const overlapY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
        if (overlapX < overlapY) ball.vx *= -1; else ball.vy *= -1;
        if (currentMode === 'multiball' && balls.length < 6 && Math.random() < 0.15) {
          balls.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: 7, vx: (Math.random() > 0.5 ? 1 : -1) * (3 + level * 0.2), vy: -(3 + level * 0.2) });
        }
        updateStats();
        sfx('hit');
        break;
      }
    }
    return 'ok';
  }

  function update(dt) {
    if (keysLeft) paddle.x -= 7;
    if (keysRight) paddle.x += 7;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

    if (currentMode === 'timeattack') {
      timeLeft -= dt;
      updateStats();
      if (timeLeft <= 0) { timeLeft = 0; endGame(false); return; }
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const result = updateBall(balls[i]);
      if (result === 'lost') balls.splice(i, 1);
    }

    if (balls.length === 0) {
      loseLife();
      return;
    }

    if (bricks.every(b => !b.alive)) {
      if (currentMode === 'timeattack') {
        score += 50;
        buildBricks();
        updateStats();
      } else if (level >= 3) {
        endGame(true);
      } else {
        nextLevel();
      }
    }
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    bricks.forEach(b => {
      if (!b.alive) return;
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.shadowBlur = 0;
    });

    ctx.fillStyle = '#00f6ff';
    ctx.shadowColor = '#00f6ff';
    ctx.shadowBlur = 10;
    ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fff';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 10;
    balls.forEach(ball => {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.shadowBlur = 0;
  }

  let lastTs = 0;
  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    if (!paused) { update(dt); draw(); }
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

  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowleft','arrowright'].includes(k)) e.preventDefault();
    if (!running && !gameOver && ['arrowleft','arrowright'].includes(k)) start();
    if (k === 'arrowleft') keysLeft = true;
    if (k === 'arrowright') keysRight = true;
    if (k === 'p') togglePause();
  });
  document.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft') keysLeft = false;
    if (k === 'arrowright') keysRight = false;
  });

  canvas.addEventListener('mousemove', e => {
    if (!running) return;
    const rect = canvas.getBoundingClientRect();
    const scale = W / rect.width;
    const x = (e.clientX - rect.left) * scale;
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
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

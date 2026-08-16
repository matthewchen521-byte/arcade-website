(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  const score1El = document.getElementById('score1');
  const score2El = document.getElementById('score2');
  const p2Label = document.getElementById('p2Label');
  const modeLabelEl = document.getElementById('modeLabel');
  const startOverlay = document.getElementById('startOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const overTitle = document.getElementById('overTitle');
  const finalScoreEl = document.getElementById('finalScore');
  const pauseBtn = document.getElementById('pauseBtn');
  const modeSelectEl = document.getElementById('modeSelect');
  const modeDescEl = document.getElementById('modeDesc');

  const MODES = [
    { id: 'classic', label: 'CLASSIC', desc: 'First to 5. Ball speeds up gently with every rally.' },
    { id: 'speedsurge', label: 'SPEED SURGE', desc: 'Every paddle hit cranks the ball\'s speed up hard. Chaos fast.' },
    { id: 'nowalls', label: 'NO WALLS', desc: 'Top and bottom edges wrap instead of bouncing.' },
  ];
  let currentMode = 'classic';

  function buildModeSelect() {
    modeSelectEl.innerHTML = '';
    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'mode-btn' + (m.id === currentMode ? ' active' : '');
      btn.textContent = m.label;
      btn.style.setProperty('--c', '#b967ff');
      btn.addEventListener('click', () => {
        currentMode = m.id;
        buildModeSelect();
        reset();
      });
      modeSelectEl.appendChild(btn);
    });
    modeDescEl.textContent = MODES.find(m => m.id === currentMode).desc;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
  }

  const PADDLE_W = 12, PADDLE_H = 80, WIN_SCORE = 5;
  let p1, p2, ball, score1, score2, running, paused, gameOver, twoPlayer;
  let keys = {};

  function sfx(name) { if (window.ArcadeSound) ArcadeSound.sfx[name](); }
  function paddleSfx() { if (window.ArcadeSound) ArcadeSound.beep({ freq: 300, duration: 0.055, type: 'square', volume: 0.1 }); }

  function speedMultiplier() { return currentMode === 'speedsurge' ? 1.22 : 1.05; }

  function resetBall(dir) {
    const speed = currentMode === 'speedsurge' ? 6 : 5;
    const angle = (Math.random() * 0.6 - 0.3);
    ball = {
      x: W / 2, y: H / 2, r: 8,
      vx: dir * speed * Math.cos(angle),
      vy: speed * Math.sin(angle)
    };
  }

  function reset() {
    p1 = { x: 20, y: H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
    p2 = { x: W - 20 - PADDLE_W, y: H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
    score1 = 0; score2 = 0;
    running = false; paused = false; gameOver = false;
    modeLabelEl.textContent = MODES.find(m => m.id === currentMode).label;
    resetBall(Math.random() > 0.5 ? 1 : -1);
    updateStats();
    draw();
  }

  function updateStats() {
    score1El.textContent = score1;
    score2El.textContent = score2;
  }

  function endGame() {
    running = false;
    gameOver = true;
    sfx('win');
    const winner = score1 > score2 ? 'PLAYER 1' : (twoPlayer ? 'PLAYER 2' : 'CPU');
    overTitle.textContent = `${winner} WINS!`;
    finalScoreEl.textContent = `${score1} : ${score2}`;
    overOverlay.classList.remove('hidden');
  }

  function update() {
    const speed = 6.5;
    if (keys['w']) p1.y -= speed;
    if (keys['s']) p1.y += speed;
    p1.y = Math.max(0, Math.min(H - p1.h, p1.y));

    if (twoPlayer) {
      if (keys['arrowup']) p2.y -= speed;
      if (keys['arrowdown']) p2.y += speed;
      p2.y = Math.max(0, Math.min(H - p2.h, p2.y));
    } else {
      const cpuSpeed = 4.6;
      if (p2.y + p2.h / 2 < ball.y - 6) p2.y += cpuSpeed;
      else if (p2.y + p2.h / 2 > ball.y + 6) p2.y -= cpuSpeed;
      p2.y = Math.max(0, Math.min(H - p2.h, p2.y));
    }

    ball.x += ball.vx;
    ball.y += ball.vy;

    if (currentMode === 'nowalls') {
      if (ball.y < -ball.r) ball.y = H + ball.r;
      if (ball.y > H + ball.r) ball.y = -ball.r;
    } else {
      if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy *= -1; sfx('bounce'); }
      if (ball.y + ball.r > H) { ball.y = H - ball.r; ball.vy *= -1; sfx('bounce'); }
    }

    const mult = speedMultiplier();
    if (ball.vx < 0 && ball.x - ball.r <= p1.x + p1.w && ball.x - ball.r >= p1.x && ball.y >= p1.y && ball.y <= p1.y + p1.h) {
      const hit = (ball.y - (p1.y + p1.h / 2)) / (p1.h / 2);
      const spd = Math.hypot(ball.vx, ball.vy) * mult;
      ball.vx = Math.abs(spd * Math.cos(hit * 0.6));
      ball.vy = spd * Math.sin(hit * 0.9);
      ball.x = p1.x + p1.w + ball.r;
      paddleSfx();
    }
    if (ball.vx > 0 && ball.x + ball.r >= p2.x && ball.x + ball.r <= p2.x + p2.w && ball.y >= p2.y && ball.y <= p2.y + p2.h) {
      const hit = (ball.y - (p2.y + p2.h / 2)) / (p2.h / 2);
      const spd = Math.hypot(ball.vx, ball.vy) * mult;
      ball.vx = -Math.abs(spd * Math.cos(hit * 0.6));
      ball.vy = spd * Math.sin(hit * 0.9);
      ball.x = p2.x - ball.r;
      paddleSfx();
    }

    if (ball.x < -20) { score2++; updateStats(); sfx('score'); if (score2 >= WIN_SCORE) return endGame(); resetBall(1); }
    if (ball.x > W + 20) { score1++; updateStats(); sfx('score'); if (score1 >= WIN_SCORE) return endGame(); resetBall(-1); }
  }

  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#b967ff';
    ctx.shadowColor = '#b967ff';
    ctx.shadowBlur = 10;
    ctx.fillRect(p1.x, p1.y, p1.w, p1.h);

    ctx.fillStyle = '#00f6ff';
    ctx.shadowColor = '#00f6ff';
    ctx.fillRect(p2.x, p2.y, p2.w, p2.h);

    ctx.fillStyle = '#fff';
    ctx.shadowColor = '#fff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function loop() {
    if (!running) return;
    if (!paused) { update(); draw(); }
    requestAnimationFrame(loop);
  }

  function start(two) {
    twoPlayer = two;
    p2Label.textContent = two ? 'PLAYER 2' : 'CPU';
    startOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    running = true; paused = false;
    pauseBtn.textContent = 'PAUSE';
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
    if (['arrowup','arrowdown'].includes(k)) e.preventDefault();
    keys[k] = true;
    if (k === 'p') togglePause();
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });


  document.getElementById('start1Btn').addEventListener('click', () => start(false));
  document.getElementById('start2Btn').addEventListener('click', () => start(true));
  document.getElementById('restartBtn').addEventListener('click', () => { reset(); start(twoPlayer); });
  document.getElementById('changeModeBtn').addEventListener('click', () => {
    reset();
    overOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
  });
  pauseBtn.addEventListener('click', togglePause);

  buildModeSelect();
  reset();
})();

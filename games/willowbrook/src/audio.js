let ctx = null;
function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

function tone(freq, duration, type = 'square', gain = 0.06, delay = 0) {
  try {
    const c = getCtx();
    if (c.state === 'suspended') c.resume();
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g); g.connect(c.destination);
    const t0 = c.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch (e) { /* audio not available */ }
}

export const sfx = {
  swing: () => tone(220, 0.08, 'square', 0.05),
  bowShot: () => { tone(520, 0.05, 'triangle', 0.05); tone(180, 0.09, 'sine', 0.04, 0.03); },
  hit: () => tone(140, 0.12, 'sawtooth', 0.07),
  playerHurt: () => tone(90, 0.18, 'sawtooth', 0.08),
  pickup: () => { tone(660, 0.08, 'sine', 0.05); tone(880, 0.09, 'sine', 0.05, 0.06); },
  gold: () => { tone(880, 0.06, 'sine', 0.05); tone(1200, 0.08, 'sine', 0.05, 0.05); },
  levelUp: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.07, i * 0.09)); },
  quest: () => { tone(440, 0.1, 'triangle', 0.06); tone(660, 0.14, 'triangle', 0.06, 0.08); },
  enemyDeath: () => tone(160, 0.2, 'sawtooth', 0.07),
  portal: () => { tone(300, 0.12, 'sine', 0.05); tone(500, 0.14, 'sine', 0.05, 0.08); },
  bossRoar: () => { tone(80, 0.4, 'sawtooth', 0.09); tone(60, 0.5, 'sawtooth', 0.08, 0.1); },
  death: () => { [400, 320, 240, 160].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.07, i * 0.12)); },
};

export function unlockAudio() {
  try { getCtx(); } catch (e) { /* ignore */ }
}

// Shared retro sound engine for Neon Arcade — synthesized via Web Audio API, no audio files needed.
window.ArcadeSound = (() => {
  let ctx = null;
  let muted = localStorage.getItem('neonarcade_muted') === '1';

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function beep({ freq = 440, duration = 0.1, type = 'square', volume = 0.15, sweep = null, delay = 0 } = {}) {
    if (muted) return;
    try {
      const c = getCtx();
      if (!c) return;
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (sweep) osc.frequency.exponentialRampToValueAtTime(Math.max(1, sweep), t0 + duration);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (e) { /* audio not available, fail silently */ }
  }

  function noiseBurst({ duration = 0.15, volume = 0.18, delay = 0, filterFreq = null } = {}) {
    if (muted) return;
    try {
      const c = getCtx();
      if (!c) return;
      const t0 = c.currentTime + delay;
      const size = Math.max(1, Math.floor(c.sampleRate * duration));
      const buffer = c.createBuffer(1, size, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
      const src = c.createBufferSource();
      src.buffer = buffer;
      const gain = c.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      let node = src;
      if (filterFreq) {
        const filt = c.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = filterFreq;
        node.connect(filt);
        node = filt;
      }
      node.connect(gain).connect(c.destination);
      src.start(t0);
    } catch (e) { /* fail silently */ }
  }

  function sequence(notes) { notes.forEach(n => beep(n)); }

  function setMuted(v) { muted = v; localStorage.setItem('neonarcade_muted', v ? '1' : '0'); }
  function isMuted() { return muted; }
  function toggleMuted() { setMuted(!muted); return muted; }

  // ---- shared preset library, reused across games ----
  const sfx = {
    move:     () => beep({ freq: 180, duration: 0.045, type: 'square', volume: 0.06 }),
    rotate:   () => beep({ freq: 340, duration: 0.06, type: 'square', volume: 0.09, sweep: 460 }),
    select:   () => beep({ freq: 500, duration: 0.05, type: 'square', volume: 0.08 }),
    eat:      () => beep({ freq: 520, duration: 0.08, type: 'square', volume: 0.14, sweep: 880 }),
    powerup:  () => sequence([
                 { freq: 260, duration: 0.08, type: 'square', volume: 0.14 },
                 { freq: 390, duration: 0.08, type: 'square', volume: 0.14, delay: 0.07 },
                 { freq: 520, duration: 0.12, type: 'square', volume: 0.14, delay: 0.14 },
               ]),
    hit:      () => noiseBurst({ duration: 0.12, volume: 0.16, filterFreq: 1400 }),
    block:    () => { beep({ freq: 900, duration: 0.05, type: 'triangle', volume: 0.12 }); noiseBurst({ duration: 0.06, volume: 0.08, filterFreq: 2200 }); },
    bounce:   () => beep({ freq: 240, duration: 0.05, type: 'square', volume: 0.09 }),
    thud:     () => noiseBurst({ duration: 0.18, volume: 0.16, filterFreq: 220 }),
    score:    () => beep({ freq: 660, duration: 0.1, type: 'square', volume: 0.13, sweep: 990 }),
    lineClear: (n) => {
                 const notes = [523, 587, 659, 784];
                 for (let i = 0; i <= Math.min(n - 1, 3); i++) {
                   beep({ freq: notes[i], duration: 0.1, type: 'square', volume: 0.15, delay: i * 0.06 });
                 }
               },
    levelUp:  () => sequence([
                 { freq: 392, duration: 0.09, type: 'square', volume: 0.14 },
                 { freq: 523, duration: 0.09, type: 'square', volume: 0.14, delay: 0.09 },
                 { freq: 659, duration: 0.16, type: 'square', volume: 0.14, delay: 0.18 },
               ]),
    win:      () => sequence([
                 { freq: 523, duration: 0.1, type: 'square', volume: 0.15 },
                 { freq: 659, duration: 0.1, type: 'square', volume: 0.15, delay: 0.1 },
                 { freq: 784, duration: 0.1, type: 'square', volume: 0.15, delay: 0.2 },
                 { freq: 1046, duration: 0.22, type: 'square', volume: 0.15, delay: 0.3 },
               ]),
    lose:     () => sequence([
                 { freq: 330, duration: 0.14, type: 'sawtooth', volume: 0.12 },
                 { freq: 260, duration: 0.14, type: 'sawtooth', volume: 0.12, delay: 0.13 },
                 { freq: 180, duration: 0.28, type: 'sawtooth', volume: 0.12, delay: 0.26 },
               ]),
    swing:    () => noiseBurst({ duration: 0.09, volume: 0.1, filterFreq: 2600 }),
    clash:    () => { beep({ freq: 1200, duration: 0.06, type: 'triangle', volume: 0.14 }); noiseBurst({ duration: 0.1, volume: 0.14, filterFreq: 1800 }); },
    shatter:  () => { noiseBurst({ duration: 0.3, volume: 0.18, filterFreq: 3200 }); beep({ freq: 200, duration: 0.25, type: 'sawtooth', volume: 0.1, sweep: 60 }); },
    special:  () => sequence([
                 { freq: 300, duration: 0.06, type: 'sawtooth', volume: 0.1 },
                 { freq: 500, duration: 0.06, type: 'sawtooth', volume: 0.1, delay: 0.05 },
                 { freq: 800, duration: 0.1, type: 'sawtooth', volume: 0.12, delay: 0.1 },
               ]),
    pause:    () => beep({ freq: 440, duration: 0.05, type: 'sine', volume: 0.08 }),
    start:    () => beep({ freq: 440, duration: 0.08, type: 'square', volume: 0.1, sweep: 660 }),
  };

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('muteBtn');
    if (btn) {
      btn.textContent = muted ? '🔇' : '🔊';
      btn.addEventListener('click', () => {
        const m = toggleMuted();
        btn.textContent = m ? '🔇' : '🔊';
      });
    }
  });

  return { beep, noiseBurst, sequence, setMuted, isMuted, toggleMuted, getCtx, sfx };
})();

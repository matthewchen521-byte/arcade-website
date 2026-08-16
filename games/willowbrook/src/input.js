import { KEYS } from './constants.js';

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // keys pressed this frame (cleared after read)
    window.addEventListener('keydown', (e) => {
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); });
  }

  isDown(codes) { return codes.some((c) => this.down.has(c)); }
  wasPressed(codes) {
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }

  vector() {
    let x = 0, y = 0;
    if (this.isDown(KEYS.LEFT)) x -= 1;
    if (this.isDown(KEYS.RIGHT)) x += 1;
    if (this.isDown(KEYS.UP)) y -= 1;
    if (this.isDown(KEYS.DOWN)) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  endFrame() { this.pressed.clear(); }
}

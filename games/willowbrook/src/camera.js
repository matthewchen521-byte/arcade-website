import { TILE_SIZE } from './constants.js';

export class Camera {
  constructor(viewW, viewH) {
    this.viewW = viewW;
    this.viewH = viewH;
    this.x = 0;
    this.y = 0;
  }

  follow(target, zone) {
    const worldW = zone.width * TILE_SIZE;
    const worldH = zone.height * TILE_SIZE;
    let cx = target.x - this.viewW / 2;
    let cy = target.y - this.viewH / 2;
    cx = Math.max(0, Math.min(cx, Math.max(0, worldW - this.viewW)));
    cy = Math.max(0, Math.min(cy, Math.max(0, worldH - this.viewH)));
    this.x = cx;
    this.y = cy;
  }
}

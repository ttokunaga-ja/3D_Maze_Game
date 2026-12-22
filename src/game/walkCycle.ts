import { MOVE_SPEED } from './config';

const STRIDE = 6;

/** 歩いた距離から、一歩ごとの揺れ（-1〜1）と着地の瞬間を求める。 */
export class WalkCycle {
  x = 0;
  y = 0;
  landed = false;
  private stride = 0;
  private side = 1;
  private strength = 0;

  update(dt: number, distance: number) {
    this.landed = false;
    if (dt <= 0) return;
    this.stride += distance / STRIDE;
    if (this.stride >= 1) {
      this.stride %= 1;
      this.side = -this.side;
      this.landed = true;
    }
    const target = Math.min(1, distance / dt / MOVE_SPEED);
    this.strength += (target - this.strength) * (1 - Math.exp(-8 * dt));
    this.x = this.strength * this.side * Math.cos(this.stride * Math.PI);
    this.y = this.strength * Math.sin(this.stride * Math.PI);
  }
}

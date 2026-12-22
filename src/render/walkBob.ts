import { MOVE_SPEED } from '../game/config';

const STRIDE = 6;
const HEIGHT = 0.24;
const SWAY = 0.12;

/** 歩いた距離から、一歩ごとの視点の揺れを求める。 */
export class WalkBob {
  x = 0;
  y = 0;
  private phase = 0;
  private strength = 0;

  update(dt: number, distance: number) {
    if (dt <= 0) return;
    this.phase = (this.phase + (distance * Math.PI) / STRIDE) % (2 * Math.PI);
    const target = Math.min(1, distance / dt / MOVE_SPEED);
    this.strength += (target - this.strength) * (1 - Math.exp(-8 * dt));
    // |sin| の折り返しが着地になる。
    this.y = this.strength * HEIGHT * (Math.abs(Math.sin(this.phase)) - 0.6);
    this.x = this.strength * SWAY * Math.cos(this.phase);
  }
}

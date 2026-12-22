type Mode = 'idle' | 'pending' | 'look' | 'mine';

const SLOW_GAIN = 0.005;
const FAST_GAIN = 0.011;
const SLOW_SPEED = 0.2;
const FAST_SPEED = 1.4;
const PITCH_RATIO = 0.7;

export class TouchGesture {
  x = 0;
  y = 0;
  private startX = 0;
  private startY = 0;
  private since = 0;
  private movedAt = 0;
  private speed = 0;
  private yaw = 0;
  private pitch = 0;
  private mode: Mode = 'idle';

  start(x: number, y: number, now: number) {
    this.x = this.startX = x;
    this.y = this.startY = y;
    this.since = this.movedAt = now;
    this.speed = 0;
    this.mode = 'pending';
  }

  update(now: number) {
    if (this.mode === 'pending' && now - this.since >= 250) this.mode = 'mine';
    return this.mode;
  }

  move(x: number, y: number, now: number) {
    this.update(now);
    if (this.mode === 'pending' && (x - this.startX) ** 2 + (y - this.startY) ** 2 > 100)
      this.mode = 'look';
    if (this.mode === 'pending' || this.mode === 'look') this.look(x - this.x, y - this.y, now);
    this.x = x;
    this.y = y;
    return this.mode;
  }

  private look(dx: number, dy: number, now: number) {
    const speed = Math.hypot(dx, dy) / Math.max(1, now - this.movedAt);
    this.movedAt = now;
    this.speed += (speed - this.speed) / 2;
    const fast = Math.min(1, Math.max(0, (this.speed - SLOW_SPEED) / (FAST_SPEED - SLOW_SPEED)));
    const gain = SLOW_GAIN + (FAST_GAIN - SLOW_GAIN) * fast;
    this.yaw -= dx * gain;
    this.pitch -= dy * gain * PITCH_RATIO;
  }

  /** 前回から溜まった視点の回転量を取り出す。 */
  takeLook() {
    const { yaw, pitch } = this;
    this.yaw = this.pitch = 0;
    return { yaw, pitch };
  }

  clear() {
    this.mode = 'idle';
    this.yaw = this.pitch = 0;
  }
}

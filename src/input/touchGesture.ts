type Mode = 'idle' | 'pending' | 'look' | 'mine';

const YAW_PER_PIXEL = 0.008;
const PITCH_PER_PIXEL = 0.0056;

export class TouchGesture {
  x = 0;
  y = 0;
  private startX = 0;
  private startY = 0;
  private since = 0;
  private yaw = 0;
  private pitch = 0;
  private mode: Mode = 'idle';

  start(x: number, y: number, now: number) {
    this.x = this.startX = x;
    this.y = this.startY = y;
    this.since = now;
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
    if (this.mode === 'pending' || this.mode === 'look') {
      this.yaw -= (x - this.x) * YAW_PER_PIXEL;
      this.pitch -= (y - this.y) * PITCH_PER_PIXEL;
    }
    this.x = x;
    this.y = y;
    return this.mode;
  }

  /** 前回から溜まった視点の回転量を取り出す。 */
  takeLook() {
    const { yaw, pitch } = this;
    this.yaw = this.pitch = 0;
    return { yaw, pitch };
  }

  isTap(x: number, y: number, now: number) {
    return this.update(now) === 'pending' && (x - this.startX) ** 2 + (y - this.startY) ** 2 <= 100;
  }

  clear() {
    this.mode = 'idle';
    this.yaw = this.pitch = 0;
  }
}

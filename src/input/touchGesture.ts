type Mode = 'idle' | 'pending' | 'look' | 'mine';

export class TouchGesture {
  x = 0;
  y = 0;
  private startX = 0;
  private startY = 0;
  private since = 0;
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
    this.x = x;
    this.y = y;
    return this.mode;
  }

  clear() {
    this.mode = 'idle';
  }
}

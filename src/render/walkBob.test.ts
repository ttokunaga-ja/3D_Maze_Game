import { expect, test } from 'vitest';
import { WalkBob } from './walkBob';

test('歩いた距離で揺れ、壁に当たるか止まると静まる', () => {
  for (const fps of [30, 60, 120]) {
    const bob = new WalkBob();
    let lows = 0;
    let falling = false;
    let previous = 0;
    for (let i = 0; i < fps * 3; i++) {
      bob.update(1 / fps, 16 / fps);
      expect(Math.abs(bob.y)).toBeLessThan(0.3);
      if (bob.y < previous) falling = true;
      else if (falling && bob.y > previous) {
        lows++;
        falling = false;
      }
      previous = bob.y;
    }
    // 48 ブロックを 6 ブロックの歩幅で進む
    expect(lows).toBeGreaterThanOrEqual(7);
    expect(lows).toBeLessThanOrEqual(9);
    for (let i = 0; i < fps; i++) bob.update(1 / fps, 0);
    expect(Math.abs(bob.x) + Math.abs(bob.y)).toBeLessThan(0.01);
  }
});

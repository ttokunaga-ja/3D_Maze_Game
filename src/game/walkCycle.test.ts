import { expect, test } from 'vitest';
import { WalkCycle } from './walkCycle';

test('歩幅ごとに 1 回着地し、止まると揺れも着地もなくなる', () => {
  for (const fps of [30, 60, 120]) {
    const walk = new WalkCycle();
    let steps = 0;
    for (let i = 0; i < fps * 3; i++) {
      walk.update(1 / fps, 16 / fps);
      expect(Math.abs(walk.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(walk.y)).toBeLessThanOrEqual(1);
      if (walk.landed) steps++;
    }
    // 48 ブロックを 6 ブロックの歩幅で進む
    expect(steps).toBeGreaterThanOrEqual(7);
    expect(steps).toBeLessThanOrEqual(8);
    for (let i = 0; i < fps; i++) {
      walk.update(1 / fps, 0);
      expect(walk.landed).toBe(false);
    }
    expect(Math.abs(walk.x) + Math.abs(walk.y)).toBeLessThan(0.01);
  }
});

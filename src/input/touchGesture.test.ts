import { expect, test } from 'vitest';
import { TouchGesture } from './touchGesture';

test('long press mines at the moving point, but early drags only look', () => {
  const gesture = new TouchGesture();
  gesture.start(50, 50, 100);
  expect(gesture.update(349)).toBe('pending');
  expect(gesture.update(350)).toBe('mine');
  expect(gesture.move(80, 100, 351)).toBe('mine');
  expect(gesture.x).toBe(80);
  gesture.clear();
  expect(gesture.update(600)).toBe('idle');
  gesture.start(0, 0, 700);
  expect(gesture.move(11, 0, 750)).toBe('look');
  expect(gesture.update(1000)).toBe('look');
});

test('視点は触れた直後から動き、速くなぞるほど大きく回る', () => {
  const swipe = (stepMs: number) => {
    const gesture = new TouchGesture();
    gesture.start(0, 0, 0);
    gesture.move(4, 0, stepMs);
    expect(gesture.takeLook().yaw).toBeLessThan(0);
    for (let i = 2; i <= 50; i++) gesture.move(i * 4, 0, i * stepMs);
    return -gesture.takeLook().yaw;
  };
  const slow = swipe(40);
  const fast = swipe(3);
  expect(fast).toBeGreaterThan(slow * 1.7);
  expect(fast).toBeGreaterThan((100 * Math.PI) / 180);
});

test('採掘中の移動では視点が動かない', () => {
  const gesture = new TouchGesture();
  gesture.start(0, 0, 0);
  gesture.update(250);
  gesture.move(60, 60, 260);
  expect(gesture.takeLook()).toEqual({ yaw: 0, pitch: 0 });
});

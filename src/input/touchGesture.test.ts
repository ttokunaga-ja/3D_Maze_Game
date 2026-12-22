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

test('視点は触れた直後から動き、回る量は速さによらず距離で決まる', () => {
  const swipe = (stepMs: number) => {
    const gesture = new TouchGesture();
    gesture.start(0, 0, 0);
    gesture.move(4, 0, stepMs);
    let { yaw } = gesture.takeLook();
    expect(yaw).toBeLessThan(0);
    for (let i = 2; i <= 100; i++) gesture.move(i * 4, 0, i * stepMs);
    yaw += gesture.takeLook().yaw;
    return -yaw;
  };
  expect(swipe(40)).toBeCloseTo(swipe(3));
  // スマホの画面幅ほどなぞると、後ろを向ける。
  expect(swipe(10)).toBeGreaterThan(Math.PI);
});

test('採掘中の移動では視点が動かない', () => {
  const gesture = new TouchGesture();
  gesture.start(0, 0, 0);
  gesture.update(250);
  gesture.move(60, 60, 260);
  expect(gesture.takeLook()).toEqual({ yaw: 0, pitch: 0 });
});

test('attack taps end before 250 ms and never leave a radius of 10 px', () => {
  const gesture = new TouchGesture();
  gesture.start(0, 0, 0);
  expect(gesture.isTap(6, 8, 249)).toBe(true);
  expect(gesture.isTap(0, 0, 250)).toBe(false);
  gesture.start(0, 0, 300);
  gesture.move(11, 0, 320);
  expect(gesture.isTap(0, 0, 340)).toBe(false);
});

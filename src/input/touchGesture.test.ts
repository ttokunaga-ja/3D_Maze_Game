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

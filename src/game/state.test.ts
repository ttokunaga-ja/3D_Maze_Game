import { expect, test } from 'vitest';
import { GameState } from './state';

test('countdown pauses and distinguishes winning from losing', () => {
  const goal = { x: 10, z: 10, w: 5, d: 5 };
  const state = new GameState();
  state.update(1, 0, 0, goal);
  expect(state.remainingTime).toBe(360);
  state.status = 'playing';
  state.update(1, 0, 0, goal);
  expect(state.remainingTime).toBeCloseTo(359.9);
  state.update(0, 10, 10, goal);
  expect(state.status).toBe('won');
  const timed = new GameState();
  timed.status = 'playing';
  timed.remainingTime = 0.05;
  timed.update(0.1, 0, 0, goal);
  expect(timed.status).toBe('lost');
});

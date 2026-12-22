import { expect, test } from 'vitest';
import { GameState } from './state';

const goal = { x: 10, z: 10, w: 5, d: 5 };

test('遊んでいる間だけ時間を計り、ゴールで止める', () => {
  const state = new GameState();
  state.update(0.1, 0, 0, goal);
  expect(state.elapsed).toBe(0);
  state.status = 'playing';
  state.update(0.1, 0, 0, goal);
  state.pause();
  expect(state.status).toBe('paused');
  state.update(0.1, 0, 0, goal);
  expect(state.elapsed).toBeCloseTo(0.1);
  state.status = 'playing';
  state.update(0.1, 10, 10, goal);
  expect(state.status).toBe('won');
  expect(state.elapsed).toBeCloseTo(0.2);
  // ゴール後に歩き回る間は、時間も勝敗も動かない。
  state.status = 'playing';
  state.update(0.1, 10, 10, goal);
  expect(state.status).toBe('playing');
  expect(state.elapsed).toBeCloseTo(0.2);
  state.pause();
  expect(state.status).toBe('won');
});

test('負けるのは HP がなくなったときだけ', () => {
  const state = new GameState();
  state.status = 'playing';
  for (let i = 0; i < 20000; i++) state.update(0.1, 0, 0, goal);
  expect(state.status).toBe('playing');
  state.hp = 0;
  state.update(0.1, 0, 0, goal);
  expect(state.status).toBe('lost');
});

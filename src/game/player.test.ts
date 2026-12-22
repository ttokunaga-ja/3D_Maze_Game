import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { Player, collides } from './player';
import { random } from './random';

test('slides along a wall and stays clear during variable-step walks', () => {
  const world = new BlockWorld();
  for (let z = 1; z < 639; z++) for (let y = 0; y < 6; y++) world.set(20, y, z, Block.Rock);
  const player = new Player(world, 18, 40);
  player.update(0.1, { strafe: 1, forward: 1, yaw: 0, pitch: 0 });
  expect(player.z).toBeLessThan(40);
  expect(player.x).toBeLessThanOrEqual(18.25);
  const rng = random(29);
  for (let i = 0; i < 10000; i++) {
    player.update(1 / 144 + rng() * (0.1 - 1 / 144), {
      strafe: rng() * 2 - 1,
      forward: rng() * 2 - 1,
      yaw: rng() - 0.5,
      pitch: rng() - 0.5,
    });
    expect(collides(world, player.x, player.z)).toBe(false);
  }
});

test('travel distance respects analog magnitude and is independent of dt', () => {
  const world = new BlockWorld();
  for (const steps of [10, 60, 144]) {
    const player = new Player(world, 50, 50);
    for (let i = 0; i < steps; i++)
      player.update(1 / steps, { strafe: 0.3, forward: 0.4, yaw: 0, pitch: 0 });
    expect(Math.hypot(player.x - 50, player.z - 50)).toBeCloseTo(8);
  }
});

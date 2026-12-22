import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { Enemies } from './enemies';
import { Exploration } from './exploration';

test('a wall blocks attacks and exploration until opened', () => {
  const world = new BlockWorld();
  const enemies = new Enemies(world, [{ x: 17, z: 10.5 }]);
  const goal = { x: 16, z: 8, w: 4, d: 4 };
  const map = new Exploration();
  for (let z = 0; z < 640; z++) world.set(13, 5, z, Block.Rock);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(false);
  map.scan(world, 10, 10.5, goal);
  expect(map.goalSeen).toBe(false);
  world.set(13, 5, 10, Block.Air);
  map.scan(world, 10, 10.5, goal);
  expect(map.goalSeen).toBe(true);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(true);
  expect(enemies.units[0].hp).toBe(70);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(true);
  expect(enemies.units[0].hp).toBe(70);
});

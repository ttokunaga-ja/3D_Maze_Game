import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { raycast } from './raycast';

test('reports the entered face and includes exactly eight blocks of reach', () => {
  const world = new BlockWorld();
  world.set(18, 5, 10, Block.Dirt);
  expect(raycast(world, 10, 5.2, 10.5, 3, 0, 0)).toEqual({
    x: 18,
    y: 5,
    z: 10,
    nx: -1,
    ny: 0,
    nz: 0,
  });
  expect(raycast(world, 9.99, 5.2, 10.5, 3, 0, 0)).toBeNull();
  expect(raycast(world, 10, 5.2, 10.5, 0, -1, 0)).toBeNull();
  expect(raycast(world, 10, 5.2, 10.5, 0, 1, 0)).toBeNull();
});

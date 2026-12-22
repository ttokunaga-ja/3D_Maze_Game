import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { Enemies } from './enemies';
import { Exploration } from './exploration';

test('a wall blocks attacks and exploration until opened', () => {
  const world = new BlockWorld();
  const enemies = new Enemies(world, [{ x: 17, z: 10.5 }]);
  const map = new Exploration();
  for (let z = 0; z < 640; z++) world.set(13, 5, z, Block.Rock);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(false);
  map.scan(world, 10, 10.5);
  expect(map.cells[2 * 160 + 4]).toBe(0);
  world.set(13, 5, 10, Block.Air);
  map.scan(world, 10, 10.5);
  expect(map.cells[2 * 160 + 4]).toBe(1);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(true);
  expect(enemies.units[0].hp).toBe(70);
  expect(enemies.attack(10, 10.5, 1, 0, 0)).toBe(true);
  expect(enemies.units[0].hp).toBe(70);
});

test('通路に面した壁は、厚みを持って壁として記録する', () => {
  const world = new BlockWorld();
  for (let z = 0; z < 640; z++) for (let x = 14; x < 40; x++) world.set(x, 5, z, Block.Rock);
  const map = new Exploration();
  map.scan(world, 10, 10.5);
  const row = 2 * 160;
  expect([...map.cells.slice(row + 2, row + 7)]).toEqual([1, 1, 2, 2, 0]);
});

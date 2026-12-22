import { expect, test } from 'vitest';
import { Block } from './blocks';
import { EYE_HEIGHT, MAP_SIZE } from './config';
import { generateMaze } from './maze';
import { collides } from './player';
import { raycast } from './raycast';
import { GameState } from './state';

test('items are spaced, standable, outside the start room, and spread across the map', () => {
  for (const seed of [0, 12, 216]) {
    const { world, start, rooms } = generateMaze(seed);
    const room = rooms.find(
      ({ x, z, w, d }) => start.x >= x && start.x < x + w && start.z >= z && start.z < z + d,
    )!;
    const counts = [0, 0, 0, 0, 0];
    const quadrants = [0, 0, 0, 0];
    const placed: { x: number; z: number }[] = [];
    for (let i = 0; i < world.data.length; i++) {
      const id = world.data[i];
      if (id < Block.PickStone) continue;
      const x = i % MAP_SIZE;
      const z = Math.floor(i / MAP_SIZE) % MAP_SIZE;
      const y = Math.floor(i / MAP_SIZE ** 2);
      counts[id - Block.PickStone]++;
      quadrants[Number(x >= MAP_SIZE / 2) + 2 * Number(z >= MAP_SIZE / 2)]++;
      expect(y >= 1 && y <= 4).toBe(true);
      expect(x < room.x - 1 || x > room.x + room.w || z < room.z - 1 || z > room.z + room.d).toBe(
        true,
      );
      expect(placed.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 >= 144)).toBe(true);
      placed.push({ x, z });
      expect(
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => {
          const px = x + 0.5 + dx * 3;
          const pz = z + 0.5 + dz * 3;
          if (collides(world, px, pz)) return false;
          const hit = raycast(world, px, EYE_HEIGHT, pz, -3 * dx, y + 0.2 - EYE_HEIGHT, -3 * dz);
          return hit?.x === x && hit.y === y && hit.z === z;
        }),
      ).toBe(true);
    }
    expect(counts).toEqual([10, 7, 3, 10, 10]);
    expect(quadrants).toEqual([10, 10, 10, 10]);
  }
});

test('instant pickups cap HP and add time', () => {
  const state = new GameState();
  state.obtain(Block.Heal);
  state.obtain(Block.Heal);
  state.obtain(Block.Time);
  expect(state.hp).toBe(400);
  expect(state.remainingTime).toBe(390);
});

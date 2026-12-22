import { expect, test } from 'vitest';
import { Block, BlockWorld } from '../game/blocks';
import { generateMaze } from '../game/maze';
import { random } from '../game/random';
import { buildChunkMesh } from './chunkMesh';

test('single block, adjacent IDs and one merged wall face', () => {
  const world = new BlockWorld();
  world.set(4, 4, 4, Block.Rock);
  expect(buildChunkMesh(world, 0, 0).indices.length).toBe(36);
  world.set(5, 4, 4, Block.Dirt);
  expect(buildChunkMesh(world, 0, 0).indices.length).toBe(60);
  world.data.fill(Block.Rock);
  for (let y = 0; y < 8; y++) for (let z = 0; z < 32; z++) world.set(32, y, z, Block.Air);
  expect(buildChunkMesh(world, 0, 0).indices.length).toBe(6);
});

test('face area and winding agree with voxel neighbors before and after edits', () => {
  const { world } = generateMaze(1);
  const rng = random(8);
  const directions = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (let pass = 0; pass < 2; pass++) {
    let area = 0;
    for (let y = 0; y < 8; y++)
      for (let z = 0; z < 32; z++)
        for (let x = 0; x < 32; x++) {
          if (!world.isSolid(x, y, z)) continue;
          for (const [dx, dy, dz] of directions) if (!world.isSolid(x + dx, y + dy, z + dz)) area++;
        }
    const { positions, normals, indices } = buildChunkMesh(world, 0, 0);
    let actual = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3;
      const [ux, uy, uz] = [0, 1, 2].map((j) => positions[b + j] - positions[a + j]);
      const [vx, vy, vz] = [0, 1, 2].map((j) => positions[c + j] - positions[a + j]);
      const dot =
        (uy * vz - uz * vy) * normals[a] +
        (uz * vx - ux * vz) * normals[a + 1] +
        (ux * vy - uy * vx) * normals[a + 2];
      expect(dot).toBeGreaterThan(0);
      actual += dot / 2;
    }
    expect(actual).toBe(area);
    for (let i = 0; i < 400; i++)
      world.set(
        1 + Math.floor(rng() * 31),
        Math.floor(rng() * 8),
        1 + Math.floor(rng() * 31),
        Block.Air,
      );
  }
});

test('dense exposed geometry keeps indices above 65535 intact', () => {
  const world = new BlockWorld();
  for (let y = 0; y < 8; y++) {
    for (let z = 32; z < 64; z++) {
      for (let x = 32; x < 64; x++) {
        if ((x + y + z) % 2 === 0) world.set(x, y, z, Block.Rock);
      }
    }
  }
  const { indices, positions } = buildChunkMesh(world, 1, 1);
  expect(Math.max(...indices.slice(-6))).toBe(positions.length / 3 - 1);
});

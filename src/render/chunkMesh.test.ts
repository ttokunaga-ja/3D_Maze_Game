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
    const { positions, indices } = buildChunkMesh(world, 0, 0);
    let actual = 0;
    let wrong = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const corners = [0, 1, 2].map((k) => indices[i + k] * 3);
      const [a, b, c] = corners;
      const [ux, uy, uz] = [0, 1, 2].map((j) => positions[b + j] - positions[a + j]);
      const [vx, vy, vz] = [0, 1, 2].map((j) => positions[c + j] - positions[a + j]);
      const cross = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(...cross);
      // 面の表側は空気、裏側はブロックになっている
      const at = (side: number) =>
        [0, 1, 2].map((j) =>
          Math.floor(
            corners.reduce((sum, corner) => sum + positions[corner + j], 0) / 3 +
              (cross[j] / size) * side,
          ),
        ) as [number, number, number];
      if (world.isSolid(...at(0.5)) || !world.isSolid(...at(-0.5))) wrong++;
      actual += size / 2;
    }
    expect(wrong).toBe(0);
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

test('側面の絵柄は 4 方向とも、外から見て上下左右が正しい', () => {
  const world = new BlockWorld();
  world.set(4, 4, 4, Block.PickIron);
  const { positions, uvs } = buildChunkMesh(world, 0, 0);
  let sides = 0;
  for (let first = 0; first < uvs.length / 2; first += 4) {
    const corner = [0, 1, 2, 3].map((k) => ({
      p: [0, 1, 2].map((j) => positions[(first + k) * 3 + j]),
      u: uvs[(first + k) * 2],
      v: uvs[(first + k) * 2 + 1],
    }));
    const fixed = [0, 1, 2].find((j) => corner.every(({ p }) => p[j] === corner[0].p[j]))!;
    if (fixed === 1) continue;
    sides++;
    const outward = corner[0].p[fixed] === 5 ? 1 : -1;
    // 外から見て右になる軸の向き
    const right = fixed === 2 ? outward : -outward;
    for (const { p, u, v } of corner) {
      const along = p[fixed === 2 ? 0 : 2] - 4;
      expect(u).toBe(right > 0 ? along : 1 - along);
      expect(v).toBe(5 - p[1]);
    }
  }
  expect(sides).toBe(4);
});

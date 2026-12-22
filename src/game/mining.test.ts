import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { Mining } from './mining';
import { Player } from './player';
import { raycast } from './raycast';
import { GameState } from './state';

test('B4: enter a five-block-deep wall with the real collision circle', () => {
  for (const alongX of [false, true])
    for (const sign of [-1, 1])
      for (const slope of [-1, 0, 1])
        for (const offset of [0.001, 0.5, 0.999])
          for (let y = 0; y < 6; y++) {
            const world = new BlockWorld();
            const mining = new Mining(world, new GameState());
            const face = 40;
            const cell = (depth: number) => face + sign * depth - Number(sign < 0);
            for (let depth = 0; depth < 8; depth++)
              for (let side = 28; side <= 52; side++)
                for (let by = 0; by < 8; by++)
                  world.set(
                    alongX ? cell(depth) : side,
                    by,
                    alongX ? side : cell(depth),
                    Block.Rock,
                  );
            const lateral = 40 + offset - 3 * slope;
            const primary = face - sign * 3;
            const player = new Player(
              world,
              alongX ? primary : lateral,
              alongX ? lateral : primary,
            );
            const dx = alongX ? sign : slope;
            const dz = alongX ? slope : sign;
            const hit = raycast(world, player.x, 5.2, player.z, dx, (y + 0.5 - 5.2) / 3, dz);
            expect(hit?.y).toBe(y);
            expect(mining.update(5, true, hit)).toBeTruthy();
            player.yaw = Math.atan2(-dx, -dz);
            const walk = { forward: 1, strafe: 0, yaw: 0, pitch: 0 };
            for (let step = 0; step < (slope ? 14 : 10); step++) player.update(0.025, walk);
            expect(sign * ((alongX ? player.x : player.z) - face)).toBeGreaterThan(0.7);
            player.yaw = Math.atan2(alongX ? -sign : 0, alongX ? 0 : -sign);
            for (let step = 0; step < 8; step++) player.update(0.025, walk);
            expect(sign * ((alongX ? player.x : player.z) - face)).toBeGreaterThan(1.75);
          }
});

test('mining resets and spends the best tool before collecting items', () => {
  const world = new BlockWorld();
  const state = new GameState();
  const mining = new Mining(world, state);
  world.set(10, 3, 10, Block.PickDiamond);
  world.set(11, 3, 10, Block.Border);
  const hit = raycast(world, 10.5, 3.5, 8, 0, 0, 1);
  mining.update(2, true, hit);
  mining.update(0, false, hit);
  expect(mining.progress).toBe(0);
  state.obtain(Block.PickIron);
  expect(state.uses).toEqual([0, 15]);
  expect(mining.update(0.5, true, hit)?.items).toEqual([Block.PickDiamond]);
  expect(state.uses).toEqual([0, 14]);
  state.obtain(Block.PickDiamond);
  expect(state.digSpeed).toBe(8);
  for (let i = 0; i < 20; i++) state.consumeTool();
  expect(state.uses).toEqual([0, 14]);
  expect(state.digSpeed).toBe(6);
  for (let i = 0; i < 14; i++) state.consumeTool();
  expect(state.digSpeed).toBe(1);
  expect(world.get(11, 3, 10)).toBe(Block.Border);
});

test('a target change resets progress and a high dig only removes the ball', () => {
  const world = new BlockWorld();
  const mining = new Mining(world, new GameState());
  world.set(31, 7, 31, Block.Rock);
  world.set(31, 6, 31, Block.Rock);
  world.set(31, 0, 31, Block.Rock);
  const a = raycast(world, 31.5, 6.5, 28, 0, 0, 1);
  const b = raycast(world, 31.5, 7.5, 28, 0, 0, 1);
  expect(mining.update(2, true, a)).toBeUndefined();
  expect(mining.update(1, true, b)).toBeUndefined();
  const dig = mining.update(2, true, b);
  expect(world.isSolid(31, 7, 31) || world.isSolid(31, 6, 31)).toBe(false);
  expect(dig?.chunks).toEqual(new Set([0, 1, 20]));
  expect(world.get(31, 0, 31)).toBe(Block.Rock);
});

test('the range shown before digging is exactly what disappears', () => {
  const world = new BlockWorld();
  world.data.fill(Block.Rock);
  for (let y = 0; y < 8; y++) for (let z = 30; z < 50; z++) world.set(40, y, z, Block.Air);
  world.set(42, 3, 41, Block.Border);
  const before = world.data.slice();
  const mining = new Mining(world, new GameState());
  const hit = raycast(world, 40.5, 5.2, 40.5, 1, -0.5, 0);
  mining.update(0.1, false, hit);
  const shown = [...mining.range].sort((a, b) => a - b);
  const revision = mining.revision;
  mining.update(0.1, true, hit);
  expect(mining.revision).toBe(revision);
  const dig = mining.update(3, true, hit)!;
  expect(dig.blocks.map(({ x, y, z }) => (y * 640 + z) * 640 + x).sort((a, b) => a - b)).toEqual(
    shown,
  );
  expect(dig.blocks.every(({ id }) => id === Block.Rock)).toBe(true);
  const removed = [...before.keys()].filter((i) => before[i] !== world.data[i]);
  expect(shown.length).toBeGreaterThan(200);
  expect(removed).toEqual(shown);
  expect(mining.range).toEqual([]);
  mining.update(0.1, false, null);
  expect(mining.range).toEqual([]);
});

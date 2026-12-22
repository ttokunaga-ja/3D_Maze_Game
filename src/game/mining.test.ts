import { expect, test } from 'vitest';
import { Block, BlockWorld } from './blocks';
import { Inventory } from './inventory';
import { Mining } from './mining';
import { Player } from './player';
import { raycast } from './raycast';

test('B4: enter a five-block-deep wall with the real collision circle', () => {
  for (const alongX of [false, true])
    for (const sign of [-1, 1])
      for (const slope of [-1, 0, 1])
        for (const offset of [0.001, 0.5, 0.999])
          for (let y = 0; y < 6; y++) {
            const world = new BlockWorld();
            const mining = new Mining(world, new Inventory());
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

test('mining resets and spends the tool before collecting items', () => {
  const world = new BlockWorld();
  const inventory = new Inventory();
  const mining = new Mining(world, inventory);
  world.set(10, 3, 10, Block.PickIron);
  world.set(11, 3, 10, Block.Border);
  const hit = raycast(world, 10.5, 3.5, 8, 0, 0, 1);
  mining.update(4, true, hit);
  mining.update(0, false, hit);
  expect(mining.progress).toBe(0);
  inventory.obtain(Block.PickStone);
  expect(mining.update(1.25, true, hit)?.items).toEqual([Block.PickIron]);
  expect(inventory.uses[1]).toBe(9);
  inventory.obtain(Block.PickIron);
  expect(inventory.active).toBe(2);
  for (let i = 0; i < 15; i++) inventory.consume();
  expect(inventory.active).toBe(1);
  expect(world.get(11, 3, 10)).toBe(Block.Border);
});

test('a target change resets progress and a high dig only removes the ball', () => {
  const world = new BlockWorld();
  const mining = new Mining(world, new Inventory());
  world.set(31, 7, 31, Block.Rock);
  world.set(31, 6, 31, Block.Rock);
  world.set(31, 0, 31, Block.Rock);
  const a = raycast(world, 31.5, 6.5, 28, 0, 0, 1);
  const b = raycast(world, 31.5, 7.5, 28, 0, 0, 1);
  expect(mining.update(4, true, a)).toBeUndefined();
  expect(mining.update(1, true, b)).toBeUndefined();
  const dig = mining.update(4, true, b);
  expect(world.isSolid(31, 7, 31) || world.isSolid(31, 6, 31)).toBe(false);
  expect(dig?.chunks).toEqual(new Set([0, 1, 20]));
  expect(world.get(31, 0, 31)).toBe(Block.Rock);
});

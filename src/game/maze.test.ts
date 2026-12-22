import { expect, test } from 'vitest';
import { generateMaze } from './maze';
import { Block } from './blocks';
import { collides } from './player';
import { PLAYER_DIAMETER } from './config';

const circleOffsets: number[] = [];
for (let z = -2; z <= 2; z++) {
  for (let x = -2; x <= 2; x++) {
    if (
      Math.hypot(Math.max(0, Math.abs(x) - 0.5), Math.max(0, Math.abs(z) - 0.5)) <
      PLAYER_DIAMETER / 2
    ) {
      circleOffsets.push(z * 640 + x);
    }
  }
}
const neighbors = [-1, 1, -640, 640];

test('seed reproduces block data and room selection', () => {
  const a = generateMaze(12);
  const b = generateMaze(12);
  expect(a.start).toEqual(b.start);
  expect(a.world.data.every((value, i) => value === b.world.data[i])).toBe(true);
  const c = generateMaze(13);
  expect(a.world.data.some((value, i) => value !== c.world.data[i])).toBe(true);
});

test('100 mazes have a sealed border and a long, body-clear route', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { world, start, goalRoom, rooms } = generateMaze(seed);
    expect(rooms.length).toBeGreaterThanOrEqual(60);
    expect(rooms.length).toBeLessThanOrEqual(100);
    expect(
      new Set(rooms.map((r) => Number(r.x + r.w / 2 >= 320) + 2 * Number(r.z + r.d / 2 >= 320)))
        .size,
    ).toBe(4);
    for (let y = 0; y < 8; y++)
      for (let i = 0; i < 640; i++) {
        if (
          world.get(0, y, i) !== Block.Border ||
          world.get(639, y, i) !== Block.Border ||
          world.get(i, y, 0) !== Block.Border ||
          world.get(i, y, 639) !== Block.Border
        )
          throw new Error('Open border');
      }
    const distance = new Uint16Array(640 * 640);
    const queue = new Int32Array(distance.length);
    const parent = new Int32Array(distance.length);
    const origin = Math.floor(start.z) * 640 + Math.floor(start.x);
    const goal =
      (goalRoom.z + Math.floor(goalRoom.d / 2)) * 640 + goalRoom.x + Math.floor(goalRoom.w / 2);
    queue[0] = origin;
    distance[origin] = 1;
    let end = 1;
    for (let i = 0; i < end && !distance[goal]; i++) {
      const p = queue[i];
      for (const offset of neighbors) {
        const q = p + offset;
        if (distance[q]) continue;
        // 生成時は全層が同形なので、探索は床の層だけを調べる。
        let blocked = false;
        for (const cell of circleOffsets) {
          if (world.data[q + cell] !== Block.Air) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          distance[q] = 65535;
          continue;
        }
        queue[end++] = q;
        distance[q] = distance[p] + 1;
        parent[q] = p;
      }
    }
    expect(distance[goal], `seed ${seed}`).not.toBe(65535);
    expect(distance[goal], `seed ${seed}`).toBeGreaterThan(500);
    // 迷路ごとの難しさを揃える（斜めを使わない歩数）。
    expect(distance[goal], `seed ${seed}`).toBeLessThan(1150);
    expect(
      Math.hypot((goal % 640) - start.x, Math.floor(goal / 640) - start.z),
    ).toBeGreaterThanOrEqual(199);
    for (let cell = goal; cell !== origin; cell = parent[cell]) {
      const previous = parent[cell];
      const x = (cell % 640) + 0.5;
      const z = Math.floor(cell / 640) + 0.5;
      const midX = (x + (previous % 640) + 0.5) / 2;
      const midZ = (z + Math.floor(previous / 640) + 0.5) / 2;
      if (collides(world, x, z) || collides(world, midX, midZ)) {
        throw new Error(`Route blocked for seed ${seed} at ${x}, ${z}`);
      }
    }
  }
}, 60000);

import { describe, expect, it } from 'vitest';
import {
  BLOCK_SIZE,
  CAMERA_HEIGHT,
  FLOOR_Y,
  MAP_SIZE,
  PLAYER_EYE_Y,
  TILES_PER_TEXTURE,
  UNIT,
  WALL_HEIGHT,
} from '../config/constants';
import { generateMaze } from '../maze/MazeGenerator';
import type { MapGrid } from '../types';
import { breakWalls, cellToWorld, isWall } from '../world/MapUtils';
import { buildWallGeometry, chunksAround, wallChunks } from './wallGeometry';

const ALL = { x: [0, MAP_SIZE], z: [0, MAP_SIZE] } as const;

function mapWithFloor(floor: [number, number][]): MapGrid {
  const map: MapGrid = Array.from({ length: MAP_SIZE }, () =>
    new Uint8Array(MAP_SIZE).fill(1),
  );
  for (const [x, z] of floor) map[x][z] = 0;
  return map;
}

const quadCount = (map: MapGrid): number => buildWallGeometry(map, ALL).getIndex()!.count / 6;

/** 三角形の面積の合計と、巻き順から求めた法線が属性の法線と一致するかを調べる。 */
function measure(map: MapGrid): { area: number; windingOk: boolean } {
  const g = buildWallGeometry(map, ALL);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const index = g.getIndex()!;
  let area = 0;
  let windingOk = true;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const u = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)];
    const v = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    const cx = u[1] * v[2] - u[2] * v[1];
    const cy = u[2] * v[0] - u[0] * v[2];
    const cz = u[0] * v[1] - u[1] * v[0];
    area += Math.hypot(cx, cy, cz) / 2;
    if (cx * n.getX(a) + cy * n.getY(a) + cz * n.getZ(a) <= 0) windingOk = false;
  }
  return { area, windingOk };
}

describe('buildWallGeometry', () => {
  it('床に面していない壁からは面を作らない', () => {
    expect(quadCount(mapWithFloor([]))).toBe(0);
  });

  it('1 マスの床は 4 面で囲む', () => {
    expect(quadCount(mapWithFloor([[5, 5]]))).toBe(4);
  });

  it('連続する壁面は 1 枚にまとめる', () => {
    expect(
      quadCount(
        mapWithFloor([
          [5, 5],
          [6, 5],
          [7, 5],
        ]),
      ),
    ).toBe(4);
  });

  it('床に面する壁面を過不足なく、床側を表にして覆う', () => {
    const { map } = generateMaze();
    let faces = 0;
    for (let x = 0; x < MAP_SIZE; x++) {
      for (let z = 0; z < MAP_SIZE; z++) {
        if (isWall(map, x, z)) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (isWall(map, x + dx, z + dz)) faces++;
        }
      }
    }
    const { area, windingOk } = measure(map);
    expect(area).toBeCloseTo(faces * BLOCK_SIZE * WALL_HEIGHT, 3);
    expect(windingOk).toBe(true);
  });

  it('表示ブロックは壁の寸法を割り切り、結合した面でも同じ大きさで並ぶ', () => {
    expect(UNIT % BLOCK_SIZE).toBe(0);
    expect(WALL_HEIGHT % BLOCK_SIZE).toBe(0);

    const g = buildWallGeometry(generateMaze().map, ALL);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    const repeat = BLOCK_SIZE * TILES_PER_TEXTURE;
    for (let i = 0; i < p.count; i += 4) {
      const width = Math.hypot(p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i));
      expect((uv.getX(i + 1) - uv.getX(i)) * repeat).toBeCloseTo(width, 3);
      expect((uv.getY(i + 2) - uv.getY(i)) * repeat).toBeCloseTo(WALL_HEIGHT, 3);
      expect((uv.getX(i) * repeat) % BLOCK_SIZE).toBeCloseTo(0, 3);
    }
  });

  it('壊した場所の周りの区画だけ更新しても、全区画を作り直した結果と一致する', () => {
    const chunks = wallChunks();
    const positions = (map: MapGrid, i: number): number[] =>
      Array.from(buildWallGeometry(map, chunks[i]).getAttribute('position').array);
    // 区画の内側・境界・角・マップの端
    for (const [x, z] of [
      [100, 100],
      [64, 90],
      [63, 128],
      [0, 324],
    ]) {
      const { map } = generateMaze();
      const before = chunks.map((_, i) => positions(map, i));
      const [wx, wz] = [cellToWorld(x), cellToWorld(z)];
      breakWalls(map, wx, wz);
      const updated = chunksAround(wx, wz);
      const after = chunks.map((_, i) => positions(map, i));
      expect(before.map((p, i) => (updated.includes(i) ? after[i] : p))).toEqual(after);
      expect(updated.length).toBeLessThanOrEqual(4);
    }
  });

  it('カメラは壁の上端より高くならない（上面を省略できる前提）', () => {
    expect(PLAYER_EYE_Y + CAMERA_HEIGHT).toBeLessThanOrEqual(FLOOR_Y + WALL_HEIGHT);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { BLOCK_SIZE, MAP_SIZE, PLAYER_RADIUS } from '../config/constants';
import type { MapGrid } from '../types';
import { canStandAtWorld, cellToWorld } from '../world/MapUtils';
import { generateMaze } from './MazeGenerator';

/** 再現可能なテスト用乱数（mulberry32）。 */
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEEDS = 1000;
const LAST = MAP_SIZE - 1;

/** プレイヤーの体の幅を考慮してゴールまで歩けるか。 */
function canReachGoal(map: MapGrid, startX: number, startZ: number): boolean {
  const seen = new Uint8Array(MAP_SIZE * MAP_SIZE);
  const stack = [[startX, startZ]];
  while (stack.length > 0) {
    const [x, z] = stack.pop()!;
    const cell = map[x]?.[z];
    if (seen[x * MAP_SIZE + z]) continue;
    seen[x * MAP_SIZE + z] = 1;
    if (!canStandAtWorld(map, cellToWorld(x), cellToWorld(z), PLAYER_RADIUS)) continue;
    if (cell === 2) return true;
    stack.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  return false;
}

describe('generateMaze', () => {
  it('257 マス以上の細かいマップを、プレイヤーより小さいブロックで作る', () => {
    expect(MAP_SIZE).toBeGreaterThanOrEqual(257);
    expect(BLOCK_SIZE).toBeLessThan(PLAYER_RADIUS);
  });

  afterEach(() => vi.restoreAllMocks());

  it('どの乱数列でも、外周が閉じ、開始部屋からゴールへ到達できる迷路を返す', () => {
    const failures: string[] = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
      try {
        const { map, startRoom } = generateMaze();
        if (map.length !== MAP_SIZE || map.some((c) => c.length !== MAP_SIZE)) {
          failures.push(`${seed}: size`);
        }
        for (let i = 0; i < MAP_SIZE; i++) {
          if ([map[0][i], map[LAST][i], map[i][0], map[i][LAST]].some((c) => c !== 1)) {
            failures.push(`${seed}: border`);
            break;
          }
        }
        for (let x = startRoom.x[0]; x < startRoom.x[1]; x++) {
          for (let z = startRoom.z[0]; z < startRoom.z[1]; z++) {
            if (map[x][z] !== 0) failures.push(`${seed}: start room`);
          }
        }
        if (!canReachGoal(map, (startRoom.x[0] + startRoom.x[1]) >> 1, (startRoom.z[0] + startRoom.z[1]) >> 1)) failures.push(`${seed}: goal`);
      } catch (e) {
        failures.push(`${seed}: ${(e as Error).message}`);
      }
    }
    expect(failures).toEqual([]);
  });
});

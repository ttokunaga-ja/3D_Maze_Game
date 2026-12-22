import { describe, expect, it } from 'vitest';
import {
  BLOCK_SIZE,
  BREAK_DEPTH_OFFSET,
  BREAK_RADIUS,
  MAP_SIZE,
  PLAYER_RADIUS,
} from '../config/constants';
import type { MapGrid } from '../types';
import { breakWalls, canStandAtWorld, cellToWorld, isWall } from './MapUtils';

const filled = (cell: 0 | 1): MapGrid =>
  Array.from({ length: MAP_SIZE }, () => new Uint8Array(MAP_SIZE).fill(cell));

describe('canStandAtWorld', () => {
  it('半径の内側に 1 ブロックでも壁があれば立てない', () => {
    const map = filled(0);
    map[100][100] = 1;
    const wall = cellToWorld(100);
    for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
      const at = (distance: number): boolean =>
        canStandAtWorld(
          map,
          wall + Math.cos(angle) * distance,
          wall + Math.sin(angle) * distance,
          PLAYER_RADIUS,
        );
      expect(at(PLAYER_RADIUS)).toBe(false);
      expect(at(PLAYER_RADIUS + BLOCK_SIZE)).toBe(true);
    }
  });
});

describe('breakWalls', () => {
  it('壁のどこをどの角度で壊しても、プレイヤーが入れる穴になる', () => {
    for (const angle of [0, 0.3, 0.6, Math.PI / 4]) {
      for (let shift = 0; shift < BLOCK_SIZE; shift += 1) {
        const map = filled(1);
        for (let x = 0; x < 150; x++) map[x].fill(0);
        const surface = cellToWorld(150) - BLOCK_SIZE / 2;
        const z = cellToWorld(160) + shift;
        const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
        breakWalls(map, surface + dx * BREAK_DEPTH_OFFSET, z + dz * BREAK_DEPTH_OFFSET);
        for (let d = -PLAYER_RADIUS * 2; d <= BREAK_DEPTH_OFFSET; d += 1) {
          expect(canStandAtWorld(map, surface + dx * d, z + dz * d, PLAYER_RADIUS)).toBe(true);
        }
      }
    }
  });

  it('壊す範囲はマップの端を越えず、範囲外の壁とゴールは変えない', () => {
    const map = filled(1);
    map[1][1] = 2;
    breakWalls(map, cellToWorld(0), cellToWorld(0));
    expect(isWall(map, 0, 0)).toBe(false);
    expect(map[1][1]).toBe(2);
    expect(isWall(map, Math.ceil(BREAK_RADIUS / BLOCK_SIZE) + 1, 0)).toBe(true);
    expect(map.every((column) => column.length === MAP_SIZE)).toBe(true);
  });
});

import { BLOCK_SIZE, MAP_SIZE } from '../config/constants';
import type { MapGrid } from '../types';

export function worldToCell(value: number): number {
  return Math.round(value / BLOCK_SIZE + MAP_SIZE / 2);
}

export function cellToWorld(cell: number): number {
  return (cell - MAP_SIZE / 2) * BLOCK_SIZE;
}

/** マップの外側は壁として扱う。 */
export function isWall(map: MapGrid, cellX: number, cellZ: number): boolean {
  return (map[cellX]?.[cellZ] ?? 1) === 1;
}

export function canStandAtWorld(map: MapGrid, x: number, z: number): boolean {
  return !isWall(map, worldToCell(x), worldToCell(z));
}

export function hasWallBetween(
  map: MapGrid,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): boolean {
  let x = worldToCell(ax);
  let z = worldToCell(az);
  const endX = worldToCell(bx);
  const endZ = worldToCell(bz);
  if (isWall(map, x, z)) return true;

  const dx = Math.abs(endX - x);
  const dz = Math.abs(endZ - z);
  const sx = x < endX ? 1 : -1;
  const sz = z < endZ ? 1 : -1;
  let err = dx - dz;

  while (x !== endX || z !== endZ) {
    const e2 = 2 * err;
    if (e2 > -dz) {
      err -= dz;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      z += sz;
    }
    if (isWall(map, x, z)) return true;
  }
  return false;
}

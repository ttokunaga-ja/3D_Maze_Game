import type { BlockWorld } from './blocks';
import { MAP_HEIGHT } from './config';

export const REACH = 8;

export interface Hit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export function raycast(
  world: BlockWorld,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  out: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 },
  maxDistance = REACH,
  visit?: (x: number, z: number, solid: boolean) => void,
): Hit | null {
  const length = Math.hypot(dx, dy, dz);
  if (!length) return null;
  let x = Math.floor(ox),
    y = Math.floor(oy),
    z = Math.floor(oz);
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    sz = Math.sign(dz);
  const ix = sx ? Math.abs(1 / dx) : Infinity;
  const iy = sy ? Math.abs(1 / dy) : Infinity;
  const iz = sz ? Math.abs(1 / dz) : Infinity;
  let tx = sx ? (sx > 0 ? x + 1 - ox : ox - x) * ix : Infinity;
  let ty = sy ? (sy > 0 ? y + 1 - oy : oy - y) * iy : Infinity;
  let tz = sz ? (sz > 0 ? z + 1 - oz : oz - z) * iz : Infinity;
  let distance = 0,
    nx = 0,
    ny = 0,
    nz = 0;
  while (y >= 0 && y < MAP_HEIGHT && distance * length <= maxDistance) {
    const solid = world.isSolid(x, y, z);
    visit?.(x, z, solid);
    if (solid) {
      out.x = x;
      out.y = y;
      out.z = z;
      out.nx = nx;
      out.ny = ny;
      out.nz = nz;
      return out;
    }
    nx = ny = nz = 0;
    if (tx <= ty && tx <= tz) {
      distance = tx;
      tx += ix;
      x += sx;
      nx = -sx;
    } else if (ty <= tz) {
      distance = ty;
      ty += iy;
      y += sy;
      ny = -sy;
    } else {
      distance = tz;
      tz += iz;
      z += sz;
      nz = -sz;
    }
  }
  return null;
}

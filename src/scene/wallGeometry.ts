import * as THREE from 'three';
import {
  BLOCK_SIZE,
  FLOOR_Y,
  MAP_SIZE,
  TILE_SIZE,
  TILES_PER_TEXTURE,
  WALL_HEIGHT,
} from '../config/constants';
import type { MapGrid } from '../types';
import { cellToWorld, isWall } from '../world/MapUtils';

const HALF = BLOCK_SIZE / 2;
const TEXTURE_SIZE = TILE_SIZE * TILES_PER_TEXTURE;

/**
 * 床に面した壁面だけを、一直線に続く範囲ごとに 1 枚の四角形へまとめる。
 * カメラは壁の上端を超えないため、上面は作らない。
 */
export function buildWallGeometry(map: MapGrid): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // alongX: 面が X 方向に続く（法線は ±Z）。side: 床から見て壁がある向き。
  const addFace = (alongX: boolean, side: number, line: number, from: number, to: number): void => {
    const plane = cellToWorld(line) + side * HALF;
    const base = positions.length / 3;
    for (const height of [0, WALL_HEIGHT]) {
      for (const cell of [from, to]) {
        const p = cellToWorld(cell) - HALF;
        positions.push(alongX ? p : plane, FLOOR_Y + height, alongX ? plane : p);
        uvs.push((cell * BLOCK_SIZE) / TEXTURE_SIZE, height / TEXTURE_SIZE);
        normals.push(alongX ? 0 : -side, 0, alongX ? -side : 0);
      }
    }
    if (alongX === side < 0) indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
    else indices.push(base, base + 3, base + 1, base, base + 2, base + 3);
  };

  for (const alongX of [true, false]) {
    for (const side of [-1, 1]) {
      for (let line = 0; line < MAP_SIZE; line++) {
        const isFace = (i: number): boolean =>
          alongX
            ? !isWall(map, i, line) && isWall(map, i, line + side)
            : !isWall(map, line, i) && isWall(map, line + side, i);
        for (let i = 0; i < MAP_SIZE; i++) {
          if (!isFace(i)) continue;
          const from = i;
          while (isFace(i)) i++;
          addFace(alongX, side, line, from, i);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

import type { BlockWorld } from './blocks';
import { EYE_HEIGHT, MAP_SIZE } from './config';
import { raycast } from './raycast';

const CELL = 4;
export const MAP_CELLS = MAP_SIZE / CELL;
const RAYS = 96;
const RANGE = 50;

/** 実際に見えた場所の記録。0 = 未確認、1 = 通路、2 = 壁。 */
export class Exploration {
  readonly cells = new Uint8Array(MAP_CELLS ** 2);
  private readonly hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };

  scan(world: BlockWorld, x: number, z: number) {
    const seen = (bx: number, bz: number, solid: boolean) => {
      if (bx < 0 || bx >= MAP_SIZE || bz < 0 || bz >= MAP_SIZE) return;
      const index = Math.floor(bz / CELL) * MAP_CELLS + Math.floor(bx / CELL);
      if (!solid) this.cells[index] = 1;
      else if (!this.cells[index]) this.cells[index] = 2;
    };
    for (let i = 0; i < RAYS; i++) {
      const angle = (i * 2 * Math.PI) / RAYS;
      raycast(world, x, EYE_HEIGHT, z, Math.cos(angle), 0, Math.sin(angle), this.hit, RANGE, seen);
    }
  }
}

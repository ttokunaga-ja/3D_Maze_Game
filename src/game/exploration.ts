import type { BlockWorld } from './blocks';
import { EYE_HEIGHT, MAP_SIZE } from './config';
import type { Rect } from './maze';
import { raycast } from './raycast';
import { inside } from './state';

const CELL = 4;
const SIDE = MAP_SIZE / CELL;
const rays = Array.from({ length: 96 }, (_, i) => {
  const angle = (i * 2 * Math.PI) / 96;
  return { x: Math.cos(angle), z: Math.sin(angle) };
});

export class Exploration {
  private readonly cells = new Uint8Array(SIDE ** 2);
  private readonly hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  goalSeen = false;

  get(x: number, z: number) {
    const col = Math.floor(x / CELL),
      row = Math.floor(z / CELL);
    return col >= 0 && col < SIDE && row >= 0 && row < SIDE ? this.cells[row * SIDE + col] : 0;
  }

  scan(world: BlockWorld, x: number, z: number, goal: Rect) {
    const seen = (bx: number, bz: number, solid: boolean) => {
      if (bx < 0 || bx >= MAP_SIZE || bz < 0 || bz >= MAP_SIZE) return;
      const index = Math.floor(bz / CELL) * SIDE + Math.floor(bx / CELL);
      if (!solid) {
        this.cells[index] = 1;
        if (!this.goalSeen && inside(bx, bz, goal)) this.goalSeen = true;
      } else if (!this.cells[index]) this.cells[index] = 2;
    };
    for (const ray of rays) raycast(world, x, EYE_HEIGHT, z, ray.x, 0, ray.z, this.hit, 50, seen);
  }
}

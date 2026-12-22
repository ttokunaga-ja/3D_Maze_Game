import { Block, type BlockId, type BlockWorld } from './blocks';
import { CHUNK_SIZE, CHUNKS_PER_SIDE, MAP_HEIGHT, PLAYER_HEIGHT } from './config';
import type { Inventory } from './inventory';
import type { Hit } from './raycast';

export const BASE_TIME = 5;

export interface Dig {
  items: BlockId[];
  chunks: Set<number>;
}

export class Mining {
  progress = 0;
  private x = -1;
  private y = -1;
  private z = -1;

  constructor(
    private readonly world: BlockWorld,
    private readonly inventory: Inventory,
  ) {}

  reset() {
    this.progress = 0;
  }

  update(dt: number, holding: boolean, hit: Hit | null, lookX = 0, lookZ = 0): Dig | undefined {
    if (!holding || !hit) {
      this.progress = 0;
      return;
    }
    const { x, y, z, nx, nz } = hit;
    const id = this.world.get(x, y, z);
    if (id === Block.Border || id === Block.Air) {
      this.progress = 0;
      return;
    }
    if (x !== this.x || y !== this.y || z !== this.z) {
      this.progress = 0;
      this.x = x;
      this.y = y;
      this.z = z;
    }
    this.progress += (dt * this.inventory.multiplier) / BASE_TIME;
    if (this.progress < 1 - 1e-12) return;
    this.progress = 0;
    this.inventory.consume();
    const alongX = nx !== 0 || (nz === 0 && Math.abs(lookX) > Math.abs(lookZ));
    const inward = (alongX ? -nx || Math.sign(lookX) : -nz || Math.sign(lookZ)) || 1;
    const body = y < PLAYER_HEIGHT;
    const result: Dig = {
      items: [],
      chunks: new Set(),
    };
    for (let depth = -1; depth <= 4; depth++)
      for (let side = -3; side <= 3; side++)
        for (let by = 0; by < MAP_HEIGHT; by++) {
          // 斜めに進入する胴体の余裕を床から確保し、その上だけ球面で丸める。
          const clearBody = body && by < PLAYER_HEIGHT && depth >= 0;
          const dy = by - (body ? PLAYER_HEIGHT - 2 : y);
          if (!clearBody && (depth - 1.5) ** 2 + side ** 2 + dy ** 2 > 9) continue;
          const bx = x + (alongX ? depth * inward : side);
          const bz = z + (alongX ? side : depth * inward);
          const block = this.world.get(bx, by, bz);
          if (block === Block.Air || block === Block.Border) continue;
          this.world.set(bx, by, bz, Block.Air);
          const chunk = Math.floor(bx / CHUNK_SIZE) + Math.floor(bz / CHUNK_SIZE) * CHUNKS_PER_SIDE;
          result.chunks.add(chunk);
          const col = bx % CHUNK_SIZE;
          const row = bz % CHUNK_SIZE;
          if (col === 0 && bx > 0) result.chunks.add(chunk - 1);
          if (col === CHUNK_SIZE - 1 && bx < CHUNK_SIZE * CHUNKS_PER_SIDE - 1)
            result.chunks.add(chunk + 1);
          if (row === 0 && bz > 0) result.chunks.add(chunk - CHUNKS_PER_SIDE);
          if (row === CHUNK_SIZE - 1 && bz < CHUNK_SIZE * CHUNKS_PER_SIDE - 1)
            result.chunks.add(chunk + CHUNKS_PER_SIDE);
          if (block >= Block.PickStone) result.items.push(block);
        }
    return result;
  }
}

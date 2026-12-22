import { Block, type BlockId, type BlockWorld } from './blocks';
import { CHUNK_SIZE, CHUNKS_PER_SIDE, MAP_HEIGHT, MAP_SIZE, PLAYER_HEIGHT } from './config';
import type { Hit } from './raycast';
import type { GameState } from './state';

export const BASE_TIME = 3;

export interface Dig {
  /** 壊れたブロック。破片の表示に使う。 */
  blocks: { x: number; y: number; z: number; id: BlockId }[];
  items: BlockId[];
  chunks: Set<number>;
}

export class Mining {
  progress = 0;
  /** 今掘ると壊れるブロックの、world.data での位置。 */
  range: number[] = [];
  /** range を作り直すたびに増える。 */
  revision = 0;
  private target = -1;
  private direction = 0;

  constructor(
    private readonly world: BlockWorld,
    private readonly state: GameState,
  ) {}

  reset() {
    this.progress = 0;
  }

  update(dt: number, holding: boolean, hit: Hit | null, lookX = 0, lookZ = 0): Dig | undefined {
    this.aim(hit, lookX, lookZ);
    if (!holding || !this.range.length) {
      this.progress = 0;
      return;
    }
    this.progress += (dt * this.state.digSpeed) / BASE_TIME;
    if (this.progress < 1 - 1e-12) return;
    this.state.consumeTool();
    const dig = this.remove();
    this.aim(null, 0, 0);
    return dig;
  }

  private aim(hit: Hit | null, lookX: number, lookZ: number) {
    let target = -1,
      direction = 0,
      alongX = false,
      inward = 1;
    if (hit && this.world.get(hit.x, hit.y, hit.z) !== Block.Border) {
      const { x, y, z, nx, nz } = hit;
      alongX = nx !== 0 || (nz === 0 && Math.abs(lookX) > Math.abs(lookZ));
      inward = (alongX ? -nx || Math.sign(lookX) : -nz || Math.sign(lookZ)) || 1;
      target = (y * MAP_SIZE + z) * MAP_SIZE + x;
      direction = alongX ? 2 * inward : inward;
    }
    if (target === this.target && direction === this.direction) return;
    if (target !== this.target) this.progress = 0;
    this.target = target;
    this.direction = direction;
    this.revision++;
    this.range = [];
    if (hit && target !== -1) this.collect(hit, alongX, inward);
  }

  private collect({ x, y, z }: Hit, alongX: boolean, inward: number) {
    const body = y < PLAYER_HEIGHT;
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
          if (block !== Block.Air && block !== Block.Border)
            this.range.push((by * MAP_SIZE + bz) * MAP_SIZE + bx);
        }
  }

  private remove(): Dig {
    const { data } = this.world;
    const blocks: Dig['blocks'] = [];
    const items: BlockId[] = [];
    const chunks = new Set<number>();
    for (const index of this.range) {
      const block = data[index] as BlockId;
      if (block >= Block.PickIron) items.push(block);
      data[index] = Block.Air;
      const x = index % MAP_SIZE;
      const z = Math.floor(index / MAP_SIZE) % MAP_SIZE;
      blocks.push({ x, y: Math.floor(index / MAP_SIZE ** 2), z, id: block });
      const chunk = Math.floor(x / CHUNK_SIZE) + Math.floor(z / CHUNK_SIZE) * CHUNKS_PER_SIDE;
      chunks.add(chunk);
      // 区画の端を壊すと、隣の区画の面が現れる。外周は壊せないので範囲外にはならない。
      const col = x % CHUNK_SIZE;
      const row = z % CHUNK_SIZE;
      if (col === 0) chunks.add(chunk - 1);
      if (col === CHUNK_SIZE - 1) chunks.add(chunk + 1);
      if (row === 0) chunks.add(chunk - CHUNKS_PER_SIDE);
      if (row === CHUNK_SIZE - 1) chunks.add(chunk + CHUNKS_PER_SIDE);
    }
    return { blocks, items, chunks };
  }
}

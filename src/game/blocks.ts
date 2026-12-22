import { MAP_HEIGHT, MAP_SIZE } from './config';

export const Block = {
  Air: 0,
  Dirt: 1,
  Rock: 2,
  Brick: 3,
  Border: 4,
  PickStone: 5,
  PickIron: 6,
  PickDiamond: 7,
  Heal: 8,
  Time: 9,
} as const;
export type BlockId = (typeof Block)[keyof typeof Block];

export class BlockWorld {
  readonly data = new Uint8Array(MAP_SIZE * MAP_SIZE * MAP_HEIGHT);

  get(x: number, y: number, z: number): BlockId {
    if (x < 0 || x >= MAP_SIZE || y < 0 || y >= MAP_HEIGHT || z < 0 || z >= MAP_SIZE)
      return Block.Border;
    return this.data[(y * MAP_SIZE + z) * MAP_SIZE + x] as BlockId;
  }

  set(x: number, y: number, z: number, block: BlockId): void {
    if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_HEIGHT && z >= 0 && z < MAP_SIZE) {
      this.data[(y * MAP_SIZE + z) * MAP_SIZE + x] = block;
    }
  }

  isSolid(x: number, y: number, z: number): boolean {
    return this.get(x, y, z) !== Block.Air;
  }
}

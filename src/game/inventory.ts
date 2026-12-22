import { Block, type BlockId } from './blocks';

export const PICKUP_USES = [0, 10, 15, 20] as const;
const multipliers = [1, 4, 6, 8] as const;

export class Inventory {
  readonly uses = [0, 0, 0, 0];

  get active() {
    return this.uses[3] > 0 ? 3 : this.uses[2] > 0 ? 2 : this.uses[1] > 0 ? 1 : 0;
  }

  get multiplier() {
    return multipliers[this.active];
  }

  obtain(id: BlockId) {
    if (id >= Block.PickStone && id <= Block.PickDiamond) {
      const slot = id - Block.PickStone + 1;
      this.uses[slot] += PICKUP_USES[slot];
    }
  }

  consume() {
    const tool = this.active;
    if (tool) this.uses[tool]--;
  }
}

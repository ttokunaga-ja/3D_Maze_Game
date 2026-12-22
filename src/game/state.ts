import { Block, type BlockId } from './blocks';
import { Inventory } from './inventory';

export class GameState {
  readonly inventory = new Inventory();
  readonly maxHP = 400;
  hp = 300;
  remainingTime = 360;

  obtain(id: BlockId) {
    if (id === Block.Heal) this.hp = Math.min(this.maxHP, this.hp + 100);
    else if (id === Block.Time) this.remainingTime += 30;
    else this.inventory.obtain(id);
  }
}

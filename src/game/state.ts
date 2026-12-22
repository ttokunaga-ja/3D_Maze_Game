import { Block, type BlockId } from './blocks';

/** 性能の良い順。残り回数のある先頭の道具が自動で使われる。 */
export const TOOLS = [
  { block: Block.PickDiamond, name: 'ダイヤのツルハシ', multiplier: 8, uses: 20 },
  { block: Block.PickIron, name: '鉄のツルハシ', multiplier: 6, uses: 15 },
];

export class GameState {
  readonly maxHP = 400;
  hp = 300;
  remainingTime = 360;
  readonly uses = TOOLS.map(() => 0);

  /** 使用中の道具の番号。素手なら -1。 */
  get activeTool() {
    return this.uses.findIndex((uses) => uses > 0);
  }

  get digSpeed() {
    return TOOLS[this.activeTool]?.multiplier ?? 1;
  }

  consumeTool() {
    const tool = this.activeTool;
    if (tool !== -1) this.uses[tool]--;
  }

  /** アイテムを得て、画面に出す説明を返す。 */
  obtain(id: BlockId) {
    if (id === Block.Heal) {
      this.hp = Math.min(this.maxHP, this.hp + 100);
      return 'HP +100';
    }
    if (id === Block.Time) {
      this.remainingTime += 30;
      return '時間 +30秒';
    }
    const tool = TOOLS.findIndex(({ block }) => block === id);
    this.uses[tool] += TOOLS[tool].uses;
    return `${TOOLS[tool].name} +${TOOLS[tool].uses}回`;
  }
}

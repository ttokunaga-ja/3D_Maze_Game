import { MAX_DT } from './config';
import type { Rect } from './maze';
import { Block, type BlockId } from './blocks';

/** 性能の良い順。残り回数のある先頭の道具が自動で使われる。 */
export const TOOLS = [
  { block: Block.PickDiamond, name: 'ダイヤのツルハシ', multiplier: 8, uses: 20 },
  { block: Block.PickIron, name: '鉄のツルハシ', multiplier: 6, uses: 15 },
];

export function inside(x: number, z: number, room: Rect) {
  return x >= room.x && x < room.x + room.w && z >= room.z && z < room.z + room.d;
}

export class GameState {
  status: 'ready' | 'playing' | 'paused' | 'won' | 'lost' = 'ready';

  /** ゴール済み。以後は時間も勝敗も動かず、自由に歩ける。 */
  cleared = false;

  update(dt: number, x: number, z: number, goal: Rect) {
    if (this.status !== 'playing' || this.cleared) return;
    this.remainingTime = Math.max(0, this.remainingTime - Math.min(dt, MAX_DT));
    if (this.hp <= 0 || this.remainingTime <= 0) this.status = 'lost';
    else if (inside(x, z, goal)) {
      this.cleared = true;
      this.status = 'won';
    }
  }

  pause() {
    this.status = this.cleared ? 'won' : 'paused';
  }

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

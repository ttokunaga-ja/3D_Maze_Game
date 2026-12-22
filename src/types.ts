// 0=床, 1=壁, 2=ゴール
export type MapCell = 0 | 1 | 2;
/** map[x][z] で参照する正方グリッド */
export type MapGrid = MapCell[][];

export type ItemKind = 'wallBreaker' | 'healPotion' | 'timeBonus';

export interface Inventory {
  wallBreaker: number;
}

export type GameResult = 'win' | 'lose' | 'timeup';

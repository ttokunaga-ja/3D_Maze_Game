import {
  MAP_SIZE,
  MAX_ROOM_SIZE,
  MIN_ROOM_SIZE,
  MIN_SPACE_BETWEEN_ROOM_AND_ROAD,
} from '../config/constants';
import type { MapCell, MapGrid } from '../types';

type Axis = 'x' | 'z';
type Range = [start: number, end: number];

/** 軸ごとの範囲で表す矩形。部屋では end を含まない。 */
export type Rect = Record<Axis, Range>;

export interface MazeResult {
  map: MapGrid;
  startRoom: Rect;
  goalRoom: Rect;
}

interface Section {
  rect: Rect;
  /** 残りの区画と接する分割線。最後の区画だけは持たない。 */
  split: { axis: Axis; line: number } | null;
}

const MIN_SECTION_SIZE = MIN_ROOM_SIZE + MIN_SPACE_BETWEEN_ROOM_AND_ROAD;
const ROAD_HALF_WIDTH = 2;

const other = (axis: Axis): Axis => (axis === 'x' ? 'z' : 'x');
const length = ([start, end]: Range): number => end - start;
const area = (rect: Rect): number => length(rect.x) * length(rect.z);

/** min 以上 max 以下の整数 */
function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** 大きい側を縦横交互に分割し続ける。隣り合う要素は必ず分割線を共有する。 */
function splitSections(): Section[] {
  const sections: Section[] = [];
  let rest: Rect = { x: [0, MAP_SIZE - 1], z: [0, MAP_SIZE - 1] };
  let axis: Axis = Math.random() < 0.5 ? 'x' : 'z';

  while (length(rest[axis]) > MIN_SECTION_SIZE * 2) {
    const [start, end] = rest[axis];
    const line = randomInt(start + MIN_SECTION_SIZE, end - MIN_SECTION_SIZE);
    const near: Rect = { ...rest, [axis]: [start, line] };
    const far: Rect = { ...rest, [axis]: [line, end] };
    const [small, large] = area(near) > area(far) ? [far, near] : [near, far];
    sections.push({ rect: small, split: { axis, line } });
    rest = large;
    axis = other(axis);
  }
  sections.push({ rect: rest, split: null });
  return sections;
}

function placeRoomSide([start, end]: Range): Range {
  const min = start + MIN_SPACE_BETWEEN_ROOM_AND_ROAD;
  const max = end - MIN_SPACE_BETWEEN_ROOM_AND_ROAD + 1;
  const space = max - min;
  const size =
    space > MIN_ROOM_SIZE ? randomInt(MIN_ROOM_SIZE, Math.min(MAX_ROOM_SIZE, space)) : space;
  const offset = randomInt(0, space - size);
  return [min + offset, min + offset + size];
}

function fill(map: MapGrid, { x, z }: Rect, cell: MapCell): void {
  for (let cx = x[0]; cx < x[1]; cx++) map[cx].fill(cell, z[0], z[1]);
}

const randomPosition = ([start, end]: Range): number => randomInt(start, end - 1);

/** 部屋から分割線まで、center を中心とする道を掘る。 */
function carveRoad(map: MapGrid, room: Rect, axis: Axis, line: number, center: number): void {
  const [start, end] = room[axis];
  const across: Range = [center - ROAD_HALF_WIDTH, center + ROAD_HALF_WIDTH + 1];
  const along: Range = line < start ? [line, start] : [end, line];
  fill(map, axis === 'x' ? { x: along, z: across } : { x: across, z: along }, 0);
}

/** 分割線の上を通って 2 本の道をつなぐ。 */
function carveLine(map: MapGrid, axis: Axis, line: number, a: number, b: number): void {
  const on: Range = [line, line + 1];
  const across: Range = [Math.min(a, b), Math.max(a, b) + 1];
  fill(map, axis === 'x' ? { x: on, z: across } : { x: across, z: on }, 0);
}

export function generateMaze(): MazeResult {
  const map: MapGrid = Array.from({ length: MAP_SIZE }, () => new Array<MapCell>(MAP_SIZE).fill(1));
  const sections = splitSections();
  const rooms = sections.map(({ rect }): Rect => ({
    x: placeRoomSide(rect.x),
    z: placeRoomSide(rect.z),
  }));
  for (const room of rooms) fill(map, room, 0);

  sections.forEach(({ split }, i) => {
    if (!split) return;
    const { axis, line } = split;
    const center = randomPosition(rooms[i][other(axis)]);
    carveRoad(map, rooms[i], axis, line, center);

    // 次の区画へは必ず、その次の区画へは同じ分割線に接するときだけつなぐ（回り道になる）。
    for (const j of [i + 1, i + 2]) {
      if (!sections[j]?.rect[axis].includes(line)) continue;
      const target = randomPosition(rooms[j][other(axis)]);
      carveRoad(map, rooms[j], axis, line, target);
      carveLine(map, axis, line, center, target);
    }
  });

  const goalRoom = rooms[randomInt(1, rooms.length - 1)];
  fill(map, goalRoom, 2);
  return { map, startRoom: rooms[0], goalRoom };
}

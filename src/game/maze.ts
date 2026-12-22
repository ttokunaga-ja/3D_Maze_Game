import { Block, BlockWorld, type BlockId } from './blocks';
import { MAP_HEIGHT, MAP_SIZE, MOVE_SPEED } from './config';
import { placeItems } from './items';
import { placeEnemies } from './enemies';
import { random } from './random';

/** 部屋の中心をたどる道のりの目安。角を切って進めるため、実際の最短は約 45 秒になる。 */
const GOAL_DISTANCE = 60 * MOVE_SPEED;

export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}
interface Edge {
  a: number;
  b: number;
  acrossX: boolean;
  line: number;
  low: number;
  high: number;
}
const MIN_SECTION = 60;
const ROAD = 25;
const PASSAGE = 5;

function paint(data: Uint8Array, rect: Rect, id: BlockId) {
  const left = Math.max(1, rect.x);
  const right = Math.min(MAP_SIZE - 1, rect.x + rect.w);
  const bottom = Math.min(MAP_SIZE - 1, rect.z + rect.d);
  for (let z = Math.max(1, rect.z); z < bottom; z++) {
    data.fill(id, z * MAP_SIZE + left, z * MAP_SIZE + right);
  }
}

function sharedEdge(a: Rect, b: Rect, acrossX: boolean) {
  const primary = acrossX ? 'x' : 'z';
  const length = acrossX ? 'w' : 'd';
  const lateral = acrossX ? 'z' : 'x';
  const width = acrossX ? 'd' : 'w';
  const line = a[primary] + a[length] === b[primary] ? b[primary] : a[primary];
  if (a[primary] + a[length] !== b[primary] && b[primary] + b[length] !== a[primary]) return;
  const low = Math.max(a[lateral], b[lateral]);
  const high = Math.min(a[lateral] + a[width], b[lateral] + b[width]);
  if (high > low) return { acrossX, line, low, high };
}

export function generateMaze(seed: number) {
  const rng = random(seed);
  const integer = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const sections: Rect[] = [];
  function split(rect: Rect) {
    const acrossX = rect.w >= rect.d;
    const side = acrossX ? rect.w : rect.d;
    if (side < 2 * MIN_SECTION) {
      sections.push(rect);
      return;
    }
    const cut = integer(
      Math.max(MIN_SECTION, Math.ceil(side * 0.46)),
      Math.min(side - MIN_SECTION, Math.floor(side * 0.54)),
    );
    if (acrossX) {
      split({ ...rect, w: cut });
      split({ ...rect, x: rect.x + cut, w: rect.w - cut });
    } else {
      split({ ...rect, d: cut });
      split({ ...rect, z: rect.z + cut, d: rect.d - cut });
    }
  }
  split({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE });
  const world = new BlockWorld();
  const plane = world.data.subarray(0, MAP_SIZE * MAP_SIZE);
  plane.fill(Block.Border);
  const materials = [Block.Dirt, Block.Rock, Block.Brick];
  const rooms = sections.map((section) => {
    paint(plane, section, materials[integer(0, 2)]);
    const w = integer(30, 50);
    const d = integer(30, 50);
    return {
      x: section.x + integer(4, section.w - w - 4),
      z: section.z + integer(4, section.d - d - 4),
      w,
      d,
    };
  });
  const centers = rooms.map((room) => ({
    x: room.x + Math.floor(room.w / 2),
    z: room.z + Math.floor(room.d / 2),
  }));
  for (const room of rooms) paint(plane, room, Block.Air);

  const edges: Edge[] = [];
  for (let a = 0; a < sections.length; a++)
    for (let b = a + 1; b < sections.length; b++) {
      const edge =
        sharedEdge(sections[a], sections[b], true) ?? sharedEdge(sections[a], sections[b], false);
      if (edge) edges.push({ a, b, ...edge });
    }
  for (let i = edges.length - 1; i > 0; i--) {
    const j = integer(0, i);
    [edges[i], edges[j]] = [edges[j], edges[i]];
  }
  const parent = rooms.map((_, i) => i);
  function root(i: number) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  const extra: Edge[] = [];
  const selected: Edge[] = [];
  for (const edge of edges) {
    const a = root(edge.a),
      b = root(edge.b);
    if (a === b) extra.push(edge);
    else {
      parent[a] = b;
      selected.push(edge);
    }
  }
  selected.push(...extra.slice(0, Math.round(selected.length * 0.2)));
  const graph = rooms.map(() => [] as { room: number; distance: number }[]);
  for (const { a, b, acrossX, line, low, high } of selected) {
    const primary = acrossX ? 'x' : 'z';
    const lateral = acrossX ? 'z' : 'x';
    const first = centers[a],
      second = centers[b];
    const offset = (ROAD - 1) / 2;
    const chooseLane = (index: number) => {
      const room = rooms[index],
        center = centers[index][lateral];
      const min = room[lateral] + offset,
        max = room[lateral] + room[acrossX ? 'd' : 'w'] - offset - 1;
      const preferred = Math.max(low, Math.min(high - 1, center));
      return Math.max(min, Math.min(max, preferred));
    };
    const laneA = chooseLane(a),
      laneB = chooseLane(b);
    function carve(p: number, q: number, length: number, width: number) {
      paint(
        plane,
        acrossX ? { x: p, z: q, w: length, d: width } : { x: q, z: p, w: width, d: length },
        Block.Air,
      );
    }
    const half = (PASSAGE - 1) / 2;
    for (const [center, lane] of [
      [first, laneA],
      [second, laneB],
    ] as const) {
      const end = line + (center[primary] < line ? -1 : 1) * half;
      carve(
        Math.min(end, center[primary]),
        lane - offset,
        Math.abs(end - center[primary]) + 1,
        ROAD,
      );
    }
    carve(line - half, Math.min(laneA, laneB) - half, PASSAGE, Math.abs(laneA - laneB) + PASSAGE);
    const distance =
      Math.abs(first[primary] - second[primary]) +
      Math.abs(first[lateral] - laneA) +
      Math.abs(laneA - laneB) +
      Math.abs(second[lateral] - laneB);
    graph[a].push({ room: b, distance });
    graph[b].push({ room: a, distance });
  }

  const startIndex = integer(0, rooms.length - 1);
  const distances = rooms.map(() => Infinity);
  const visited = new Uint8Array(rooms.length);
  distances[startIndex] = 0;
  for (let count = 0; count < rooms.length; count++) {
    let next = -1;
    for (let i = 0; i < rooms.length; i++)
      if (!visited[i] && (next === -1 || distances[i] < distances[next])) next = i;
    visited[next] = 1;
    for (const { room, distance } of graph[next])
      distances[room] = Math.min(distances[room], distances[next] + distance);
  }
  const center = centers[startIndex];
  let goalIndex = startIndex;
  let gap = Infinity;
  for (let i = 0; i < rooms.length; i++) {
    const difference = Math.abs(distances[i] - GOAL_DISTANCE);
    const straight = Math.hypot(centers[i].x - center.x, centers[i].z - center.z);
    if (difference >= gap || straight < 200) continue;
    gap = difference;
    goalIndex = i;
  }
  for (let y = 1; y < MAP_HEIGHT; y++) world.data.set(plane, y * plane.length);
  placeItems(
    world,
    rooms,
    rooms[startIndex],
    graph.map((edges) => edges.length),
    rng,
  );
  const start = { x: center.x + 0.5, z: center.z + 0.5 };
  return {
    world,
    start,
    enemies: placeEnemies(world, rooms, rooms[startIndex], start, rng),
    goalRoom: rooms[goalIndex],
    rooms,
  };
}

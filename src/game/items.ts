import { Block, type BlockWorld } from './blocks';
import { EYE_HEIGHT, MAP_SIZE } from './config';
import { collides } from './player';
import { raycast } from './raycast';

interface Room {
  x: number;
  z: number;
  w: number;
  d: number;
}

const sides = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function placeItems(
  world: BlockWorld,
  rooms: Room[],
  start: Room,
  degrees: number[],
  rng: () => number,
) {
  const items = [
    ...Array<typeof Block.PickStone>(10).fill(Block.PickStone),
    ...Array<typeof Block.PickIron>(7).fill(Block.PickIron),
    ...Array<typeof Block.PickDiamond>(3).fill(Block.PickDiamond),
    ...Array<typeof Block.Heal>(10).fill(Block.Heal),
    ...Array<typeof Block.Time>(10).fill(Block.Time),
  ];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const ordered = rooms.map((room, i) => ({ room, order: rng() + Number(degrees[i] !== 1) }));
  ordered.sort((a, b) => a.order - b.order);
  const placed: { x: number; z: number }[] = [];
  const counts = [0, 0, 0, 0];

  function place(room: Room, limit: number) {
    const first = Math.floor(rng() * sides.length);
    for (let s = 0; s < sides.length; s++) {
      const [dx, dz] = sides[(first + s) % sides.length];
      const width = dx ? room.d : room.w;
      const offset = Math.floor(rng() * width);
      for (let i = 0; i < width; i++) {
        const lateral = (offset + i) % width;
        const x = room.x + (dx ? (dx > 0 ? -1 : room.w) : lateral);
        const z = room.z + (dz ? (dz > 0 ? -1 : room.d) : lateral);
        const quadrant = Number(x >= MAP_SIZE / 2) + 2 * Number(z >= MAP_SIZE / 2);
        if (counts[quadrant] >= limit) continue;
        if (
          x >= start.x - 1 &&
          x <= start.x + start.w &&
          z >= start.z - 1 &&
          z <= start.z + start.d
        )
          continue;
        const block = world.get(x, 0, z);
        if (block === Block.Air || block === Block.Border) continue;
        if (world.isSolid(x + dx, 0, z + dz) || collides(world, x + 0.5 + 3 * dx, z + 0.5 + 3 * dz))
          continue;
        if (placed.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 144)) continue;
        const y = 1 + Math.floor(rng() * 4);
        const hit = raycast(
          world,
          x + 0.5 + 3 * dx,
          EYE_HEIGHT,
          z + 0.5 + 3 * dz,
          -3 * dx,
          y + 0.2 - EYE_HEIGHT,
          -3 * dz,
        );
        if (hit?.x !== x || hit.y !== y || hit.z !== z) continue;
        world.set(x, y, z, items[placed.length]);
        placed.push({ x, z });
        counts[quadrant]++;
        return true;
      }
    }
    return false;
  }

  for (const { room } of ordered) {
    if (room !== start) place(room, 10);
    if (placed.length === items.length) return;
  }
  for (const { room } of ordered) {
    while (placed.length < items.length && room !== start && place(room, 10)) {
      // 部屋の分布が偏った場合は、同じ部屋の離れた壁も使う。
    }
    if (placed.length === items.length) return;
  }
}

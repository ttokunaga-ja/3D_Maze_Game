import type { BlockWorld } from './blocks';
import { EYE_HEIGHT, MOVE_SPEED, PLAYER_DIAMETER, PLAYER_HEIGHT } from './config';
import type { Rect } from './maze';
import { collides, slide } from './player';
import { raycast, REACH } from './raycast';

interface Point {
  x: number;
  z: number;
}
const COUNT = 20;
const SIGHT = 50;
const buffer = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };

export function placeEnemies(
  world: BlockWorld,
  rooms: Rect[],
  startRoom: Rect,
  start: Point,
  rng: () => number,
) {
  const ordered = rooms
    .filter((room) => room !== startRoom)
    .map((room) => ({ room, order: rng() }));
  ordered.sort((a, b) => a.order - b.order);
  const points: Point[] = [];
  for (const { room } of ordered) {
    for (let i = 0; i < 12; i++) {
      const x = room.x + 2 + rng() * (room.w - 4);
      const z = room.z + 2 + rng() * (room.d - 4);
      const dx = x - start.x,
        dz = z - start.z;
      const distance = Math.hypot(dx, dz);
      if (
        distance < 60 ||
        collides(world, x, z) ||
        !raycast(world, start.x, EYE_HEIGHT, start.z, dx, 0, dz, buffer, distance)
      )
        continue;
      points.push({ x, z });
      break;
    }
    if (points.length === COUNT) break;
  }
  return points;
}

const createUnit = ({ x, z }: Point, i: number) => ({
  x,
  z,
  targetX: x,
  targetZ: z,
  yaw: 0,
  hp: 100,
  stride: 0,
  bob: 0,
  flash: 0,
  mode: 'idle' as 'idle' | 'chasing' | 'searching',
  sight: (i / COUNT) * 0.1,
  windup: 0.75,
  blocked: 0,
});

export class Enemies {
  readonly units: ReturnType<typeof createUnit>[];
  private cooldown = 0;
  /** 直前の攻撃が当たった敵。 */
  hit?: Enemies['units'][number];

  constructor(
    private readonly world: BlockWorld,
    points: Point[],
  ) {
    this.units = points.map(createUnit);
  }

  update(dt: number, x: number, z: number) {
    this.cooldown -= dt;
    let damage = 0;
    for (const unit of this.units) {
      if (!unit.hp) continue;
      unit.flash = Math.max(0, unit.flash - dt);
      const dx = x - unit.x,
        dz = z - unit.z;
      const distance = Math.hypot(dx, dz);
      unit.sight -= dt;
      if (distance > SIGHT || unit.sight <= 0) {
        if (unit.sight <= 0) unit.sight += 0.1;
        if (
          distance <= SIGHT &&
          !raycast(this.world, unit.x, EYE_HEIGHT, unit.z, dx, 0, dz, buffer, distance)
        ) {
          unit.mode = 'chasing';
          unit.targetX = x;
          unit.targetZ = z;
          unit.blocked = 0;
        } else if (unit.mode === 'chasing') unit.mode = 'searching';
      }
      const chasing = unit.mode === 'chasing';
      if (chasing && distance <= 9) {
        unit.windup -= dt;
        if (unit.windup <= 1e-9) {
          if (!raycast(this.world, unit.x, EYE_HEIGHT, unit.z, dx, 0, dz, buffer, distance))
            damage += 10;
          unit.windup += 1.5;
        }
      } else unit.windup = 0.75;
      unit.bob = 0;
      if (unit.mode === 'idle') continue;
      const tx = unit.targetX - unit.x,
        tz = unit.targetZ - unit.z;
      const remaining = Math.hypot(tx, tz);
      if (!chasing && remaining < 0.05) {
        unit.mode = 'idle';
        continue;
      }
      if (!remaining) continue;
      const angle = Math.atan2(tx, tz) - unit.yaw;
      unit.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-10 * dt));
      const step = Math.min(
        dt * MOVE_SPEED * 0.45,
        remaining,
        chasing ? Math.max(0, Math.min(distance, remaining) - 6) : remaining,
      );
      if (step) {
        const oldX = unit.x,
          oldZ = unit.z;
        slide(this.world, unit, (tx * step) / remaining, (tz * step) / remaining);
        const moved = Math.hypot(unit.x - oldX, unit.z - oldZ);
        unit.stride += moved * 2;
        if (moved) unit.bob = Math.sin(unit.stride) * 0.12;
        if (!chasing) {
          unit.blocked = moved > step * 0.05 ? 0 : unit.blocked + dt;
          if (unit.blocked >= 0.5) unit.mode = 'idle';
        }
      }
    }

    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      if (!a.hp) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        if (!b.hp) continue;
        const dx = a.x - b.x,
          dz = a.z - b.z;
        const squared = dx * dx + dz * dz;
        if (squared >= PLAYER_DIAMETER ** 2) continue;
        const distance = Math.sqrt(squared);
        const push = Math.min(6 * dt, (PLAYER_DIAMETER - distance) / 2);
        const sx = distance ? (dx / distance) * push : push;
        const sz = distance ? (dz / distance) * push : 0;
        slide(this.world, a, sx, sz);
        slide(this.world, b, -sx, -sz);
      }
    }
    return damage;
  }

  attack(x: number, z: number, dx: number, dy: number, dz: number) {
    this.hit = undefined;
    const length = Math.hypot(dx, dy, dz);
    if (!length) return false;
    dx /= length;
    dy /= length;
    dz /= length;
    const a = dx * dx + dz * dz;
    let nearest = REACH;
    let target;
    for (const unit of this.units) {
      if (!unit.hp) continue;
      const ox = x - unit.x,
        oz = z - unit.z;
      const b = ox * dx + oz * dz;
      const c = ox * ox + oz * oz - 2.1 ** 2;
      const discriminant = b * b - a * c;
      if (discriminant < 0 || (!a && c > 0)) continue;
      const root = Math.sqrt(discriminant);
      const y0 = (-0.15 - EYE_HEIGHT) / dy,
        y1 = (PLAYER_HEIGHT + 0.15 - EYE_HEIGHT) / dy;
      const enter = Math.max(0, a ? (-b - root) / a : 0, dy ? Math.min(y0, y1) : 0);
      const exit = Math.min(a ? (-b + root) / a : Infinity, dy ? Math.max(y0, y1) : Infinity);
      if (enter <= exit && enter <= nearest) {
        nearest = enter;
        target = unit;
      }
    }
    if (!target || raycast(this.world, x, EYE_HEIGHT, z, dx, dy, dz, buffer, nearest)) return false;
    if (this.cooldown <= 1e-9) {
      this.cooldown = 0.3;
      target.hp = Math.max(0, target.hp - 30);
      target.flash = 1.5;
      this.hit = target;
    }
    return true;
  }
}

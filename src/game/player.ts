import type { BlockWorld } from './blocks';
import { MOVE_SPEED, PLAYER_DIAMETER, PLAYER_HEIGHT } from './config';

export interface PlayerInput {
  strafe: number;
  forward: number;
  yaw: number;
  pitch: number;
}
const radius = PLAYER_DIAMETER / 2;
const maxPitch = (89 * Math.PI) / 180;

export function collides(world: BlockWorld, x: number, z: number): boolean {
  for (let bz = Math.floor(z - radius); bz <= Math.floor(z + radius); bz++) {
    const dz = Math.max(bz - z, 0, z - bz - 1);
    for (let bx = Math.floor(x - radius); bx <= Math.floor(x + radius); bx++) {
      const dx = Math.max(bx - x, 0, x - bx - 1);
      if (dx * dx + dz * dz >= radius * radius) continue;
      for (let y = 0; y < PLAYER_HEIGHT; y++) if (world.isSolid(bx, y, bz)) return true;
    }
  }
  return false;
}

export class Player {
  yaw = 0;
  pitch = 0;

  constructor(
    private readonly world: BlockWorld,
    public x: number,
    public z: number,
  ) {}

  update(dt: number, input: PlayerInput) {
    this.yaw += input.yaw;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch + input.pitch));
    if (!input.strafe && !input.forward) return;
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    const distance = (MOVE_SPEED * dt) / Math.max(1, Math.hypot(input.strafe, input.forward));
    const steps = Math.max(1, Math.ceil(distance / 0.25));
    const dx = ((input.strafe * cos - input.forward * sin) * distance) / steps;
    const dz = ((-input.strafe * sin - input.forward * cos) * distance) / steps;
    for (let i = 0; i < steps; i++) {
      if (dx && !collides(this.world, this.x + dx, this.z)) this.x += dx;
      if (dz && !collides(this.world, this.x, this.z + dz)) this.z += dz;
    }
  }
}

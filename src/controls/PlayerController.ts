import * as THREE from 'three';
import { BLOCK_SIZE, MOVE_SPEED, ROTATE_SPEED } from '../config/constants';
import type { MapGrid } from '../types';
import { canStandAtWorld } from '../world/MapUtils';
import type { InputState } from './InputState';

const PLAYER_RADIUS = BLOCK_SIZE * 0.35;

export class PlayerController {
  /** 前方向の単位ベクトル（rotation.y=0 で -Z 方向） */
  readonly forward = new THREE.Vector3(0, 0, -1);
  isMoving = false;

  constructor(
    private group: THREE.Group,
    private input: InputState,
    private map: MapGrid,
  ) {}

  update(dt: number): void {
    const { input, group } = this;

    // 押した時間に線形比例して回転（速度一定）
    const turn = Number(input.isPressed('a')) - Number(input.isPressed('d'));
    group.rotation.y += turn * ROTATE_SPEED * dt;
    this.forward.set(-Math.sin(group.rotation.y), 0, -Math.cos(group.rotation.y));

    const move = Number(input.isPressed('w')) - Number(input.isPressed('s'));
    this.isMoving = move !== 0;
    if (this.isMoving) {
      const step = MOVE_SPEED * dt * move;
      this.tryMove(this.forward.x * step, this.forward.z * step);
    }
  }

  private tryMove(dx: number, dz: number): void {
    const { position } = this.group;
    // Axis-separated movement: try X then Z so we slide along walls.
    if (this.canStandWithRadius(position.x + dx, position.z)) position.x += dx;
    if (this.canStandWithRadius(position.x, position.z + dz)) position.z += dz;
  }

  private canStandWithRadius(x: number, z: number): boolean {
    const r = PLAYER_RADIUS;
    return (
      canStandAtWorld(this.map, x, z) &&
      canStandAtWorld(this.map, x + r, z) &&
      canStandAtWorld(this.map, x - r, z) &&
      canStandAtWorld(this.map, x, z + r) &&
      canStandAtWorld(this.map, x, z - r)
    );
  }
}

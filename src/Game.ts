import * as THREE from 'three';
import {
  ATTACK_RANGE,
  BREAK_RANGE,
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
  CAMERA_LOOK_AHEAD,
  ENEMY_DAMAGE,
  ENEMY_DAMAGE_INTERVAL_MS,
  ENEMY_MOVE_SPEED,
  ENEMY_ROTATE_SPEED,
  ENEMY_STOP_DISTANCE,
  ENEMY_VIEW_RANGE,
  HEAL_AMOUNT,
  INITIAL_HP,
  ITEM_PICKUP_RADIUS,
  MAP_SIZE,
  MAX_HP,
  PLAYER_DAMAGE,
  PLAYER_EYE_Y,
  TIME_BONUS_SECONDS,
  TIME_LIMIT_SECONDS,
  WALL_BREAKER_CHARGES_PER_PICKUP,
} from './config/constants';
import { InputState } from './controls/InputState';
import { PlayerController } from './controls/PlayerController';
import { animateLegs, createRobot, type Robot } from './entities/Robot';
import { createEnemy, setEnemyState, updateHpBar, type Enemy } from './entities/Enemy';
import { createItem, updateItemAnimation, type ItemEntity } from './entities/Item';
import { generateMaze, type MazeResult } from './maze/MazeGenerator';
import { MazeView } from './scene/MazeView';
import { setupLights } from './scene/Lighting';
import { createSceneContext, type SceneContext } from './scene/Renderer';
import type { GameResult, Inventory, ItemKind } from './types';
import { HUD } from './ui/HUD';
import { Minimap } from './ui/Minimap';
import {
  canStandAtWorld,
  cellToWorld,
  hasWallBetween,
  isWall,
  worldToCell,
} from './world/MapUtils';

const ITEM_SPAWN_TABLE: { kind: ItemKind; count: number }[] = [
  { kind: 'wallBreaker', count: 5 },
  { kind: 'healPotion', count: 3 },
  { kind: 'timeBonus', count: 2 },
];
const ENEMY_COUNT = 5;

const tmpVec = new THREE.Vector3();

export class Game {
  private ctx: SceneContext;
  private hud: HUD;
  private minimap: Minimap;
  private input: InputState;

  private maze!: MazeResult;
  private mazeView!: MazeView;
  private robot!: Robot;
  private controller!: PlayerController;

  private items: ItemEntity[] = [];
  private enemies: Enemy[] = [];

  private inventory: Inventory = { wallBreaker: 0 };
  private hp = INITIAL_HP;
  private timeRemaining = TIME_LIMIT_SECONDS;
  private finished = false;

  private lastTickMs = 0;

  constructor(
    canvas: HTMLCanvasElement,
    hudRoot: HTMLElement,
    minimapCanvas: HTMLCanvasElement,
    mobileActionButton: HTMLElement,
  ) {
    this.ctx = createSceneContext(canvas);
    setupLights(this.ctx.scene);
    this.hud = new HUD(hudRoot);
    this.minimap = new Minimap(minimapCanvas);
    this.input = new InputState();

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.input.triggerAction();
    });
    mobileActionButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.input.triggerAction();
    });
  }

  start(): void {
    this.spawnMaze();
    this.spawnRobot();
    this.spawnEntities();
    this.updateCamera(1);
    this.lastTickMs = performance.now();
    requestAnimationFrame(this.tick);
  }

  private spawnMaze(): void {
    this.maze = generateMaze();
    this.mazeView = new MazeView(this.ctx.scene, this.maze);
  }

  private spawnRobot(): void {
    this.robot = createRobot();
    const { x, z } = this.maze.startRoom;
    this.robot.group.position.set(
      cellToWorld(Math.floor((x[0] + x[1]) / 2)),
      PLAYER_EYE_Y,
      cellToWorld(Math.floor((z[0] + z[1]) / 2)),
    );
    this.robot.group.rotation.y = 0;
    this.ctx.scene.add(this.robot.group);

    this.controller = new PlayerController(this.robot.group, this.input, this.maze.map);
  }

  private spawnEntities(): void {
    const { map, startRoom } = this.maze;
    const cells: { x: number; z: number }[] = [];
    for (let x = 0; x < MAP_SIZE; x++) {
      for (let z = 0; z < MAP_SIZE; z++) {
        const inStart =
          x >= startRoom.x[0] && x < startRoom.x[1] && z >= startRoom.z[0] && z < startRoom.z[1];
        if (map[x][z] === 0 && !inStart) cells.push({ x, z });
      }
    }
    const takePosition = (): THREE.Vector3 => {
      const [cell] = cells.splice(Math.floor(Math.random() * cells.length), 1);
      return new THREE.Vector3(cellToWorld(cell.x), 0, cellToWorld(cell.z));
    };

    for (const { kind, count } of ITEM_SPAWN_TABLE) {
      for (let i = 0; i < count; i++) this.items.push(createItem(kind, takePosition()));
    }
    for (let i = 0; i < ENEMY_COUNT; i++) this.enemies.push(createEnemy(takePosition()));
    for (const { group } of [...this.items, ...this.enemies]) this.ctx.scene.add(group);
  }

  private tick = (nowMs: number): void => {
    if (this.finished) return;
    requestAnimationFrame(this.tick);
    const frameSeconds = Math.max(0, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;
    // 残り時間は実時間で減らし、移動量だけは処理落ち時に壁を飛び越えないよう制限する。
    const dt = Math.min(frameSeconds, 0.1);
    const elapsed = nowMs / 1000;

    this.controller.update(dt);
    animateLegs(this.robot, this.controller.isMoving, elapsed);
    this.updateTimer(frameSeconds);
    this.updateEnemies(dt);
    this.checkItemPickups();
    this.handleAction();
    this.checkGoal();
    // 60fps で 1 フレームに 25% 近づく速さを、フレームレートによらず保つ。
    this.updateCamera(1 - 0.75 ** (dt * 60));

    for (const it of this.items) updateItemAnimation(it, elapsed);

    this.hud.update(this.hp, this.timeRemaining, this.inventory);
    this.minimap.draw(this.maze.map, this.robot.group.position.x, this.robot.group.position.z, {
      enemies: this.enemies,
      items: this.items,
    });

    this.ctx.renderer.render(this.ctx.scene, this.ctx.camera);
  };

  private updateTimer(elapsedSeconds: number): void {
    this.timeRemaining = Math.max(0, this.timeRemaining - elapsedSeconds);
    if (this.timeRemaining === 0) this.endGame('timeup');
  }

  /** follow: 目標位置へ近づく割合（1 で即座に移動） */
  private updateCamera(follow: number): void {
    const { camera } = this.ctx;
    const { position } = this.robot.group;
    const { forward } = this.controller;

    const desired = tmpVec.copy(position).addScaledVector(forward, -CAMERA_DISTANCE);
    desired.y += CAMERA_HEIGHT;
    camera.position.lerp(desired, follow);

    const lookAt = tmpVec.copy(position).addScaledVector(forward, CAMERA_LOOK_AHEAD);
    lookAt.y += CAMERA_HEIGHT * 0.35;
    camera.lookAt(lookAt);
  }

  private updateEnemies(dt: number): void {
    const player = this.robot.group.position;
    const now = performance.now();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const ep = enemy.group.position;
      const dist = ep.distanceTo(player);
      const inView = dist <= ENEMY_VIEW_RANGE;
      const lineOfSight = !hasWallBetween(this.maze.map, ep.x, ep.z, player.x, player.z);
      const visible = inView && lineOfSight;

      // Hide the enemy entirely when a wall is between it and the player so its
      // silhouette and HP bar cannot leak through walls.
      enemy.group.visible = lineOfSight;

      if (visible) {
        enemy.lastSeenPlayerPosition = player.clone();
        setEnemyState(enemy, 'chasing');
      } else if (enemy.state === 'chasing' && dist > ENEMY_VIEW_RANGE * 1.4) {
        setEnemyState(enemy, 'idle');
        enemy.lastSeenPlayerPosition = null;
      }

      const target = visible ? player : enemy.lastSeenPlayerPosition;
      if (target) {
        const dir = tmpVec.subVectors(target, ep);
        dir.y = 0;
        const dirLen = dir.length();
        if (dirLen > ENEMY_STOP_DISTANCE) {
          dir.divideScalar(dirLen);
          const step = Math.min(ENEMY_MOVE_SPEED * dt, dirLen - ENEMY_STOP_DISTANCE);
          const nx = ep.x + dir.x * step;
          const nz = ep.z + dir.z * step;
          if (canStandAtWorld(this.maze.map, nx, nz)) {
            ep.x = nx;
            ep.z = nz;
          }
          this.faceTowards(enemy.group, dir.x, dir.z, dt);
        }

        if (visible && dist <= ENEMY_STOP_DISTANCE * 1.5) {
          if (now - enemy.lastAttackTime >= ENEMY_DAMAGE_INTERVAL_MS) {
            enemy.lastAttackTime = now;
            this.takeDamage(ENEMY_DAMAGE);
          }
        }
      }

      if (enemy.hp <= 0) {
        this.ctx.scene.remove(enemy.group);
        this.enemies.splice(i, 1);
      }
    }
  }

  private faceTowards(group: THREE.Object3D, dx: number, dz: number, dt: number): void {
    const target = Math.atan2(-dx, -dz);
    let diff = target - group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const max = ENEMY_ROTATE_SPEED * dt;
    if (Math.abs(diff) < max) group.rotation.y = target;
    else group.rotation.y += Math.sign(diff) * max;
  }

  private checkItemPickups(): void {
    const player = this.robot.group.position;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      const ip = item.group.position;
      const dx = ip.x - player.x;
      const dz = ip.z - player.z;
      if (dx * dx + dz * dz > ITEM_PICKUP_RADIUS * ITEM_PICKUP_RADIUS) continue;

      // 即時効果アイテムは満タンなら拾わない
      if (item.kind === 'healPotion' && this.hp >= MAX_HP) continue;

      this.applyPickup(item.kind);
      this.ctx.scene.remove(item.group);
      this.items.splice(i, 1);
    }
  }

  private applyPickup(kind: ItemKind): void {
    switch (kind) {
      case 'wallBreaker':
        this.inventory.wallBreaker += WALL_BREAKER_CHARGES_PER_PICKUP;
        this.hud.pushToast(`🔨 +${WALL_BREAKER_CHARGES_PER_PICKUP}`, '#ffc488');
        break;
      case 'healPotion':
        this.hp = Math.min(MAX_HP, this.hp + HEAL_AMOUNT);
        this.hud.pushToast(`❤ +${HEAL_AMOUNT} HP`, '#ff86a0');
        break;
      case 'timeBonus':
        this.timeRemaining += TIME_BONUS_SECONDS;
        this.hud.pushToast(`⏱ +${TIME_BONUS_SECONDS}s`, '#86c8ff');
        break;
    }
  }

  private handleAction(): void {
    if (!this.input.consumeAction()) return;

    const enemy = this.findEnemyInFront();
    if (enemy) {
      enemy.hp -= PLAYER_DAMAGE;
      updateHpBar(enemy.hpBar, Math.max(0, enemy.hp / enemy.maxHp));
      this.hud.flash('rgba(255, 200, 80, 0.18)');
      return;
    }

    const wallCell = this.findWallInFront();
    if (wallCell) {
      if (this.inventory.wallBreaker > 0) {
        this.maze.map[wallCell.x][wallCell.z] = 0;
        this.mazeView.rebuildWalls();
        this.inventory.wallBreaker -= 1;
        this.hud.flash('rgba(160, 220, 255, 0.18)');
      } else {
        this.hud.pushToast('🔨 必要', '#ffb0b0', 900);
        this.hud.flash('rgba(255, 80, 80, 0.18)');
      }
      return;
    }

    this.hud.flash('rgba(180, 180, 180, 0.12)');
  }

  private findEnemyInFront(): Enemy | null {
    const player = this.robot.group.position;
    const { forward } = this.controller;
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const dx = e.group.position.x - player.x;
      const dz = e.group.position.z - player.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > ATTACK_RANGE) continue;
      const nx = dx / (dist || 1);
      const nz = dz / (dist || 1);
      const dot = forward.x * nx + forward.z * nz;
      if (dot < 0.3) continue; // 視界外
      if (dist < bestDist) {
        bestDist = dist;
        best = e;
      }
    }
    return best;
  }

  private findWallInFront(): { x: number; z: number } | null {
    const player = this.robot.group.position;
    const { forward } = this.controller;
    const steps = 6;
    const stepLen = BREAK_RANGE / steps;
    for (let i = 1; i <= steps; i++) {
      const wx = player.x + forward.x * stepLen * i;
      const wz = player.z + forward.z * stepLen * i;
      const cx = worldToCell(wx);
      const cz = worldToCell(wz);
      if (isWall(this.maze.map, cx, cz)) {
        return { x: cx, z: cz };
      }
    }
    return null;
  }

  private takeDamage(amount: number): void {
    this.hp -= amount;
    this.hud.flash('rgba(255, 60, 60, 0.25)');
    if (this.hp <= 0) {
      this.hp = 0;
      this.endGame('lose');
    }
  }

  private checkGoal(): void {
    const p = this.robot.group.position;
    if (this.maze.map[worldToCell(p.x)][worldToCell(p.z)] === 2) this.endGame('win');
  }

  private endGame(result: GameResult): void {
    if (this.finished) return;
    this.finished = true;
    setTimeout(() => {
      const msg =
        result === 'win' ? 'Game Clear!' : result === 'lose' ? 'Game Over...' : 'Time Up!';
      window.alert(msg);
      window.location.reload();
    }, 50);
  }
}

import * as THREE from 'three';
import { BLOCK_SIZE, FLOOR_Y, MAP_SIZE, TILE_SIZE, TILES_PER_TEXTURE } from '../config/constants';
import type { MazeResult, Rect } from '../maze/MazeGenerator';
import { cellToWorld } from '../world/MapUtils';
import { createBlockTexture } from './blockTexture';
import { buildWallGeometry } from './wallGeometry';

// 床と重なってもちらつかない高さ
const GOAL_Y = FLOOR_Y + 0.5;

export class MazeView {
  private walls: THREE.Mesh;

  constructor(
    scene: THREE.Scene,
    private maze: MazeResult,
  ) {
    const map = createBlockTexture();
    this.walls = new THREE.Mesh(
      buildWallGeometry(maze.map),
      new THREE.MeshStandardMaterial({ map, color: 0x8a5630, roughness: 0.9, metalness: 0.05 }),
    );
    // 床は壁の下にも敷き、壁を壊したときに足さずに済ませる。
    const floor = createGround(
      { x: [0, MAP_SIZE], z: [0, MAP_SIZE] },
      FLOOR_Y,
      new THREE.MeshStandardMaterial({ map, color: 0x9a9ba3, roughness: 0.95, metalness: 0 }),
    );
    const goal = createGround(
      maze.goalRoom,
      GOAL_Y,
      new THREE.MeshStandardMaterial({
        map,
        color: 0x4cff70,
        emissive: 0x1a8a3a,
        emissiveIntensity: 0.6,
        roughness: 0.7,
      }),
    );
    scene.add(this.walls, floor, goal);
  }

  /** マップの壁が変わったあとに呼ぶ。 */
  rebuildWalls(): void {
    this.walls.geometry.dispose();
    this.walls.geometry = buildWallGeometry(this.maze.map);
  }
}

/** マスの範囲を覆う 1 枚の水平面。 */
function createGround({ x, z }: Rect, y: number, material: THREE.Material): THREE.Mesh {
  const width = (x[1] - x[0]) * BLOCK_SIZE;
  const depth = (z[1] - z[0]) * BLOCK_SIZE;
  const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  const uv = geometry.getAttribute('uv');
  const repeat = TILE_SIZE * TILES_PER_TEXTURE;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * width) / repeat, (uv.getY(i) * depth) / repeat);
  }
  const ground = new THREE.Mesh(geometry, material);
  ground.position.set(cellToWorld((x[0] + x[1] - 1) / 2), y, cellToWorld((z[0] + z[1] - 1) / 2));
  return ground;
}

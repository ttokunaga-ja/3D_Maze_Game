import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  type ShaderMaterial,
} from 'three';
import type { Dig } from '../game/mining';
import type { generateMaze } from '../game/maze';
import { CHUNK_SIZE, CHUNKS_PER_SIDE, FOG_DISTANCE, MAP_SIZE } from '../game/config';
import { FLOOR_LAYER, GOAL_LAYER } from './blockTextures';
import { buildChunkMesh } from './chunkMesh';

export class MazeView extends Group {
  private readonly chunks = new Array<Mesh<BufferGeometry, ShaderMaterial> | undefined>(
    CHUNKS_PER_SIDE ** 2,
  );

  constructor(
    private readonly maze: ReturnType<typeof generateMaze>,
    private readonly material: ShaderMaterial,
  ) {
    super();
    for (let z = 0; z < CHUNKS_PER_SIDE; z++)
      for (let x = 0; x < CHUNKS_PER_SIDE; x++) this.rebuildChunk(x, z);
    this.addFloor(0, 0, MAP_SIZE, MAP_SIZE, 0, FLOOR_LAYER);
    const { x, z, w, d } = maze.goalRoom;
    this.addFloor(x, z, w, d, 0.01, GOAL_LAYER);
  }

  private addFloor(x: number, z: number, w: number, d: number, y: number, layer: number) {
    const geometry = new PlaneGeometry(w, d);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
    geometry.setAttribute('layer', new BufferAttribute(new Uint8Array(4).fill(layer), 1));
    geometry.setAttribute('shade', new BufferAttribute(new Float32Array(4).fill(1), 1));
    const mesh = new Mesh(geometry, this.material);
    mesh.position.set(x + w / 2, y, z + d / 2);
    this.add(mesh);
  }

  latestRebuild = 0;
  longestRebuild = 0;

  rebuild(dig: Dig, started: number) {
    for (const chunk of dig.chunks)
      this.rebuildChunk(chunk % CHUNKS_PER_SIDE, Math.floor(chunk / CHUNKS_PER_SIDE));
    const end = performance.now();
    this.latestRebuild = end - started;
    this.longestRebuild = Math.max(this.longestRebuild, this.latestRebuild);
  }

  private rebuildChunk(cx: number, cz: number) {
    const index = cz * CHUNKS_PER_SIDE + cx;
    const old = this.chunks[index];
    if (old) {
      this.remove(old);
      old.geometry.dispose();
      this.chunks[index] = undefined;
    }
    const { positions, uvs, layers, shade, indices } = buildChunkMesh(this.maze.world, cx, cz);
    if (!indices.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
    geometry.setAttribute('layer', new BufferAttribute(layers, 1));
    geometry.setAttribute('shade', new BufferAttribute(shade, 1));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, this.material);
    mesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    this.chunks[index] = mesh;
    this.add(mesh);
  }

  cullByDistance(x: number, z: number) {
    for (const mesh of this.chunks) {
      if (!mesh) continue;
      const dx = Math.max(mesh.position.x - x, 0, x - mesh.position.x - CHUNK_SIZE);
      const dz = Math.max(mesh.position.z - z, 0, z - mesh.position.z - CHUNK_SIZE);
      mesh.visible = dx * dx + dz * dz < FOG_DISTANCE ** 2;
    }
  }
}

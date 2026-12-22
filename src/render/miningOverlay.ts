import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
} from 'three';
import type { BlockWorld } from '../game/blocks';
import { MAP_HEIGHT, MAP_SIZE } from '../game/config';
import type { Mining } from '../game/mining';

const strides = [1, MAP_SIZE * MAP_SIZE, MAP_SIZE];
const LIFT = 0.004;

const cracks = [
  [
    [15, 18],
    [14, 13],
    [18, 9],
    [17, 5],
    [21, 0],
  ],
  [
    [14, 13],
    [8, 12],
    [5, 8],
    [0, 7],
  ],
  [
    [15, 18],
    [21, 20],
    [24, 16],
    [31, 14],
  ],
  [
    [15, 18],
    [12, 23],
    [14, 27],
    [10, 31],
  ],
  [
    [21, 20],
    [24, 25],
    [29, 25],
    [31, 29],
  ],
  [
    [8, 12],
    [5, 17],
    [6, 20],
    [0, 24],
  ],
  [
    [18, 9],
    [24, 8],
    [26, 3],
    [31, 3],
  ],
  [
    [12, 23],
    [6, 25],
    [4, 31],
  ],
];

/** 1 回で壊れる範囲の表面全体に、輪郭とひびを重ねる。 */
export class MiningOverlay extends Group {
  private readonly surfaces = Array.from({ length: 5 }, (_, stage) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    for (let i = 0; i <= (stage * 7) / 4; i++) {
      const path = cracks[i];
      for (let j = 1; j < path.length; j++) {
        const [x, y] = path[j - 1];
        const [ex, ey] = path[j];
        const steps = Math.max(Math.abs(ex - x), Math.abs(ey - y));
        for (let k = 0; k <= steps; k++) {
          const px = Math.round(x + ((ex - x) * k) / steps);
          const py = Math.round(y + ((ey - y) * k) / steps);
          ctx.fillStyle = '#f0e4cd';
          ctx.fillRect(px + 1, py, 1, 1);
          ctx.fillStyle = '#170e0b';
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
    const texture = new CanvasTexture(canvas);
    texture.magFilter = NearestFilter;
    return texture;
  });
  private readonly cracks = new Mesh(
    new BufferGeometry(),
    new MeshBasicMaterial({
      map: this.surfaces[0],
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  private readonly outline = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  private revision = 0;

  constructor(private readonly world: BlockWorld) {
    super();
    this.add(this.cracks, this.outline);
  }

  disposeTextures() {
    for (const texture of this.surfaces) texture.dispose();
  }

  update(mining: Mining) {
    this.visible = mining.range.length > 0;
    if (!this.visible) return;
    if (this.revision !== mining.revision) {
      this.revision = mining.revision;
      this.rebuild(mining.range);
    }
    this.cracks.visible = mining.progress > 0;
    if (this.cracks.visible)
      this.cracks.material.map = this.surfaces[Math.min(4, Math.floor(mining.progress * 5))];
  }

  private rebuild(range: number[]) {
    const { data } = this.world;
    const inside = new Set(range);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const lines: number[] = [];
    // 描画の桁落ちを避けるため、範囲の近くを原点にする。
    const originX = range[0] % MAP_SIZE;
    const originZ = Math.floor(range[0] / MAP_SIZE) % MAP_SIZE;
    this.position.set(originX, 0, originZ);
    const cell = [0, 0, 0];
    const open = (index: number, y: number) => y >= 0 && y < MAP_HEIGHT && data[index] === 0;

    for (const index of range) {
      cell[0] = (index % MAP_SIZE) - originX;
      cell[1] = Math.floor(index / strides[1]);
      cell[2] = (Math.floor(index / MAP_SIZE) % MAP_SIZE) - originZ;
      // ひびの向きをブロックごとに変え、同じ模様の繰り返しに見せない。
      const turn = (index * 7 + cell[1]) & 3;
      for (let axis = 0; axis < 3; axis++)
        for (let sign = -1; sign <= 1; sign += 2) {
          const faceY = cell[1] + (axis === 1 ? sign : 0);
          if (!open(index + sign * strides[axis], faceY)) continue;
          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const corner = (cu: number, cv: number, out: number[]) => {
            const point = [0, 0, 0];
            point[axis] = cell[axis] + (sign > 0 ? 1 + LIFT : -LIFT);
            point[u] = cell[u] + cu;
            point[v] = cell[v] + cv;
            out.push(point[0], point[1], point[2]);
          };
          const first = positions.length / 3;
          for (let k = 0; k < 4; k++) {
            corner(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0, positions);
            const t = (k + turn) & 3;
            uvs.push(t === 1 || t === 2 ? 1 : 0, t >= 2 ? 1 : 0);
          }
          if (sign > 0) indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
          else indices.push(first, first + 2, first + 1, first, first + 3, first + 2);

          // 同じ平面で範囲が続く辺は引かず、範囲の外形だけを残す。
          for (const along of [u, v])
            for (let end = 0; end < 2; end++) {
              const next = index + (end ? 1 : -1) * strides[along];
              const nextY = along === 1 ? faceY + (end ? 1 : -1) : faceY;
              if (inside.has(next) && open(next + sign * strides[axis], nextY)) continue;
              for (let k = 0; k < 2; k++)
                corner(along === u ? end : k, along === u ? k : end, lines);
            }
        }
    }
    this.replace(this.cracks, positions, uvs, indices);
    this.replace(this.outline, lines);
  }

  private replace(
    target: Mesh | LineSegments,
    positions: number[],
    uvs?: number[],
    indices?: number[],
  ) {
    target.geometry.dispose();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
    if (uvs) geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uvs), 2));
    if (indices) geometry.setIndex(indices);
    target.geometry = geometry;
  }
}

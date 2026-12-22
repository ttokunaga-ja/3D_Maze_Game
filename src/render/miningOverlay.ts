import {
  BoxGeometry,
  CanvasTexture,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
} from 'three';
import type { Hit } from '../game/raycast';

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
  private readonly box = new BoxGeometry(1.004, 1.004, 1.004);
  private readonly cracks = new Mesh(
    this.box,
    new MeshBasicMaterial({
      map: this.surfaces[0],
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );

  constructor() {
    super();
    this.add(
      this.cracks,
      new LineSegments(
        new EdgesGeometry(this.box),
        new LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        }),
      ),
    );
    this.visible = false;
  }

  update(hit: Hit | null, progress: number) {
    this.visible = hit !== null;
    if (!hit) return;
    this.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    this.cracks.visible = progress > 0;
    if (progress > 0)
      this.cracks.material.map = this.surfaces[Math.min(4, Math.floor(progress * 5))];
  }
}

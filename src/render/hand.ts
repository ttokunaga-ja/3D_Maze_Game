import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WalkCycle } from '../game/walkCycle';

// 壁に埋まらないよう、体の半径より十分手前に置く。
const DISTANCE = 0.6;
const SWINGS_PER_SECOND = 3;
// BoxGeometry の面の順（右、左、上、下、手前、奥）
const shades = [0.72, 0.6, 1, 0.45, 0.86, 0.6];

function box(size: [number, number, number], at: [number, number, number], hex: number, tilt = 0) {
  const geometry = new BoxGeometry(...size);
  const colors = new Float32Array(72);
  const color = new Color();
  for (let i = 0; i < 24; i++)
    color
      .set(hex)
      .multiplyScalar(shades[Math.floor(i / 4)])
      .toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry.rotateZ(tilt).translate(...at);
}

function pickaxe(metal: number) {
  return mergeGeometries([
    box([0.028, 0.34, 0.028], [0, 0.12, 0], 0x9a6a3a),
    box([0.09, 0.044, 0.044], [0, 0.29, 0], metal),
    ...[-1, 1].flatMap((side) => [
      box([0.1, 0.038, 0.036], [side * 0.082, 0.277, 0], metal, side * -0.3),
      box([0.09, 0.026, 0.026], [side * 0.155, 0.238, 0], metal, side * -0.75),
    ]),
  ]);
}

/** 画面の右下に見える手と道具。景色は動かさず、これだけを揺らす。 */
export class Hand extends Group {
  private readonly pose = new Group();
  private readonly tools: Mesh[];
  private swing = 0;

  constructor() {
    super();
    const material = new MeshBasicMaterial({ vertexColors: true });
    const arm = new Mesh(
      mergeGeometries([
        box([0.075, 0.075, 0.07], [0, 0, 0], 0xc3ccd4),
        box([0.06, 0.06, 0.32], [0, 0, 0.19], 0x7d8b99),
      ]),
      material,
    );
    // TOOLS と同じ順。
    this.tools = [0x4fd6d2, 0xd5dade].map((metal) => {
      const tool = new Mesh(pickaxe(metal), material);
      tool.rotation.set(-0.35, 0.35, 0.15);
      return tool;
    });
    this.pose.add(arm, ...this.tools);
    this.add(this.pose);
  }

  layout(camera: PerspectiveCamera) {
    const halfHeight = DISTANCE * Math.tan((camera.fov * Math.PI) / 360);
    this.position.set(halfHeight * camera.aspect * 0.64, -halfHeight * 0.62, -DISTANCE);
    this.scale.setScalar(Math.min(1, camera.aspect * 1.4));
  }

  update(dt: number, walk: WalkCycle, activeTool: number, digging: boolean) {
    this.tools.forEach((tool, i) => (tool.visible = i === activeTool));
    // 途中でやめても、振り終えてから止まる。
    if (digging || this.swing > 0) this.swing += dt * SWINGS_PER_SECOND;
    if (this.swing >= 1) this.swing = digging ? this.swing % 1 : 0;
    const strike = Math.sin(this.swing * Math.PI);
    this.pose.position.set(walk.x * 0.022, walk.y * 0.03 - strike * 0.03, -strike * 0.06);
    this.pose.rotation.set(0.35 - strike * 0.9, 0.3, walk.x * 0.05);
  }
}

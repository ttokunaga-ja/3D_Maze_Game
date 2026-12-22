import { Color, InstancedMesh, Object3D } from 'three';
import type { BlockId } from '../game/blocks';
import { box } from './box';
import { createSolidMaterial } from './solidMaterial';

const COUNT = 96;
const PER_BURST = 48;
const GRAVITY = 32;
// ブロック番号順。テクスチャの平均の色（アイテムは絵柄の色）に合わせる。
const colors = [0, 0x8a573c, 0x83828a, 0x96543f, 0, 0xd5dade, 0x4fd6d2, 0xe0525e, 0xe8b64a].map(
  (hex) => new Color(hex),
);
const enemyColor = new Color(0x858fa2);
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** 壊れた場所から飛び散り、床で跳ねて短時間で消える破片。当たり判定はない。 */
export class Debris extends InstancedMesh {
  private readonly pose = new Object3D();
  private readonly pieces = Array.from({ length: COUNT }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    size: 0,
    life: 0,
  }));
  private next = 0;

  constructor() {
    super(box([1, 1, 1], [0, 0, 0], 0xffffff), createSolidMaterial(), COUNT);
    this.frustumCulled = false;
    this.visible = false;
    for (let i = 0; i < COUNT; i++) this.setColorAt(i, enemyColor);
  }

  /** 壊れたブロックから均等に選んで飛ばす。自分の側へ少し寄せ、掘った手応えを出す。 */
  dig(blocks: { x: number; y: number; z: number; id: BlockId }[], x: number, z: number) {
    const count = Math.min(PER_BURST, blocks.length);
    for (let i = 0; i < count; i++) {
      const block = blocks[Math.floor((i * blocks.length) / count)];
      const dx = x - block.x,
        dz = z - block.z;
      const push = between(0, 2) / (Math.hypot(dx, dz) || 1);
      this.launch(
        block.x + 0.5,
        block.y + 0.5,
        block.z + 0.5,
        dx * push,
        dz * push,
        colors[block.id],
      );
    }
  }

  enemy(x: number, z: number) {
    for (let i = 0; i < 24; i++)
      this.launch(x + between(-1, 1), between(0.5, 5.5), z + between(-1, 1), 0, 0, enemyColor);
  }

  private launch(x: number, y: number, z: number, vx: number, vz: number, color: Color) {
    const index = this.next;
    this.next = (index + 1) % COUNT;
    Object.assign(this.pieces[index], {
      x,
      y,
      z,
      vx: vx + between(-4, 4),
      vy: between(2, 9),
      vz: vz + between(-4, 4),
      spin: between(-9, 9),
      size: between(0.12, 0.32),
      life: between(0.5, 0.9),
    });
    this.setColorAt(index, color);
    this.instanceColor!.needsUpdate = true;
    this.visible = true;
  }

  update(dt: number) {
    if (!this.visible) return;
    const { pose } = this;
    this.visible = false;
    for (let i = 0; i < COUNT; i++) {
      const piece = this.pieces[i];
      piece.life = Math.max(0, piece.life - dt);
      if (piece.life > 0) {
        this.visible = true;
        piece.vy -= GRAVITY * dt;
        piece.x += piece.vx * dt;
        piece.y += piece.vy * dt;
        piece.z += piece.vz * dt;
        const floor = piece.size / 2;
        if (piece.y < floor) {
          piece.y = floor;
          piece.vy *= -0.35;
          piece.vx *= 0.6;
          piece.vz *= 0.6;
          piece.spin *= 0.5;
        }
      }
      pose.position.set(piece.x, piece.y, piece.z);
      pose.rotation.set(piece.spin * piece.life, piece.spin * piece.life, 0);
      // 消える直前に縮める。寿命が尽きた破片は大きさ 0 で隠れる。
      pose.scale.setScalar(piece.size * Math.min(1, piece.life * 5));
      pose.updateMatrix();
      this.setMatrixAt(i, pose.matrix);
    }
    this.instanceMatrix.needsUpdate = true;
  }
}

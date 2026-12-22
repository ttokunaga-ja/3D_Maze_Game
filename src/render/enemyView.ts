import { Color, Group, InstancedMesh, Object3D, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BACKGROUND, FOG_DISTANCE, FOG_START } from '../game/config';
import type { Enemies } from '../game/enemies';
import { box } from './box';

export class EnemyView extends Group {
  private readonly pose = new Object3D();
  private readonly body: InstancedMesh;
  private readonly bars: InstancedMesh;
  private readonly red = new Color(0xff4936);
  private readonly dark = new Color(0x231c28);

  constructor(private readonly enemies: Enemies) {
    super();
    const material = new ShaderMaterial({
      vertexColors: true,
      uniforms: { horizon: { value: new Color(BACKGROUND) } },
      vertexShader: `
        varying vec3 tint;
        varying vec3 viewPosition;
        void main() {
          tint = color;
          #ifdef USE_INSTANCING_COLOR
            tint *= instanceColor;
          #endif
          vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          viewPosition = view.xyz;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform vec3 horizon;
        varying vec3 tint;
        varying vec3 viewPosition;
        void main() {
          float distanceToEye = length(viewPosition);
          if (distanceToEye >= ${FOG_DISTANCE}.0) discard;
          float fog = clamp((distanceToEye - ${FOG_START}.0) / ${FOG_DISTANCE - FOG_START}.0, 0.0, 1.0);
          gl_FragColor = linearToOutputTexel(vec4(mix(tint, horizon, fog), 1.0));
        }`,
    });
    const parts = [
      box([2.6, 2.4, 1.65], [0, 3.15, 0], 0x434c5a),
      box([2.15, 1.65, 1.65], [0, 5.15, 0], 0x858fa2),
      box([1.72, 0.38, 0.16], [0, 5.3, 0.87], 0xff4725),
      box([1.5, 0.6, 0.16], [0, 3.4, 0.87], 0xff751d),
      box([0.85, 2, 1.35], [-0.77, 1, 0], 0x626f81),
      box([0.85, 2, 1.35], [0.77, 1, 0], 0x626f81),
    ];
    this.body = new InstancedMesh(mergeGeometries(parts), material, enemies.units.length);
    for (const part of parts) part.dispose();
    this.bars = new InstancedMesh(
      box([1, 1, 1], [0, 0, 0], 0xffffff),
      material,
      enemies.units.length * 2,
    );
    this.body.frustumCulled = this.bars.frustumCulled = false;
    this.add(this.body, this.bars);
  }

  update(x: number, z: number, yaw: number) {
    const pose = this.pose;
    let count = 0,
      bars = 0;
    for (const unit of this.enemies.units) {
      if (!unit.hp || (unit.x - x) ** 2 + (unit.z - z) ** 2 > (FOG_DISTANCE + 2) ** 2) continue;
      pose.position.set(unit.x, unit.bob, unit.z);
      pose.rotation.set(0, unit.yaw, 0);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      this.body.setMatrixAt(count++, pose.matrix);
      if (!unit.flash) continue;
      pose.rotation.y = yaw;
      pose.position.y = 6.55;
      pose.scale.set(2.5, 0.28, 0.08);
      pose.updateMatrix();
      this.bars.setMatrixAt(bars, pose.matrix);
      this.bars.setColorAt(bars++, this.dark);
      const offset = (1 - unit.hp / 100) * 1.2;
      // 残量は背景より少し手前（自分の側）に、左詰めで重ねる。
      pose.position.x -= Math.cos(yaw) * offset - Math.sin(yaw) * 0.06;
      pose.position.z += Math.sin(yaw) * offset + Math.cos(yaw) * 0.06;
      pose.scale.set((2.4 * unit.hp) / 100, 0.19, 0.08);
      pose.updateMatrix();
      this.bars.setMatrixAt(bars, pose.matrix);
      this.bars.setColorAt(bars++, this.red);
    }
    this.body.count = count;
    this.bars.count = bars;
    this.body.visible = count > 0;
    this.bars.visible = bars > 0;
    this.body.instanceMatrix.needsUpdate = this.bars.instanceMatrix.needsUpdate = true;
    if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
  }
}

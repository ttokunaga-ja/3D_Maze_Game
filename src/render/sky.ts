import { BackSide, Color, GLSL3, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { BACKGROUND, FOG_DISTANCE, SKY } from '../game/config';

/** 地平線は霧の色、上ほど青い空。上を向いたとき、描画が消えたように見えるのを防ぐ。 */
export function createSky() {
  const sky = new Mesh(
    new SphereGeometry(FOG_DISTANCE / 2, 24, 16),
    new ShaderMaterial({
      glslVersion: GLSL3,
      side: BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { horizon: { value: new Color(BACKGROUND) }, zenith: { value: new Color(SKY) } },
      vertexShader: `
        out vec3 direction;
        void main() {
          direction = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 horizon;
        uniform vec3 zenith;
        in vec3 direction;
        out vec4 outputColor;
        void main() {
          float height = smoothstep(0.05, 0.7, normalize(direction).y);
          outputColor = linearToOutputTexel(vec4(mix(horizon, zenith, height), 1.0));
        }
      `,
    }),
  );
  sky.renderOrder = -1;
  return sky;
}

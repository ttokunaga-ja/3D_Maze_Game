import { Color, ShaderMaterial } from 'three';
import { BACKGROUND, FOG_DISTANCE, FOG_START } from '../game/config';

/** 頂点の色だけで塗り、壁と同じ霧に溶け込むインスタンス描画用の材質。 */
export function createSolidMaterial() {
  return new ShaderMaterial({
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
}

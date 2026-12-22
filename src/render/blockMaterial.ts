import { Color, GLSL3, ShaderMaterial, type DataArrayTexture } from 'three';
import { BACKGROUND, FOG_DISTANCE, FOG_START } from '../game/config';

export function createBlockMaterial(texture: DataArrayTexture) {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: {
      blocks: { value: texture },
      background: { value: new Color(BACKGROUND) },
      fogStart: { value: FOG_START },
      fogEnd: { value: FOG_DISTANCE },
    },
    vertexShader: `
      in float layer;
      in float shade;
      out vec2 blockUv;
      flat out float blockLayer;
      flat out float blockShade;
      out vec3 viewPosition;
      void main() {
        blockUv = uv;
        blockLayer = layer;
        blockShade = shade;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        viewPosition = view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      precision highp sampler2DArray;
      uniform sampler2DArray blocks;
      uniform vec3 background;
      uniform float fogStart;
      uniform float fogEnd;
      in vec2 blockUv;
      flat in float blockLayer;
      flat in float blockShade;
      in vec3 viewPosition;
      out vec4 outputColor;
      void main() {
        vec3 color = texture(blocks, vec3(blockUv, blockLayer)).rgb * blockShade;
        float fog = clamp((length(viewPosition) - fogStart) / (fogEnd - fogStart), 0.0, 1.0);
        outputColor = linearToOutputTexel(vec4(mix(color, background, fog), 1.0));
      }
    `,
  });
}

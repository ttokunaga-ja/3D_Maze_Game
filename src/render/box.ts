import { BoxGeometry, BufferAttribute, Color } from 'three';

// BoxGeometry の面の順（右、左、上、下、手前、奥）
const shades = [0.72, 0.6, 1, 0.45, 0.86, 0.6];

export function box(
  size: [number, number, number],
  at: [number, number, number],
  hex: number,
  tilt = 0,
) {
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

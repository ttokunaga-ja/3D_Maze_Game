import type { BlockWorld } from '../game/blocks';
import { CHUNK_SIZE, MAP_HEIGHT, MAP_SIZE } from '../game/config';

const plane = MAP_SIZE * MAP_SIZE;
const strides = [1, plane, MAP_SIZE];
const sizes = [CHUNK_SIZE, MAP_HEIGHT, CHUNK_SIZE];
const bounds = [MAP_SIZE, MAP_HEIGHT, MAP_SIZE];
const shades = [
  [0.76, 0.84],
  [0.58, 1],
  [0.72, 0.9],
];
const blockLayers = [0, 0, 1, 2, 4, 6, 7, 8, 9, 10] as const;

export function buildChunkMesh(world: BlockWorld, cx: number, cz: number) {
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    layers: number[] = [],
    shade: number[] = [],
    indices: number[] = [];
  const origin = [cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE];
  const mask = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  const data = world.data;
  const base = origin[0] + origin[2] * MAP_SIZE;
  const point = [0, 0, 0];
  const normal = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3,
      v = (axis + 2) % 3;
    const width = sizes[u],
      height = sizes[v];
    const stepU = strides[u],
      stepV = strides[v],
      step = strides[axis];
    for (let side = 0; side < 2; side++) {
      const sign = side === 0 ? -1 : 1;
      const neighbor = step * sign;
      normal[axis] = sign;
      for (let slice = 0; slice < sizes[axis]; slice++) {
        const adjacent = origin[axis] + slice + sign;
        if (adjacent < 0 || adjacent >= bounds[axis]) continue;
        const start = base + slice * step;
        let any = false;
        for (let j = 0; j < height; j++) {
          const row = start + j * stepV;
          for (let i = 0; i < width; i++) {
            const index = row + i * stepU;
            const id = data[index + neighbor] === 0 ? data[index] : 0;
            mask[j * width + i] = id;
            any ||= id !== 0;
          }
        }
        if (!any) continue;
        point[axis] = slice + side;
        for (let j = 0; j < height; j++)
          for (let i = 0; i < width; i++) {
            const index = j * width + i;
            const id = mask[index];
            if (!id) continue;
            let w = 1,
              h = 1;
            while (i + w < width && mask[index + w] === id) w++;
            extend: while (j + h < height) {
              for (let k = 0; k < w; k++) if (mask[index + h * width + k] !== id) break extend;
              h++;
            }
            for (let row = 0; row < h; row++)
              mask.fill(0, index + row * width, index + row * width + w);
            const first = layers.length;
            for (let corner = 0; corner < 4; corner++) {
              const du = corner === 1 || corner === 2 ? w : 0;
              const dv = corner >= 2 ? h : 0;
              point[u] = i + du;
              point[v] = j + dv;
              positions.push(point[0], point[1], point[2]);
              normals.push(normal[0], normal[1], normal[2]);
              uvs.push(du, dv);
              layers.push(blockLayers[id]);
              shade.push(shades[axis][side]);
            }
            if (sign === 1) indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
            else indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
          }
      }
      normal[axis] = 0;
    }
  }
  return {
    positions: Float32Array.from(positions),
    normals: Int8Array.from(normals),
    uvs: Float32Array.from(uvs),
    layers: Uint8Array.from(layers),
    shade: Float32Array.from(shade),
    indices: layers.length > 65536 ? Uint32Array.from(indices) : Uint16Array.from(indices),
  };
}

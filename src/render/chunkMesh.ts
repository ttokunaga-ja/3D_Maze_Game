import type { BlockWorld } from '../game/blocks';
import { CHUNK_SIZE, MAP_HEIGHT, MAP_SIZE } from '../game/config';

const PLANE = MAP_SIZE * MAP_SIZE;
const LAST = CHUNK_SIZE - 1;

// 各面を「横に並ぶ 32 ビット × 段」で表すときの、横と段の軸（0=x, 1=y, 2=z）
const bitAxes = [2, 0, 0];
const rowAxes = [1, 2, 1];
const strides = [1, PLANE, MAP_SIZE];
const slices = [CHUNK_SIZE, MAP_HEIGHT, CHUNK_SIZE];
const shades = [
  [0.76, 0.84],
  [0.58, 1],
  [0.72, 0.9],
];

// 1 ビット = 1 ブロックの充填情報。z は隣の区画の 1 列ずつを含む。
const solid = new Uint32Array(MAP_HEIGHT * (CHUNK_SIZE + 2));
const west = new Uint8Array(MAP_HEIGHT * CHUNK_SIZE);
const east = new Uint8Array(MAP_HEIGHT * CHUNK_SIZE);
const faces = new Uint32Array(CHUNK_SIZE * CHUNK_SIZE);

/** 充填情報を読み込み、区画に面が 1 つもないと分かれば false を返す。 */
function readSolid(data: Uint8Array, cx: number, cz: number): boolean {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  let any = 0;
  let all = -1;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let z = -1; z <= CHUNK_SIZE; z++) {
      const row = y * (CHUNK_SIZE + 2) + z + 1;
      const worldZ = z0 + z;
      let bits = -1;
      if (worldZ >= 0 && worldZ < MAP_SIZE) {
        const start = y * PLANE + worldZ * MAP_SIZE + x0;
        bits = 0;
        for (let x = 0; x < CHUNK_SIZE; x++) if (data[start + x] !== 0) bits |= 1 << x;
        if (z >= 0 && z < CHUNK_SIZE) {
          const side = y * CHUNK_SIZE + z;
          west[side] = x0 === 0 || data[start - 1] !== 0 ? 1 : 0;
          east[side] = x0 + CHUNK_SIZE === MAP_SIZE || data[start + CHUNK_SIZE] !== 0 ? 1 : 0;
          any |= bits;
          all &= west[side] & east[side] ? -1 : 0;
        }
      }
      all &= bits;
      solid[row] = bits;
    }
  }
  return any !== 0 && all !== -1;
}

/** 指定した向きの面を faces に集める。faces[断面 * 32 + 段] の各ビットが 1 ブロック分の面。 */
function collectFaces(axis: number, sign: number) {
  faces.fill(0);
  for (let y = 0; y < MAP_HEIGHT; y++) {
    // 床の下と、見えることのない最上段の上面は作らない。
    if (axis === 1 && (y + sign < 0 || y + sign >= MAP_HEIGHT)) continue;
    for (let z = 0; z < CHUNK_SIZE; z++) {
      const row = y * (CHUNK_SIZE + 2) + z + 1;
      const bits = solid[row];
      if (bits === 0) continue;
      if (axis === 0) {
        const side = y * CHUNK_SIZE + z;
        const neighbor = sign < 0 ? (bits << 1) | west[side] : (bits >>> 1) | (east[side] << LAST);
        let open = bits & ~neighbor;
        while (open !== 0) {
          const x = 31 - Math.clz32(open);
          open ^= 1 << x;
          faces[x * CHUNK_SIZE + y] |= 1 << z;
        }
      } else if (axis === 1) {
        faces[y * CHUNK_SIZE + z] = bits & ~solid[row + sign * (CHUNK_SIZE + 2)];
      } else {
        faces[z * CHUNK_SIZE + y] = bits & ~solid[row + sign];
      }
    }
  }
}

export function buildChunkMesh(world: BlockWorld, cx: number, cz: number) {
  const positions: number[] = [],
    uvs: number[] = [],
    layers: number[] = [],
    shade: number[] = [],
    indices: number[] = [];
  const { data } = world;
  const base = cx * CHUNK_SIZE + cz * CHUNK_SIZE * MAP_SIZE;
  const point = [0, 0, 0];

  if (readSolid(data, cx, cz)) {
    for (let axis = 0; axis < 3; axis++) {
      const bitAxis = bitAxes[axis],
        rowAxis = rowAxes[axis];
      const bitStride = strides[bitAxis],
        rowStride = strides[rowAxis];
      const rows = slices[rowAxis];
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1;
        // 四隅を「横→段」の順にたどったとき、外から見て反時計回りになるか
        const forward = (axis === 2 ? 1 : -1) === sign;
        collectFaces(axis, sign);
        for (let slice = 0; slice < slices[axis]; slice++) {
          const start = base + slice * strides[axis];
          for (let row = 0; row < rows; row++) {
            const line = slice * CHUNK_SIZE + row;
            while (faces[line] !== 0) {
              const bits = faces[line];
              const bit = 31 - Math.clz32(bits & -bits);
              const first = start + row * rowStride + bit * bitStride;
              const id = data[first];
              let w = 1;
              while (
                bit + w < CHUNK_SIZE &&
                (bits >>> (bit + w)) & 1 &&
                data[first + w * bitStride] === id
              )
                w++;
              const span = w === CHUNK_SIZE ? -1 : ((1 << w) - 1) << bit;
              let h = 1;
              extend: while (row + h < rows && (faces[line + h] & span) === span) {
                const next = first + h * rowStride;
                for (let k = 0; k < w; k++) if (data[next + k * bitStride] !== id) break extend;
                h++;
              }
              for (let k = 0; k < h; k++) faces[line + k] &= ~span;

              const vertex = layers.length;
              point[axis] = slice + side;
              for (let corner = 0; corner < 4; corner++) {
                const across = corner === 1 || corner === 2 ? w : 0;
                const up = corner >= 2 ? h : 0;
                point[bitAxis] = bit + across;
                point[rowAxis] = row + up;
                positions.push(point[0], point[1], point[2]);
                // 画像は左上が原点。外から見て左右が反転しないようにする。
                uvs.push(forward ? across : w - across, h - up);
                layers.push(id - 1);
                // 床に近いほど暗くし、壁の足元と床の境目を見せる。
                shade.push(shades[axis][side] * (0.68 + (0.32 * point[1]) / MAP_HEIGHT));
              }
              if (forward)
                indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
              else indices.push(vertex, vertex + 2, vertex + 1, vertex, vertex + 3, vertex + 2);
            }
          }
        }
      }
    }
  }
  return {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    layers: Uint8Array.from(layers),
    shade: Float32Array.from(shade),
    indices: layers.length > 65536 ? Uint32Array.from(indices) : Uint16Array.from(indices),
  };
}

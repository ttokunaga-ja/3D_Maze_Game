import {
  ClampToEdgeWrapping,
  DataArrayTexture,
  NearestFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import dirt from '../assets/blocks/dirt.png';
import rock from '../assets/blocks/rock.png';
import brick from '../assets/blocks/brick.png';
import floor from '../assets/blocks/floor.png';
import border from '../assets/blocks/border.png';
import goal from '../assets/blocks/goal.png';
import pickIron from '../assets/blocks/pick_iron.png';
import pickDiamond from '../assets/blocks/pick_diamond.png';
import heal from '../assets/blocks/heal.png';
import time from '../assets/blocks/time.png';

/** TOOLS と同じ順。 */
export const toolIcons = [pickDiamond, pickIron];

// ブロックは番号順に並べ、層 = ブロック番号 - 1 とする。床とゴールはその後に置く。
const urls = [dirt, rock, brick, border, pickIron, pickDiamond, heal, time, floor, goal];
export const FLOOR_LAYER = 8;
export const GOAL_LAYER = 9;

export async function loadBlockTextures() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('テクスチャを読み込めません');
  const data = new Uint8Array(size * size * 4 * urls.length);
  await Promise.all(
    urls.map(async (url, layer) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth !== size || image.naturalHeight !== size)
        throw new Error(`テクスチャの寸法が不正です: ${url}`);
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(image, 0, 0);
      data.set(ctx.getImageData(0, 0, size, size).data, layer * size * size * 4);
    }),
  );
  const texture = new DataArrayTexture(data, size, size, urls.length);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.wrapR = ClampToEdgeWrapping;
  texture.magFilter = NearestFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

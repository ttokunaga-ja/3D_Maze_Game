import * as THREE from 'three';
import { TILES_PER_TEXTURE } from '../config/constants';

const TILE_PX = 32;
const BEVEL_PX = 2;

/**
 * 目地・面取り・濃淡のある正方形ブロックを並べた、繰り返し用の無彩色テクスチャ。
 * 色はマテリアルの color で付ける。
 */
export function createBlockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE_PX * TILES_PER_TEXTURE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context');

  const gray = (level: number): string => `hsl(0 0% ${level}%)`;
  for (let row = 0; row < TILES_PER_TEXTURE; row++) {
    for (let col = 0; col < TILES_PER_TEXTURE; col++) {
      const x = col * TILE_PX;
      const y = row * TILE_PX;
      const base = 76 + Math.random() * 14;
      const inner = TILE_PX - 2;
      // 目地 → 影側 → 光側 → 表面 の順に重ねて面取りに見せる。
      ctx.fillStyle = gray(45);
      ctx.fillRect(x, y, TILE_PX, TILE_PX);
      ctx.fillStyle = gray(base - 16);
      ctx.fillRect(x + 1, y + 1, inner, inner);
      ctx.fillStyle = gray(base + 10);
      ctx.fillRect(x + 1, y + 1, inner - BEVEL_PX, inner - BEVEL_PX);
      ctx.fillStyle = gray(base);
      ctx.fillRect(x + 1 + BEVEL_PX, y + 1 + BEVEL_PX, inner - BEVEL_PX * 2, inner - BEVEL_PX * 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  // 床は浅い角度で見るため、異方性フィルタがないと遠くがぼやける。
  texture.anisotropy = 8;
  return texture;
}

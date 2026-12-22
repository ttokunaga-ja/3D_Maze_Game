import { MAP_SIZE } from '../game/config';
import { MAP_CELLS, type Exploration } from '../game/exploration';
import type { Rect } from '../game/maze';

/** ミニマップの中心から端までのブロック数。 */
const RANGE = 160;
const HALF_VIEW = 0.6;
// 未確認、通路、壁
const colors = [
  [16, 24, 33],
  [190, 206, 207],
  [84, 104, 117],
];

interface Pose {
  x: number;
  z: number;
  yaw: number;
}

export function createMaps(mini: HTMLCanvasElement, full: HTMLCanvasElement) {
  const picture = document.createElement('canvas');
  picture.width = picture.height = MAP_CELLS;
  const pictureCtx = picture.getContext('2d')!;
  const pixels = pictureCtx.createImageData(MAP_CELLS, MAP_CELLS);

  /** 中心を原点とし、CSS ピクセルで描けるようにする。 */
  function prepare(canvas: HTMLCanvasElement) {
    const size = canvas.clientWidth;
    const resolution = Math.round(size * devicePixelRatio);
    if (canvas.width !== resolution) canvas.width = canvas.height = resolution;
    const ctx = canvas.getContext('2d')!;
    const scale = resolution / size;
    ctx.setTransform(scale, 0, 0, scale, resolution / 2, resolution / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = `rgb(${colors[0].join()})`;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    return { ctx, size };
  }

  /** 原点に、上を向いた自分の印と視野を描く。 */
  function drawPlayer(ctx: CanvasRenderingContext2D, reach: number) {
    ctx.fillStyle = '#34e6ff59';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, -Math.PI / 2 - HALF_VIEW, -Math.PI / 2 + HALF_VIEW);
    ctx.fill();
    ctx.fillStyle = '#00b7ff';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawGoal(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#3a2a00';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  return {
    /** 見えた場所の記録を絵に写す。 */
    refresh({ cells }: Exploration) {
      for (let i = 0; i < cells.length; i++) {
        const [r, g, b] = colors[cells[i]];
        pixels.data[i * 4] = r;
        pixels.data[i * 4 + 1] = g;
        pixels.data[i * 4 + 2] = b;
        pixels.data[i * 4 + 3] = 255;
      }
      pictureCtx.putImageData(pixels, 0, 0);
    },

    /** 進行方向を上にした周辺の地図。範囲外のゴールは縁に方角を示す。 */
    drawMini({ x, z, yaw }: Pose, goal: Rect) {
      const { ctx, size } = prepare(mini);
      const scale = size / 2 / RANGE;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.rotate(yaw);
      ctx.drawImage(picture, -x, -z, MAP_SIZE, MAP_SIZE);
      ctx.restore();
      drawPlayer(ctx, size * 0.3);
      const dx = goal.x + goal.w / 2 - x;
      const dz = goal.z + goal.d / 2 - z;
      const fit = Math.min(scale, (size / 2 - 8) / Math.hypot(dx, dz));
      drawGoal(
        ctx,
        (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * fit,
        (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * fit,
      );
    },

    /** 北を上にした全体地図。 */
    drawFull({ x, z, yaw }: Pose, goal: Rect) {
      const { ctx, size } = prepare(full);
      const scale = size / MAP_SIZE;
      const place = (value: number) => (value - MAP_SIZE / 2) * scale;
      ctx.drawImage(picture, -size / 2, -size / 2, size, size);
      drawGoal(ctx, place(goal.x + goal.w / 2), place(goal.z + goal.d / 2));
      ctx.translate(place(x), place(z));
      ctx.rotate(-yaw);
      drawPlayer(ctx, 26);
    },
  };
}

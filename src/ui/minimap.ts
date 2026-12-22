import type { Exploration } from '../game/exploration';
import type { Rect } from '../game/maze';

const SIZE = 104;
const colors = ['#101821', '#a7b8b9', '#4c606b'];

export function createMinimap(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  return (map: Exploration, x: number, z: number, yaw: number, goal: Rect) => {
    const pixels = Math.round(SIZE * devicePixelRatio);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    const scale = pixels / SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, 0, SIZE, SIZE);
    const startX = Math.floor((x - SIZE) / 4) * 4;
    const startZ = Math.floor((z - SIZE) / 4) * 4;
    for (let mz = startZ; mz < z + SIZE; mz += 4)
      for (let mx = startX; mx < x + SIZE; mx += 4) {
        const cell = map.get(mx, mz);
        if (!cell) continue;
        ctx.fillStyle = colors[cell];
        ctx.fillRect(
          Math.round((mx - x) / 2 + SIZE / 2),
          Math.round((mz - z) / 2 + SIZE / 2),
          2,
          2,
        );
      }
    if (map.goalSeen) {
      ctx.fillStyle = '#ffd06a';
      ctx.fillRect(
        (goal.x + goal.w / 2 - x) / 2 + SIZE / 2 - 2,
        (goal.z + goal.d / 2 - z) / 2 + SIZE / 2 - 2,
        4,
        4,
      );
    }
    ctx.save();
    ctx.translate(SIZE / 2, SIZE / 2);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#34e6ff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.fill();
    ctx.restore();
  };
}

import type { WebGLRenderer } from 'three';

export function createStats(renderer: WebGLRenderer) {
  const overlay = document.createElement('pre');
  overlay.className = 'stats';
  document.body.append(overlay);
  const frames: number[] = [];
  let elapsed = 0;
  return (
    ms: number,
    rebuild: number,
    longestRebuild: number,
    generation: number,
    meshing: number,
  ) => {
    if (ms <= 0) return;
    elapsed += ms;
    frames.push(ms);
    if (elapsed < 500) return;
    const fps = (frames.length * 1000) / elapsed;
    frames.sort((a, b) => a - b);
    const { calls, triangles } = renderer.info.render;
    overlay.textContent = [
      `${fps.toFixed(1)} fps  p95 ${frames[Math.ceil(frames.length * 0.95) - 1].toFixed(1)} ms  最大 ${frames[frames.length - 1].toFixed(1)} ms`,
      `描画 ${calls} 回  三角形 ${triangles}`,
      `起動  生成 ${generation.toFixed(1)} ms  メッシュ ${meshing.toFixed(1)} ms`,
      `掘削更新 ${rebuild.toFixed(2)} ms  最大 ${longestRebuild.toFixed(2)} ms`,
      `${renderer.domElement.width} × ${renderer.domElement.height}`,
    ].join('\n');
    frames.length = 0;
    elapsed = 0;
  };
}

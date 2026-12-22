import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { BACKGROUND, EYE_HEIGHT, FOG_DISTANCE, MAX_DT } from './game/config';
import { generateMaze } from './game/maze';
import { Player } from './game/player';
import { bindControls } from './input/controls';
import { createBlockMaterial } from './render/blockMaterial';
import { loadBlockTextures } from './render/blockTextures';
import { MazeView } from './render/mazeView';
import './styles.css';

async function start() {
  const game = document.querySelector<HTMLElement>('#game')!;
  const canvas = game.querySelector('canvas')!;
  const renderer = new WebGLRenderer({ canvas });
  const camera = new PerspectiveCamera(70, 1, 0.1, FOG_DISTANCE);
  camera.rotation.order = 'YXZ';
  const scene = new Scene();
  scene.background = new Color(BACKGROUND);
  function resize() {
    const width = game.clientWidth,
      height = Math.max(1, game.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const params = new URLSearchParams(location.search);
  const rawSeed = params.get('seed');
  const parsed = rawSeed === null ? NaN : Number(rawSeed);
  const seed =
    rawSeed?.trim() && Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32);
  const texture = await loadBlockTextures();
  const genStart = performance.now();
  const maze = generateMaze(seed);
  const meshStart = performance.now();
  const view = new MazeView(maze, createBlockMaterial(texture));
  const meshEnd = performance.now();
  scene.add(view);
  const player = new Player(maze.world, maze.start.x, maze.start.z);
  const controls = bindControls(
    game,
    canvas,
    game.querySelector('#stick')!,
    game.querySelector('#knob')!,
    game.querySelector('#hint')!,
  );
  let report: ((ms: number) => void) | undefined;
  if (params.has('stats')) {
    void import('./debug/stats').then(({ createStats }) => {
      report = createStats(renderer, meshStart - genStart, meshEnd - meshStart);
    });
  }

  let previous: number | undefined;
  document.addEventListener('visibilitychange', () => {
    previous = undefined;
  });
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const ms = previous === undefined ? 0 : now - previous;
    previous = now;
    player.update(Math.min(ms / 1000, MAX_DT), controls.read());
    controls.resetLook();
    camera.position.set(player.x, EYE_HEIGHT, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    view.cullByDistance(player.x, player.z);
    renderer.render(scene, camera);
    report?.(ms);
  }
  requestAnimationFrame(frame);
}

void start().catch((error) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#error')!;
  message.textContent = '迷路を起動できませんでした。';
  message.hidden = false;
});

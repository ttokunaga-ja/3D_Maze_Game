import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { EYE_HEIGHT, FOG_DISTANCE, MAX_DT } from './game/config';
import { generateMaze } from './game/maze';
import { Mining } from './game/mining';
import { raycast } from './game/raycast';
import { GameState } from './game/state';
import { Player } from './game/player';
import { WalkCycle } from './game/walkCycle';
import { createFootsteps } from './audio/footsteps';
import { bindControls } from './input/controls';
import { createBlockMaterial } from './render/blockMaterial';
import { loadBlockTextures } from './render/blockTextures';
import { MazeView } from './render/mazeView';
import { MiningOverlay } from './render/miningOverlay';
import { Hand } from './render/hand';
import { createHud } from './ui/hud';
import { createSettings } from './ui/settings';
import { createSky } from './render/sky';
import './styles.css';

async function start() {
  const game = document.querySelector<HTMLElement>('#game')!;
  const canvas = game.querySelector('canvas')!;
  const renderer = new WebGLRenderer({ canvas });
  const camera = new PerspectiveCamera(70, 1, 0.1, FOG_DISTANCE);
  camera.rotation.order = 'YXZ';
  const scene = new Scene();
  const sky = createSky();
  const hand = new Hand();
  camera.add(hand);
  scene.add(sky, camera);
  let viewport = canvas.getBoundingClientRect();
  function resize() {
    const width = game.clientWidth,
      height = Math.max(1, game.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // 縦持ちでは左右が狭くなり、曲がり角を見つけにくいので広げる。
    camera.fov = camera.aspect < 1 ? 85 : 70;
    camera.updateProjectionMatrix();
    hand.layout(camera);
    viewport = canvas.getBoundingClientRect();
  }
  // iOS は回転直後の resize で古い寸法を返すことがあるため、要素の寸法変化を直接監視する。
  new ResizeObserver(resize).observe(game);
  resize();

  const params = new URLSearchParams(location.search);
  const rawSeed = params.get('seed');
  const parsed = rawSeed === null ? NaN : Number(rawSeed);
  const seed =
    rawSeed?.trim() && Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32);
  handleContextLoss(canvas, seed);
  const texture = await loadBlockTextures();
  const genStart = performance.now();
  const maze = generateMaze(seed);
  const meshStart = performance.now();
  const view = new MazeView(maze, createBlockMaterial(texture));
  const meshEnd = performance.now();
  scene.add(view);
  const player = new Player(maze.world, maze.start.x, maze.start.z);
  const state = new GameState();
  const hud = createHud(game, state);
  const mining = new Mining(maze.world, state);
  const overlay = new MiningOverlay(maze.world);
  scene.add(overlay);
  const walk = new WalkCycle();
  const footstep = createFootsteps();
  const settings = createSettings();
  const direction = new Vector3();
  const hitBuffer = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  const controls = bindControls(
    game,
    canvas,
    game.querySelector('#stick')!,
    game.querySelector('#knob')!,
    game.querySelector('#hint')!,
    settings,
    () => mining.reset(),
  );
  let report: ((ms: number, rebuild: number, longest: number) => void) | undefined;
  // 開発中は常に表示する。
  void import('./debug/stats').then(({ createStats }) => {
    report = createStats(renderer, meshStart - genStart, meshEnd - meshStart);
  });

  let previous: number | undefined;
  document.addEventListener('visibilitychange', () => {
    previous = undefined;
  });
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const ms = previous === undefined ? 0 : now - previous;
    previous = now;
    const dt = Math.min(ms / 1000, MAX_DT);
    const { x: fromX, z: fromZ } = player;
    player.update(dt, controls.read());
    walk.update(dt, Math.hypot(player.x - fromX, player.z - fromZ));
    if (walk.landed && settings.footsteps) footstep(0.5);
    controls.resetLook();
    camera.position.set(player.x, EYE_HEIGHT, player.z);
    sky.position.copy(camera.position);
    camera.rotation.set(player.pitch, player.yaw, 0);
    const holding = controls.mining(now);
    if (holding && controls.touch.update(now) === 'mine') {
      const x = (2 * (controls.touch.x - viewport.left)) / viewport.width - 1;
      const y = 1 - (2 * (controls.touch.y - viewport.top)) / viewport.height;
      direction
        .set(x / camera.projectionMatrix.elements[0], y / camera.projectionMatrix.elements[5], -1)
        .applyEuler(camera.rotation);
    } else {
      direction.set(0, 0, -1).applyEuler(camera.rotation);
    }
    const hit = raycast(
      maze.world,
      player.x,
      EYE_HEIGHT,
      player.z,
      direction.x,
      direction.y,
      direction.z,
      hitBuffer,
    );
    const editStart = performance.now();
    const dig = mining.update(dt, holding, hit, direction.x, direction.z);
    if (dig) {
      view.rebuild(dig, editStart);
      const gained = dig.items.map((item) => state.obtain(item));
      hud.update();
      if (gained.length) hud.notify(gained.join(' · '));
    }
    overlay.update(mining);
    hand.update(dt, walk, state.activeTool, mining.progress > 0);
    view.cullByDistance(player.x, player.z);
    renderer.render(scene, camera);
    report?.(ms, view.latestRebuild, view.longestRebuild);
  }
  requestAnimationFrame(frame);
}

/** iOS はアプリの切り替えなどで描画を打ち切り、自動で戻らないことがある。 */
function handleContextLoss(canvas: HTMLCanvasElement, seed: number) {
  const resume = document.querySelector<HTMLButtonElement>('#resume')!;
  canvas.addEventListener('webglcontextlost', () => {
    resume.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    resume.hidden = true;
  });
  resume.addEventListener('click', () => {
    location.replace(`?seed=${seed}`);
  });
}

void start().catch((error) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#error')!;
  message.textContent = '迷路を起動できませんでした。';
  message.hidden = false;
});

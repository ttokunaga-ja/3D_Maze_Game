import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { EYE_HEIGHT, FOG_DISTANCE, MAX_DT } from './game/config';
import { raycast } from './game/raycast';
import { createFootsteps } from './audio/footsteps';
import { bindControls } from './input/controls';
import { loadBlockTextures } from './render/blockTextures';
import { createHud } from './ui/hud';
import { createSky } from './render/sky';
import { createMaps } from './ui/minimap';
import { Session } from './session';
import './styles.css';

const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

async function start() {
  const game = document.querySelector<HTMLElement>('#game')!;
  const canvas = game.querySelector('canvas')!;
  const renderer = new WebGLRenderer({ canvas });
  const camera = new PerspectiveCamera(70, 1, 0.1, FOG_DISTANCE);
  camera.rotation.order = 'YXZ';
  const scene = new Scene();
  const sky = createSky();
  scene.add(sky, camera);
  const rawSeed = new URLSearchParams(location.search).get('seed');
  const parsed = Number(rawSeed);
  const texture = await loadBlockTextures();
  let session = new Session(
    rawSeed?.trim() && Number.isFinite(parsed) ? parsed : randomSeed(),
    scene,
    camera,
    texture,
  );
  let viewport = canvas.getBoundingClientRect();
  function resize() {
    const width = game.clientWidth,
      height = Math.max(1, game.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 85 : 70;
    camera.updateProjectionMatrix();
    session.hand.layout(camera);
    viewport = canvas.getBoundingClientRect();
  }
  // iOS は回転直後に古い寸法を返すことがある。
  new ResizeObserver(resize).observe(game);
  resize();

  const hud = createHud(game);
  const minimap = document.querySelector<HTMLCanvasElement>('#minimap')!;
  const goalDistance = document.querySelector<HTMLElement>('#goal-distance')!;
  const fullMap = document.querySelector<HTMLCanvasElement>('#full-map')!;
  const maps = createMaps(minimap, fullMap);
  const footstep = createFootsteps();
  const hurtEdge = document.querySelector<HTMLElement>('#hurt')!;
  const overlay = document.querySelector<HTMLElement>('#session-overlay')!;
  const title = overlay.querySelector('h1')!;
  const message = overlay.querySelector<HTMLElement>('#session-message')!;
  const guide = overlay.querySelector<HTMLElement>('#guide')!;
  const play = overlay.querySelector<HTMLButtonElement>('#play')!;
  const retry = overlay.querySelector<HTMLButtonElement>('#retry')!;
  const fresh = overlay.querySelector<HTMLButtonElement>('#fresh')!;
  const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
  const gameButtons = document.querySelector<HTMLElement>('#game-buttons')!;
  const resume = document.querySelector<HTMLButtonElement>('#resume')!;
  const coarse = matchMedia('(pointer: coarse)');
  const playing = () => session.state.status === 'playing';
  const direction = new Vector3();
  const hitBuffer = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  let previous: number | undefined;
  let requesting = false;

  function aim(x?: number, y?: number) {
    const px =
      x === undefined
        ? 0
        : ((2 * (x - viewport.left)) / viewport.width - 1) / camera.projectionMatrix.elements[0];
    const py =
      y === undefined
        ? 0
        : (1 - (2 * (y - viewport.top)) / viewport.height) / camera.projectionMatrix.elements[5];
    direction.set(px, py, -1).applyEuler(camera.rotation);
  }

  const controls = bindControls(
    game,
    canvas,
    game.querySelector('#stick')!,
    game.querySelector('#knob')!,
    () => session.mining.reset(),
    playing,
    (x, y) => {
      const { player, enemies, hand } = session;
      player.update(0, controls.read());
      controls.resetLook();
      camera.rotation.set(player.pitch, player.yaw, 0);
      aim(x, y);
      const targeted = enemies.attack(player.x, player.z, direction.x, direction.y, direction.z);
      if (enemies.hit) {
        hand.strike();
        if (!enemies.hit.hp) session.debris.enemy(enemies.hit.x, enemies.hit.z);
      }
      return targeted;
    },
  );

  function syncScreen() {
    const { status, hp, remainingTime } = session.state;
    overlay.hidden = playing();
    gameButtons.hidden = !playing() || !coarse.matches;
    if (playing()) return;
    const result = status === 'won' || status === 'lost';
    title.textContent =
      status === 'ready'
        ? '3D 迷路'
        : status === 'paused'
          ? '一時停止'
          : status === 'won'
            ? 'ゴール到達'
            : 'ゲーム終了';
    guide.hidden = result;
    message.hidden = !result;
    if (result)
      message.textContent =
        status === 'won'
          ? `残り ${Math.ceil(remainingTime)}秒`
          : hp === 0
            ? 'HP がなくなりました'
            : '時間切れ';
    play.textContent = status === 'ready' ? '開始' : '再開';
    fullMap.hidden = status === 'ready';
    if (!fullMap.hidden) {
      updateMap();
      maps.drawFull(session.player, session.maze.goalRoom);
    }
    play.hidden = result;
    retry.hidden = fresh.hidden = !result;
    (result ? retry : play).focus({ preventScroll: true });
  }

  function suspend() {
    requesting = false;
    controls.clear();
    session.outline.update(session.mining);
    previous = undefined;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    syncScreen();
  }

  function pause() {
    if (!playing() && !requesting) return;
    session.state.pause();
    suspend();
  }

  function begin() {
    requesting = false;
    session.state.status = 'playing';
    previous = undefined;
    syncScreen();
  }

  function beginFromButton() {
    if (coarse.matches || document.pointerLockElement === canvas) {
      begin();
      return;
    }
    if (requesting) return;
    requesting = true;
    try {
      void canvas.requestPointerLock()?.catch(() => {
        if (requesting) pause();
      });
    } catch {
      pause();
    }
  }

  function restart(seed: number) {
    session.dispose();
    session = new Session(seed, scene, camera, texture);
    hud.clear();
    hurtEdge.style.opacity = '';
    syncScreen();
    updateMap();
    beginFromButton();
  }

  function updateMap() {
    const { player, maze, exploration } = session;
    exploration.scan(maze.world, player.x, player.z);
    maps.refresh(exploration);
    maps.drawMini(player, maze.goalRoom);
    const { x, z, w, d } = maze.goalRoom;
    const distance = Math.hypot(x + w / 2 - player.x, z + d / 2 - player.z);
    goalDistance.textContent = `ゴールまで ${Math.round(distance)}`;
    session.mapDelay = 0.2;
  }

  play.addEventListener('click', beginFromButton);
  // 枠の外を押すと、一時停止中は再開し、ゴール後は自由に歩き回れる。
  overlay.addEventListener('click', (event) => {
    const { status, cleared } = session.state;
    if (event.target === overlay && (status === 'paused' || cleared)) beginFromButton();
  });
  retry.addEventListener('click', () => restart(session.seed));
  fresh.addEventListener('click', () =>
    restart((session.seed + 1 + Math.floor(Math.random() * (2 ** 32 - 1))) >>> 0),
  );
  pauseButton.addEventListener('click', pause);
  minimap.addEventListener('click', pause);
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (requesting && !document.hidden) begin();
      else if (!playing()) document.exitPointerLock();
    } else if (playing() && !coarse.matches) pause();
  });
  document.addEventListener('pointerlockerror', () => {
    if (requesting) pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  canvas.addEventListener('webglcontextlost', () => {
    pause();
    resume.hidden = false;
    resume.focus();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    resume.hidden = true;
    syncScreen();
  });
  resume.addEventListener('click', () => location.replace(`?seed=${session.seed}`));
  syncScreen();
  updateMap();

  let report: ReturnType<typeof import('./debug/stats').createStats> | undefined;
  void import('./debug/stats').then(({ createStats }) => {
    report = createStats(renderer);
  });

  function frame(now: number) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const ms = previous === undefined ? 0 : now - previous;
    previous = now;
    const dt = Math.min(ms / 1000, MAX_DT);
    const { player, maze, walk, mining, enemies, robots, hand, state, view, outline } = session;
    if (playing()) {
      const fromX = player.x,
        fromZ = player.z;
      player.update(dt, controls.read());
      controls.resetLook();
      walk.update(dt, Math.hypot(player.x - fromX, player.z - fromZ));
      if (walk.landed) footstep();
      camera.rotation.set(player.pitch, player.yaw, 0);
      const holding = controls.mining(now);
      const touch = controls.touch;
      if (holding && touch.update(now) === 'mine') aim(touch.x, touch.y);
      else aim();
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
        session.debris.dig(dig.blocks, player.x, player.z);
        const gained = dig.items.map((item) => state.obtain(item));
        if (gained.length) hud.notify(gained.join(' · '));
      }
      session.debris.update(dt);
      outline.update(mining);
      hand.update(dt, walk, state.activeTool, mining.progress > 0);
      const damage = enemies.update(dt, player.x, player.z);
      if (damage) {
        state.hp = Math.max(0, state.hp - damage);
        session.hurt = 0.32;
      }
      if (session.hurt > 0) {
        session.hurt = Math.max(0, session.hurt - dt);
        hurtEdge.style.opacity = String(session.hurt / 0.32);
      }
      state.update(dt, player.x, player.z, maze.goalRoom);
      if (!playing()) {
        if (state.cleared) enemies.units.length = 0;
        suspend();
      }
      session.mapDelay -= dt;
      if (session.mapDelay <= 0) updateMap();
      else maps.drawMini(player, maze.goalRoom);
    }
    hud.update(state);
    camera.position.set(player.x, EYE_HEIGHT, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    sky.position.copy(camera.position);
    robots.update(player.x, player.z, player.yaw);
    view.cullByDistance(player.x, player.z);
    renderer.render(scene, camera);
    report?.(ms, view.latestRebuild, view.longestRebuild, session.generation, session.meshing);
  }
  requestAnimationFrame(frame);
}

void start().catch((error) => {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#error')!;
  message.textContent = '迷路を起動できませんでした。';
  message.hidden = false;
});

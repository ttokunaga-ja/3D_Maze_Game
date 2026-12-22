import { TouchGesture } from './touchGesture';
import type { PlayerInput } from '../game/player';

const movement = new Map([
  ['KeyW', 1],
  ['KeyS', 2],
  ['KeyA', 4],
  ['KeyD', 8],
]);
const STICK_RADIUS = 36;
const MOUSE_SENSITIVITY = 0.002;

export function bindControls(
  area: HTMLElement,
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  knob: HTMLElement,
  settings: { sensitivity: number },
  releaseMining: () => void,
  playing: () => boolean,
  attack: (x?: number, y?: number) => boolean,
) {
  const input: PlayerInput = { strafe: 0, forward: 0, yaw: 0, pitch: 0 };
  const touch = new TouchGesture();
  let mouseHeld = false;
  let keys = 0,
    stickX = 0,
    stickY = 0,
    centerX = 0,
    centerY = 0;
  let movePointer = -1,
    lookPointer = -1;

  function resetStick() {
    stickX = stickY = 0;
    knob.style.transform = '';
  }
  function clear() {
    const oldMove = movePointer,
      oldLook = lookPointer;
    movePointer = lookPointer = -1;
    if (stick.hasPointerCapture(oldMove)) stick.releasePointerCapture(oldMove);
    if (area.hasPointerCapture(oldLook)) area.releasePointerCapture(oldLook);
    keys = 0;
    mouseHeld = false;
    touch.clear();
    releaseMining();
    resetStick();
    input.strafe = input.forward = input.yaw = input.pitch = 0;
  }
  function moveStick(event: PointerEvent) {
    const dx = event.clientX - centerX,
      dy = event.clientY - centerY;
    const scale = Math.max(STICK_RADIUS, Math.hypot(dx, dy));
    stickX = dx / scale;
    stickY = dy / scale;
    knob.style.transform = `translate(${stickX * STICK_RADIUS}px, ${stickY * STICK_RADIUS}px)`;
  }
  function endPointer(event: PointerEvent) {
    if (event.pointerId === movePointer) {
      movePointer = -1;
      resetStick();
    }
    if (event.pointerId === lookPointer) {
      lookPointer = -1;
      if (
        event.type === 'pointerup' &&
        playing() &&
        touch.isTap(event.clientX, event.clientY, event.timeStamp)
      )
        attack(event.clientX, event.clientY);
      touch.clear();
      releaseMining();
    }
  }

  window.addEventListener('keydown', (event) => {
    const key = movement.get(event.code);
    if (key === undefined || event.ctrlKey || event.altKey || event.metaKey || !playing()) return;
    keys |= key;
  });
  window.addEventListener('keyup', (event) => {
    keys &= ~(movement.get(event.code) ?? 0);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (
      playing() &&
      event.pointerType === 'mouse' &&
      event.button === 0 &&
      document.pointerLockElement === canvas
    )
      mouseHeld = !attack();
  });
  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'mouse' && event.button === 0 && mouseHeld) {
      mouseHeld = false;
      releaseMining();
    }
  });
  window.addEventListener('pointercancel', clear);
  document.addEventListener('mousemove', (event) => {
    if (!playing() || document.pointerLockElement !== canvas) return;
    input.yaw -= event.movementX * MOUSE_SENSITIVITY * settings.sensitivity;
    input.pitch -= event.movementY * MOUSE_SENSITIVITY * settings.sensitivity;
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) clear();
  });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);

  stick.addEventListener('pointerdown', (event) => {
    if (!playing() || event.pointerType === 'mouse') return;
    event.stopPropagation();
    if (movePointer !== -1) return;
    movePointer = event.pointerId;
    const rect = stick.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;
    stick.setPointerCapture(movePointer);
    moveStick(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (event.pointerId === movePointer) moveStick(event);
  });
  area.addEventListener('pointerdown', (event) => {
    if (
      !playing() ||
      event.target !== canvas ||
      event.pointerType === 'mouse' ||
      lookPointer !== -1
    )
      return;
    lookPointer = event.pointerId;
    touch.start(event.clientX, event.clientY, event.timeStamp);
    area.setPointerCapture(lookPointer);
  });
  area.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookPointer) return;
    touch.move(event.clientX, event.clientY, event.timeStamp);
    const look = touch.takeLook();
    input.yaw += look.yaw * settings.sensitivity;
    input.pitch += look.pitch * settings.sensitivity;
  });
  for (const surface of [stick, area]) {
    surface.addEventListener('pointerup', endPointer);
    surface.addEventListener('lostpointercapture', endPointer);
  }
  area.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    clear,
    touch,
    mining(now: number) {
      return mouseHeld || touch.update(now) === 'mine';
    },
    read() {
      input.strafe = Math.max(
        -1,
        Math.min(1, Number(Boolean(keys & 8)) - Number(Boolean(keys & 4)) + stickX),
      );
      input.forward = Math.max(
        -1,
        Math.min(1, Number(Boolean(keys & 1)) - Number(Boolean(keys & 2)) - stickY),
      );
      return input;
    },
    resetLook() {
      input.yaw = input.pitch = 0;
    },
  };
}

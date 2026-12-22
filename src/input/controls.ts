import type { PlayerInput } from '../game/player';

const movement = new Map([
  ['KeyW', 1],
  ['KeyS', 2],
  ['KeyA', 4],
  ['KeyD', 8],
]);
const STICK_RADIUS = 36;
const MOUSE_SENSITIVITY = 0.002;
const TOUCH_SENSITIVITY = 0.004;

export function bindControls(
  area: HTMLElement,
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  knob: HTMLElement,
  hint: HTMLElement,
) {
  const input: PlayerInput = { strafe: 0, forward: 0, yaw: 0, pitch: 0 };
  let keys = 0,
    stickX = 0,
    stickY = 0,
    lastX = 0,
    lastY = 0,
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
    if (event.pointerId === lookPointer) lookPointer = -1;
  }

  window.addEventListener('keydown', (event) => {
    const key = movement.get(event.code);
    if (key === undefined || event.ctrlKey || event.altKey || event.metaKey || document.hidden)
      return;
    keys |= key;
    hint.hidden = true;
  });
  window.addEventListener('keyup', (event) => {
    keys &= ~(movement.get(event.code) ?? 0);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button === 0) {
      hint.hidden = true;
      void canvas.requestPointerLock()?.catch(() => {});
    }
  });
  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas) return;
    input.yaw -= event.movementX * MOUSE_SENSITIVITY;
    input.pitch -= event.movementY * MOUSE_SENSITIVITY;
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) clear();
  });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);

  stick.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    event.stopPropagation();
    if (movePointer !== -1) return;
    hint.hidden = true;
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
    if (event.pointerType === 'mouse' || lookPointer !== -1) return;
    hint.hidden = true;
    lookPointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    area.setPointerCapture(lookPointer);
  });
  area.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookPointer) return;
    input.yaw -= (event.clientX - lastX) * TOUCH_SENSITIVITY;
    input.pitch -= (event.clientY - lastY) * TOUCH_SENSITIVITY;
    lastX = event.clientX;
    lastY = event.clientY;
  });
  for (const surface of [stick, area]) {
    surface.addEventListener('pointerup', endPointer);
    surface.addEventListener('pointercancel', endPointer);
    surface.addEventListener('lostpointercapture', endPointer);
  }
  area.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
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

import { TOOLS, type GameState } from '../game/state';
import { toolIcons } from '../render/blockTextures';

export function createHud(game: HTMLElement, state: GameState) {
  const status = document.createElement('div');
  status.className = 'hud-status';
  const tools = document.createElement('div');
  tools.className = 'hud-tools';
  const slots = TOOLS.map(({ name }, i) => {
    const slot = document.createElement('div');
    const icon = document.createElement('img');
    icon.src = toolIcons[i];
    icon.alt = name;
    const label = document.createElement('span');
    slot.append(icon, label);
    tools.append(slot);
    return { slot, label };
  });
  const toast = document.createElement('div');
  toast.className = 'hud-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  game.append(status, tools, toast);
  let timeout: number | undefined;

  function update() {
    status.textContent = `HP ${state.hp}/${state.maxHP} · 残り ${state.remainingTime}秒`;
    const { uses, activeTool } = state;
    slots.forEach(({ slot, label }, i) => {
      slot.className = `hud-slot${i === activeTool ? ' active' : uses[i] ? '' : ' empty'}`;
      label.textContent = String(uses[i]);
    });
  }
  update();
  return {
    update,
    notify(message: string) {
      toast.textContent = message;
      toast.hidden = false;
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        toast.hidden = true;
      }, 2200);
    },
  };
}

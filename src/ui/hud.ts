import { TOOLS, type GameState } from '../game/state';
import { toolIcons } from '../render/blockTextures';

export function createHud(game: HTMLElement) {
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

  let hp = -1;
  let seconds = -1;
  let active = -2;
  const counts = [-1, -1];

  return {
    update(state: GameState) {
      const time = Math.ceil(state.remainingTime);
      if (hp !== state.hp || seconds !== time) {
        hp = state.hp;
        seconds = time;
        status.textContent = `HP ${hp}/${state.maxHP} · 残り ${seconds}秒`;
      }
      const tool = state.activeTool;
      for (let i = 0; i < slots.length; i++) {
        const { slot, label } = slots[i];
        if (counts[i] !== state.uses[i] || active !== tool) {
          counts[i] = state.uses[i];
          slot.className = `hud-slot${i === tool ? ' active' : counts[i] ? '' : ' empty'}`;
          label.textContent = String(counts[i]);
        }
      }
      active = tool;
    },
    clear() {
      window.clearTimeout(timeout);
      toast.hidden = true;
    },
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

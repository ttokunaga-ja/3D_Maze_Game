import { TOOLS, type GameState } from '../game/state';
import { toolIcons } from '../render/blockTextures';

export function createHud(game: HTMLElement) {
  const status = document.createElement('div');
  status.className = 'hud-status';
  const health = document.createElement('div');
  health.className = 'hud-health';
  health.setAttribute('role', 'meter');
  health.setAttribute('aria-label', 'HP');
  health.setAttribute('aria-valuemin', '0');
  const fill = document.createElement('div');
  const amount = document.createElement('span');
  health.append(fill, amount);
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
  game.append(status, health, tools, toast);
  let timeout: number | undefined;

  let hp = -1;
  let seconds = -1;
  let active = -2;
  const counts = [-1, -1];

  return {
    update(state: GameState) {
      const time = Math.ceil(state.remainingTime);
      if (seconds !== time) {
        seconds = time;
        status.textContent = `残り ${seconds}秒`;
      }
      if (hp !== state.hp) {
        hp = state.hp;
        const ratio = hp / state.maxHP;
        fill.style.width = `${ratio * 100}%`;
        fill.className = ratio > 0.5 ? '' : ratio > 0.25 ? 'low' : 'danger';
        amount.textContent = `HP ${hp} / ${state.maxHP}`;
        health.setAttribute('aria-valuemax', String(state.maxHP));
        health.setAttribute('aria-valuenow', String(hp));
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

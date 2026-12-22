import { Block, type BlockId } from '../game/blocks';
import { PICKUP_USES } from '../game/inventory';
import type { GameState } from '../game/state';
import { toolIcons } from '../render/blockTextures';

const names = ['素手', '石のツルハシ', '鉄のツルハシ', 'ダイヤのツルハシ'];

export function createHud(game: HTMLElement, state: GameState) {
  const status = document.createElement('div');
  status.className = 'hud-status';
  const tools = document.createElement('div');
  tools.className = 'hud-tools';
  const slots = names.map((name, i) => {
    const slot = document.createElement('div');
    slot.className = 'hud-slot';
    const label = document.createElement('span');
    if (i) {
      const icon = document.createElement('img');
      icon.src = toolIcons[i - 1];
      icon.alt = name;
      slot.append(icon);
    } else {
      label.textContent = name;
    }
    slot.append(label);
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
    const statusText = `HP ${state.hp}/${state.maxHP} · 残り ${state.remainingTime}秒`;
    if (status.textContent !== statusText) status.textContent = statusText;
    const { uses, active } = state.inventory;
    for (let i = 0; i < slots.length; i++) {
      const { slot, label } = slots[i];
      const className =
        i === active ? 'hud-slot active' : i && !uses[i] ? 'hud-slot empty' : 'hud-slot';
      if (slot.className !== className) slot.className = className;
      if (i && label.textContent !== String(uses[i])) label.textContent = String(uses[i]);
    }
  }
  update();
  return {
    update,
    obtained(items: BlockId[]) {
      if (!items.length) return;
      toast.textContent = items
        .map((id) => {
          if (id === Block.Heal) return 'HP +100';
          if (id === Block.Time) return '時間 +30秒';
          const slot = id - Block.PickStone + 1;
          return `${names[slot]} +${PICKUP_USES[slot]}回`;
        })
        .join(' · ');
      toast.hidden = false;
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        toast.hidden = true;
      }, 2200);
    },
  };
}

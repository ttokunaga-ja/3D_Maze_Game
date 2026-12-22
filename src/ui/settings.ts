/** 端末に保存し、次に開いたときも使う設定。 */
export function createSettings() {
  const slider = document.querySelector<HTMLInputElement>('#sensitivity')!;
  const label = document.querySelector<HTMLOutputElement>('#sensitivity-value')!;
  const sound = document.querySelector<HTMLInputElement>('#footsteps')!;
  const settings = { sensitivity: 1, footsteps: true };
  function apply() {
    settings.sensitivity = Number(slider.value);
    settings.footsteps = sound.checked;
    label.value = `${settings.sensitivity.toFixed(1)} 倍`;
  }
  try {
    slider.value = localStorage.getItem('look-sensitivity') ?? slider.value;
    sound.checked = localStorage.getItem('footsteps') !== 'off';
  } catch {
    // 保存領域を使えない設定でも、既定値で遊べる。
  }
  apply();
  document.querySelector('#settings')!.addEventListener('input', () => {
    apply();
    try {
      localStorage.setItem('look-sensitivity', slider.value);
      localStorage.setItem('footsteps', sound.checked ? 'on' : 'off');
    } catch {
      // 保存できなくても、今回の変更は有効。
    }
  });
  return settings;
}

const KEY = 'look-sensitivity';

/** 視点の感度の倍率。端末に保存し、次に開いたときも使う。 */
export function createSettings() {
  const slider = document.querySelector<HTMLInputElement>('#sensitivity')!;
  const label = document.querySelector<HTMLOutputElement>('#sensitivity-value')!;
  const settings = { sensitivity: 1 };
  function apply() {
    settings.sensitivity = Number(slider.value);
    label.value = `${settings.sensitivity.toFixed(1)} 倍`;
  }
  try {
    slider.value = localStorage.getItem(KEY) ?? slider.value;
  } catch {
    // 保存領域を使えない設定でも、既定の感度で遊べる。
  }
  apply();
  slider.addEventListener('input', () => {
    apply();
    try {
      localStorage.setItem(KEY, slider.value);
    } catch {
      // 保存できなくても、今回の変更は有効。
    }
  });
  return settings;
}

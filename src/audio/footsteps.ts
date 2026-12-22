const DURATION = 0.12;
const VOLUME = 0.25;

/**
 * 足音をプログラムで合成して鳴らす。突然鳴らないよう、開くたびに消音から始め、
 * 利用者がオンにするまで音の機能自体を起動しない。
 */
export function createFootsteps() {
  const toggles = document.querySelectorAll<HTMLButtonElement>('.sound-toggle');
  let enabled = false;
  let context: AudioContext | undefined;
  let noise: AudioBuffer | undefined;

  // ブラウザは利用者の操作の中でしか音を許可しない。iOS は中断後にも再開が要る。
  function unlock() {
    if (!enabled) return;
    if (!context) {
      context = new AudioContext();
      noise = context.createBuffer(1, context.sampleRate * DURATION, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  }
  for (const toggle of toggles)
    toggle.addEventListener('click', () => {
      enabled = !enabled;
      for (const button of toggles) button.setAttribute('aria-pressed', String(enabled));
      unlock();
    });
  window.addEventListener('pointerup', unlock);
  window.addEventListener('keydown', unlock);

  return () => {
    if (!enabled || !context || !noise || context.state !== 'running') return;
    const source = context.createBufferSource();
    source.buffer = noise;
    // 毎回少し変え、同じ音の繰り返しに聞こえないようにする。
    source.playbackRate.value = 0.85 + Math.random() * 0.3;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700 + Math.random() * 300;
    const gain = context.createGain();
    gain.gain.value = VOLUME;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  };
}

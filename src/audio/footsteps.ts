const DURATION = 0.12;

/** 足音をプログラムで合成して鳴らす。 */
export function createFootsteps() {
  let context: AudioContext | undefined;
  let noise: AudioBuffer | undefined;

  // ブラウザは利用者の操作の中でしか音を許可しない。iOS は中断後にも再開が要る。
  function unlock() {
    if (!context) {
      context = new AudioContext();
      noise = context.createBuffer(1, context.sampleRate * DURATION, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  }
  window.addEventListener('pointerup', unlock);
  window.addEventListener('keydown', unlock);

  return (volume: number) => {
    if (!context || !noise || context.state !== 'running') return;
    const source = context.createBufferSource();
    source.buffer = noise;
    // 毎回少し変え、同じ音の繰り返しに聞こえないようにする。
    source.playbackRate.value = 0.85 + Math.random() * 0.3;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700 + Math.random() * 300;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  };
}

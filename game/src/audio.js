// All sound is synthesised with WebAudio: short oscillator blips and filtered
// noise bursts, no audio files, so the game stays fully offline. The context is
// created lazily on the first user gesture; every call is safe before that and
// on machines with no audio at all.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, volume) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + seconds);
  }

  function noise(seconds, volume, cutoff) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(t);
  }

  return {
    unlock: ensure,
    shoot() { tone(880, 220, 0.07, 'square', 0.10); },
    explosion(big) { noise(big ? 0.4 : 0.22, big ? 0.5 : 0.3, big ? 900 : 1400); tone(160, 40, 0.25, 'triangle', 0.25); },
    vaultHit() { tone(220, 55, 0.5, 'sawtooth', 0.4); noise(0.5, 0.4, 700); },
    power() { tone(520, 1040, 0.16, 'sine', 0.3); },
    wave() { tone(392, 784, 0.22, 'triangle', 0.25); },
    gameOver() { tone(440, 110, 0.9, 'sawtooth', 0.3); },
  };
}

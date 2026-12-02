// Synthesised sound effects through WebAudio: no audio files, nothing loaded over
// the network. The context is created on the first player gesture, so browsers that
// block autoplay never hear a sound before the player has touched the game.

export function createSound() {
  let context = null;
  let master = null;
  let fluxNodes = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** A short tone that slides from one frequency to another. */
  function tone(from, to, seconds, type, volume, when = 0) {
    if (!ensure()) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise, for impacts. */
  function noise(seconds, volume, cutoff) {
    if (!ensure()) return;
    const start = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** The context exists only after a gesture; call this from one. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },

    /** An orb collected: the pitch climbs with the combo, so a chain sings upward. */
    collect(combo) {
      const step = Math.min(combo, 16);
      tone(520 + step * 42, 780 + step * 42, 0.12, 'sine', 0.5);
      tone(1040 + step * 42, 1560 + step * 42, 0.09, 'triangle', 0.18);
    },

    nearMiss() {
      tone(880, 1320, 0.08, 'sine', 0.22);
    },

    hit() {
      noise(0.28, 0.7, 900);
      tone(180, 52, 0.32, 'sawtooth', 0.5);
    },

    waveClear(wave) {
      const base = 392 + wave * 24;
      [0, 1, 2, 3].forEach((step) => tone(base * [1, 1.25, 1.5, 2][step], base * [1, 1.25, 1.5, 2][step], 0.16, 'triangle', 0.4, step * 0.09));
    },

    gameOver() {
      [392, 330, 262, 196].forEach((freq, step) => tone(freq, freq * 0.94, 0.24, 'triangle', 0.4, step * 0.16));
    },

    /** A low shimmering hum while Flux slow-mo is held. */
    fluxStart() {
      if (!ensure() || fluxNodes !== null) return;
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 110;
      const lfo = context.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 7;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 28;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      lfo.start();
      fluxNodes = { osc, lfo, gain };
    },

    fluxStop() {
      if (!fluxNodes) return;
      const { osc, lfo, gain } = fluxNodes;
      fluxNodes = null;
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
      osc.stop(context.currentTime + 0.15);
      lfo.stop(context.currentTime + 0.15);
    },
  };
}

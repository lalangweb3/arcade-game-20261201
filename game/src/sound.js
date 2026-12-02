// LUMEN DRIFT — synthesized sound effects, no audio files.
// Every blip is an oscillator built at play time, so the game ships
// zero media and still sings.
export function createSound() {
  let ctx = null;
  let enabled = true;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    } catch (err) {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac || !master) return;
    try {
      if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime + (when || 0);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol || 0.5, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (err) {
      // Sound is garnish: a failed blip never breaks the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    setEnabled(on) {
      enabled = !!on;
    },
    collect(combo) {
      const base = 520 + Math.min(5, combo || 1) * 55;
      tone(base, 0.12, "sine", 0.5);
      tone(base * 1.5, 0.1, "triangle", 0.3, 0.03);
      tone(base * 2, 0.07, "sine", 0.15, 0.05);
    },
    nearMiss() {
      tone(1250, 0.06, "square", 0.16);
    },
    hit() {
      tone(150, 0.35, "sawtooth", 0.6, 0, 55);
      tone(70, 0.3, "square", 0.4, 0.02, 40);
    },
    clear() {
      tone(523, 0.12, "triangle", 0.5);
      tone(659, 0.12, "triangle", 0.5, 0.09);
      tone(784, 0.2, "triangle", 0.5, 0.18);
    },
    win() {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((f, i) => tone(f, 0.18, "triangle", 0.5, i * 0.1));
    },
    gameOver() {
      tone(392, 0.2, "triangle", 0.45);
      tone(311, 0.2, "triangle", 0.45, 0.16);
      tone(233, 0.42, "triangle", 0.45, 0.32);
    },
  };
}

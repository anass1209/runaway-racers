// Every sound is made on the fly: nothing to download, nothing to license.
const TEMPO = 0.162;
const midi = (note) => 440 * 2 ** ((note - 69) / 12);
// Four bars of upbeat surf rock in E: one bass note and one chord per bar, a riff on top.
const BARS = [
  { bass: 40, chord: [64, 68, 71], riff: [76, 0, 76, 79, 0, 76, 74, 71] },
  { bass: 45, chord: [64, 69, 73], riff: [73, 0, 73, 76, 0, 73, 71, 69] },
  { bass: 47, chord: [63, 66, 71], riff: [71, 0, 74, 75, 0, 78, 75, 71] },
  { bass: 40, chord: [64, 68, 71], riff: [76, 79, 83, 0, 81, 79, 76, 0] },
];

export function createSound() {
  let ctx = null;
  let nodes;
  let allowed = true;
  let asleep = false;
  let beat = 0;
  let nextBeat = 0;
  let playing = false;

  function wake() {
    if (!ctx) {
      ctx = new AudioContext();
      nodes = build(ctx);
      nodes.master.gain.value = allowed ? 1 : 0;
    }
    settle();
  }

  // A click or the YouTube sound button must not bring the sound back while the game is paused.
  function settle() {
    if (allowed && !asleep) ctx?.resume();
    else ctx?.suspend();
  }

  function tone({ from, to = from, seconds, volume, shape = 'sine', delay = 0 }) {
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const wave = ctx.createOscillator();
    const gain = ctx.createGain();
    wave.type = shape;
    wave.frequency.setValueAtTime(from, start);
    wave.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    wave.connect(gain).connect(nodes.effects);
    wave.start(start);
    wave.stop(start + seconds);
  }

  function hiss({ seconds, volume, pitch, sharp = 1, out = nodes?.effects, at = ctx?.currentTime }) {
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = nodes.noise;
    const filter = ctx.createBiquadFilter();
    Object.assign(filter, { type: 'bandpass' });
    filter.frequency.value = pitch;
    filter.Q.value = sharp;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random());
    source.stop(at + seconds);
  }

  function pluck(note, at, volume) {
    const source = ctx.createBufferSource();
    source.buffer = nodes.strings.get(note);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(nodes.music);
    source.start(at);
  }

  function kick(at) {
    const wave = ctx.createOscillator();
    const gain = ctx.createGain();
    wave.frequency.setValueAtTime(140, at);
    wave.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    gain.gain.setValueAtTime(0.9, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    wave.connect(gain).connect(nodes.music);
    wave.start(at);
    wave.stop(at + 0.2);
  }

  function playBeat(at) {
    const step = beat % 8;
    const bar = BARS[Math.floor(beat / 8) % BARS.length];
    if (step === 0 || step === 5) kick(at);
    if (step === 2 || step === 6 || (step === 3 && beat % 32 > 24)) hiss({ seconds: 0.13, volume: 0.55, pitch: 1900, sharp: 0.6, out: nodes.music, at });
    hiss({ seconds: 0.035, volume: 0.16, pitch: 8000, out: nodes.music, at });
    pluck(bar.bass + (step === 6 ? 7 : step === 3 ? 12 : 0), at, 0.75);
    if (step % 4 === 2) bar.chord.forEach((note, i) => pluck(note, at + i * 0.008, 0.2));
    if (bar.riff[step] && beat % 64 >= 32) pluck(bar.riff[step], at, 0.42);
    beat += 1;
  }

  return {
    wake,
    allow(on) {
      allowed = on;
      if (ctx) nodes.master.gain.value = on ? 1 : 0;
      settle();
    },
    sleep() { asleep = true; settle(); },
    rouse() { asleep = false; settle(); },
    music(on) {
      if (on && !playing && ctx) nextBeat = ctx.currentTime + 0.05;
      playing = on && ctx !== null;
    },
    update({ speed, airborne }) {
      if (!ctx) return;
      const now = ctx.currentTime;
      nodes.rumble.gain.setTargetAtTime(airborne ? 0 : Math.min(speed / 47, 1) * 0.5, now, 0.06);
      nodes.rumbleTone.frequency.setTargetAtTime(90 + speed * 5, now, 0.1);
      nodes.wind.gain.setTargetAtTime(airborne ? 0.3 : Math.max(speed - 30, 0) * 0.006, now, 0.15);
      if (nextBeat < now) nextBeat = now;
      while (playing && nextBeat < now + 0.12) {
        playBeat(nextBeat);
        nextBeat += TEMPO;
      }
    },
    count: (last) => tone({ from: last ? 880 : 440, seconds: last ? 0.5 : 0.18, volume: 0.32, shape: 'square' }),
    click: () => tone({ from: 520, to: 780, seconds: 0.08, volume: 0.25, shape: 'triangle' }),
    coin(streak) {
      const base = midi(83 + Math.min(streak, 12));
      tone({ from: base, seconds: 0.09, volume: 0.16, shape: 'square' });
      tone({ from: base * 1.335, seconds: 0.2, volume: 0.14, shape: 'square', delay: 0.06 });
    },
    boost() {
      tone({ from: 160, to: 760, seconds: 0.4, volume: 0.2, shape: 'sawtooth' });
      hiss({ seconds: 0.6, volume: 0.5, pitch: 1300, sharp: 0.5 });
    },
    bump: () => { tone({ from: 190, to: 60, seconds: 0.16, volume: 0.6 }); hiss({ seconds: 0.1, volume: 0.4, pitch: 700 }); },
    knock() {
      tone({ from: 260, to: 50, seconds: 0.28, volume: 0.8 });
      [1040, 1390, 1810].forEach((from, i) => tone({ from, seconds: 0.32, volume: 0.1, shape: 'triangle', delay: i * 0.02 }));
    },
    open: () => hiss({ seconds: 0.22, volume: 0.7, pitch: 480, sharp: 0.8 }),
    land: () => { tone({ from: 130, to: 45, seconds: 0.2, volume: 0.8 }); hiss({ seconds: 0.16, volume: 0.5, pitch: 400 }); },
    lost: () => tone({ from: 700, to: 120, seconds: 0.7, volume: 0.22, shape: 'triangle' }),
    cheer() {
      for (let i = 0; i < 14; i++) hiss({ seconds: 1.4, volume: 0.13, pitch: 700 + i * 130, sharp: 4, at: ctx ? ctx.currentTime + i * 0.05 : 0 });
    },
    fanfare: (won) => (won ? [67, 72, 76, 79, 76, 79] : [64, 67, 72]).forEach((note, i) => tone({ from: midi(note), seconds: 0.34, volume: 0.2, shape: 'square', delay: i * 0.13 })),
  };
}

function build(ctx) {
  const bus = (volume, to) => {
    const node = ctx.createGain();
    node.gain.value = volume;
    node.connect(to);
    return node;
  };
  const limiter = ctx.createDynamicsCompressor();
  limiter.connect(ctx.destination);
  const master = bus(1, limiter);
  const [music, effects] = [bus(0.3, master), bus(0.75, master)];
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, samples) => { samples[i] = Math.random() * 2 - 1; });
  const loop = (type, frequency, volume) => {
    const source = Object.assign(ctx.createBufferSource(), { buffer: noise, loop: true });
    const filter = Object.assign(ctx.createBiquadFilter(), { type });
    filter.frequency.value = frequency;
    const gain = bus(volume, effects);
    source.connect(filter).connect(gain);
    source.start();
    return { gain, filter };
  };
  const rumble = loop('lowpass', 120, 0);
  const wind = loop('bandpass', 900, 0);
  const notes = new Set(BARS.flatMap(({ bass, chord, riff }) => [bass, bass + 7, bass + 12, ...chord, ...riff.filter(Boolean)]));
  const strings = new Map([...notes].map((note) => [note, pluckedString(ctx, midi(note))]));
  return { master, music, effects, noise, strings, rumble: rumble.gain, rumbleTone: rumble.filter, wind: wind.gain };
}

// Karplus-Strong: a burst of noise echoed through a short, soft delay sounds like a guitar string.
function pluckedString(ctx, frequency) {
  const { sampleRate } = ctx;
  const buffer = ctx.createBuffer(1, sampleRate * 0.9, sampleRate);
  const samples = buffer.getChannelData(0);
  const period = Math.round(sampleRate / frequency);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = i < period ? Math.random() * 2 - 1 : (samples[i - period] * 0.6 + samples[Math.max(i - period - 1, 0)] * 0.4) * 0.994;
  }
  return buffer;
}

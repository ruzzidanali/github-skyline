import type { Channel, Mix } from "./zones";

/**
 * The places' sounds, all synthesised with Web Audio (no sound files): jet engines at KLIA,
 * F1 cars at Sepang, falling water, an ambulance siren, birdsong, trains, plus rain and thunder.
 * The city's own hum lives in ambience.ts. Each channel has a gain set from `mixFor`.
 */
export type Soundscape = { setMix(mix: Mix, rain: number): void; thunder(strength: number): void; stop(): void };

/** Loudest each channel gets, so nothing drowns out the rest. */
const LEVEL: Record<Channel, number> = { jet: 0.16, f1: 0.07, water: 0.14, siren: 0.05, birds: 0.08, train: 0.1 };
const RAIN_LEVEL = 0.16;

function noiseBuffer(ctx: AudioContext, seconds: number, brown: boolean) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    } else data[i] = white * 0.5;
  }
  return buffer;
}

export function createSoundscape(ctx: AudioContext): Soundscape {
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(ctx.destination);
  const white = noiseBuffer(ctx, 3, false);
  const brown = noiseBuffer(ctx, 4, true);
  const sources: AudioScheduledSourceNode[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;
  const mix: Record<Channel, number> = { jet: 0, f1: 0, water: 0, siren: 0, birds: 0, train: 0 };

  const loop = (buffer: AudioBuffer) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    sources.push(s);
    return s;
  };
  const filter = (type: BiquadFilterType, freq: number, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  const channel = () => {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(out);
    return g;
  };
  /** Run `fn` again and again, `gap()` ms apart, until stopped. */
  const every = (gap: () => number, fn: () => void) => {
    const tick = () => {
      if (stopped) return;
      fn();
      timers.push(setTimeout(tick, gap()));
    };
    timers.push(setTimeout(tick, gap()));
  };

  const gains = {} as Record<Channel, GainNode>;

  // Jet engines: a deep roar with a slowly sweeping whine on top.
  gains.jet = channel();
  {
    const roar = loop(brown);
    roar.connect(filter("lowpass", 420)).connect(gains.jet);
    const whine = loop(white);
    const band = filter("bandpass", 2400, 6);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 900;
    lfo.connect(depth).connect(band.frequency);
    const quiet = ctx.createGain();
    quiet.gain.value = 0.35;
    whine.connect(band).connect(quiet).connect(gains.jet);
    sources.push(lfo);
  }

  // F1 cars: a screaming engine note that sweeps up through the gears, then a Doppler drop as a
  // car flashes past.
  gains.f1 = channel();
  {
    const engine = ctx.createOscillator();
    engine.type = "sawtooth";
    engine.frequency.value = 260;
    const tone = filter("lowpass", 2200);
    const env = ctx.createGain();
    env.gain.value = 0.2;
    engine.connect(tone).connect(env).connect(gains.f1);
    sources.push(engine);
    every(
      () => 2200 + Math.random() * 1800,
      () => {
        const t = ctx.currentTime;
        engine.frequency.cancelScheduledValues(t);
        engine.frequency.setValueAtTime(300, t);
        engine.frequency.linearRampToValueAtTime(620, t + 0.9); // approaching, revving
        engine.frequency.linearRampToValueAtTime(380, t + 1.3); // the Doppler drop as it passes
        engine.frequency.linearRampToValueAtTime(300, t + 2);
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(0.15, t);
        env.gain.linearRampToValueAtTime(1, t + 0.95);
        env.gain.linearRampToValueAtTime(0.2, t + 2);
      },
    );
  }

  // Falling water: bright hiss with a soft wobble.
  gains.water = channel();
  {
    const s = loop(white);
    s.connect(filter("highpass", 700)).connect(filter("lowpass", 5200)).connect(gains.water);
  }

  // Ambulance leaving the hospital: a wail that rises and falls, for a few seconds now and then.
  gains.siren = channel();
  {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 900;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.7;
    const depth = ctx.createGain();
    depth.gain.value = 320;
    lfo.connect(depth).connect(osc.frequency);
    const env = ctx.createGain();
    env.gain.value = 0;
    osc.connect(env).connect(gains.siren);
    sources.push(osc, lfo);
    every(
      () => 9000 + Math.random() * 9000,
      () => {
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(1, t + 0.8);
        env.gain.setValueAtTime(1, t + 5);
        env.gain.linearRampToValueAtTime(0, t + 7);
      },
    );
  }

  // Birds: short chirps, alone or in twos and threes.
  gains.birds = channel();
  every(
    () => 300 + Math.random() * 1400,
    () => {
      if (mix.birds < 0.02) return;
      const t = ctx.currentTime;
      const n = 1 + Math.floor(Math.random() * 3);
      const base = 2600 + Math.random() * 2200;
      for (let i = 0; i < n; i++) {
        const o = ctx.createOscillator();
        o.type = "sine";
        const g = ctx.createGain();
        const t0 = t + i * 0.12;
        o.frequency.setValueAtTime(base, t0);
        o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t0 + 0.08);
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.5, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
        o.connect(g).connect(gains.birds);
        o.start(t0);
        o.stop(t0 + 0.12);
      }
    },
  );

  // Trains: a low rumble with the clack-clack of the rail joints.
  gains.train = channel();
  {
    const s = loop(brown);
    s.connect(filter("lowpass", 180)).connect(gains.train);
    every(
      () => 420,
      () => {
        if (mix.train < 0.02) return;
        const t = ctx.currentTime;
        for (const dt of [0, 0.09]) {
          const click = ctx.createBufferSource();
          click.buffer = white;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.4, t + dt);
          g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.05);
          click.connect(filter("bandpass", 1800, 2)).connect(g).connect(gains.train);
          click.start(t + dt, Math.random(), 0.06);
        }
      },
    );
  }

  // Rain on the roofs and roads.
  const rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  rainGain.connect(out);
  loop(white).connect(filter("highpass", 900)).connect(filter("lowpass", 7000)).connect(rainGain);

  for (const s of sources) s.start();

  const ramp = (p: AudioParam, v: number) => {
    const t = ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(v, t + 0.25);
  };

  return {
    setMix(m, rain) {
      if (stopped) return;
      for (const c of Object.keys(gains) as Channel[]) {
        mix[c] = m[c];
        ramp(gains[c].gain, m[c] * LEVEL[c]);
      }
      ramp(rainGain.gain, rain * RAIN_LEVEL);
    },
    thunder(strength) {
      if (stopped) return;
      // Thunder rolls in a moment after the flash: a deep crack, then a long rumble.
      const t = ctx.currentTime + 0.6 + Math.random() * 1.8;
      const s = ctx.createBufferSource();
      s.buffer = brown;
      const lp = filter("lowpass", 900);
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(90, t + 2.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.55 * strength, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.6);
      s.connect(lp).connect(g).connect(out);
      s.start(t, Math.random(), 3.8);
    },
    stop() {
      stopped = true;
      timers.forEach(clearTimeout);
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 0.5);
      setTimeout(() => {
        for (const s of sources) {
          try {
            s.stop();
          } catch {
            // already stopped
          }
        }
        out.disconnect();
      }, 600);
    },
  };
}

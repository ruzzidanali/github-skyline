/** Sound level for a day: a quiet floor on empty days, full on the busiest. */
export function levelFor(count: number, max: number): number {
  if (count <= 0) return 0.08;
  const m = Math.max(1, max);
  return 0.08 + 0.92 * Math.sqrt(Math.min(count, m) / m);
}

let shared: AudioContext | null = null;

/** The one AudioContext, created on first call. Only call this from a click handler. */
export function getAudioContext(): AudioContext {
  if (!shared) {
    const Ctor = (globalThis as unknown as { AudioContext: typeof AudioContext }).AudioContext;
    shared = new Ctor();
  }
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

export type Ambience = { start(level: number): void; setLevel(level: number): void; stop(): void };

const MAX_GAIN = 0.18;

/**
 * Soft city ambience: a low brown-noise hum plus distant traffic swells.
 * Higher levels open the filter and bring the swells closer together.
 */
export function createAmbience(ctx: AudioContext): Ambience {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // Four seconds of brown noise, looped
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }

  const hum = ctx.createBufferSource();
  hum.buffer = buffer;
  hum.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 300;
  hum.connect(lowpass).connect(master);

  let level = 0.08;
  let started = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const swell = () => {
    if (stopped) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3 * level, t + 0.9);
    g.gain.linearRampToValueAtTime(0, t + 2.6);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 160 + Math.random() * 480;
    band.Q.value = 0.8;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(band).connect(g).connect(master);
    src.start(t, Math.random() * 1.2, 2.7);
    timer = setTimeout(swell, (4200 - 3200 * level) * (0.6 + Math.random() * 0.8));
  };

  const setLevel = (l: number) => {
    level = Math.min(1, Math.max(0, l));
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.linearRampToValueAtTime(MAX_GAIN * (0.35 + 0.65 * level), t + 0.6);
    lowpass.frequency.linearRampToValueAtTime(300 + 1100 * level, t + 0.6);
  };

  return {
    start(l) {
      if (started) return;
      started = true;
      hum.start();
      setLevel(l);
      swell();
    },
    setLevel,
    stop() {
      stopped = true;
      clearTimeout(timer);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.linearRampToValueAtTime(0, t + 0.6);
      setTimeout(() => {
        try {
          hum.stop();
        } catch {
          // never started
        }
        master.disconnect();
      }, 700);
    },
  };
}

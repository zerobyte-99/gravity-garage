/** All sound is synthesised. Silent until the player turns it on; no music. */
import type { Weather } from "../game/content.ts";

export type Cue =
  | "select" | "mount" | "error" | "count" | "go" | "gem" | "secret" | "land" | "crash" | "empty"
  | "finish" | "record" | "whale";

export function createSynth() {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let noise: AudioBuffer;
  let enabled = false;
  let voices = 0;
  interface Loop { gain: GainNode; stop(): void }
  let engine: (Loop & { osc: OscillatorNode; over: OscillatorNode; overGain: GainNode }) | null = null;
  let skid: Loop | null = null;
  let jet: Loop | null = null;
  let ambience: Loop | null = null;

  const now = () => ctx!.currentTime;
  const ensure = () => {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  };
  const tone = (freq: number, at: number, dur: number, gain = 0.12, type: OscillatorType = "sine", to = freq, pan = 0) => {
    if (voices >= 16) return;
    voices++;
    const osc = ctx!.createOscillator();
    const amp = ctx!.createGain();
    const t = now() + at;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out: AudioNode = amp;
    if (pan) {
      const p = ctx!.createStereoPanner();
      p.pan.setValueAtTime(pan, t);
      p.pan.linearRampToValueAtTime(-pan, t + dur);
      amp.connect(p);
      out = p;
    }
    osc.connect(amp);
    out.connect(master);
    osc.onended = () => {
      voices--;
      osc.disconnect();
      out.disconnect();
    };
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };
  const hiss = (freq: number, at: number, dur: number, gain: number, type: BiquadFilterType = "bandpass") => {
    if (voices >= 16) return;
    voices++;
    const src = ctx!.createBufferSource();
    const filter = ctx!.createBiquadFilter();
    const amp = ctx!.createGain();
    const t = now() + at;
    src.buffer = noise;
    filter.type = type;
    filter.frequency.value = freq;
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(amp).connect(master);
    src.onended = () => {
      voices--;
      src.disconnect();
      amp.disconnect();
    };
    src.start(t);
    src.stop(t + dur);
  };
  const noiseLoop = (freq: number, type: BiquadFilterType, q = 0.8): Loop => {
    const src = ctx!.createBufferSource();
    const filter = ctx!.createBiquadFilter();
    const gain = ctx!.createGain();
    src.buffer = noise;
    src.loop = true;
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { gain, stop: () => (src.stop(), gain.disconnect()) };
  };
  const stopLoops = () => {
    for (const loop of [engine, skid, jet, ambience]) loop?.stop();
    engine = null;
    skid = jet = ambience = null;
  };

  return {
    get enabled() {
      return enabled;
    },
    /** Must be called from a user gesture the first time. */
    setEnabled(on: boolean) {
      enabled = on;
      if (on) {
        ensure();
        void ctx!.resume();
      } else {
        stopLoops();
        void ctx?.suspend();
      }
    },
    /** Resume after a gesture when sound was already chosen earlier. */
    wake() {
      if (enabled) {
        ensure();
        void ctx!.resume();
      }
    },
    /** Looping driving sounds; call with null to silence them (menu, pause, background). */
    drive(state: null | { speed: number; boost: boolean; slip: number; electric: boolean; weather: Weather; grounded: boolean; air?: boolean; plane?: boolean }) {
      if (!enabled || !ctx) return;
      if (!state) return stopLoops();
      if (!engine) {
        const osc = ctx.createOscillator(), over = ctx.createOscillator(), gain = ctx.createGain(), overGain = ctx.createGain();
        osc.type = "triangle";
        over.type = "sine";
        gain.gain.value = 0;
        osc.connect(gain);
        over.connect(overGain).connect(gain);
        gain.connect(master);
        osc.start();
        over.start();
        engine = { osc, over, gain, overGain, stop: () => (osc.stop(), over.stop(), gain.disconnect()) };
        skid = noiseLoop(1400, "bandpass", 1.5);
        jet = noiseLoop(720, "bandpass", 0.7);
        ambience = noiseLoop(state.weather === "rain" ? 3200 : 420, state.weather === "rain" ? "highpass" : "lowpass");
      }
      const rpm = Math.min(1, state.speed / 40);
      const t = now();
      // The plane drones steadily, rising with speed.
      if (state.plane) {
        engine.osc.frequency.setTargetAtTime(78 + rpm * 40, t, 0.08);
        engine.over.frequency.setTargetAtTime(157 + rpm * 82, t, 0.08);
        engine.overGain.gain.setTargetAtTime(0.45, t, 0.05);
        engine.gain.gain.setTargetAtTime(0.1, t, 0.08);
        skid!.gain.gain.setTargetAtTime(0, t, 0.05);
        jet!.gain.gain.setTargetAtTime(state.boost ? 0.3 : 0.05, t, 0.05);
        ambience!.gain.gain.setTargetAtTime(state.weather === "rain" ? 0.05 : 0.04 + rpm * 0.06, t, 0.3);
        return;
      }
      // The helicopter beats: a low hum chopped by its blades.
      if (state.air) {
        const chop = Math.floor(t * 13) % 2;
        engine.osc.frequency.setTargetAtTime(62 + rpm * 24, t, 0.05);
        engine.over.frequency.setTargetAtTime(124 + rpm * 48, t, 0.05);
        engine.overGain.gain.setTargetAtTime(0.35, t, 0.05);
        engine.gain.gain.setTargetAtTime(chop ? 0.17 : 0.05, t, 0.012);
        skid!.gain.gain.setTargetAtTime(0, t, 0.05);
        jet!.gain.gain.setTargetAtTime(state.boost ? 0.3 : chop ? 0.07 : 0.01, t, 0.02);
        ambience!.gain.gain.setTargetAtTime(state.weather === "rain" ? 0.05 : 0.03 + rpm * 0.05, t, 0.3);
        return;
      }
      engine.osc.frequency.setTargetAtTime(50 + rpm * 95, t, 0.05);
      engine.over.frequency.setTargetAtTime((50 + rpm * 95) * (state.electric ? 4.02 : 2), t, 0.05);
      engine.overGain.gain.setTargetAtTime(state.electric ? 0.6 : 0.15, t, 0.05);
      engine.gain.gain.setTargetAtTime(0.08 + rpm * 0.04, t, 0.08);
      skid!.gain.gain.setTargetAtTime(state.grounded ? Math.min(0.08, Math.max(0, state.slip - 2) * 0.012) : 0, t, 0.05);
      jet!.gain.gain.setTargetAtTime(state.boost ? 0.3 : 0, t, state.boost ? 0.027 : 0.053);
      ambience!.gain.gain.setTargetAtTime(state.weather === "rain" ? 0.05 : 0.03 + rpm * 0.05, t, 0.3);
    },
    play(cue: Cue) {
      if (!enabled || !ctx) return;
      if (cue === "select") tone(520, 0, 0.07, 0.11, "sine", 780);
      else if (cue === "mount") {
        for (const at of [0, 0.075]) {
          tone(at ? 960 : 720, at, 0.065, 0.07, "square", 500);
          hiss(3500, at, 0.05, 0.14);
        }
      } else if (cue === "error") for (const at of [0, 0.13]) tone(150, at, 0.1, 0.16, "triangle", 120);
      else if (cue === "count") tone(440, 0, 0.13);
      else if (cue === "go") tone(880, 0, 0.34, 0.16);
      else if (cue === "gem") {
        tone(880, 0, 0.09);
        tone(1320, 0.06, 0.14);
      } else if (cue === "secret") [523, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.4, 0.11, "triangle"));
      else if (cue === "land") {
        tone(95, 0, 0.2, 0.25, "sine", 48);
        hiss(220, 0, 0.12, 0.25, "lowpass");
      } else if (cue === "crash") {
        hiss(1500, 0, 0.22, 0.45);
        tone(220, 0, 0.35, 0.22, "sawtooth", 38);
      } else if (cue === "empty") tone(130, 0, 0.18, 0.14, "triangle", 100);
      else if (cue === "finish" || cue === "record") {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.17, 0.13, "triangle"));
        if (cue === "record") [1319, 1568].forEach((f, i) => tone(f, 0.34 + i * 0.16, 0.3, 0.07));
      } else tone(210, 0, 1.6, 0.1, "sine", 150, -0.8);
    },
    /** For leak tests: live one-shot voices plus running loops. */
    activeNodes: () => voices + [engine, skid, jet, ambience].filter(Boolean).length,
  };
}
export type Synth = ReturnType<typeof createSynth>;

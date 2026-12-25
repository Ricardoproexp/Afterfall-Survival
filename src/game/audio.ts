// Synthesized audio: no external files, everything is generated with WebAudio.
// Wind/rain ambience, a low drone for music, and discrete combat/interaction SFX.

import { SFX_URLS, SFX_LOOPS } from "./sfx/manifest";

export type SfxKind =
  | "shot" | "shot_heavy" | "hit" | "kill" | "door" | "window" | "pickup" | "reload"
  | "ui" | "explosion" | "horn" | "hurt" | "build" | "growl" | "click"
  | "swing" | "step" | "confirm" | "break" | "groan";

/** Which recorded sample replaces which synthesis preset (CC0 pack). */
const SAMPLE: Partial<Record<SfxKind, string>> = {
  shot: "shot", shot_heavy: "shot_heavy", explosion: "explosion", window: "glass",
  break: "brk", kill: "kill", hit: "hit", growl: "growl", step: "step",
  ui: "ui", click: "ui", pickup: "confirm", confirm: "confirm", reload: "reload",
  swing: "swing", groan: "groan",
};

type Amb = "clear" | "clouds" | "rain" | "storm" | "fog";

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambGain: GainNode | null = null;
  private ambFilter: BiquadFilterNode | null = null;
  private ambSource: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private musicOsc: OscillatorNode[] = [];
  private noiseBuf: AudioBuffer | null = null;
  private samples = new Map<string, AudioBuffer>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private loopsReady = false;
  private started = false;
  volumes = { sfx: 0.8, amb: 0.6, music: 0.5 };


  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.volumes.sfx;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private noise(): AudioBuffer | null {
    const ctx = this.ensure();
    if (!ctx) return null;
    if (!this.noiseBuf) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.2 + white * 0.4;
      }
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  }

  /** Kick off ambience + drone after the first user gesture. */
  start() {
    if (this.started) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.started = true;
    // ambient noise bed
    const buf = this.noise();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start();
      this.ambSource = src;
      this.ambFilter = filter;
      this.ambGain = g;
    }
    // music drone
    const mg = ctx.createGain();
    mg.gain.value = 0.0001;
    mg.connect(ctx.destination);
    this.musicGain = mg;
    for (const f of [55, 82.4, 110.5]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = f > 100 ? 0.12 : 0.3;
      o.connect(og).connect(mg);
      o.start();
      this.musicOsc.push(o);
    }
    this.applyVolumes();
    void this.loadSamples();
  }

  /** Decodes the bundled CC0 samples once; synthesis stays as fallback. */
  private async loadSamples() {
    const ctx = this.ctx;
    if (!ctx || this.samples.size) return;
    const entries = Object.entries(SFX_URLS);
    await Promise.all(entries.map(async ([key, url]) => {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        const audio = await ctx.decodeAudioData(buf);
        this.samples.set(key, audio);
      } catch {
        /* keep the synthesised version for this one */
      }
    }));
    // ambience loops: two voices we crossfade with the weather
    for (const key of SFX_LOOPS) {
      const audio = this.samples.get(key);
      if (!audio) continue;
      try {
        const src = ctx.createBufferSource();
        src.buffer = audio;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        src.connect(gain).connect(ctx.destination);
        src.start(Math.random() * Math.max(0, audio.duration - 0.5));
        this.loops.set(key, { src, gain });
      } catch { /* ignore */ }
    }
    this.loopsReady = this.loops.size > 0;
  }

  private playSample(key: string, vol: number, rate = 1): boolean {
    const ctx = this.ctx;
    const audio = this.samples.get(key);
    if (!ctx || !audio || !this.master) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = audio;
      // keep repeated sounds from wearing thin: ±5% pitch
      src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
      const g = ctx.createGain();
      g.gain.value = Math.max(0, Math.min(1, vol));
      src.connect(g).connect(this.master);
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  applyVolumes() {
    if (this.master) this.master.gain.value = this.volumes.sfx;
    if (this.musicGain) this.musicGain.gain.value = this.volumes.music * 0.06;
    if (this.ctx) for (const [, l] of this.loops) l.gain.gain.value = Math.max(0.0001, this.volumes.amb * 0.3);
  }

  setAmbient(kind: Amb, darkness: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (this.loopsReady) {
      const wet = kind === "rain" || kind === "storm";
      const storm = kind === "storm";
      const base = this.volumes.amb * (1 + darkness * 0.35);
      const set = (key: string, v: number) => {
        const l = this.loops.get(key);
        if (l) l.gain.gain.setTargetAtTime(Math.max(0.0001, v), ctx.currentTime, 1.6);
      };
      set("rain", wet ? base * (storm ? 0.5 : 0.34) : 0.0001);
      set("wind", wet ? base * 0.1 : base * (kind === "fog" ? 0.16 : 0.24));
      return;
    }
    if (!this.ambGain || !this.ambFilter) return;
    const map: Record<Amb, [number, number]> = {
      clear: [520, 0.05], clouds: [700, 0.07], fog: [420, 0.06],
      rain: [3200, 0.14], storm: [2400, 0.18],
    };
    const [freq, gain] = map[kind] || map.clear;
    const target = gain * this.volumes.amb * (1 + darkness * 0.5);
    this.ambFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 1.5);
    this.ambGain.gain.setTargetAtTime(Math.max(0.0001, target), ctx.currentTime, 2);
  }

  play(kind: SfxKind, intensity = 1) {
    const ctx = this.ensure();
    const out = this.master;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const vol = (v: number) => Math.min(1, v * intensity * this.volumes.sfx);
    const sampleKey = SAMPLE[kind];
    if (sampleKey && this.playSample(sampleKey, Math.min(1, 0.9 * intensity) * this.volumes.sfx)) return;

    const burst = (dur: number, type: BiquadFilterType, freq: number, gain: number, q = 1) => {
      const buf = this.noise();
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol(gain), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(out);
      src.start(t);
      src.stop(t + dur + 0.02);
    };

    const tone = (f0: number, f1: number, dur: number, type: OscillatorType, gain: number) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol(gain), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + dur + 0.02);
    };

    switch (kind) {
      case "shot":
        burst(0.16, "lowpass", 4200, 0.9);
        tone(140, 45, 0.14, "square", 0.5);
        break;
      case "hit":
        burst(0.07, "bandpass", 900, 0.7, 1.4);
        tone(220, 90, 0.07, "triangle", 0.35);
        break;
      case "kill":
        burst(0.2, "lowpass", 620, 0.85);
        tone(120, 40, 0.18, "sawtooth", 0.3);
        break;
      case "hurt":
        tone(180, 60, 0.22, "sine", 0.6);
        burst(0.1, "lowpass", 900, 0.5);
        break;
      case "door":
        tone(150, 74, 0.34, "sawtooth", 0.16);
        burst(0.3, "bandpass", 640, 0.25, 3);
        break;
      case "window":
        burst(0.34, "highpass", 2600, 0.8);
        tone(2400, 700, 0.2, "square", 0.14);
        break;
      case "pickup":
      case "ui":
        tone(kind === "ui" ? 760 : 1150, kind === "ui" ? 620 : 760, 0.06, "square", 0.16);
        break;
      case "click":
        burst(0.04, "highpass", 3000, 0.35);
        break;
      case "reload":
        burst(0.05, "bandpass", 2200, 0.5, 4);
        setTimeout(() => this.play("click", 0.7), 140);
        break;
      case "build":
        burst(0.09, "lowpass", 1400, 0.7);
        tone(320, 140, 0.1, "square", 0.25);
        break;
      case "explosion":
        burst(0.85, "lowpass", 1500, 1);
        tone(90, 26, 0.7, "sawtooth", 0.8);
        break;
      case "horn":
        tone(392, 384, 0.42, "square", 0.34);
        tone(523, 512, 0.42, "square", 0.26);
        break;
      case "growl":
        tone(78, 52, 0.55, "sawtooth", 0.3);
        burst(0.5, "bandpass", 340, 0.4, 2.5);
        break;
    }
  }

  stopAll() {
    try {
      this.ambSource?.stop();
      for (const o of this.musicOsc) o.stop();
      void this.ctx?.close();
    } catch {
      /* noop */
    }
    this.ctx = null;
    this.started = false;
  }
}

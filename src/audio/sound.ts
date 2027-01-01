import type { Vec3 } from "@/engine/core/math";
import type { RunEvent, SiteRun } from "@/engine/siteRun";

/** All sounds are generated here, so there are no audio files. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  constructor(private run: SiteRun, private volume: () => number) {}

  /** Browsers only allow sound after a click, so call this from one. */
  start() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const squash = this.ctx.createDynamicsCompressor();
      this.out = this.ctx.createGain();
      this.out.connect(squash).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }
  stop() { void this.ctx?.close(); this.ctx = null; }

  private burst(gain: number, seconds: number, filter: BiquadFilterType, hz: number, pan = 0, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; f.type = filter; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, hz * 0.3), t + seconds);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + seconds); p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * 0.5, seconds);
  }
  private tone(gain: number, seconds: number, from: number, to: number, pan = 0, delay = 0, type: OscillatorType = "sine") {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + seconds); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + seconds);
  }
  private place(at: Vec3) {
    const e = this.run.eyePosition(), x = at.x - e.x, z = at.z - e.z, d = Math.hypot(x, z) || 1;
    return { pan: ((x * Math.cos(this.run.yaw) - z * Math.sin(this.run.yaw)) / d) * 0.85, fade: 1 / (1 + d * 0.05) };
  }

  handle = (e: RunEvent) => {
    if (!this.ctx) return;
    this.out.gain.value = this.volume();
    if (e.type === "shot") {
      const heavy = this.run.weapon.id === "anvil", quiet = this.run.weapon.id === "wisp";
      this.burst(quiet ? 0.28 : 0.5, heavy ? 0.28 : 0.15, "lowpass", quiet ? 2600 : 5200);
      this.tone(heavy ? 0.6 : 0.35, heavy ? 0.2 : 0.11, heavy ? 150 : 190, 45);
      if (!quiet) this.burst(0.07, 0.5, "bandpass", 800, 0, 0.05);
    } else if (e.type === "enemyShot") {
      const { pan, fade } = this.place(e.enemy.feet);
      this.burst(0.5 * fade, 0.18, "lowpass", 3400, pan); this.tone(0.3 * fade, 0.12, 140, 50, pan);
      if (e.hit) this.tone(0.5, 0.14, 120, 50); else this.burst(0.07, 0.07, "highpass", 4200, -pan, 0.03);
    } else if (e.type === "hit") {
      if (e.zone === "head") this.tone(0.3, 0.16, 1900, 1500, 0, 0, "triangle"); else this.burst(0.25, 0.05, "bandpass", 1400);
      if (e.killed) { this.tone(0.2, 0.22, 660, 655, 0, 0.05, "triangle"); this.tone(0.18, 0.28, 990, 985, 0, 0.1, "triangle"); }
    } else if (e.type === "step") this.burst(0.1, 0.07, "lowpass", 620, (Math.random() - 0.5) * 0.3);
    else if (e.type === "empty") this.burst(0.12, 0.03, "highpass", 3000);
    else if (e.type === "reload") { this.burst(0.16, 0.05, "bandpass", 1500, 0, 0.3); this.burst(0.2, 0.06, "bandpass", 900, 0, this.run.weapon.reloadSeconds * 0.65); }
    else if (e.type === "ready") this.burst(0.18, 0.05, "bandpass", 2100);
    else if (e.type === "end") for (const [i, n] of (e.result.won ? [523, 659, 784] : [330, 262]).entries()) this.tone(0.16, 0.5, n, n * 0.995, 0, 0.25 + i * 0.13, "triangle");
  };
}

import musicUrl from "@/assets/love-story.mp3";

export interface AudioLevels {
  /** overall loudness, 0..1 */
  level: number;
  /** low band (kick / left hand), 0..1 */
  bass: number;
  /** mid band (melody), 0..1 */
  mid: number;
  /** high band (sparkle), 0..1 */
  air: number;
}

const SILENT: AudioLevels = { level: 0, bass: 0, mid: 0, air: 0 };
const READ_INTERVAL = 16;
const VOLUME = 0.32;

const snapToSemitone = (freq: number) => {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  return 440 * Math.pow(2, (midi - 69) / 12);
};

class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private master: GainNode | null = null;
  private music: HTMLAudioElement | null = null;
  private bins: Uint8Array | null = null;
  private levels: AudioLevels = { ...SILENT };
  private lastRead = 0;
  private muted = false;
  private starting = false;
  private unlockBound = false;

  private readonly unlock = () => {
    void this.start();
  };

  private bindUnlock(bind: boolean) {
    if (bind === this.unlockBound) return;
    this.unlockBound = bind;
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    for (const name of events) {
      if (bind) window.addEventListener(name, this.unlock, { passive: true });
      else window.removeEventListener(name, this.unlock);
    }
  }

  private ensure() {
    if (this.ctx) return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    const music = new Audio(musicUrl);
    music.loop = true;
    music.preload = "auto";

    const source = ctx.createMediaElementSource(music);
    const master = ctx.createGain();
    master.gain.value = 0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.7;

    source.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    this.ctx = ctx;
    this.music = music;
    this.master = master;
    this.analyser = analyser;
    this.bins = new Uint8Array(analyser.frequencyBinCount);
  }

  private fadeTo(target: number, seconds: number) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const gain = master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(target, now + seconds);
  }

  /** tries to start the soundtrack; safe to call repeatedly */
  async start() {
    if (this.starting) return;
    this.starting = true;
    this.ensure();
    try {
      if (!this.ctx || !this.music) return;
      if (this.ctx.state === "suspended") await this.ctx.resume();
      await this.music.play();
      this.fadeTo(this.muted ? 0 : VOLUME, 3.2);
      this.bindUnlock(false);
    } catch {
      // browsers block autoplay until a gesture: wait for the first one
      this.bindUnlock(true);
    } finally {
      this.starting = false;
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.ensure();
    if (!muted) void this.start();
    this.fadeTo(muted ? 0 : VOLUME, 0.6);
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** smoothed spectrum bands, cached to one read per frame */
  read(): AudioLevels {
    const now = performance.now();
    if (now - this.lastRead < READ_INTERVAL) return this.levels;
    this.lastRead = now;

    const ctx = this.ctx;
    const analyser = this.analyser;
    const bins = this.bins;
    if (!ctx || !analyser || !bins || this.muted || ctx.state !== "running") {
      this.levels = { ...SILENT };
      return this.levels;
    }

    analyser.getByteFrequencyData(bins);

    const binHz = ctx.sampleRate / 2 / bins.length;
    const band = (from: number, to: number) => {
      const a = Math.max(1, Math.round(from / binHz));
      const b = Math.min(bins.length - 1, Math.round(to / binHz));
      let sum = 0;
      for (let i = a; i <= b; i++) sum += bins[i];
      return sum / Math.max(1, b - a + 1) / 255;
    };

    const bass = band(40, 250);
    const mid = band(250, 2200);
    const air = band(2200, 9000);
    const level = Math.min(1, bass * 0.45 + mid * 0.45 + air * 0.25);

    // fast attack, slow release, so gusts feel like wind instead of jitter
    const ease = (prev: number, next: number) =>
      next > prev ? prev + (next - prev) * 0.5 : prev + (next - prev) * 0.12;

    this.levels = {
      level: ease(this.levels.level, level),
      bass: ease(this.levels.bass, bass),
      mid: ease(this.levels.mid, mid),
      air: ease(this.levels.air, air),
    };
    return this.levels;
  }

  /** soft bell tuned to whatever note the piano is playing right now */
  chime() {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== "running") return;

    let freq = 523.25;
    const analyser = this.analyser;
    const bins = this.bins;
    if (analyser && bins) {
      analyser.getByteFrequencyData(bins);
      const binHz = ctx.sampleRate / 2 / bins.length;
      let peak = 0;
      let peakIndex = 0;
      const from = Math.max(1, Math.round(160 / binHz));
      const to = Math.min(bins.length - 1, Math.round(1400 / binHz));
      for (let i = from; i <= to; i++) {
        if (bins[i] > peak) {
          peak = bins[i];
          peakIndex = i;
        }
      }
      if (peak > 90) {
        freq = snapToSemitone(peakIndex * binHz);
        while (freq < 440) freq *= 2;
        while (freq > 1100) freq /= 2;
      }
    }

    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(1, now + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    envelope.connect(out);

    const partials: [number, number, OscillatorType][] = [
      [1, 0.6, "sine"],
      [2.01, 0.24, "sine"],
      [3.99, 0.1, "triangle"],
    ];

    for (const [ratio, gainValue, type] of partials) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(envelope);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  }
}

export const audioEngine = new AudioEngine();

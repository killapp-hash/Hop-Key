// Calm ambient background music engine (Web Audio API)
// Warm felt-piano arpeggios, soft lowpass-filtered pad chords, and gentle stereo delay shimmer.

const BAR_SEC = 3.6; // ~66.7 BPM 4/4 bar
const BEAT_SEC = BAR_SEC / 4; // 0.9s per beat

interface ChordSpec {
  bass: number;
  pad: number[];
  arp: [beatOffset: number, freq: number, dur: number, vel: number][];
}

// Peaceful cycling progression: Cmaj9 -> Am9 -> Fmaj9 -> G6
const PROGRESSION: ChordSpec[] = [
  {
    bass: 130.81, // C3
    pad: [196.0, 246.94, 293.66, 329.63], // G3 B3 D4 E4
    arp: [
      [0.0, 523.25, 2.2, 0.022], // C5
      [1.0, 659.25, 2.0, 0.018], // E5
      [2.0, 587.33, 2.2, 0.019], // D5
      [3.0, 493.88, 1.9, 0.015], // B4
    ],
  },
  {
    bass: 110.0, // A2
    pad: [196.0, 246.94, 261.63, 329.63], // G3 B3 C4 E4
    arp: [
      [0.0, 440.0, 2.2, 0.02], // A4
      [1.5, 523.25, 2.0, 0.018], // C5
      [2.5, 659.25, 2.1, 0.017], // E5
      [3.25, 587.33, 1.8, 0.013], // D5
    ],
  },
  {
    bass: 87.31, // F2
    pad: [174.61, 220.0, 261.63, 329.63], // F3 A3 C4 E4
    arp: [
      [0.0, 523.25, 2.2, 0.02], // C5
      [1.0, 440.0, 2.0, 0.017], // A4
      [2.0, 659.25, 2.3, 0.019], // E5
      [3.0, 523.25, 1.9, 0.014], // C5
    ],
  },
  {
    bass: 98.0, // G2
    pad: [196.0, 246.94, 293.66, 329.63], // G3 B3 D4 E4
    arp: [
      [0.0, 587.33, 2.2, 0.02], // D5
      [1.0, 493.88, 2.0, 0.016], // B4
      [2.0, 440.0, 2.0, 0.015], // A4
      [3.0, 392.0, 2.2, 0.018], // G4
    ],
  },
];

class CalmMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private warmFilter: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;

  private timerId: number | null = null;
  private nextBarTime = 0;
  private barIndex = 0;

  private wantPlaying = false;
  private isMuted = false;

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      this.warmFilter = this.ctx.createBiquadFilter();
      this.warmFilter.type = 'lowpass';
      this.warmFilter.frequency.value = 1150;
      this.warmFilter.Q.value = 0.45;
      this.warmFilter.connect(this.masterGain);

      // Gentle echo tail for spacious ambient calm
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.42;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.28;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 900;

      const delaySend = this.ctx.createGain();
      delaySend.gain.value = 0.34;

      this.warmFilter.connect(delaySend);
      delaySend.connect(this.delayNode);
      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);
    }
    return this.ctx;
  }

  public sync(enabled: boolean, muted: boolean) {
    this.wantPlaying = enabled;
    this.isMuted = muted;
    if (enabled && !muted) {
      this.startLoop();
    } else {
      this.stopLoop();
    }
  }

  public unlockFromGesture() {
    if (!this.wantPlaying || this.isMuted) return;
    const ctx = this.ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (this.wantPlaying && !this.isMuted && this.timerId === null) {
            this.startLoop();
          }
        })
        .catch(() => {});
    } else if (this.timerId === null) {
      this.startLoop();
    }
  }

  private startLoop() {
    const ctx = this.ensureGraph();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(1.5, ctx.currentTime, 0.25);
    }

    if (this.timerId !== null) return;

    this.nextBarTime = ctx.currentTime + 0.08;
    this.scheduler();
    this.timerId = window.setInterval(() => this.scheduler(), 250);
  }

  private stopLoop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
    }
  }

  private scheduler() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.wantPlaying || this.isMuted) return;

    const scheduleAhead = 0.8;
    while (this.nextBarTime < this.ctx.currentTime + scheduleAhead) {
      const chord = PROGRESSION[this.barIndex % PROGRESSION.length];
      this.scheduleBar(chord, this.nextBarTime);
      this.nextBarTime += BAR_SEC;
      this.barIndex = (this.barIndex + 1) % PROGRESSION.length;
    }
  }

  private scheduleBar(chord: ChordSpec, startTime: number) {
    if (!this.ctx || !this.warmFilter) return;

    // 1. Soft breathing pad chord (warm sine + faint detuned triangle)
    for (let i = 0; i < chord.pad.length; i++) {
      const freq = chord.pad[i];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(i % 2 === 0 ? -3 : 3, startTime);

      const peak = i % 2 === 0 ? 0.017 : 0.011;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 1.15);
      gain.gain.linearRampToValueAtTime(peak * 0.72, startTime + BAR_SEC - 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + BAR_SEC + 0.65);

      osc.connect(gain);
      gain.connect(this.warmFilter);
      osc.start(startTime);
      osc.stop(startTime + BAR_SEC + 0.75);
    }

    // 2. Warm gentle bass root
    const bassOsc = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(chord.bass, startTime);
    bassGain.gain.setValueAtTime(0.0001, startTime);
    bassGain.gain.linearRampToValueAtTime(0.036, startTime + 0.55);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, startTime + BAR_SEC + 0.25);
    bassOsc.connect(bassGain);
    bassGain.connect(this.warmFilter);
    bassOsc.start(startTime);
    bassOsc.stop(startTime + BAR_SEC + 0.35);

    // 3. Delicate felt-piano bell notes
    for (const [beatOffset, freq, dur, vel] of chord.arp) {
      const noteTime = startTime + beatOffset * BEAT_SEC;

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, noteTime);
      overGain.gain.value = 0.14;

      gain.gain.setValueAtTime(0.0001, noteTime);
      gain.gain.linearRampToValueAtTime(vel, noteTime + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteTime + dur);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(this.warmFilter);

      osc.start(noteTime);
      overtone.start(noteTime);
      osc.stop(noteTime + dur + 0.05);
      overtone.stop(noteTime + dur + 0.05);
    }
  }
}

export const calmMusic = new CalmMusicEngine();

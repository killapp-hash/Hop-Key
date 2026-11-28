// Old-fashioned 8-bit chiptune arcade background music engine (Web Audio API)

const STEP_SEC = 0.108; // ~138.8 BPM sixteenth notes (8 bars = 128 steps)
const TOTAL_STEPS = 128;

// Note frequencies in Hz (0 = rest)
const N = {
  _: 0,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
} as const;

type LeadEvent = [freq: number, steps: number];

// 128 sixteenth-note slots: [freq, durationInSteps] per step (0 = nothing starts on this step)
const LEAD_EVENTS: Record<number, LeadEvent> = {
  // Bar 1 (C)
  0: [N.E5, 2],
  2: [N.G5, 2],
  4: [N.C6, 3],
  7: [N.G5, 1],
  8: [N.E5, 2],
  10: [N.C5, 2],
  12: [N.D5, 2],
  14: [N.E5, 2],

  // Bar 2 (F -> G)
  16: [N.F5, 2],
  18: [N.E5, 2],
  20: [N.D5, 2],
  22: [N.C5, 2],
  24: [N.D5, 2],
  26: [N.G5, 3],
  30: [N.D5, 2],

  // Bar 3 (C)
  32: [N.E5, 2],
  34: [N.G5, 2],
  36: [N.C6, 2],
  38: [N.B5, 2],
  40: [N.A5, 2],
  42: [N.G5, 2],
  44: [N.E5, 2],
  46: [N.C5, 2],

  // Bar 4 (F -> G turnaround)
  48: [N.D5, 2],
  50: [N.F5, 2],
  52: [N.A5, 2],
  54: [N.G5, 4],
  60: [N.G4, 1],
  61: [N.A4, 1],
  62: [N.B4, 1],
  63: [N.D5, 1],

  // Bar 5 (Am)
  64: [N.A5, 2],
  66: [N.E5, 2],
  68: [N.C5, 2],
  70: [N.E5, 2],
  72: [N.A5, 2],
  74: [N.G5, 2],
  76: [N.E5, 2],
  78: [N.C5, 2],

  // Bar 6 (F)
  80: [N.F5, 2],
  82: [N.C5, 2],
  84: [N.A4, 2],
  86: [N.C5, 2],
  88: [N.F5, 2],
  90: [N.E5, 2],
  92: [N.D5, 2],
  94: [N.C5, 2],

  // Bar 7 (D -> G)
  96: [N.D5, 2],
  98: [N.Fs5, 2],
  100: [N.A5, 2],
  102: [N.Fs5, 2],
  104: [N.G5, 2],
  106: [N.B5, 2],
  108: [N.A5, 2],
  110: [N.G5, 2],

  // Bar 8 (G7 resolve)
  112: [N.G5, 2],
  114: [N.F5, 2],
  116: [N.E5, 2],
  118: [N.D5, 2],
  120: [N.B4, 2],
  122: [N.D5, 2],
  124: [N.G4, 3],
};

// Walking 8-bit octave bassline (plays on every even step)
const BAR_BASS: number[][] = [
  [N.C3, N.C4, N.G3, N.C4, N.C3, N.C4, N.G3, N.E3], // Bar 1: C
  [N.F3, N.F4, N.C4, N.F4, N.G3, N.G4, N.D4, N.G3], // Bar 2: F -> G
  [N.C3, N.C4, N.G3, N.C4, N.A2, N.A3, N.E3, N.A3], // Bar 3: C -> Am
  [N.F3, N.F4, N.C4, N.F4, N.G3, N.G4, N.D4, N.B3], // Bar 4: F -> G
  [N.A2, N.A3, N.E3, N.A3, N.A2, N.A3, N.E3, N.G3], // Bar 5: Am
  [N.F3, N.F4, N.C4, N.F4, N.F3, N.F4, N.C4, N.A3], // Bar 6: F
  [N.D3, N.D4, N.A3, N.D4, N.G2, N.G3, N.D3, N.G3], // Bar 7: D -> G
  [N.G3, N.F3, N.E3, N.D3, N.G2, N.B2, N.D3, N.G3], // Bar 8: G7
];

// Soft chord shimmer on beats 2 & 4 (steps % 16 === 4 or 12)
const BAR_ARP: [number, number][] = [
  [N.G4, N.E4],
  [N.A4, N.B4],
  [N.G4, N.E4],
  [N.A4, N.B4],
  [N.E4, N.C4],
  [N.A4, N.C5],
  [N.A4, N.D5],
  [N.B4, N.F4],
];

class ArcadeMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private leadFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private timerId: number | null = null;
  private nextNoteTime = 0;
  private step = 0;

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
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.leadFilter = this.ctx.createBiquadFilter();
      this.leadFilter.type = 'lowpass';
      this.leadFilter.frequency.value = 2500;
      this.leadFilter.connect(this.masterGain);

      // Tiny retro noise buffer for crisp 8-bit hi-hats
      const bufSize = Math.floor(this.ctx.sampleRate * 0.05);
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.ctx;
  }

  public sync(enabled: boolean, muted: boolean) {
    this.wantPlaying = enabled;
    this.isMuted = muted;
    const shouldPlay = enabled && !muted;

    if (shouldPlay) {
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
      ctx.resume()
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
      this.masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.02);
    }

    if (this.timerId !== null) return;

    this.nextNoteTime = ctx.currentTime + 0.04;
    this.timerId = window.setInterval(() => this.scheduler(), 45);
  }

  private stopLoop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
  }

  private scheduler() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.wantPlaying || this.isMuted) return;

    const scheduleAhead = 0.18;
    while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
      this.scheduleStep(this.step, this.nextNoteTime);
      this.nextNoteTime += STEP_SEC;
      this.step = (this.step + 1) % TOTAL_STEPS;
    }
  }

  private scheduleStep(stepIdx: number, time: number) {
    if (!this.ctx || !this.masterGain || !this.leadFilter) return;

    const bar = Math.floor(stepIdx / 16);
    const inBar = stepIdx % 16;

    // 1. Lead Square Melody
    const lead = LEAD_EVENTS[stepIdx];
    if (lead && lead[0] > 0) {
      const [freq, steps] = lead;
      const dur = steps * STEP_SEC * 0.88;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.032, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(gain);
      gain.connect(this.leadFilter);
      osc.start(time);
      osc.stop(time + dur + 0.015);
    }

    // 2. Walking Triangle Bass on even steps
    if (inBar % 2 === 0) {
      const bassFreq = BAR_BASS[bar][inBar / 2];
      if (bassFreq > 0) {
        const dur = STEP_SEC * 1.75;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, time);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.055, time + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(time);
        osc.stop(time + dur + 0.015);
      }
    }

    // 3. Soft off-beat harmony accent (steps 4 and 12 of each bar)
    if (inBar === 4 || inBar === 12) {
      const arpFreq = BAR_ARP[bar][inBar === 4 ? 0 : 1];
      const dur = STEP_SEC * 1.4;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(arpFreq, time);
      gain.gain.setValueAtTime(0.014, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(gain);
      gain.connect(this.leadFilter);
      osc.start(time);
      osc.stop(time + dur + 0.01);
    }

    // 4. Subtle 8-bit drum pulse (kick on 0 & 8, hi-hat tick on 2, 6, 10, 14)
    if (inBar === 0 || inBar === 8) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(48, time + 0.065);
      gain.gain.setValueAtTime(0.045, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.08);
    } else if ((inBar === 2 || inBar === 6 || inBar === 10 || inBar === 14) && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5000;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.016, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      src.start(time);
      src.stop(time + 0.04);
    }
  }
}

export const arcadeMusic = new ArcadeMusicEngine();

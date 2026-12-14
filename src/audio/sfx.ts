class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  jump(basePitch = 440) {
    this.playTone(basePitch * 0.65, basePitch * 1.45, 0.11, 'square', 0.06);
  }

  spring() {
    this.playTone(260, 880, 0.18, 'triangle', 0.11);
    this.playTone(520, 1040, 0.12, 'square', 0.05, 0.05);
  }

  coin() {
    this.playTone(987.77, 987.77, 0.07, 'square', 0.06);
    this.playTone(1318.51, 1318.51, 0.16, 'square', 0.06, 0.06);
  }

  rainbowCoin() {
    const notes = [783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.11, 'square', 0.065, idx * 0.045);
    });
  }

  key() {
    this.playTone(587.33, 587.33, 0.07, 'triangle', 0.09);
    this.playTone(783.99, 783.99, 0.07, 'triangle', 0.09, 0.07);
    this.playTone(1046.5, 1046.5, 0.2, 'square', 0.07, 0.14);
  }

  unlock() {
    this.playTone(440, 660, 0.09, 'square', 0.06);
    this.playTone(660, 880, 0.14, 'square', 0.06, 0.08);
  }

  switchToggle() {
    this.playTone(520, 740, 0.07, 'square', 0.07);
  }

  crumble() {
    this.playTone(160, 75, 0.12, 'sawtooth', 0.06);
  }

  portal() {
    this.playTone(340, 920, 0.14, 'sine', 0.09);
    this.playTone(920, 440, 0.14, 'triangle', 0.06, 0.08);
  }

  squish() {
    this.playTone(320, 120, 0.1, 'square', 0.08);
    this.playTone(480, 680, 0.09, 'triangle', 0.07, 0.04);
  }

  hurt() {
    this.playTone(280, 90, 0.22, 'sawtooth', 0.09);
    this.playTone(200, 65, 0.24, 'square', 0.06, 0.04);
  }

  levelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.13, 'square', 0.07, idx * 0.085);
    });
  }

  gameComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.16, 'square', 0.07, idx * 0.1);
    });
  }

  chipClick() {
    this.playTone(1450, 920, 0.045, 'triangle', 0.06);
  }

  wheelTick() {
    this.playTone(680, 420, 0.025, 'triangle', 0.03);
  }

  cardFlip() {
    this.playTone(420, 760, 0.04, 'triangle', 0.05);
  }

  diceRoll() {
    this.playTone(260, 180, 0.05, 'square', 0.04);
    this.playTone(340, 220, 0.05, 'triangle', 0.05, 0.05);
    this.playTone(300, 190, 0.05, 'square', 0.04, 0.1);
  }

  slotTick() {
    this.playTone(540, 440, 0.03, 'square', 0.04);
  }

  rouletteWin() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.14, 'triangle', 0.08, idx * 0.075);
    });
  }
}

export const sfx = new SoundEngine();

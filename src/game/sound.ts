class CampusSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private wakaToggle = false;

  public init() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol = 0.08,
    slideFreq: number | null = null,
    delay = 0
  ) {
    if (!this.enabled || !this.ctx) return;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideFreq), start + duration);
      }
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public playSchoolBell() {
    this.init();
    for (let i = 0; i < 4; i++) {
      this.playTone(880, 'triangle', 0.11, 0.1, null, i * 0.12);
      this.playTone(1318.5, 'sine', 0.11, 0.07, null, i * 0.12);
    }
  }

  public playDot() {
    this.init();
    this.wakaToggle = !this.wakaToggle;
    const f1 = this.wakaToggle ? 440 : 520;
    const f2 = this.wakaToggle ? 580 : 390;
    this.playTone(f1, 'sine', 0.06, 0.045, f2);
  }

  public playCoffeePowerUp() {
    this.init();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 'triangle', 0.12, 0.09, n * 1.12, idx * 0.07);
    });
  }

  public playEatProfessor(comboIndex: number) {
    this.init();
    const base = 420 + comboIndex * 140;
    this.playTone(base, 'sawtooth', 0.14, 0.08, base * 1.8);
    this.playTone(base * 1.5, 'sine', 0.18, 0.08, base * 2.2, 0.06);
  }

  public playBonus() {
    this.init();
    this.playTone(659.25, 'sine', 0.09, 0.09, null, 0);
    this.playTone(880, 'sine', 0.1, 0.09, null, 0.08);
    this.playTone(1174.66, 'sine', 0.18, 0.1, null, 0.16);
  }

  public playCaught() {
    this.init();
    this.playTone(400, 'sawtooth', 0.18, 0.1, 180, 0);
    this.playTone(260, 'sawtooth', 0.25, 0.1, 95, 0.18);
    this.playTone(150, 'triangle', 0.35, 0.09, 55, 0.4);
  }

  public playLevelClear() {
    this.init();
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.5, 0.62];
    fanfare.forEach((freq, idx) => {
      this.playTone(freq, 'triangle', idx === fanfare.length - 1 ? 0.4 : 0.12, 0.1, null, times[idx]);
    });
  }
}

export const soundEngine = new CampusSoundEngine();

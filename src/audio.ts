export class AudioSystem {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {}

  private getContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
      return this.ctx;
    }
    return null;
  }

  unlock() {
    this.getContext()?.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(freq: number, duration: number, type: OscillatorType, volume: number) {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  playPaddleHit() {
    this.playTone(440, 0.12, 'sine', 0.3);
  }

  playWallBounce() {
    this.playTone(220, 0.08, 'triangle', 0.2);
  }

  playObstacleBounce() {
    this.playTone(330, 0.08, 'triangle', 0.2);
  }

  playScore() {
    this.playTone(660, 0.2, 'sine', 0.35);
    setTimeout(() => this.playTone(880, 0.25, 'sine', 0.35), 120);
  }

  playMenuSelect() {
    this.playTone(600, 0.05, 'sine', 0.15);
  }

  playMenuConfirm() {
    this.playTone(880, 0.1, 'sine', 0.2);
  }
}

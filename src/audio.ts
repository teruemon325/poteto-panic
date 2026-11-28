/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Procedurally generated audio. No external audio files are used.
// Music and sound effects are generated programmatically in real time.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private bgmInterval: number | null = null;
  private isBgmPlaying: boolean = false;
  private currentStep: number = 0;

  private initCtx() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted && this.isBgmPlaying) {
      // Pause notes if muted
    }
  }

  public unlock() {
    this.initCtx();
  }

  // Play a pop sound for clicking potato
  public playPop() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      // Pitch drop creates a crisp pop/bubble effect
      osc.frequency.setValueAtTime(900 + Math.random() * 200, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.08);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.08);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  // Short tone helper for jingles: plays `freqs` one after another.
  private playNotes(freqs: number[], gapMs: number, type: OscillatorType, volume: number, length: number) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    freqs.forEach((freq, i) => {
      setTimeout(() => {
        if (!this.ctx || this.isMuted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + length);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + length);
      }, i * gapMs);
    });
  }

  // "3, 2, 1" beep
  public playCount() {
    this.playNotes([660], 0, 'square', 0.06, 0.12);
  }

  // Sparkly rising arpeggio for a golden potato
  public playGolden() {
    this.playNotes([1046.5, 1318.5, 1568, 2093], 45, 'triangle', 0.1, 0.12);
  }

  // Low buzz for a rotten potato
  public playRotten() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.25);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  // Fanfare for a new personal best
  public playNewRecord() {
    this.playNotes([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5], 110, 'triangle', 0.13, 0.22);
  }

  // Play game start jingle
  public playStart() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (!this.ctx || this.isMuted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }, i * 70);
    });
  }

  // Play game over jingle
  public playGameOver() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const notes = [783.99, 659.25, 587.33, 523.25]; // G5, E5, D5, C5
    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (!this.ctx || this.isMuted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      }, i * 120);
    });
  }

  // Cheerful, cute procedural BGM synthesizer
  public startBgm() {
    this.stopBgm();
    this.initCtx();
    this.isBgmPlaying = true;
    this.currentStep = 0;

    // 16-step catchy, bouncy loop (C major / G major happy melody)
    const melody = [
      523.25, 0, 659.25, 0, 783.99, 659.25, 523.25, 0,
      587.33, 0, 659.25, 0, 783.99, 0, 880.00, 0,
      1046.50, 0, 880.00, 0, 783.99, 659.25, 523.25, 0,
      587.33, 659.25, 783.99, 587.33, 523.25, 0, 0, 0
    ];

    const bass = [
      261.63, 0, 261.63, 0, 329.63, 0, 261.63, 0,
      293.66, 0, 293.66, 0, 392.00, 0, 293.66, 0,
      220.00, 0, 220.00, 0, 261.63, 0, 220.00, 0,
      174.61, 0, 196.00, 0, 261.63, 0, 261.63, 0
    ];

    const stepDuration = 140; // ~107 BPM 16th note rhythm

    const playStep = () => {
      if (!this.isBgmPlaying) return;
      if (!this.isMuted && this.ctx) {
        const now = this.ctx.currentTime;
        const melodyFreq = melody[this.currentStep % melody.length];
        const bassFreq = bass[this.currentStep % bass.length];

        // Play melody note
        if (melodyFreq > 0) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle'; // Soft, warm chime tone
          osc.frequency.setValueAtTime(melodyFreq, now);

          gain.gain.setValueAtTime(0.045, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.12);
        }

        // Play bass note
        if (bassFreq > 0) {
          const bassOsc = this.ctx.createOscillator();
          const bassGain = this.ctx.createGain();
          bassOsc.type = 'sine'; // Deep, round bouncy bass
          bassOsc.frequency.setValueAtTime(bassFreq, now);

          bassGain.gain.setValueAtTime(0.05, now);
          bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

          bassOsc.connect(bassGain);
          bassGain.connect(this.ctx.destination);
          bassOsc.start(now);
          bassOsc.stop(now + 0.18);
        }
      }

      this.currentStep++;
    };

    this.bgmInterval = window.setInterval(playStep, stepDuration);
  }

  public stopBgm() {
    this.isBgmPlaying = false;
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const soundEngine = new SoundEngine();

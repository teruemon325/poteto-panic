/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Procedurally generated audio. No external audio files are used.
// Music and sound effects are generated programmatically in real time.

interface ToneOptions {
  type?: OscillatorType;
  volume?: number;
  length?: number; // seconds
  delay?: number; // seconds from now
  slideTo?: number; // end frequency, for pops and buzzes
}

// iOS Safari 16.4+: lets Web Audio play while the ringer switch is on silent ("playback"),
// or mix politely with other audio and follow the switch ("ambient").
type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

class SoundEngine {
  private ctx: AudioContext | null = null;
  private output: AudioNode | null = null;
  private isMuted = false;
  private unlocked = false;
  private bgmInterval: number | null = null;
  private isBgmPlaying = false;
  private currentStep = 0;

  private applyAudioSession() {
    const session = (navigator as AudioSessionNavigator).audioSession;
    if (!session) return;
    try {
      session.type = this.isMuted ? 'ambient' : 'playback';
    } catch {
      // Older browsers: nothing to do.
    }
  }

  private initCtx() {
    if (!this.ctx) {
      this.applyAudioSession();
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      this.ctx = new AudioContextClass();
      // Everything goes through one gain and a compressor, so sounds can be loud on
      // phone speakers without distorting when several play at once.
      const master = this.ctx.createGain();
      master.gain.value = 0.9;
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.ratio.value = 4;
      master.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.output = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.applyAudioSession();
  }

  public get muted() {
    return this.isMuted;
  }

  // Call from a user gesture (tap / click / key). Older iOS also needs a sound to be
  // started inside the gesture before Web Audio is allowed to play.
  public unlock() {
    this.initCtx();
    if (!this.ctx || this.unlocked) return;
    try {
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
      this.unlocked = true;
    } catch {
      // Try again on the next gesture.
    }
  }

  private tone(freq: number, { type = 'sine', volume = 0.3, length = 0.15, delay = 0, slideTo }: ToneOptions = {}) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.output) return;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
      // Short attack avoids clicks; exponential decay sounds natural.
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(start);
      osc.stop(start + length + 0.02);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  private melody(freqs: number[], gap: number, options: ToneOptions) {
    freqs.forEach((f, i) => this.tone(f, { ...options, delay: (options.delay ?? 0) + i * gap }));
  }

  // Sound check on the home screen
  public playTest() {
    this.melody([783.99, 987.77, 1174.66, 1567.98], 0.11, { type: 'triangle', volume: 0.35, length: 0.22 });
  }

  // Pop for collecting a potato
  public playPop() {
    this.tone(900 + Math.random() * 200, { volume: 0.45, length: 0.09, slideTo: 300 });
  }

  // "3, 2, 1" beep
  public playCount() {
    this.tone(784, { type: 'triangle', volume: 0.45, length: 0.18 });
    this.tone(1568, { volume: 0.15, length: 0.12 });
  }

  // "スタート！": a long high beep and a rising jingle
  public playGo() {
    this.tone(1568, { type: 'triangle', volume: 0.45, length: 0.45 });
    this.melody([523.25, 659.25, 783.99, 1046.5], 0.07, { type: 'triangle', volume: 0.25, length: 0.15, delay: 0.1 });
  }

  // Sparkly rising arpeggio for golden and rare potatoes
  public playGolden() {
    this.melody([1046.5, 1318.5, 1568, 2093], 0.045, { type: 'triangle', volume: 0.28, length: 0.12 });
  }

  // Low buzz for a rotten potato
  public playRotten() {
    this.tone(180, { type: 'sawtooth', volume: 0.25, length: 0.25, slideTo: 90 });
  }

  // Fanfare for a new personal best or a cleared chapter
  public playNewRecord() {
    this.melody([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5], 0.11, { type: 'triangle', volume: 0.32, length: 0.22 });
  }

  // Time-up jingle
  public playGameOver() {
    this.melody([783.99, 659.25, 587.33, 523.25], 0.12, { volume: 0.35, length: 0.25 });
  }

  // Story dialogue: soft blip when moving to the next line
  public playBlip() {
    this.tone(660, { type: 'triangle', volume: 0.18, length: 0.06 });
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
      587.33, 659.25, 783.99, 587.33, 523.25, 0, 0, 0,
    ];

    const bass = [
      261.63, 0, 261.63, 0, 329.63, 0, 261.63, 0,
      293.66, 0, 293.66, 0, 392.00, 0, 293.66, 0,
      220.00, 0, 220.00, 0, 261.63, 0, 220.00, 0,
      174.61, 0, 196.00, 0, 261.63, 0, 261.63, 0,
    ];

    const stepDuration = 140; // ~107 BPM 16th note rhythm

    const playStep = () => {
      if (!this.isBgmPlaying) return;
      const melodyFreq = melody[this.currentStep % melody.length];
      const bassFreq = bass[this.currentStep % bass.length];
      // Quieter than the effects, so taps stay easy to hear.
      if (melodyFreq > 0) this.tone(melodyFreq, { type: 'triangle', volume: 0.11, length: 0.12 });
      if (bassFreq > 0) this.tone(bassFreq, { type: 'triangle', volume: 0.12, length: 0.18 });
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

class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicTimer = null;
    this.step = 0;
    this.bpm = 120;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMusic();
    }
  }

  startMusic(bpm = 120) {
    this.bpm = bpm;
    if (!this.enabled || this.musicTimer) return;
    this.ensureContext();
    const eighthMs = (60 / this.bpm / 2) * 1000;
    this.musicTimer = setInterval(() => this.playBeatStep(), eighthMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playBeatStep() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];

    // Kick on even 8th notes
    if (this.step % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      // Off-beat hi-hat pulse
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(900, now);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    // Synth bassline
    const freq = bassNotes[this.step % bassNotes.length];
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(freq, now);
    bassGain.gain.setValueAtTime(0.04, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    bass.connect(bassGain);
    bassGain.connect(this.ctx.destination);
    bass.start(now);
    bass.stop(now + 0.16);

    this.step = (this.step + 1) % 8;
  }

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.09) {
    if (!this.enabled) return;
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors if blocked
    }
  }

  playClick() {
    this.playTone(540, 0.08, 'sine', 0.07);
  }

  playCorrect(freq = 660) {
    this.playTone(freq, 0.12, 'triangle', 0.1);
  }

  playWrong() {
    this.playTone(175, 0.22, 'sawtooth', 0.09);
  }

  playDoorOpen() {
    if (!this.enabled) return;
    this.playTone(523.25, 0.14, 'triangle', 0.1);
    setTimeout(() => this.playTone(659.25, 0.14, 'triangle', 0.1), 90);
    setTimeout(() => this.playTone(783.99, 0.24, 'triangle', 0.12), 180);
  }

  playWin() {
    if (!this.enabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.11), i * 90);
    });
  }

  playLose() {
    if (!this.enabled) return;
    [320, 260, 200].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.2, 'sawtooth', 0.08), i * 110);
    });
  }
}

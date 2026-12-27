// VitalFit Offline Sound FX & Spanish Voice Coach Engine
// Zero external MP3 dependencies — works 100% offline on iOS Safari & Android Chrome!

class AudioCoach {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.voiceEnabled = true;
    this.spanishVoice = null;
    this._loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => this._loadVoices();
    }
  }

  _loadVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    this.spanishVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es')) ||
      null;
  }

  configure({ soundFx, voiceCoach }) {
    if (typeof soundFx === 'boolean') this.soundEnabled = soundFx;
    if (typeof voiceCoach === 'boolean') this.voiceEnabled = voiceCoach;
  }

  // Must be called on a user gesture (Play tap) to unlock audio on iOS Safari
  unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    } catch (e) {
      // Ignore audio unlock error on restricted browsers
    }
  }

  _tone(freq, duration = 0.12, type = 'sine', volume = 0.18, delay = 0) {
    if (!this.soundEnabled) return;
    try {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {
      // Non-fatal
    }
  }

  beepCountdown() {
    this._tone(660, 0.11, 'sine', 0.18);
  }

  beepGo() {
    this._tone(880, 0.14, 'triangle', 0.22, 0);
    this._tone(1174.66, 0.22, 'triangle', 0.22, 0.11);
  }

  beepRep() {
    this._tone(520, 0.06, 'sine', 0.08);
  }

  beepRest() {
    this._tone(660, 0.14, 'sine', 0.16, 0);
    this._tone(493.88, 0.22, 'sine', 0.16, 0.14);
  }

  beepFinish() {
    this._tone(523.25, 0.15, 'triangle', 0.2, 0);
    this._tone(659.25, 0.15, 'triangle', 0.2, 0.14);
    this._tone(783.99, 0.16, 'triangle', 0.2, 0.28);
    this._tone(1046.5, 0.36, 'triangle', 0.22, 0.44);
  }

  speak(text, interrupt = true) {
    if (!this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (interrupt) window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-ES';
      if (this.spanishVoice) utter.voice = this.spanishVoice;
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.volume = 0.92;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      // Ignore speech synthesis errors on restricted devices
    }
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }
}

export const audioCoach = new AudioCoach();

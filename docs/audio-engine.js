// DesiBeat Fit Audio Engine
// - Built-in Web Audio API Desi Dhol & Haryanvi Folk-Synth Beat Generator (zero external audio files needed)
// - Local MP3 playback with live BPM sync
// - Crisp Countdown Beeps & Hindi/English Voice Coach (Web Speech API)
// - Master Beat Phase Clock for 60fps Trainer Animation Sync

class DesiBeatAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.bpm = 128;
    this.groove = 'kajal';
    this.audioSource = 'synth'; // 'synth' | 'youtube' | 'local'
    this.volume = 0.72;
    this.muted = false;
    this.voiceMode = 'beeps'; // 'beeps' (clean studio chimes) | 'en' | 'hi' | 'off'

    // Beat scheduler state (16th-note resolution)
    this.stepIndex = 0;
    this.nextStepTime = 0;
    this.schedulerTimer = null;
    this.beatStartTime = 0;
    this.pausedBeatOffset = 0;

    // Local audio element
    this.localAudio = new Audio();
    this.localAudio.loop = true;
    this.localAudioUrl = null;
    this.localFileName = '';

    // Callback on every quarter-note beat (0, 1, 2, 3)
    this.onBeat = null;
    this.lastTriggeredQuarter = -1;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setBpm(newBpm) {
    const clamped = Math.max(85, Math.min(165, Math.round(Number(newBpm) || 128)));
    if (this.isPlaying && this.ctx) {
      // Preserve smooth beat phase when changing BPM live
      const currentBeats = this.getTotalBeats();
      this.bpm = clamped;
      this.beatStartTime = this.ctx.currentTime - (currentBeats * 60) / this.bpm;
    } else {
      this.bpm = clamped;
    }
  }

  setGroove(groove) {
    this.groove = groove || 'kajal';
  }

  setAudioSource(source) {
    this.audioSource = source;
    if (source !== 'local') {
      this.localAudio.pause();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    this.localAudio.volume = this.muted ? 0 : this.volume;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    this.localAudio.volume = this.muted ? 0 : this.volume;
  }

  setVoiceMode(mode) {
    this.voiceMode = mode;
    if (mode === 'off' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  loadLocalFile(file) {
    if (this.localAudioUrl) {
      URL.revokeObjectURL(this.localAudioUrl);
    }
    this.localAudioUrl = URL.createObjectURL(file);
    this.localFileName = file.name;
    this.localAudio.src = this.localAudioUrl;
    this.localAudio.volume = this.muted ? 0 : this.volume;
    this.audioSource = 'local';
    return this.localFileName;
  }

  start() {
    this.ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.beatStartTime = now - (this.pausedBeatOffset * 60) / this.bpm;
    this.nextStepTime = now + 0.04;
    this.stepIndex = Math.floor(this.pausedBeatOffset * 4) % 16;

    if (this.audioSource === 'local' && this.localAudio.src) {
      this.localAudio.play().catch(() => {});
    }

    this.schedulerTimer = setInterval(() => this._schedulerTick(), 25);
  }

  pause() {
    if (!this.isPlaying) return;
    this.pausedBeatOffset = this.getTotalBeats();
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.localAudio.pause();
  }

  resetClock() {
    this.pausedBeatOffset = 0;
    this.stepIndex = 0;
    this.lastTriggeredQuarter = -1;
    if (this.ctx && this.isPlaying) {
      this.beatStartTime = this.ctx.currentTime;
    }
    if (this.localAudio.src) {
      this.localAudio.currentTime = 0;
    }
  }

  // Returns continuous beat count (e.g. 12.45 beats elapsed)
  getTotalBeats() {
    if (!this.isPlaying || !this.ctx) {
      return this.pausedBeatOffset;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.beatStartTime);
    return (elapsed * this.bpm) / 60;
  }

  // Returns { beatIndex (0..3), phase (0..1), totalBeats }
  getBeatState() {
    const totalBeats = this.getTotalBeats();
    const beatFloor = Math.floor(totalBeats);
    return {
      totalBeats,
      beatIndex: beatFloor % 4,
      phase: totalBeats - beatFloor
    };
  }

  _schedulerTick() {
    if (!this.isPlaying || !this.ctx) return;
    const lookAhead = 0.12;
    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this._scheduleStep(this.stepIndex, this.nextStepTime);
      const secPer16th = 60 / this.bpm / 4;
      this.nextStepTime += secPer16th;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  _scheduleStep(step32, time) {
    const step16 = step32 % 16;

    // Notify visual quarter-note pulse regardless of audio source
    if (step16 % 4 === 0 && typeof this.onBeat === 'function') {
      const quarter = step16 / 4;
      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
      setTimeout(() => {
        if (this.isPlaying && this.onBeat) this.onBeat(quarter);
      }, delayMs);
    }

    // Only synthesize music beats when in 'synth' mode
    if (this.audioSource !== 'synth') return;

    const patterns = this._getGroovePattern(this.groove);

    // Dhol Bass (Dha) - warm punchy low drum
    if (patterns.kick[step16]) {
      this._playDholBass(time, patterns.kick[step16]);
    }

    // Dhol Treble / Tasha Slap (Ta / Na)
    if (patterns.slap[step16]) {
      this._playDholSlap(time, patterns.slap[step16]);
    }

    // Chimta / Crisp Shaker
    if (patterns.hat[step16]) {
      this._playChimta(time, patterns.hat[step16]);
    }

    // Folk Tumbi / Haryanvi Synth Riff (32-step phrase)
    const noteMidi = patterns.melody[step32];
    if (noteMidi) {
      this._playTumbiPluck(time, noteMidi, 0.18);
    }

    // Sub bassline
    const bassMidi = patterns.bass[step16];
    if (bassMidi) {
      this._playBass(time, bassMidi, 0.2);
    }
  }

  _getGroovePattern(groove) {
    // Authentic catchy Desi / Haryanvi 8-beat dance-cardio rhythms
    const presets = {
      kajal: {
        kick:   [1.0, 0, 0, 0.55, 0.85, 0, 0.7, 0, 1.0, 0, 0.5, 0, 0.85, 0, 0.65, 0],
        slap:   [0, 0, 0.45, 0, 1.0, 0, 0, 0.4, 0, 0, 0.5, 0, 1.0, 0, 0.35, 0.45],
        hat:    [0.4, 0, 0.7, 0.3, 0.5, 0, 0.75, 0.3, 0.4, 0, 0.7, 0.3, 0.5, 0, 0.8, 0.35],
        bass:   [45, 0, 0, 0, 45, 0, 48, 0, 43, 0, 0, 0, 45, 0, 48, 0],
        melody: [
          69, 0, 72, 0, 74, 0, 72, 69, 67, 0, 69, 0, 72, 0, 0, 0,
          69, 0, 72, 0, 76, 0, 74, 72, 74, 0, 72, 0, 69, 0, 0, 0
        ]
      },
      party: {
        kick:   [1.0, 0, 0, 0.6, 0.9, 0, 0, 0.4, 1.0, 0, 0.6, 0, 0.9, 0, 0.5, 0],
        slap:   [0, 0, 0, 0, 1.0, 0, 0.4, 0, 0, 0, 0, 0.4, 1.0, 0, 0.4, 0],
        hat:    [0.3, 0.25, 0.7, 0.2, 0.4, 0.25, 0.7, 0.2, 0.3, 0.25, 0.7, 0.2, 0.4, 0.25, 0.8, 0.3],
        bass:   [48, 0, 0, 48, 0, 0, 46, 0, 43, 0, 0, 43, 46, 0, 48, 0],
        melody: [
          72, 0, 74, 0, 76, 0, 72, 0, 74, 0, 72, 70, 67, 0, 0, 0,
          72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 72, 0, 0, 0
        ]
      },
      kabootar: {
        kick:   [1.0, 0, 0.5, 0, 1.0, 0, 0.6, 0, 1.0, 0, 0.5, 0.4, 1.0, 0, 0.7, 0],
        slap:   [0, 0, 0.5, 0, 1.0, 0, 0, 0.5, 0, 0, 0.5, 0, 1.0, 0, 0.5, 0.5],
        hat:    [0.5, 0.3, 0.8, 0.3, 0.5, 0.3, 0.8, 0.3, 0.5, 0.3, 0.8, 0.3, 0.5, 0.3, 0.85, 0.4],
        bass:   [43, 0, 43, 0, 46, 0, 48, 0, 43, 0, 43, 0, 50, 0, 48, 0],
        melody: [
          67, 67, 70, 0, 72, 0, 74, 0, 72, 70, 67, 0, 70, 0, 67, 0,
          67, 70, 72, 0, 74, 0, 77, 0, 74, 72, 70, 0, 67, 0, 0, 0
        ]
      },
      daman: {
        kick:   [1.0, 0, 0, 0.6, 0.8, 0, 0.75, 0, 1.0, 0, 0, 0.5, 0.85, 0, 0.65, 0],
        slap:   [0, 0, 0.4, 0, 1.0, 0, 0, 0.35, 0, 0, 0.45, 0, 1.0, 0, 0, 0.45],
        hat:    [0.4, 0, 0.75, 0, 0.45, 0, 0.75, 0.3, 0.4, 0, 0.75, 0, 0.45, 0, 0.8, 0.35],
        bass:   [50, 0, 0, 0, 48, 0, 45, 0, 50, 0, 0, 0, 48, 0, 50, 0],
        melody: [
          74, 0, 76, 74, 72, 0, 69, 0, 72, 0, 74, 0, 76, 0, 0, 0,
          79, 0, 76, 74, 72, 0, 74, 0, 72, 0, 69, 0, 74, 0, 0, 0
        ]
      },
      gypsy: {
        kick:   [1.0, 0, 0.55, 0, 1.0, 0, 0.55, 0, 1.0, 0, 0.55, 0, 1.0, 0.4, 0.7, 0],
        slap:   [0, 0, 0.4, 0, 1.0, 0, 0.4, 0, 0, 0, 0.4, 0, 1.0, 0, 0.5, 0.5],
        hat:    [0.5, 0.3, 0.85, 0.3, 0.5, 0.3, 0.85, 0.3, 0.5, 0.3, 0.85, 0.3, 0.5, 0.35, 0.9, 0.4],
        bass:   [45, 0, 45, 0, 48, 0, 50, 0, 45, 0, 45, 0, 52, 0, 50, 0],
        melody: [
          76, 0, 74, 76, 79, 0, 76, 0, 74, 0, 72, 74, 76, 0, 0, 0,
          81, 0, 79, 76, 74, 0, 76, 0, 74, 72, 69, 0, 69, 0, 0, 0
        ]
      },
      morning: {
        kick:   [0.9, 0, 0, 0, 0.7, 0, 0.5, 0, 0.9, 0, 0, 0, 0.7, 0, 0, 0],
        slap:   [0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.85, 0, 0.3, 0],
        hat:    [0.3, 0, 0.6, 0, 0.35, 0, 0.6, 0, 0.3, 0, 0.6, 0, 0.35, 0, 0.65, 0],
        bass:   [48, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 45, 0, 0, 0],
        melody: [
          72, 0, 0, 74, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0,
          69, 0, 72, 0, 74, 0, 76, 0, 74, 0, 72, 0, 72, 0, 0, 0
        ]
      }
    };
    return presets[groove] || presets.kajal;
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _playDholBass(time, velocity) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.13);

    gain.gain.setValueAtTime(0.68 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  _playDholSlap(time, velocity) {
    // Crisp percussive mid-high drum + noise burst
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, time);
    osc.frequency.exponentialRampToValueAtTime(175, time + 0.08);

    oscGain.gain.setValueAtTime(0.32 * velocity, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.12);

    // Hand slap noise
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
  }

  _playChimta(time, velocity) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
  }

  _playTumbiPluck(time, midi, dur) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this._midiToFreq(midi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(650, time + dur);

    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playBass(time, midi, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this._midiToFreq(midi), time);

    gain.gain.setValueAtTime(0.22, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  playCountdownBeep(isFinal = false) {
    if (this.voiceMode === 'off' || this.muted) return;
    this.ensureContext();
    const now = this.ctx.currentTime;

    if (isFinal) {
      // Warm upbeat two-note studio chime ("Ready -> GO!")
      [587.33, 880].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.085;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } else {
      // Soft wooden marimba countdown tick (non-harsh, musical)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(554.37, now + 0.05);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  _pickNaturalVoice(langPrefix) {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    // Prefer Enhanced / Premium / Natural / Siri / Google / Lekha / Rishi / Neerja voices
    const preferredPatterns = [
      /enhanced|premium|natural|neural/i,
      /lekha|neerja|rishi|heera|veena|aditi|kanya/i,
      /google.*(hindi|india|english)/i,
      /samantha|karen|moira/i
    ];

    const matchingLang = voices.filter((v) =>
      v.lang && v.lang.toLowerCase().startsWith(langPrefix)
    );
    const pool = matchingLang.length ? matchingLang : voices;

    for (const regex of preferredPatterns) {
      const hit = pool.find((v) => regex.test(v.name));
      if (hit) return hit;
    }
    return pool[0] || null;
  }

  speakCoach(textHi, textEn) {
    // Default 'beeps' (Studio Chimes) keeps Haryanvi songs pure with zero robotic AI voice!
    if (this.muted || this.voiceMode === 'off' || this.voiceMode === 'beeps') return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const isHi = this.voiceMode === 'hi';
      const text = isHi ? textHi : textEn;
      const utter = new SpeechSynthesisUtterance(text);
      const voice = this._pickNaturalVoice(isHi ? 'hi' : 'en');
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = isHi ? 'hi-IN' : 'en-IN';
      }
      utter.rate = 0.98;
      utter.pitch = 1.0;
      utter.volume = Math.min(0.85, this.volume);
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Ignore speech synthesis errors on unsupported Smart TV browsers
    }
  }
}

window.DesiBeatAudioEngine = DesiBeatAudioEngine;

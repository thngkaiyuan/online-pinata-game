// ==========================================================================
// Fiesta Audio Engine — Procedural Web Audio Music + Tactile Sound Effects
// Zero external audio assets: instant load, offline-ready, iOS Safari safe
// ==========================================================================

const NOTE_FREQ = {
  G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

// Joyful 32-step (4-bar, eighth-note) fiesta marimba melody — 2 alternating phrases
const MELODY_A = [
  'E5', null, 'G5', 'A5', 'G5', null, 'E5', 'C5',
  'D5', null, 'F5', 'A5', 'G5', null, 'E5', null,
  'F5', null, 'A5', 'C6', 'A5', 'G5', 'E5', 'C5',
  'D5', 'E5', 'F5', 'D5', 'C5', null, null, null,
];

const MELODY_B = [
  'G5', null, 'E5', 'G5', 'C6', null, 'A5', 'G5',
  'F5', null, 'D5', 'F5', 'G5', null, 'D5', null,
  'E5', 'G5', 'C6', null, 'A5', 'G5', 'F5', 'E5',
  'D5', 'G5', 'B5', 'D6', 'C6', null, 'G5', null,
];

// Harmony brass/marimba accent notes when intensity or fever is high
const HARMONY_A = [
  'C5', null, 'E5', 'F5', 'E5', null, 'C5', null,
  'B4', null, 'D5', 'F5', 'E5', null, 'C5', null,
  'C5', null, 'F5', 'A5', 'F5', 'E5', 'C5', null,
  'B4', 'C5', 'D5', 'B4', 'G4', null, null, null,
];

// Chord progression per bar (8 eighth-notes per bar): C, G7, F, G7 -> C
const BAR_CHORDS = [
  { bass1: 'C3', bass2: 'G2', chord: ['C4', 'E4', 'G4'] },
  { bass1: 'G2', bass2: 'D3', chord: ['B3', 'D4', 'G4'] },
  { bass1: 'F3', bass2: 'C3', chord: ['C4', 'F4', 'A4'] },
  { bass1: 'G2', bass2: 'B2', chord: ['B3', 'D4', 'F4', 'G4'] },
];

const PENTATONIC = [
  NOTE_FREQ.C5, NOTE_FREQ.D5, NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.A5,
  NOTE_FREQ.C6, NOTE_FREQ.D6, NOTE_FREQ.E6, NOTE_FREQ.G6,
];

export class FiestaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.isPlayingMusic = false;
    this.unlocked = false;

    this.intensity = 0; // 0..1 rises as piñata cracks
    this.fever = false;

    // iOS/iPadOS playback-channel helper (bypasses Control Center Silent Bell)
    this._silentAudioEl = null;
    this._silentWavUrl = null;

    // Lookahead scheduler state
    this._timerId = null;
    this._nextStepTime = 0;
    this._stepIndex = 0;
    this._phrase = 0;
    this._lastBeatTime = 0;
    this._bpm = 126;

    // Recover cleanly when returning from background / screen lock on iPad/iPhone
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (this._silentAudioEl && !this._silentAudioEl.paused) {
            this._silentAudioEl.pause();
          }
        } else if (this.ctx && this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  _buildSilentWavUrl() {
    if (this._silentWavUrl) return this._silentWavUrl;
    // Valid 0.05s 22050Hz 16-bit mono PCM silent WAV (universally accepted by iOS CoreAudio)
    const sampleRate = 22050;
    const numSamples = 1102;
    const dataSize = numSamples * 2;
    const buf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buf);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);       // PCM chunk size
    view.setUint16(20, 1, true);        // PCM format
    view.setUint16(22, 1, true);        // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);        // block align
    view.setUint16(34, 16, true);       // bits per sample
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    // Remaining bytes are already 0 (digital silence)
    const blob = new Blob([buf], { type: 'audio/wav' });
    this._silentWavUrl = URL.createObjectURL(blob);
    return this._silentWavUrl;
  }

  _activatePlaybackAudioSession() {
    // 1. Official Safari 16.4+ / iPadOS 17+ AudioSession API:
    //    Switches Web Audio from 'ambient' (muted by Silent Bell) to 'playback' (like YouTube/games)
    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.audioSession) {
        if (navigator.audioSession.type !== 'playback') {
          navigator.audioSession.type = 'playback';
        }
      }
    } catch {
      // Ignore on browsers that don't expose writable audioSession
    }

    // 2. HTML5 <audio> silent unlock fallback for iPadOS / iOS WebKit:
    //    Ensures CoreAudio routes Web Audio through the media playback channel even if Silent Mode is ON
    try {
      if (!this._silentAudioEl) {
        const el = document.createElement('audio');
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.playsInline = true;
        el.preload = 'auto';
        // Only loop continuously on older iOS/iPadOS that lack navigator.audioSession
        const hasAudioSessionApi = typeof navigator !== 'undefined' && 'audioSession' in navigator;
        el.loop = !hasAudioSessionApi;
        el.src = this._buildSilentWavUrl();
        this._silentAudioEl = el;
      }
      if ((this.musicEnabled || this.sfxEnabled) && this._silentAudioEl.paused) {
        const p = this._silentAudioEl.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Ignore if autoplay blocked before gesture
    }
  }

  /**
   * Call synchronously inside a user tap/touch/click handler to unlock iOS/iPadOS Web Audio.
   */
  unlock() {
    this._activatePlaybackAudioSession();

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      // Master compressor prevents distortion when kids mash multi-touch
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.12;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.95;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.48 : 0;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.95 : 0;
      this.sfxGain.connect(this.master);

      this._createNoiseBuffer();

      // Keep scheduler cleanly aligned whenever iOS transitions out of 'interrupted' / 'suspended'
      this.ctx.onstatechange = () => {
        if (this.ctx && this.ctx.state === 'running') {
          this.unlocked = true;
          const now = this.ctx.currentTime;
          if (this._nextStepTime < now - 0.05 || this._nextStepTime > now + 1.0) {
            this._nextStepTime = now + 0.04;
            this._lastBeatTime = this._nextStepTime;
          }
        }
      };
    }

    // CRITICAL for iPadOS/iOS: check !== 'running' (handles BOTH 'suspended' AND iOS 'interrupted'!)
    if (this.ctx.state !== 'running') {
      const res = this.ctx.resume();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    }

    // Play 1-sample silent buffer whenever not yet running to kick WebKit hardware audio awake
    if (this.ctx && (!this.unlocked || this.ctx.state !== 'running')) {
      try {
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        if (this.ctx.state === 'running') {
          this.unlocked = true;
        }
      } catch {
        // Ignore if not yet ready
      }
    }

    return true;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.48 : 0, now, 0.05);
    }
    if (this.musicEnabled && !this.isPlayingMusic && this.ctx) {
      this.startMusic();
    }
    if (!this.musicEnabled && !this.sfxEnabled && this._silentAudioEl && !this._silentAudioEl.paused) {
      this._silentAudioEl.pause();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = !!enabled;
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.95 : 0, now, 0.03);
    }
    if (!this.musicEnabled && !this.sfxEnabled && this._silentAudioEl && !this._silentAudioEl.paused) {
      this._silentAudioEl.pause();
    }
  }

  setIntensity(level) {
    this.intensity = Math.max(0, Math.min(1, level));
  }

  setFever(active) {
    this.fever = !!active;
  }

  /**
   * Returns 0..1 beat bounce intensity synced to the live fiesta tempo
   */
  getBeatPulse() {
    if (!this.ctx || !this.isPlayingMusic || !this.musicEnabled) return 0;
    const beatDur = 60 / this._bpm;
    const elapsed = this.ctx.currentTime - this._lastBeatTime;
    if (elapsed < 0 || elapsed > beatDur * 1.5) return 0;
    return Math.max(0, 1 - elapsed / (beatDur * 0.65));
  }

  startMusic() {
    if (!this.ctx || this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this._stepIndex = 0;
    this._phrase = 0;
    this._nextStepTime = this.ctx.currentTime + 0.06;
    this._lastBeatTime = this._nextStepTime;

    this._timerId = window.setInterval(() => this._scheduleLoop(), 32);
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  _scheduleLoop() {
    if (!this.ctx || !this.isPlayingMusic) return;
    // Handle both 'suspended' and iPadOS/iOS 'interrupted' states
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // If audio resumed after an iOS alert/lock interruption, snap cleanly to now
    if (this._nextStepTime < now - 0.12) {
      this._nextStepTime = now + 0.04;
      this._lastBeatTime = this._nextStepTime;
    }

    const lookAhead = 0.14;
    while (this._nextStepTime < now + lookAhead) {
      this._scheduleStep(this._stepIndex, this._nextStepTime);

      const targetBpm = this.fever ? 148 : 124 + this.intensity * 16;
      this._bpm += (targetBpm - this._bpm) * 0.12;
      const eighthNoteSec = 60 / this._bpm / 2;

      this._nextStepTime += eighthNoteSec;
      this._stepIndex++;
      if (this._stepIndex >= 32) {
        this._stepIndex = 0;
        this._phrase = (this._phrase + 1) % 2;
      }
    }
  }

  _scheduleStep(step, time) {
    if (!this.musicEnabled) return;
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8; // 0..7 eighth notes
    const chordInfo = BAR_CHORDS[bar];

    // Track quarter-note beat for visual string light bounce
    if (beatInBar % 2 === 0) {
      this._lastBeatTime = time;
    }

    // 1. Guitarrón bass (cumbia / fiesta bounce: steps 0, 3, 4, 7)
    if (beatInBar === 0 || beatInBar === 4) {
      this._playBassNote(NOTE_FREQ[chordInfo.bass1], time, 0.24, 0.42);
    } else if (beatInBar === 3 || beatInBar === 6) {
      this._playBassNote(NOTE_FREQ[chordInfo.bass2], time, 0.18, 0.3);
    }

    // 2. Vihuela strummed off-beat chords (steps 2 and 6)
    if (beatInBar === 2 || beatInBar === 6) {
      this._playStrumChord(chordInfo.chord, time, 0.14, 0.16);
    }

    // 3. Marimba Lead Melody
    const mel = this._phrase === 0 ? MELODY_A : MELODY_B;
    const noteName = mel[step];
    if (noteName && NOTE_FREQ[noteName]) {
      this._playMarimba(NOTE_FREQ[noteName], time, 0.24, 0.26);
    }

    // 4. Extra joyful harmony when intensity > 0.45 or Fever active
    if (this.fever || this.intensity > 0.45) {
      const harmNote = HARMONY_A[step];
      if (harmNote && NOTE_FREQ[harmNote]) {
        this._playBrassWarm(NOTE_FREQ[harmNote], time, 0.2, this.fever ? 0.14 : 0.08);
      }
    }

    // 5. Maracas shaker (every eighth note, accented on offbeats)
    const shakerGain = (beatInBar % 2 === 1 ? 0.12 : 0.05) * (0.75 + this.intensity * 0.5);
    this._playShaker(time, shakerGain);

    // 6. Clave woodblock groove (steps 0, 3, 6)
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      this._playClave(time, 0.09 + this.intensity * 0.05);
    }
  }

  // ---- Instruments ----

  _playMarimba(freq, time, dur, vol) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 4, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    overGain.gain.setValueAtTime(vol * 0.22, time);
    overGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + dur + 0.02);
    overtone.stop(time + 0.06);
  }

  _playBassNote(freq, time, dur, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.02, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.03);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playStrumChord(notes, time, dur, vol, target = null) {
    const dest = target || this.musicGain;
    notes.forEach((n, idx) => {
      const freq = typeof n === 'number' ? n : NOTE_FREQ[n];
      if (!freq) return;
      const t = time + idx * 0.011;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(550, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol / Math.sqrt(notes.length), t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  _playBrassWarm(freq, time, dur, vol, target = null) {
    const dest = target || this.musicGain;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.985, time);
    osc.frequency.linearRampToValueAtTime(freq, time + 0.025);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, time);
    filter.frequency.linearRampToValueAtTime(2400, time + 0.045);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playShaker(time, vol) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6800, time);
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    src.start(time, Math.random() * 0.5, 0.05);
  }

  _playClave(time, vol) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1820, time);
    osc.frequency.exponentialRampToValueAtTime(1450, time + 0.025);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);

    osc.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + 0.04);
  }

  // ---- Interactive Sound Effects ----

  playUiTap() {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(990, t + 0.055);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playWhoosh(power = 0.7) {
    if (!this.sfxEnabled || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(320, t);
    filter.frequency.exponentialRampToValueAtTime(1400 + power * 900, t + 0.09);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18 * Math.min(1.4, power), t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    src.start(t, Math.random() * 0.4, 0.18);
  }

  playWhack(batType = 'stick', power = 1, combo = 1, isCrit = false) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // 1. Core papier-mâché hollow thump (always feels chunky and real)
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime((isCrit ? 260 : 210) * pitchJitter, t);
    body.frequency.exponentialRampToValueAtTime(68, t + 0.11);

    bodyGain.gain.setValueAtTime(Math.min(0.65, 0.38 * power), t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    body.connect(bodyGain);
    bodyGain.connect(this.sfxGain);
    body.start(t);
    body.stop(t + 0.14);

    // 2. Crisp paper slap crackle
    if (this.noiseBuffer) {
      const slap = this.ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(2400 * pitchJitter, t);
      filt.Q.value = 1.2;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(Math.min(0.45, 0.25 * power), t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      slap.connect(filt);
      filt.connect(sg);
      sg.connect(this.sfxGain);
      slap.start(t, Math.random() * 0.5, 0.08);
    }

    // 3. Bat-specific joyful signature sound
    if (batType === 'guitar') {
      const chords = [
        [261.63, 329.63, 392.0, 523.25],
        [293.66, 369.99, 440.0, 587.33],
        [329.63, 415.3, 493.88, 659.25],
        [349.23, 440.0, 523.25, 698.46],
        [392.0, 493.88, 587.33, 783.99],
      ];
      const ch = chords[(combo - 1) % chords.length];
      this._playStrumChord(ch, t, 0.34, 0.42, this.sfxGain);
    } else if (batType === 'wand') {
      const baseIdx = (combo - 1) % (PENTATONIC.length - 2);
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(PENTATONIC[baseIdx + i] * 1.5, t + i * 0.032);
        g.gain.setValueAtTime(0.18, t + i * 0.032);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.032 + 0.22);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + i * 0.032);
        osc.stop(t + i * 0.032 + 0.24);
      }
    } else if (batType === 'hammer') {
      // Hilarious cartoon spring BOING!
      const boing = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const bg = this.ctx.createGain();
      boing.type = 'sine';
      boing.frequency.setValueAtTime(240 * pitchJitter, t);
      boing.frequency.exponentialRampToValueAtTime(620 * pitchJitter, t + 0.18);
      lfo.frequency.value = 26;
      lfoGain.gain.value = 45;
      lfo.connect(lfoGain);
      lfoGain.connect(boing.frequency);
      bg.gain.setValueAtTime(0.32, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      boing.connect(bg);
      bg.connect(this.sfxGain);
      boing.start(t);
      lfo.start(t);
      boing.stop(t + 0.27);
      lfo.stop(t + 0.27);
    } else {
      // Classic stick: ascending cheerful combo xylophone ding!
      const note = PENTATONIC[(combo - 1) % PENTATONIC.length];
      const ding = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      ding.type = 'sine';
      ding.frequency.setValueAtTime(note, t);
      dg.gain.setValueAtTime(isCrit ? 0.28 : 0.18, t);
      dg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      ding.connect(dg);
      dg.connect(this.sfxGain);
      ding.start(t);
      ding.stop(t + 0.22);
    }

    // 4. Extra Crit / Super Whack sparkle burst
    if (isCrit) {
      this._playBrassWarm(NOTE_FREQ.G5, t, 0.16, 0.22, this.sfxGain);
      this._playBrassWarm(NOTE_FREQ.C6, t + 0.04, 0.22, 0.25, this.sfxGain);
    }
  }

  playCrack() {
    if (!this.sfxEnabled || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Two quick paper-rip bursts
    [0, 0.065].forEach((offset, i) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1600 + i * 700, t + offset);
      filt.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.34, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.09);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      src.start(t + offset, Math.random() * 0.4, 0.1);
    });
  }

  playBurstFanfare() {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;

    // 1. Punchy festive pop boom!
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(220, t);
    boom.frequency.exponentialRampToValueAtTime(42, t + 0.26);
    bg.gain.setValueAtTime(0.7, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    boom.connect(bg);
    bg.connect(this.sfxGain);
    boom.start(t);
    boom.stop(t + 0.32);

    // 2. Confetti cannon burst noise
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.setValueAtTime(900, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(this.sfxGain);
      src.start(t, 0, 0.3);
    }

    // 3. Triumphant Fiesta Trumpet Fanfare! (C5 - E5 - G5 - C6!)
    const fanfare = [
      { n: 'C5', d: 0.08, dur: 0.14 },
      { n: 'E5', d: 0.19, dur: 0.14 },
      { n: 'G5', d: 0.30, dur: 0.14 },
      { n: 'C6', d: 0.42, dur: 0.46 },
    ];
    fanfare.forEach(({ n, d, dur }) => {
      this._playBrassWarm(NOTE_FREQ[n], t + d, dur, 0.28, this.sfxGain);
    });
    // Harmony chord on final triumph note
    this._playBrassWarm(NOTE_FREQ.E5, t + 0.42, 0.44, 0.18, this.sfxGain);
    this._playBrassWarm(NOTE_FREQ.G5, t + 0.42, 0.44, 0.18, this.sfxGain);

    // 4. Sparkling candy cascade chimes
    for (let i = 0; i < 8; i++) {
      const ct = t + 0.14 + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(PENTATONIC[i % PENTATONIC.length] * 1.5, ct);
      g.gain.setValueAtTime(0.14, ct);
      g.gain.exponentialRampToValueAtTime(0.001, ct + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(ct);
      osc.stop(ct + 0.22);
    }
  }

  playCandyPop(index = 0) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = PENTATONIC[index % PENTATONIC.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.92, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.025);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playToyUnlock(isLegendary = false) {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = isLegendary
      ? ['C5', 'E5', 'G5', 'B5', 'C6', 'E6', 'G6']
      : ['C5', 'E5', 'G5', 'C6'];
    notes.forEach((n, i) => {
      const start = t + i * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(NOTE_FREQ[n], start);
      g.gain.setValueAtTime(0.26, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.37);
    });
  }

  playCactusBonk() {
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Funny cartoon descending "twang-womp!" when smacking a spiky cactus guard
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.24);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1100, t);
    filt.frequency.exponentialRampToValueAtTime(280, t + 0.24);

    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }
}

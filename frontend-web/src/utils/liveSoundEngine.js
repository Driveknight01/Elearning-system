/**
 * SmartFlash Classic Live Sound & Gameplay BGM Engine (100% Free Web Audio API, zero external MP3).
 *
 * Background Music (plays ONLY while room.status === 'IN_PROGRESS'):
 * - Energetic, catchy modern quiz-race arcade funk groove (124 BPM, F-major / D-minor upbeat progression:
 *   Dm7 -> Gm7 -> C9 -> Fmaj7 -> A7) with bouncy bass, warm marimba/electric-piano stabs,
 *   crisp kick & snare clap.
 *
 * Sound Effects (Web Audio API):
 * - playCorrect(): crisp shimmering ascending chime (G5 -> C6 -> G6)
 * - playWrong(): unmistakable downward buzzer + low thud
 * - playPlayerJoined(): bright upbeat 2-note pop chime when a player enters the room
 * - playPlayerLeft(): soft descending 2-note exit tone when a player leaves the room
 * - playGameStart(): energetic 4-note launch fanfare
 * - playVictory(): celebratory ascending arpeggio
 */

const STEP_MS = 121; // ~124 BPM 16th-note grid

// 32-step bouncy arcade-funk bassline (Dm7 -> Gm7 -> C7 -> Fmaj7 / A7)
const RACE_BASS_SEQ = [
  // Bar 1: Dm7 (D2/D3 = 146.83) -> Gm7 (G2 = 98.0)
  146.83, 0, 0, 146.83, 174.61, 0, 146.83, 130.81,
  98.0, 0, 0, 98.0, 116.54, 0, 130.81, 0,
  // Bar 2: C7 (C3 = 130.81) -> Fmaj7 (F2 = 87.31) -> A7 (A2 = 110.0)
  130.81, 0, 0, 130.81, 164.81, 0, 146.83, 130.81,
  87.31, 0, 98.0, 0, 110.0, 0, 130.81, 110.0,
];

// 32-step catchy syncopated marimba/synth melody
const RACE_MELODY_SEQ = [
  587.33, 0, 698.46, 0, 880.0, 0, 698.46, 0,
  587.33, 0, 783.99, 0, 698.46, 659.25, 587.33, 0,
  523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0,
  698.46, 0, 880.0, 0, 783.99, 0, 659.25, 0,
];

// Soft warm off-beat chord stabs (every 4th or syncopated beat)
const RACE_CHORDS = [
  [293.66, 349.23, 440.0], // Dm
  [293.66, 392.0, 466.16], // Gm
  [261.63, 329.63, 392.0], // C
  [261.63, 349.23, 440.0], // F
];

class LiveSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.65; // 0.0 -> 1.0
    this.bgmPlaying = false;
    this.bgmDesired = false;
    this.synthTimer = null;
    this.stepIndex = 0;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (this.bgmDesired && !this.muted && !this.bgmPlaying) {
            this.startBgm();
          }
        })
        .catch(() => {});
    } else if (this.bgmDesired && !this.muted && !this.bgmPlaying) {
      this.startBgm();
    }
  }

  getNoiseBuffer(ctx) {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  setVolume(volPercent) {
    const clamped = Math.max(0, Math.min(100, Number(volPercent) || 0));
    this.volume = clamped / 100;
  }

  setMuted(isMuted) {
    this.muted = Boolean(isMuted);
    if (this.muted) {
      this.pauseBgmLoop();
    } else if (this.bgmDesired) {
      this.startBgm();
    }
  }

  startBgm() {
    this.bgmDesired = true;
    if (this.muted || this.volume <= 0 || this.bgmPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmPlaying = true;
    this.startGameplayGrooveLoop();
  }

  stopBgm() {
    this.bgmDesired = false;
    this.pauseBgmLoop();
  }

  pauseBgmLoop() {
    this.bgmPlaying = false;
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  startGameplayGrooveLoop() {
    if (this.synthTimer) return;
    const tick = () => {
      if (!this.bgmPlaying || this.muted || this.volume <= 0) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.stepIndex % RACE_BASS_SEQ.length;
      this.stepIndex += 1;

      const now = ctx.currentTime + 0.015;
      const masterVol = this.volume * 0.5;
      const bassFreq = RACE_BASS_SEQ[idx];
      const melodyFreq = RACE_MELODY_SEQ[idx];

      // 1) Bouncy warm triangle bassline
      if (bassFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.2 * masterVol, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.175);
      }

      // 2) Bright marimba-like melodic pluck
      if (melodyFreq > 0) {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();
        const harmGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(melodyFreq, now);
        harmonic.type = 'triangle';
        harmonic.frequency.setValueAtTime(melodyFreq * 2, now);
        harmGain.gain.setValueAtTime(0.18, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.11 * masterVol, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

        osc.connect(gain);
        harmonic.connect(harmGain).connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        harmonic.start(now);
        osc.stop(now + 0.155);
        harmonic.stop(now + 0.155);
      }

      // 3) Syncopated electric-piano chord stabs on off-beats (steps 2, 10, 18, 26)
      if (idx % 8 === 2) {
        const chord = RACE_CHORDS[Math.floor(idx / 8) % RACE_CHORDS.length];
        chord.forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.045 * masterVol, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

          osc.connect(gain).connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.24);
        });
      }

      // 4) Soft punchy kick on beats 1 & 3 (steps 0, 8, 16, 24)
      if (idx % 8 === 0) {
        const kickOsc = ctx.createOscillator();
        const kickGain = ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(115, now);
        kickOsc.frequency.exponentialRampToValueAtTime(46, now + 0.085);

        kickGain.gain.setValueAtTime(0.2 * masterVol, now);
        kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

        kickOsc.connect(kickGain).connect(ctx.destination);
        kickOsc.start(now);
        kickOsc.stop(now + 0.11);
      }

      // 5) Crisp light clap/snare on beats 2 & 4 (steps 4, 12, 20, 28)
      if (idx % 8 === 4) {
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1800, now);
        bp.Q.setValueAtTime(1.1, now);
        const snareGain = ctx.createGain();
        snareGain.gain.setValueAtTime(0.09 * masterVol, now);
        snareGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

        src.connect(bp).connect(snareGain).connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.08);
      }
    };

    tick();
    this.synthTimer = setInterval(tick, STEP_MS);
  }

  playRichTone(freq, startOffset, duration, peakGain = 0.22) {
    if (this.muted || this.volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const vol = Math.max(0.001, peakGain * this.volume);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.24, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(gain);
    osc2.connect(osc2Gain).connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.03);
    osc2.stop(now + duration + 0.03);
  }

  playTone(freq, startOffset, duration, type = 'sine', peakGain = 0.16) {
    if (this.muted || this.volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const vol = Math.max(0.001, peakGain * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /** Crisp, joyful ascending chime when answering correctly */
  playCorrect() {
    this.playRichTone(783.99, 0.0, 0.14, 0.24); // G5
    this.playRichTone(1046.5, 0.06, 0.22, 0.28); // C6
    this.playRichTone(1567.98, 0.11, 0.26, 0.18); // G6 sparkle
  }

  /** Distinct buzzer + downward thud when answering incorrectly */
  playWrong() {
    this.playTone(196.0, 0.0, 0.16, 'sawtooth', 0.16); // G3 buzz
    this.playTone(146.83, 0.09, 0.28, 'sawtooth', 0.17); // D3 drop
    this.playRichTone(174.61, 0.0, 0.22, 0.2); // F3 body thud
  }

  /** Bright, friendly 2-note bubble pop when a new user joins the room */
  playPlayerJoined() {
    this.playRichTone(659.25, 0.0, 0.11, 0.2); // E5
    this.playRichTone(987.77, 0.075, 0.19, 0.24); // B5
  }

  /** Soft descending 2-note exit pop when a user leaves the room */
  playPlayerLeft() {
    this.playRichTone(587.33, 0.0, 0.11, 0.18); // D5
    this.playRichTone(392.0, 0.08, 0.2, 0.2); // G4
  }

  /** Energetic start fanfare when the game launches */
  playGameStart() {
    this.playRichTone(440.0, 0.0, 0.14, 0.22); // A4
    this.playRichTone(554.37, 0.1, 0.14, 0.24); // C#5
    this.playRichTone(659.25, 0.2, 0.16, 0.26); // E5
    this.playRichTone(880.0, 0.3, 0.36, 0.28); // A5
  }

  /** Celebratory victory arpeggio */
  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this.playRichTone(n, i * 0.085, 0.38, 0.26);
    });
  }
}

const liveSoundEngine = new LiveSoundEngine();
export default liveSoundEngine;

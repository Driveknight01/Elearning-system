/**
 * Lightweight Web Audio API sound effects for Learn mode (zero external asset dependencies).
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffsetSec, durationSec, type = 'sine', gainPeak = 0.08) {
  if (!Number.isFinite(freq) || freq <= 0 || !Number.isFinite(startOffsetSec)) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  if (!Number.isFinite(now)) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playCorrectSound() {
  // Crisp, clearly audible two-note ascending chime
  playTone(880.0, 0, 0.14, 'sine', 0.18); // A5
  playTone(1318.5, 0.05, 0.24, 'sine', 0.22); // E6
}

export function playIncorrectSound() {
  playTone(246.94, 0, 0.14, 'triangle', 0.16); // B3
  playTone(185.0, 0.09, 0.2, 'triangle', 0.15); // F#3
}

export function playRoundCompleteSound() {
  playTone(523.25, 0, 0.13, 'sine', 0.18); // C5
  playTone(659.25, 0.08, 0.13, 'sine', 0.18); // E5
  playTone(783.99, 0.16, 0.15, 'sine', 0.2); // G5
  playTone(1046.5, 0.25, 0.32, 'sine', 0.24); // C6
}

export function playStreakFireSound() {
  playTone(440.0, 0, 0.11, 'triangle', 0.18); // A4
  playTone(554.37, 0.07, 0.11, 'triangle', 0.2); // C#5
  playTone(659.25, 0.14, 0.13, 'triangle', 0.2); // E5
  playTone(880.0, 0.22, 0.32, 'sine', 0.24); // A5
}

/**
 * Synchronously unlock/resume AudioContext inside a user click gesture
 * so delayed submit & result chimes always play at full volume.
 */
export function unlockAudio() {
  getAudioContext();
}

function createMasterBus(ctx) {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, ctx.currentTime);
  compressor.knee.setValueAtTime(18, ctx.currentTime);
  compressor.ratio.setValueAtTime(6, ctx.currentTime);
  compressor.attack.setValueAtTime(0.003, ctx.currentTime);
  compressor.release.setValueAtTime(0.18, ctx.currentTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(5200, ctx.currentTime);

  filter.connect(compressor);
  compressor.connect(ctx.destination);
  return filter;
}

function playRichNote(ctx, bus, freq, startOffsetSec, durationSec, gainPeak = 0.38) {
  const now = ctx.currentTime + startOffsetSec;

  // Fundamental body (triangle + sine blend for warm, clear presence on laptop speakers)
  const oscMain = ctx.createOscillator();
  const oscBody = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();

  const gainMain = ctx.createGain();
  const gainBody = ctx.createGain();
  const gainHarmonic = ctx.createGain();

  oscMain.type = 'triangle';
  oscMain.frequency.setValueAtTime(freq, now);

  oscBody.type = 'sine';
  oscBody.frequency.setValueAtTime(freq, now);

  oscHarmonic.type = 'sine';
  oscHarmonic.frequency.setValueAtTime(freq * 2, now);

  const attack = 0.012;
  gainMain.gain.setValueAtTime(0.0001, now);
  gainMain.gain.exponentialRampToValueAtTime(gainPeak * 0.65, now + attack);
  gainMain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  gainBody.gain.setValueAtTime(0.0001, now);
  gainBody.gain.exponentialRampToValueAtTime(gainPeak * 0.55, now + attack);
  gainBody.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  gainHarmonic.gain.setValueAtTime(0.0001, now);
  gainHarmonic.gain.exponentialRampToValueAtTime(gainPeak * 0.24, now + attack);
  gainHarmonic.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.65);

  oscMain.connect(gainMain).connect(bus);
  oscBody.connect(gainBody).connect(bus);
  oscHarmonic.connect(gainHarmonic).connect(bus);

  oscMain.start(now);
  oscBody.start(now);
  oscHarmonic.start(now);

  const stopAt = now + durationSec + 0.04;
  oscMain.stop(stopAt);
  oscBody.stop(stopAt);
  oscHarmonic.stop(stopAt);
}

/**
 * Crisp, loud, professional confirmation bell-chime when Test checkmark pops on submit.
 */
export function playTestSubmitSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);

  playRichNote(ctx, bus, 698.46, 0.0, 0.22, 0.42); // F5
  playRichNote(ctx, bus, 1046.5, 0.075, 0.42, 0.48); // C6
  playRichNote(ctx, bus, 1396.91, 0.14, 0.5, 0.34); // F6 sparkle
}

/**
 * Rich, studio-grade fanfare when entering the Test Results screen.
 * Adapts warmly based on scorePercent (>= 70% bright victory chord, < 70% encouraging completion chord).
 */
export function playTestResultSound(scorePercent = 100) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);

  if (Number(scorePercent) >= 70) {
    // Bright C-major ascending fanfare + resonant final chord
    playRichNote(ctx, bus, 523.25, 0.0, 0.22, 0.4); // C5
    playRichNote(ctx, bus, 659.25, 0.09, 0.22, 0.42); // E5
    playRichNote(ctx, bus, 783.99, 0.18, 0.24, 0.44); // G5
    // Final sustained celebratory chord
    playRichNote(ctx, bus, 523.25, 0.28, 0.85, 0.3); // C5
    playRichNote(ctx, bus, 659.25, 0.28, 0.85, 0.28); // E5
    playRichNote(ctx, bus, 783.99, 0.28, 0.85, 0.3); // G5
    playRichNote(ctx, bus, 1046.5, 0.28, 0.95, 0.48); // C6
  } else {
    // Warm, encouraging G-major completion chime
    playRichNote(ctx, bus, 392.0, 0.0, 0.22, 0.38); // G4
    playRichNote(ctx, bus, 493.88, 0.09, 0.22, 0.4); // B4
    playRichNote(ctx, bus, 587.33, 0.18, 0.24, 0.42); // D5
    // Warm resolving duo chord
    playRichNote(ctx, bus, 587.33, 0.28, 0.72, 0.3); // D5
    playRichNote(ctx, bus, 783.99, 0.28, 0.82, 0.44); // G5
  }
}

/* ============================================================================
 * Match Game Audio Engine:
 * - Dramatic rhythmic Web Audio loopable BGM (zero MP3 dependency)
 * - Crisp match pair chime & mismatch thud
 * - Upbeat joyful celebration fanfare for Result screen
 * ========================================================================== */

let matchBgmIntervalId = null;
let matchBgmMasterGain = null;
let matchBgmStep = 0;

let matchIntroIntervalId = null;
let matchIntroMasterGain = null;
let matchIntroStep = 0;

// Exciting upbeat warm-up groove for Ready to Play screen (C major / G major bright plucks)
const MATCH_INTRO_NOTES = [
  523.25, 0, 659.25, 783.99, 659.25, 0, 783.99, 1046.5,
  587.33, 0, 739.99, 880.0, 739.99, 0, 880.0, 1174.66,
];

function triggerMatchIntroStep(ctx, masterBus) {
  const idx = matchIntroStep % MATCH_INTRO_NOTES.length;
  matchIntroStep += 1;

  const now = ctx.currentTime + 0.02;
  const noteFreq = MATCH_INTRO_NOTES[idx];

  if (idx % 4 === 0) {
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(idx < 8 ? 130.81 : 146.83, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    bassOsc.connect(bassGain).connect(masterBus);
    bassOsc.start(now);
    bassOsc.stop(now + 0.26);
  }

  if (noteFreq > 0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteFreq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain).connect(masterBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export function startMatchIntroBgm() {
  if (matchIntroIntervalId !== null) return true;
  const ctx = getAudioContext();
  if (!ctx) return false;

  const begin = () => {
    if (matchIntroIntervalId !== null) return;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.28, ctx.currentTime);
    masterGain.connect(ctx.destination);
    matchIntroMasterGain = masterGain;
    matchIntroStep = 0;

    triggerMatchIntroStep(ctx, masterGain);
    matchIntroIntervalId = window.setInterval(() => {
      if (!matchIntroMasterGain) return;
      triggerMatchIntroStep(ctx, matchIntroMasterGain);
    }, 220);
  };

  if (ctx.state === 'running') {
    begin();
    return true;
  }

  ctx.resume()
    .then(() => {
      if (ctx.state === 'running') {
        begin();
      }
    })
    .catch(() => {});
  return false;
}

export function stopMatchIntroBgm() {
  if (matchIntroIntervalId !== null) {
    window.clearInterval(matchIntroIntervalId);
    matchIntroIntervalId = null;
  }
  if (matchIntroMasterGain) {
    try {
      const ctx = getAudioContext();
      if (ctx) {
        matchIntroMasterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      }
      const oldNode = matchIntroMasterGain;
      window.setTimeout(() => {
        try {
          oldNode.disconnect();
        } catch {
          // ignore
        }
      }, 150);
    } catch {
      // ignore
    }
    matchIntroMasterGain = null;
  }
}

// Dramatic minor-key synthwave/arcade progression (Dm -> Bb -> Gm -> A)
const MATCH_BASS_SEQUENCE = [
  146.83, 146.83, 220.0, 146.83, 146.83, 146.83, 220.0, 174.61, // D3 / A3 / F3
  116.54, 116.54, 174.61, 116.54, 116.54, 116.54, 174.61, 146.83, // Bb2 / F3 / D3
  98.0, 98.0, 146.83, 98.0, 98.0, 98.0, 146.83, 116.54, // G2 / D3 / Bb2
  110.0, 110.0, 164.81, 110.0, 138.59, 164.81, 220.0, 164.81, // A2 / E3 / C#3
];

const MATCH_LEAD_SEQUENCE = [
  587.33, 0, 698.46, 0, 659.25, 0, 587.33, 523.25,
  466.16, 0, 587.33, 0, 698.46, 0, 587.33, 523.25,
  392.0, 0, 466.16, 0, 587.33, 0, 523.25, 466.16,
  440.0, 0, 554.37, 0, 659.25, 587.33, 554.37, 659.25,
];

function triggerMatchBgmStep(ctx, masterBus) {
  const idx = matchBgmStep % MATCH_BASS_SEQUENCE.length;
  matchBgmStep += 1;

  const now = ctx.currentTime + 0.02;
  const bassFreq = MATCH_BASS_SEQUENCE[idx];
  const leadFreq = MATCH_LEAD_SEQUENCE[idx];

  // Driving filtered sawtooth/triangle bass pulse
  const bassOsc = ctx.createOscillator();
  const bassFilter = ctx.createBiquadFilter();
  const bassGain = ctx.createGain();

  bassOsc.type = 'sawtooth';
  bassOsc.frequency.setValueAtTime(bassFreq, now);
  bassFilter.type = 'lowpass';
  bassFilter.frequency.setValueAtTime(580, now);
  bassFilter.frequency.exponentialRampToValueAtTime(220, now + 0.16);

  bassGain.gain.setValueAtTime(0.0001, now);
  bassGain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
  bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

  bassOsc.connect(bassFilter).connect(bassGain).connect(masterBus);
  bassOsc.start(now);
  bassOsc.stop(now + 0.19);

  // Tense arpeggio lead pluck
  if (leadFreq > 0) {
    const leadOsc = ctx.createOscillator();
    const leadGain = ctx.createGain();
    leadOsc.type = 'triangle';
    leadOsc.frequency.setValueAtTime(leadFreq, now);

    leadGain.gain.setValueAtTime(0.0001, now);
    leadGain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
    leadGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    leadOsc.connect(leadGain).connect(masterBus);
    leadOsc.start(now);
    leadOsc.stop(now + 0.2);
  }

  // Subtle kick pulse on every 4th 16th-note beat
  if (idx % 4 === 0) {
    const kickOsc = ctx.createOscillator();
    const kickGain = ctx.createGain();
    kickOsc.type = 'sine';
    kickOsc.frequency.setValueAtTime(118, now);
    kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    kickGain.gain.setValueAtTime(0.26, now);
    kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    kickOsc.connect(kickGain).connect(masterBus);
    kickOsc.start(now);
    kickOsc.stop(now + 0.12);
  }
}

export function startMatchBgm() {
  if (matchBgmIntervalId !== null) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.32, ctx.currentTime);
  masterGain.connect(ctx.destination);
  matchBgmMasterGain = masterGain;
  matchBgmStep = 0;

  triggerMatchBgmStep(ctx, masterGain);
  matchBgmIntervalId = window.setInterval(() => {
    if (!matchBgmMasterGain) return;
    triggerMatchBgmStep(ctx, matchBgmMasterGain);
  }, 190);
}

export function stopMatchBgm() {
  if (matchBgmIntervalId !== null) {
    window.clearInterval(matchBgmIntervalId);
    matchBgmIntervalId = null;
  }
  if (matchBgmMasterGain) {
    try {
      const ctx = getAudioContext();
      if (ctx) {
        matchBgmMasterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      }
      const oldNode = matchBgmMasterGain;
      window.setTimeout(() => {
        try {
          oldNode.disconnect();
        } catch {
          // ignore
        }
      }, 150);
    } catch {
      // ignore
    }
    matchBgmMasterGain = null;
  }
}

export function playMatchCorrectSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);

  playRichNote(ctx, bus, 783.99, 0.0, 0.13, 0.34); // G5
  playRichNote(ctx, bus, 1046.5, 0.055, 0.22, 0.4); // C6
  playRichNote(ctx, bus, 1567.98, 0.1, 0.24, 0.26); // G6
}

export function playMatchWrongSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);

  playTone(196.0, 0, 0.13, 'sawtooth', 0.13); // G3 buzz
  playTone(146.83, 0.085, 0.2, 'sawtooth', 0.13); // D3 drop
  playRichNote(ctx, bus, 174.61, 0.0, 0.18, 0.22);
}

/**
 * Distinct cheerful, upbeat victory fanfare played on Match completion screen.
 */
export function playMatchVictorySound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);

  // Lively, joyful celebration melody
  playRichNote(ctx, bus, 523.25, 0.0, 0.14, 0.36); // C5
  playRichNote(ctx, bus, 659.25, 0.1, 0.14, 0.38); // E5
  playRichNote(ctx, bus, 783.99, 0.2, 0.14, 0.4); // G5
  playRichNote(ctx, bus, 1046.5, 0.3, 0.2, 0.44); // C6
  playRichNote(ctx, bus, 880.0, 0.46, 0.14, 0.38); // A5
  playRichNote(ctx, bus, 987.77, 0.58, 0.14, 0.4); // B5
  playRichNote(ctx, bus, 1046.5, 0.7, 0.22, 0.44); // C6
  playRichNote(ctx, bus, 1318.51, 0.88, 0.2, 0.42); // E6
  playRichNote(ctx, bus, 1567.98, 1.04, 0.75, 0.48); // G6
  // Warm major chord underneath
  playRichNote(ctx, bus, 523.25, 1.04, 0.85, 0.28); // C5
  playRichNote(ctx, bus, 659.25, 1.04, 0.85, 0.28); // E5
  playRichNote(ctx, bus, 1046.5, 1.04, 0.85, 0.38); // C6
}

/* ============================================================================
 * Blast Space Shooter Audio Engine
 * ========================================================================== */

let blastBgmIntervalId = null;
let blastBgmMasterGain = null;
let blastBgmStep = 0;

const BLAST_BASS_SEQ = [
  110.0, 110.0, 164.81, 110.0, 130.81, 130.81, 196.0, 130.81,
  146.83, 146.83, 220.0, 146.83, 130.81, 146.83, 164.81, 196.0,
];

const BLAST_ARP_SEQ = [
  440.0, 523.25, 659.25, 880.0, 523.25, 659.25, 783.99, 1046.5,
  587.33, 698.46, 880.0, 1174.66, 659.25, 783.99, 987.77, 1318.51,
];

function triggerBlastBgmStep(ctx, masterBus) {
  const idx = blastBgmStep % BLAST_BASS_SEQ.length;
  blastBgmStep += 1;
  const now = ctx.currentTime + 0.02;

  const bassOsc = ctx.createOscillator();
  const bassFilter = ctx.createBiquadFilter();
  const bassGain = ctx.createGain();
  bassOsc.type = 'sawtooth';
  bassOsc.frequency.setValueAtTime(BLAST_BASS_SEQ[idx], now);
  bassFilter.type = 'lowpass';
  bassFilter.frequency.setValueAtTime(620, now);
  bassFilter.frequency.exponentialRampToValueAtTime(200, now + 0.15);
  bassGain.gain.setValueAtTime(0.0001, now);
  bassGain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
  bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  bassOsc.connect(bassFilter).connect(bassGain).connect(masterBus);
  bassOsc.start(now);
  bassOsc.stop(now + 0.18);

  if (idx % 2 === 0) {
    const arpOsc = ctx.createOscillator();
    const arpGain = ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(BLAST_ARP_SEQ[idx], now);
    arpGain.gain.setValueAtTime(0.0001, now);
    arpGain.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
    arpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    arpOsc.connect(arpGain).connect(masterBus);
    arpOsc.start(now);
    arpOsc.stop(now + 0.16);
  }
}

export function startBlastBgm() {
  if (blastBgmIntervalId !== null) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.28, ctx.currentTime);
  masterGain.connect(ctx.destination);
  blastBgmMasterGain = masterGain;
  blastBgmStep = 0;

  triggerBlastBgmStep(ctx, masterGain);
  blastBgmIntervalId = window.setInterval(() => {
    if (!blastBgmMasterGain) return;
    triggerBlastBgmStep(ctx, blastBgmMasterGain);
  }, 175);
}

export function stopBlastBgm() {
  if (blastBgmIntervalId !== null) {
    window.clearInterval(blastBgmIntervalId);
    blastBgmIntervalId = null;
  }
  if (blastBgmMasterGain) {
    try {
      const ctx = getAudioContext();
      if (ctx) {
        blastBgmMasterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      }
      const oldNode = blastBgmMasterGain;
      window.setTimeout(() => {
        try {
          oldNode.disconnect();
        } catch {
          // ignore
        }
      }, 150);
    } catch {
      // ignore
    }
    blastBgmMasterGain = null;
  }
}

export function playBlastHitSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);
  playTone(920, 0, 0.08, 'triangle', 0.15);
  playRichNote(ctx, bus, 1046.5, 0.03, 0.16, 0.34);
  playRichNote(ctx, bus, 1567.98, 0.08, 0.22, 0.28);
}

export function playBlastWrongSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);
  playTone(170, 0, 0.14, 'sawtooth', 0.14);
  playTone(130, 0.09, 0.2, 'sawtooth', 0.12);
  playRichNote(ctx, bus, 155.56, 0, 0.18, 0.2);
}

export function playBlastPowerupSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);
  playRichNote(ctx, bus, 587.33, 0, 0.1, 0.3);
  playRichNote(ctx, bus, 880.0, 0.06, 0.12, 0.34);
  playRichNote(ctx, bus, 1174.66, 0.12, 0.22, 0.38);
}

export function playBlastLevelUpSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);
  playRichNote(ctx, bus, 523.25, 0, 0.12, 0.32);
  playRichNote(ctx, bus, 659.25, 0.08, 0.12, 0.34);
  playRichNote(ctx, bus, 783.99, 0.16, 0.14, 0.36);
  playRichNote(ctx, bus, 1046.5, 0.24, 0.32, 0.4);
}

/**
 * Crisp urgent tick sound for the last 5 seconds of a Blast round.
 */
export function playBlastCountdownTickSound(secondsLeft = 5) {
  const baseFreq = secondsLeft <= 1 ? 1046.5 : secondsLeft <= 2 ? 932.33 : 880;
  playTone(baseFreq, 0, 0.08, 'triangle', 0.24);
  playTone(baseFreq * 1.5, 0.015, 0.06, 'sine', 0.12);
}

/**
 * Distinct arcade time-up buzzer/chime when Blast countdown hits 0.
 */
export function playBlastTimeUpSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bus = createMasterBus(ctx);
  playRichNote(ctx, bus, 587.33, 0, 0.13, 0.34);
  playRichNote(ctx, bus, 493.88, 0.11, 0.13, 0.34);
  playRichNote(ctx, bus, 392.0, 0.22, 0.18, 0.36);
  playRichNote(ctx, bus, 293.66, 0.36, 0.38, 0.38);
}

/**
 * Cute water-bubble pop sound when tapping/selecting a Gem in Charms.
 */
export function playGemBubblePopSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  } catch {
    // ignore WebAudio errors
  }
}

/**
 * Heavy stony thud sound when tapping or trying to move a locked Rock in Charms.
 */
export function playRockThudSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  } catch {
    // ignore WebAudio errors
  }
}

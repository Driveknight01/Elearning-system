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
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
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

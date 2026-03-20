/**
 * Web Audio API synthesizer — no audio files needed.
 * Call init() once (requires user gesture), then use the named methods.
 */

let ctx = null;
let masterGain = null;

export function init() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = ctx.createGain();
  masterGain.gain.value = 0.4;
  masterGain.connect(ctx.destination);
}

function resume() {
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

/** Low-level: schedule a short tone burst. */
function tone(freq, type, duration, gainVal, startTime = 0, freqEnd = null) {
  if (!ctx) return;
  resume();
  const now = ctx.currentTime + startTime;
  const osc = ctx.createOscillator();
  const g   = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== null) osc.frequency.linearRampToValueAtTime(freqEnd, now + duration);

  g.gain.setValueAtTime(gainVal, now);
  g.gain.linearRampToValueAtTime(0, now + duration);

  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

/** Noise burst via AudioBuffer. */
function noise(duration, gainVal, startTime = 0) {
  if (!ctx) return;
  resume();
  const now        = ctx.currentTime + startTime;
  const bufferSize = ctx.sampleRate * duration;
  const buffer     = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data       = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const g = ctx.createGain();
  g.gain.setValueAtTime(gainVal, now);
  g.gain.linearRampToValueAtTime(0, now + duration);

  source.connect(g);
  g.connect(masterGain);
  source.start(now);
}

// ── Public sound effects ──────────────────────────────────────────────────

export function shoot() {
  tone(680, 'square', 0.06, 0.3, 0, 220);
}

export function thrustSound(active) {
  // Thrust is handled by periodic calls — just emit a short noise burst
  if (active) noise(0.05, 0.08);
}

export function explodeLarge() {
  noise(0.6, 0.5);
  tone(80, 'sawtooth', 0.5, 0.4, 0, 40);
}

export function explodeMedium() {
  noise(0.35, 0.35);
  tone(140, 'sawtooth', 0.3, 0.3, 0, 70);
}

export function explodeSmall() {
  noise(0.18, 0.25);
  tone(220, 'sawtooth', 0.15, 0.2, 0, 110);
}

export function shipDeath() {
  noise(0.8, 0.6);
  tone(120, 'sawtooth', 0.7, 0.5, 0, 30);
  tone(80,  'square',   0.5, 0.3, 0.1, 20);
}

export function levelUp() {
  // Ascending arpeggio
  [0, 0.1, 0.2, 0.3].forEach((t, i) => {
    tone([523, 659, 784, 1047][i], 'square', 0.15, 0.25, t, null);
  });
}

export function extraLife() {
  tone(880, 'square', 0.1, 0.3, 0);
  tone(1320, 'square', 0.1, 0.3, 0.12);
}

export function ufoShoot() {
  tone(440, 'square', 0.05, 0.2, 0, 330);
}

export function ufoHum(frame, count = 1) {
  // Called each frame when UFOs are on screen; emits a pulse every ~30 frames
  // With 2+ UFOs the pitch shifts higher to signal increased threat
  if (frame % 30 === 0) {
    const baseFreq = count >= 2 ? 280 : 200;
    tone(baseFreq + (frame % 60 < 30 ? 0 : 50), 'sine', 0.2, 0.15);
  }
}

export function netFire() {
  // Low "thwump" + rising ping
  tone(180, 'sine', 0.12, 0.25, 0, 320);
  tone(320, 'sine', 0.06, 0.15, 0.05, 640);
}

export function netCapture() {
  // Satisfying rising chime
  tone(440, 'sine', 0.08, 0.2, 0,    880);
  tone(660, 'sine', 0.08, 0.2, 0.06, 990);
  tone(880, 'sine', 0.06, 0.2, 0.12, 1320);
}

/**
 * Streak multiplier increment — ascending tone per level (1–4).
 * @param {number} level - new combo multiplier (2, 3, or 4)
 */
export function streakIncrement(level) {
  const freqs = [0, 0, 660, 880, 1100]; // index by multiplier level 2/3/4
  const f = freqs[Math.min(level, 4)] ?? 660;
  tone(f, 'square', 0.08, 0.2, 0, f * 1.25);
}

/**
 * NullAudio — drop-in replacement with the same interface as this module.
 * Used by the headless simulator (Node.js) where Web Audio is unavailable.
 */
export const NullAudio = Object.fromEntries(
  ['init', 'shoot', 'thrustSound', 'explodeLarge', 'explodeMedium', 'explodeSmall',
   'shipDeath', 'levelUp', 'extraLife', 'ufoShoot', 'ufoHum', 'netFire', 'netCapture',
   'streakIncrement']
    .map(k => [k, () => {}])
);

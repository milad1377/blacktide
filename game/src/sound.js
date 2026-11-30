// sound.js — tiny synthesised sea sounds: no audio files, no network.
// Everything is an oscillator or filtered noise built in the Web Audio API.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq0, freq1, dur, type, gain) {
  if (muted || !ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, lowpass) {
  if (muted || !ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(ctx.destination);
  src.start(t);
}

/** A cannon's deep boom. */
export function playCannon() {
  noiseBurst(0.35, 0.5, 320);
  tone(120, 40, 0.3, 'sine', 0.4);
}

/** A coin-bright pickup chime. */
export function playPickup() {
  tone(660, 660, 0.09, 'triangle', 0.18);
  setTimeout(() => tone(880, 880, 0.12, 'triangle', 0.18), 90);
}

/** A wooden hull hit. */
export function playHit() {
  noiseBurst(0.18, 0.35, 500);
  tone(90, 60, 0.15, 'square', 0.12);
}

/** A low fanfare when an enemy ship goes down. */
export function playSink() {
  tone(392, 392, 0.16, 'triangle', 0.2);
  setTimeout(() => tone(523, 523, 0.16, 'triangle', 0.2), 160);
  setTimeout(() => tone(659, 659, 0.3, 'triangle', 0.22), 320);
}

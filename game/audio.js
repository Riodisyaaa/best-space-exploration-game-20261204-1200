// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators. M toggles it.

let ctx = null;
let muted = false;
let thrustOsc = null;
let thrustGain = null;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopThrustHum();
  return muted;
}

/** One short beep: frequency, seconds, shape, volume. */
export function beep(freq, dur, type, vol) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

/** The scan ping: a high note that falls away. */
export function scanPing() {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1240, t);
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.5);
  gain.gain.setValueAtTime(0.14, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.6);
}

/** A discovery lands: three rising notes. */
export function discoveryChime() {
  [523, 659, 784].forEach((f, i) => {
    setTimeout(() => beep(f, 0.35, 'triangle', 0.14), i * 110);
  });
}

/** The low engine hum while thrusting; call every frame with on/off. */
export function thrustHum(on) {
  if (muted) { stopThrustHum(); return; }
  if (!ensureAudio()) return;
  if (on && !thrustOsc) {
    thrustOsc = ctx.createOscillator();
    thrustGain = ctx.createGain();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.setValueAtTime(58, ctx.currentTime);
    thrustGain.gain.setValueAtTime(0.0, ctx.currentTime);
    thrustGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.15);
    thrustOsc.connect(thrustGain); thrustGain.connect(ctx.destination);
    thrustOsc.start();
  } else if (!on && thrustOsc) {
    stopThrustHum();
  }
}

export function stopThrustHum() {
  if (thrustOsc) {
    try { thrustOsc.stop(); } catch { /* already stopped */ }
    thrustOsc = null; thrustGain = null;
  }
}

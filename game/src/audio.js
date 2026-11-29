// Gravitas Yard sound: tiny WebAudio synth for thuds, pops and booms.
// No audio files; everything is generated. Starts on the first user gesture.

let ctx = null;
let lastThud = 0;

export function ensureAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) ctx = new AC();
}

function envelope(gainNode, peak, seconds) {
  const t = ctx.currentTime;
  gainNode.gain.setValueAtTime(peak, t);
  gainNode.gain.exponentialRampToValueAtTime(0.001, t + seconds);
}

export function playThud(strength) {
  if (!ctx) return;
  const now = performance.now();
  if (now - lastThud < 60) return;
  lastThud = now;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120 + strength * 60, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.12);
  envelope(gain, 0.08 + strength * 0.2, 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.16);
}

export function playPop() {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.09);
  envelope(gain, 0.12, 0.1);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.11);
}

export function playBoom() {
  if (!ctx) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  envelope(gain, 0.5, 0.5);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

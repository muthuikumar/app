import { loadMuted, saveMuted } from './storage';

let ctx: AudioContext | null = null;
let muted = loadMuted();

export const isMuted = () => muted;
export const setMuted = (m: boolean) => { muted = m; saveMuted(m); };

function tone(freq: number, dur: number, type: OscillatorType = 'triangle', gain = 0.07, delay = 0, slideTo?: number) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio unavailable */ }
}

export const sfx = {
  pick: () => tone(560, 0.06, 'triangle', 0.05),
  place: () => { tone(220, 0.05, 'square', 0.035); tone(660, 0.09, 'triangle', 0.06, 0.025); },
  error: () => tone(170, 0.16, 'sawtooth', 0.04, 0, 120),
  rotate: () => tone(420, 0.07, 'triangle', 0.05, 0, 640),
  undo: () => tone(500, 0.08, 'triangle', 0.05, 0, 300),
  hint: () => [660, 880, 1175].forEach((f, i) => tone(f, 0.12, 'sine', 0.06, i * 0.07)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.09)),
};

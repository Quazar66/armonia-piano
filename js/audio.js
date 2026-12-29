// Suono con Web Audio, senza librerie: pianoforte campionato (Salamander Grand Piano,
// lo stesso dell'app Piano Spartiti) e sintesi di riserva finché i campioni non ci sono.

const BASE = 'https://tonejs.github.io/audio/salamander/';
let ctx = null, out = null, statusCb = () => {};
const buffers = new Map();  // midi -> AudioBuffer
const live = new Set();     // voci attive
const recent = new Map();   // midi -> fine prevista (per ignorare l'eco nel microfono)

export function onAudioStatus(cb) { statusCb = cb; }

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  out = ctx.createGain();
  out.gain.value = 0.9;
  out.connect(comp).connect(ctx.destination);
  statusCb('synth');
  loadSamples();
}

async function loadSamples() {
  const list = [];
  for (let o = 1; o <= 7; o++) for (const [n, pc] of [['C', 0], ['Ds', 3], ['Fs', 6], ['A', 9]]) list.push([`${n}${o}`, (o + 1) * 12 + pc]);
  list.sort((a, b) => Math.abs(a[1] - 60) - Math.abs(b[1] - 60)); // prima il centro della tastiera
  let fails = 0;
  const next = async () => {
    while (list.length && fails < 3) {
      const [name, midi] = list.shift();
      try {
        const res = await fetch(`${BASE}${name}.mp3`);
        if (!res.ok) throw new Error(res.status);
        buffers.set(midi, await ctx.decodeAudioData(await res.arrayBuffer()));
        if (buffers.size === 8) statusCb('piano');
      } catch (e) { fails++; }
    }
  };
  await Promise.all([next(), next(), next(), next()]);
}

function nearest(midi) {
  for (let d = 0; d <= 3; d++) {
    if (buffers.has(midi - d)) return midi - d;
    if (buffers.has(midi + d)) return midi + d;
  }
  return null;
}

/** Suona una nota; dur in secondi. */
export function play(midi, dur = 0.6, vel = 0.8, delay = 0) {
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + 0.005 + delay;
  const g = ctx.createGain();
  g.connect(out);
  const end = t + Math.max(0.08, dur);
  const src = [];
  const base = nearest(midi);
  if (base !== null) {
    const s = ctx.createBufferSource();
    s.buffer = buffers.get(base);
    s.playbackRate.value = 2 ** ((midi - base) / 12);
    s.connect(g);
    g.gain.setValueAtTime(vel, t);
    src.push(s);
  } else {
    const f = 440 * 2 ** ((midi - 69) / 12);
    [[1, 0.32], [2, 0.12], [3, 0.05], [4.01, 0.02]].forEach(([k, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = f * k;
      og.gain.setValueAtTime(a, t);
      og.gain.exponentialRampToValueAtTime(a * 0.02, t + 2.6 / Math.sqrt(k));
      o.connect(og).connect(g);
      src.push(o);
    });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
  }
  g.gain.setValueAtTime(vel, end);
  g.gain.exponentialRampToValueAtTime(0.001, end + 0.35);
  src.forEach((s) => { s.start(t); s.stop(end + 0.4); });
  const v = { g, src };
  live.add(v);
  src[0].onended = () => { live.delete(v); g.disconnect(); };
  recent.set(midi, performance.now() + (delay + dur) * 1000);
}
export const playAll = (midis, dur, vel = 0.7, delay = 0) => midis.forEach((m) => play(m, dur, vel, delay));

export function click(strong, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005 + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1760 : 1175;
  g.gain.setValueAtTime(strong ? 0.22 : 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + 0.06);
}

export function stopAll() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const v of live) {
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(0, t, 0.05);
    v.src.forEach((s) => { try { s.stop(t + 0.3); } catch (e) { /* già ferma */ } });
  }
  live.clear();
}
export const recentlyPlayed = (midi, margin = 400) => performance.now() < (recent.get(midi) ?? -1e9) + margin;
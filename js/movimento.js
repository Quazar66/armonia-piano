// Il movimento delle mani nel tempo: dove sono mano e dita in ogni istante, anche FRA una nota e l'altra,
// e quali gesti contano (passaggio e scavalco del pollice, volta, contrazione, espansione, cambio dito, salto).
// Qui non c'è grafica: posizioni in tasti bianchi, tempo in battiti.
import { isBlack } from './fingering.js';

export const OFF = [0, 0, 1.15, 2.1, 3.0, 3.85]; // posizione naturale delle dita rispetto al pollice
const EPS = 1e-4;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const S = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** ascissa di un tasto in tasti bianchi (0 = Do-1); i neri stanno a metà */
export const whiteX = (m) => Math.floor(m / 12) * 7 + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][m % 12];

const il = (f) => (f === 1 ? 'il pollice' : `il ${f}`);
const Il = (f) => (f === 1 ? 'Il pollice' : `Il ${f}`);

function classify(a, b, dir) {
  if (a.notes.length > 1 || b.notes.length > 1) return Math.abs(b.anchor - a.anchor) > 3.5 ? 'salto' : null;
  const [p] = a.notes, [q] = b.notes, dx = (q.x - p.x) * dir, df = q.finger - p.finger;
  if (p.midi === q.midi) return df ? 'cambio' : null;
  if (Math.abs(b.anchor - a.anchor) > 5.5) return 'salto';
  if (dx > 0 && q.finger === 1 && p.finger > 1) return 'sotto';
  if (dx < 0 && p.finger === 1 && q.finger > 1) return 'sopra';
  if (dx * df <= 0) return Math.abs(dx) > 2.5 ? 'salto' : null;
  const extra = Math.abs(dx) - Math.abs(OFF[q.finger] - OFF[p.finger]);
  return extra > 1.1 ? 'espansione' : extra < -1.1 ? 'contrazione' : null;
}

function caption(k, p, q, c) {
  switch (k) {
    case 'sotto': return `${Il(p.finger)} tiene il ${p.it}: il pollice scivola <b>sotto</b> la mano e si prepara sul ${q.it}.`;
    case 'sopra': return `Il pollice tiene il ${p.it} e fa da perno: ${il(q.finger)} passa <b>sopra</b> e scende sul ${q.it}.`;
    case 'cambio': return `Stesso tasto, ${p.it}: ${il(p.finger)} lascia il posto e arriva ${il(q.finger)}.`;
    case 'contrazione': return `La mano si <b>chiude</b>: ${il(q.finger)} si avvicina e prende il ${q.it}.`;
    case 'espansione': return `La mano si <b>apre</b>: ${il(q.finger)} si allarga fino al ${q.it}.`;
    case 'salto': return `<b>Salto</b>: guarda il ${q.it}, muoviti subito e aspetta sopra il tasto prima di suonare.`;
    case 'volta': return `<b>Volta</b>: dal ${p.it} al vicino ${q.it}, poi si <b>torna</b> sul ${c.it}. La mano resta ferma.`;
    case 'passaggio': return `<b>Nota di passaggio</b>: ${q.it} collega ${p.it} e ${c.it}, sempre nella stessa direzione.`;
    default: return '';
  }
}

/** seq: risultato di build() in dock.js. Restituisce le tracce per mano e l'elenco dei gesti. */
export function track(seq) {
  const hands = {}, gestures = [];
  for (const h of ['R', 'L']) {
    const dir = h === 'R' ? 1 : -1, evs = [];
    seq.events.forEach((e) => {
      const ns = e.attack.filter((n) => n.hand === h && n.finger >= 1 && n.finger <= 5);
      if (!ns.length) return;
      const notes = ns.map((n) => ({ midi: n.midi, finger: n.finger, it: n.it, tag: n.tag, t: n.t, end: n.t + n.dur, x: whiteX(n.midi), black: isBlack(n.midi) }));
      evs.push({ t: e.t, notes, anchor: notes.reduce((a, n) => a + n.x - dir * OFF[n.finger], 0) / notes.length, black: notes.filter((n) => n.black).length / notes.length });
    });
    if (!evs.length) continue;
    const H = hands[h] = { h, dir, evs, moves: [], fingers: [null, [], [], [], [], []] };
    evs.forEach((e) => e.notes.forEach((n) => H.fingers[n.finger].push(n)));
    for (let i = 1; i < evs.length; i++) {
      const a = evs[i - 1], b = evs[i], c = evs[i + 1], D = Math.min(b.t - a.t, 1.5), next = c ? Math.min(c.t - b.t, 1.5) : 1;
      const k = classify(a, b, dir), cross = k === 'sotto' || k === 'sopra';
      // nel passaggio del pollice la mano scorre a cavallo della nota nuova; nel salto arriva prima e aspetta
      const from = cross ? b.t - 0.95 * D : b.t - 0.7 * D;
      const to = cross ? b.t + 0.45 * next : k === 'salto' ? b.t - 0.22 * D : b.t;
      // prima di un salto, o se lo stesso dito deve suonare un altro tasto, la nota si lascia in anticipo
      a.notes.forEach((n) => {
        const again = b.notes.some((m) => m.finger === n.finger && m.midi !== n.midi);
        if (k === 'salto' || again) n.end = Math.min(n.end, b.t - (k === 'salto' ? 0.7 : 0.4) * D);
      });
      // chi tiene il tasto resta: con il pollice che passa sotto le altre dita aspettano la nota nuova,
      // con lo scavalco partono loro e il pollice aspetta
      const early = [b.t - 0.95 * D, b.t], late = [b.t, b.t + 0.45 * next];
      const thumb = k === 'sotto' ? early : k === 'sopra' ? late : [from, to], rest = k === 'sotto' ? late : k === 'sopra' ? early : [from, to];
      H.moves.push({ thumb, rest, from, to, d: b.anchor - a.anchor, dz: b.black - a.black, cross, t: b.t, w: Math.max(0.2, 0.75 * D), hop: k === 'salto' });
      const p = a.notes[0], q = b.notes[0], r = c?.notes[0];
      if (k) gestures.push({ k, h, t0: b.t - D, t: b.t, t1: b.t + 0.45 * next, finger: k === 'sopra' || k !== 'sotto' ? q.finger : 1, a: p, b: q, text: caption(k, p, q) });
      else if (r && a.notes.length + b.notes.length + c.notes.length === 3 && ['v', 'x', 'p'].includes(q.tag)) {
        const back = p.midi === r.midi, on = (q.midi - p.midi) * (r.midi - q.midi) > 0;
        const g = back ? 'volta' : on && q.tag === 'p' ? 'passaggio' : null;
        if (g) gestures.push({ k: g, h, t0: a.t, t: b.t, t1: c.t + 0.3 * next, finger: q.finger, a: p, b: q, c: r, text: caption(g, p, q, r) });
      }
    }
  }
  gestures.sort((a, b) => a.t - b.t);
  for (const h of ['R', 'L']) { // un gesto alla volta per mano: il nuovo comincia quando il precedente è compiuto
    const l = gestures.filter((g) => g.h === h);
    for (let i = 1; i < l.length; i++) if (l[i].t0 < l[i - 1].t1) {
      const m = Math.max(l[i].t0, l[i - 1].t + 0.2 * (l[i].t - l[i - 1].t));
      l[i].t0 = l[i - 1].t1 = m;
    }
  }
  return { hands, gestures, len: seq.len };
}

/** posa di una mano all'istante t: {anchor, black, yaw, lift, f:[null,{x,y,down,midi,black}…]}; y: 0 = sul tasto, 1 = dito a riposo sollevato */
export function pose(H, t) {
  const { dir, evs } = H;
  let anchor = evs[0].anchor, aT = anchor, aF = anchor, black = evs[0].black, yaw = 0, lift = 0;
  for (const m of H.moves) {
    const u = (t - m.from) / Math.max(EPS, m.to - m.from), s = S(u);
    const win = ([a, b]) => S((t - a) / Math.max(EPS, b - a));
    aT += m.d * win(m.thumb); aF += m.d * win(m.rest);
    anchor += m.d * s; black += m.dz * s;
    // il polso guida di lato: massimo nell'istante del passaggio, poi la mano si raddrizza
    if (m.cross) yaw = Math.max(yaw, S(1 - Math.abs(t - m.t) / m.w));
    if (m.hop && u > 0 && u < 1) lift = Math.max(lift, Math.sin(Math.PI * u));
  }
  const f = [null];
  for (let k = 1; k <= 5; k++) {
    const list = H.fingers[k], nat = (k === 1 ? aT : aF) + dir * OFF[k];
    let i = -1;
    while (i + 1 < list.length && list[i + 1].t <= t + EPS) i++;
    const prev = list[i], next = list[i + 1];
    if (prev && t < prev.end - EPS) { f.push({ x: prev.x, y: 0, down: true, midi: prev.midi, black: prev.black ? 1 : 0, u: 0 }); continue; }
    let x = nat, y = 1, bl = black, u = 0;
    if (prev) { // appena lasciato il tasto il dito torna verso la sua posizione naturale
      const r = Math.min(0.5, next ? (next.t - prev.end) * 0.6 : 0.5), s = r > EPS ? S((t - prev.end) / r) : 1;
      x = prev.x + (nat - prev.x) * s; y = s; bl = (prev.black ? 1 : 0) * (1 - s) + black * s;
    }
    if (next) {
      const gap = prev ? next.t - prev.end : next.t + 1;
      const before = evs[evs.findIndex((e) => Math.abs(e.t - next.t) < EPS) - 1];
      const kind = before ? classify(before, evs.find((e) => Math.abs(e.t - next.t) < EPS), dir) : null;
      const under = kind === 'sotto' && k === 1, over = kind === 'sopra', hop = kind === 'salto';
      const D = before ? Math.min(next.t - before.t, 1.5) : 1;
      const lead = Math.min(gap, under ? 2 * D : over ? D : 0.7 * D), start = next.t - lead;
      // il pollice è già pronto sopra il tasto un po' prima di suonarlo
      u = clamp((t - start) / Math.max(EPS, lead * (under ? 0.8 : hop ? 0.68 : 0.9)), 0, 1);
      const s = S(u);
      x += (next.x - x) * s; bl += ((next.black ? 1 : 0) - bl) * s;
      if (under) y += (0.5 - y) * s; // resta basso, sotto il palmo
      if (over) y += 1.3 * Math.sin(Math.PI * u); // arco sopra il pollice
      const fall = S((t - (next.t - 0.16 * Math.min(lead, 1))) / (0.16 * Math.min(lead, 1) || EPS));
      y *= 1 - fall;
    }
    f.push({ x, y, down: false, midi: null, black: bl, u });
  }
  return { anchor, black, yaw: yaw * dir, lift, f };
}

export const at = (tr, t) => tr.gestures.filter((g) => t >= g.t0 - EPS && t < g.t1 - EPS);

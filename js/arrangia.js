// Motore per Improvvisa e Componi: accompagnamenti della sinistra, analisi della melodia,
// proposta di melodie, esportazione MusicXML.
import * as T from './theory.js';
import { parseVoice } from './dock.js';

export const STYLES = {
  fondamentale: 'Solo il basso', tenuti: 'Accordi tenuti', quinta: '1 – 5 – 8 – 5', basso: 'Basso e accordo',
  alberti: 'Basso albertino', ballata: 'Ballata con la decima',
};
export const PROGS = {
  magg: [
    ['Giro pop: I V vi IV', 'I V vi IV'], ['Giro di Do: I vi IV V', 'I vi IV V'], ['Jazz: ii7 V7 I', 'ii7 V7 Imaj7 Imaj7'],
    ['Folk: I IV I V', 'I IV I V'], ['Canone: I V vi iii IV I IV V', 'I V vi iii IV I IV V'],
    ['Blues di 12 battute', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'],
  ],
  min: [
    ['Epica: i VI III VII', 'i VI III VII'], ['Andalusa: i VII VI V', 'i VII VI V'], ['Classica: i iv V7 i', 'i iv V7 i'], ['Due accordi: i iv', 'i iv i iv'],
  ],
};
/** dove può andare ogni grado, in ordine di naturalezza */
export const NEXT = {
  magg: {
    I: ['IV', 'V', 'vi', 'ii', 'iii', 'V7/V', 'V7/vi'], ii: ['V', 'V7', 'vii°', 'IV'], iii: ['vi', 'IV', 'ii'], IV: ['V', 'V7', 'I', 'ii', 'iv'],
    V: ['I', 'vi', 'IV'], vi: ['ii', 'IV', 'V', 'iii', 'V7/V'], 'vii°': ['I', 'iii'], V7: ['I', 'vi'], 'V7/V': ['V', 'V7'], 'V7/vi': ['vi', 'IV'], iv: ['I', 'V'],
  },
  min: {
    i: ['iv', 'V', 'VI', 'VII', 'III', 'ii°'], 'ii°': ['V', 'V7'], III: ['VI', 'iv', 'VII'], iv: ['V', 'V7', 'i', 'VII'],
    V: ['i', 'VI'], VI: ['iv', 'VII', 'III', 'V', 'ii°'], VII: ['III', 'i', 'VI'], V7: ['i', 'VI'],
  },
};
export const FUNZ = {
  magg: { I: 'casa', iii: 'casa', vi: 'casa', ii: 'partenza', IV: 'partenza', V: 'tensione', V7: 'tensione', 'vii°': 'tensione', 'V7/V': 'spinta verso V', 'V7/vi': 'spinta verso vi', iv: 'malinconia' },
  min: { i: 'casa', III: 'casa', VI: 'casa', 'ii°': 'partenza', iv: 'partenza', V: 'tensione', V7: 'tensione', VII: 'partenza' },
};

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/** posizione stretta più vicina a quella precedente (tre note: nelle settime si toglie la quinta) */
function closeVoicing(c, prev) {
  const names = c.names.length > 3 ? [c.names[0], c.names[1], c.names[3]] : c.names;
  let best = null;
  for (let inv = 0; inv < 3; inv++) {
    const ns = [...names.slice(inv), ...names.slice(0, inv)];
    for (const from of [43, 55]) {
      let m = T.atOrAbove(ns[0], from) - 1;
      const v = ns.map((n) => ({ n, m: (m = T.atOrAbove(n, m + 1)) }));
      const ms = v.map((x) => x.m);
      const cost = Math.abs(mean(ms) - (prev ?? 52)) + Math.max(0, ms[2] - 60) * 2 + Math.max(0, 46 - ms[0]);
      if (!best || cost < best.cost) best = { cost, v, ms };
    }
  }
  return best;
}

/** testo della mano sinistra per una lista di sigle (4 tempi l'una) */
export function leftHand(syms, style) {
  let prev = null;
  return syms.map((s) => {
    const c = T.chord(s);
    const vo = closeVoicing(c, prev);
    prev = mean(vo.ms);
    const V = vo.v.map((x) => T.at(x.n, x.m));
    const r = T.atOrAbove(c.bass, 36), R = T.at(c.bass, r);
    const fm = T.atOrAbove(c.names[2], r + 1), F = T.at(c.names[2], fm), O = T.at(c.bass, r + 12);
    const mid = vo.ms[1] - vo.ms[0] >= 5 ? 2 : 3;
    switch (style) {
      case 'fondamentale': return `${R}:${r > 43 ? 2 : 4}/4`;
      case 'quinta': return `${R}:5 ${F}:2 ${O}:1 ${F}:2`;
      case 'basso': return `${R}:5 ${V[1]}:2+${V[2]}:1 ${F}:${fm > 48 ? 3 : 5} ${V[1]}:2+${V[2]}:1`;
      case 'alberti': { const b = `${V[0]}:5/.5 ${V[2]}:1/.5 ${V[1]}:${mid}/.5 ${V[2]}:1/.5`; return `${b} ${b}`; }
      case 'ballata': { const X = T.at(c.names[1], T.atOrAbove(c.names[1], r + 12)), b = `${R}:5/.5 ${F}:2/.5 ${X}:1/.5 ${F}:2/.5`; return `${b} ${b}`; }
      default: return `${V.join('+')}/4`;
    }
  }).join(' ');
}

export const scaleFor = (key, mode, rn) => T.scale(key, mode === 'magg' ? 'magg' : /^V7?$/.test(rn) ? 'arm' : 'min');

/** nome giusto per un tasto, secondo accordo e tonalità del momento */
export function spell(midi, key, mode, rn) {
  const pool = [...T.chord(T.degree(key, mode, rn)).names, ...scaleFor(key, mode, rn), ...scaleFor(key, mode, '')];
  const pc = T.mod(midi, 12);
  const n = pool.find((x) => T.note(x).pc === pc)
    || (T.armature(key, mode) < 0 ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] : ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])[pc];
  return T.at(n, midi);
}

// ---------------- analisi della melodia ----------------
/** mel: [{n:'E4'|'-', d}], degs: gradi per battuta -> [{tag, t, bar}] ; tag null = nota reale */
export function analyze(mel, degs, key, mode) {
  let t = 0;
  const at = mel.map((x) => { const o = { t, m: x.n === '-' ? null : T.note(x.n).midi }; t += x.d; return o; });
  const barOf = (x) => Math.min(degs.length - 1, Math.floor(x / 4 + 1e-6));
  const pcs = degs.map((g) => T.chord(T.degree(key, mode, g)).pcs);
  const step = (a, b) => a != null && b != null && Math.abs(a - b) >= 1 && Math.abs(a - b) <= 2;
  return at.map((x, i) => {
    const bar = barOf(x.t), res = { t: x.t, bar, tag: null };
    if (x.m == null || pcs[bar].includes(T.mod(x.m, 12))) return res;
    const p = at[i - 1]?.m, q = at[i + 1]?.m, strong = Math.abs(x.t % 2) < 1e-6;
    const inScale = scaleFor(key, mode, degs[bar]).some((n) => T.note(n).pc === T.mod(x.m, 12));
    if (step(p, x.m) && step(x.m, q) && Math.sign(x.m - p) === Math.sign(q - x.m)) res.tag = strong ? 'a' : inScale ? 'p' : 'c';
    else if (p === q && step(p, x.m)) res.tag = strong ? 'a' : 'v';
    else if (p === x.m && step(x.m, q)) res.tag = 'r';
    else if (step(x.m, q)) res.tag = inScale ? 'a' : 'c';
    else if (q === x.m && barOf(at[i + 1].t) !== bar && pcs[bar + 1]?.includes(T.mod(q, 12))) res.tag = 'n';
    else if (step(p, x.m) && q != null) res.tag = 's';
    else res.tag = 'q';
    return res;
  });
}

// ---------------- proposta di melodia ----------------
const rnd = (n) => Math.floor(Math.random() * n), pick = (a) => a[rnd(a.length)];
const RIT = [[1, 1, 2], [2, 1, 1], [1, 1, 1, 1], [1.5, 0.5, 2], [2, 1.5, 0.5], [0.5, 0.5, 1, 2]];
export function propose(degs, key, mode) {
  const A = pick(RIT), B = pick(RIT.filter((x) => x !== A)), n = degs.length;
  const bars = degs.map((_, i) => (i === n - 1 ? [4] : i % 4 === 3 ? [2, 2] : i % 2 ? B : A));
  const range = (names) => { const out = []; for (let m = 60; m <= 81; m++) if (names.some((x) => T.note(x).pc === T.mod(m, 12))) out.push(m); return out; };
  const slots = [];
  bars.forEach((b, i) => { let t = 0; b.forEach((d) => { slots.push({ bar: i, t, d, strong: t % 2 === 0 }); t += d; }); });
  const ct = degs.map((g) => range(T.chord(T.degree(key, mode, g)).names));
  const sc = degs.map((g) => range(scaleFor(key, mode, g)));
  let prev = 64 + rnd(6);
  const peak = Math.floor(n * 0.6);
  slots.filter((s) => s.strong).forEach((s) => { // prima le note forti: note reali, vicine
    const aim = prev + (s.bar === peak ? 5 : s.bar > peak ? -2 : 1);
    const c = ct[s.bar].map((m) => ({ m, k: Math.abs(m - aim) + (m === prev ? 2.5 : 0) + Math.random() * 2.5 })).sort((a, b) => a.k - b.k);
    s.m = prev = c[0].m;
  });
  const last = slots[slots.length - 1], pcT = T.note(key).pc;
  if (/^[Ii]/.test(degs[n - 1])) {
    const before = slots.filter((s) => s.strong).slice(-2)[0].m;
    const ton = ct[n - 1].filter((m) => T.mod(m, 12) === pcT).sort((a, b) => Math.abs(a - before) - Math.abs(b - before))[0];
    if (ton) last.m = ton;
  }
  slots.forEach((s, i) => { // poi le deboli: passaggi, volte o note reali
    if (s.strong) return;
    const a = slots[i - 1].m, b = slots.slice(i).find((x) => x.strong)?.m ?? a, S = sc[s.bar];
    const between = S.filter((m) => m > Math.min(a, b) && m < Math.max(a, b));
    if (between.length === 1) s.m = between[0];
    else if (a === b) s.m = S.filter((m) => m !== a && Math.abs(m - a) <= 2).sort(() => Math.random() - 0.5)[0] ?? a;
    else s.m = ct[s.bar].filter((m) => m !== a).sort((x, y) => Math.abs(x - (a + b) / 2) - Math.abs(y - (a + b) / 2))[0];
  });
  return slots.map((s) => ({ n: spell(s.m, key, mode, degs[s.bar]), d: s.d }));
}

// ---------------- MusicXML ----------------
const KIND = { '': 'major', m: 'minor', dim: 'diminished', aug: 'augmented', 7: 'dominant', maj7: 'major-seventh', m7: 'minor-seventh', m7b5: 'half-diminished', dim7: 'diminished-seventh', sus4: 'suspended-fourth', sus2: 'suspended-second', 6: 'major-sixth' };
const TYPE = { 8: ['whole'], 6: ['half', 1], 4: ['half'], 3: ['quarter', 1], 2: ['quarter'], 1: ['eighth'] };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function musicXML({ title, key, mode, bpm, degs, r, l }) {
  const n = degs.length, L = 'CDEFGAB';
  const pitch = (name) => { const x = T.note(name); return `<pitch><step>${L[x.step]}</step>${x.alt ? `<alter>${x.alt}</alter>` : ''}<octave>${x.oct}</octave></pitch>`; };
  // divide ogni nota sulle stanghette e in valori scrivibili (unità = ottavo)
  const voice = (str, staff) => {
    const bars = Array.from({ length: n }, () => '');
    let t = 0;
    for (const e of parseVoice(str, staff === 1 ? 'R' : 'L').evs) {
      let left = Math.round(e.dur * 2), first = true;
      while (left > 0 && t < n * 8) {
        const u = [8, 6, 4, 3, 2, 1].find((v) => v <= left && v <= 8 - (t % 8));
        const [ty, dot] = TYPE[u], more = left > u && t + u < n * 8, bar = Math.floor(t / 8);
        const tail = `<duration>${u}</duration>`, end = `<voice>${staff}</voice><type>${ty}</type>${dot ? '<dot/>' : ''}<staff>${staff}</staff>`;
        if (!e.notes.length) bars[bar] += `<note><rest/>${tail}${end}</note>`;
        e.notes.forEach((x, i) => {
          const ties = (first ? '' : '<tie type="stop"/>') + (more ? '<tie type="start"/>' : '');
          const nt = (first ? '' : '<tied type="stop"/>') + (more ? '<tied type="start"/>' : '') + (first && x.finger ? `<technical><fingering>${x.finger}</fingering></technical>` : '');
          bars[bar] += `<note>${i ? '<chord/>' : ''}${pitch(x.name)}${tail}${ties}${end}${nt ? `<notations>${nt}</notations>` : ''}</note>`;
        });
        t += u; left -= u; first = false;
      }
    }
    return bars;
  };
  const R = voice(r, 1), B = voice(l, 2);
  const ms = degs.map((g, i) => {
    const c = T.chord(T.degree(key, mode, g)), x = T.note(c.root);
    return `<measure number="${i + 1}">${i ? '' : `<attributes><divisions>2</divisions><key><fifths>${T.armature(key, mode)}</fifths><mode>${mode === 'magg' ? 'major' : 'minor'}</mode></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><staff>1</staff><sound tempo="${bpm}"/></direction>`}`
      + `<harmony><root><root-step>${L[x.step]}</root-step>${x.alt ? `<root-alter>${x.alt}</root-alter>` : ''}</root><kind>${KIND[c.q]}</kind></harmony>`
      + `${R[i]}<backup><duration>8</duration></backup>${B[i]}${i === n - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : ''}</measure>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1"><work><work-title>${esc(title)}</work-title></work><part-list><score-part id="P1"><part-name>Pianoforte</part-name></score-part></part-list><part id="P1">\n${ms}\n</part></score-partwise>\n`;
}
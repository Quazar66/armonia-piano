// Teoria musicale: note con la grafia corretta (Fa♯ ≠ Sol♭), scale, accordi, gradi,
// diteggiature standard. Le note si scrivono in notazione anglosassone (C4 = Do centrale)
// e si mostrano sempre in italiano.

const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const ITA = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const ACC = { '##': 2, '#': 1, '': 0, b: -1, bb: -2 };
const ACC_S = { 2: '##', 1: '#', 0: '', '-1': 'b', '-2': 'bb' };
const ACC_IT = { 2: '♯♯', 1: '♯', 0: '', '-1': '♭', '-2': '♭♭' };
export const mod = (a, n) => ((a % n) + n) % n;

/** 'F#4' -> {midi, pc, step, alt, oct, it:'Fa♯'}; senza ottava midi è null. */
export function note(s) {
  const m = /^([A-G])(##|bb|#|b)?(-?\d)?$/.exec(s);
  if (!m) throw new Error(`Nota non valida: "${s}"`);
  const step = LET.indexOf(m[1]), alt = ACC[m[2] || ''];
  const oct = m[3] === undefined ? null : +m[3];
  return {
    s, step, alt, oct, pc: mod(NAT[step] + alt, 12),
    midi: oct === null ? null : (oct + 1) * 12 + NAT[step] + alt,
    it: ITA[step] + ACC_IT[alt],
  };
}
export const it = (s) => note(s).it;
/** nome senza ottava, a `semi` semitoni e `steps` gradi sopra la nota data */
export function up(name, semi, steps) {
  const n = note(name.replace(/-?\d$/, ''));
  const step = mod(n.step + steps, 7);
  let alt = mod(n.pc + semi - NAT[step], 12);
  if (alt > 6) alt -= 12;
  if (Math.abs(alt) > 2) throw new Error(`Grafia impossibile: ${name}+${semi}/${steps}`);
  return LET[step] + ACC_S[alt];
}
/** nome + altezza midi -> stringa con ottava ('Bb',58 -> 'Bb3') */
export function at(name, midi) {
  const n = note(name);
  return name + ((midi - NAT[n.step] - n.alt) / 12 - 1);
}
/** prima occorrenza del nome a partire da `from` (midi) */
export const atOrAbove = (name, from) => from + mod(note(name).pc - from, 12);

// ---------------- scale ----------------
const I = (...a) => a;
export const SCALES = {
  magg: { n: 'maggiore', iv: [I(0, 0), I(2, 1), I(4, 2), I(5, 3), I(7, 4), I(9, 5), I(11, 6)], f: 'T · T · S · T · T · T · S' },
  min: { n: 'minore naturale', iv: [I(0, 0), I(2, 1), I(3, 2), I(5, 3), I(7, 4), I(8, 5), I(10, 6)], f: 'T · S · T · T · S · T · T' },
  arm: { n: 'minore armonica', iv: [I(0, 0), I(2, 1), I(3, 2), I(5, 3), I(7, 4), I(8, 5), I(11, 6)], f: 'T · S · T · T · S · T½ · S' },
  mel: { n: 'minore melodica (salendo)', iv: [I(0, 0), I(2, 1), I(3, 2), I(5, 3), I(7, 4), I(9, 5), I(11, 6)], f: 'T · S · T · T · T · T · S' },
  penM: { n: 'pentatonica maggiore', iv: [I(0, 0), I(2, 1), I(4, 2), I(7, 4), I(9, 5)], f: '1 · 2 · 3 · 5 · 6' },
  penm: { n: 'pentatonica minore', iv: [I(0, 0), I(3, 2), I(5, 3), I(7, 4), I(10, 6)], f: '1 · ♭3 · 4 · 5 · ♭7' },
  blues: { n: 'blues', iv: [I(0, 0), I(3, 2), I(5, 3), I(6, 4), I(7, 4), I(10, 6)], f: '1 · ♭3 · 4 · ♭5 · 5 · ♭7' },
  dor: { n: 'dorica (modo di Re)', iv: [I(0, 0), I(2, 1), I(3, 2), I(5, 3), I(7, 4), I(9, 5), I(10, 6)], f: 'T · S · T · T · T · S · T' },
  mix: { n: 'misolidia (modo di Sol)', iv: [I(0, 0), I(2, 1), I(4, 2), I(5, 3), I(7, 4), I(9, 5), I(10, 6)], f: 'T · T · S · T · T · S · T' },
};
export const scale = (tonic, type) => SCALES[type].iv.map(([s, l]) => up(tonic, s, l));

export const KEYS = {
  magg: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'],
  min: ['A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F', 'C', 'G', 'D'],
};
/** numero di alterazioni in chiave: positivo = diesis, negativo = bemolli */
export const armature = (key, mode) => scale(key, mode === 'magg' ? 'magg' : 'min').reduce((a, n) => a + note(n).alt, 0);

// Diteggiature standard (7 dita dell'ottava + dito sulla nota finale; il terzo valore = ottave successive)
const W = { R: ['1231234', 5], L: ['5432132', 1, '1432132'] };
const FING = {
  magg: {
    B: { R: W.R, L: ['4321432', 1, '1321432'] },
    F: { R: ['1234123', 4], L: W.L },
    'F#': { R: ['2341231', 2], L: ['4321321', 4] },
    Db: { R: ['2312341', 2], L: ['3214321', 3] },
    Ab: { R: ['3412312', 3], L: ['3214321', 3] },
    Eb: { R: ['3123412', 3], L: ['3214321', 3] },
    Bb: { R: ['4123123', 4], L: ['3214321', 3] },
  },
  min: {
    B: { R: W.R, L: ['4321432', 1, '1321432'] },
    F: { R: ['1234123', 4], L: W.L },
    'F#': { R: ['3412312', 3], L: ['4321321', 4] },
    'C#': { R: ['3412312', 3], L: ['3214321', 3] },
    'G#': { R: ['3412312', 3], L: ['3214321', 3] },
    Eb: { R: ['3123412', 3], L: ['2143213', 2] },
    Bb: { R: ['4123123', 4], L: ['2132143', 2] },
  },
};
const MEL_R = { 'F#': ['3412341', 2, '2312341'], 'C#': ['3412341', 2, '2312341'] };

/** Scala come testo di note con dita: scaleSeq('C','magg','R',{from:60, octs:1, down:true, dur:1}) */
export function scaleSeq(tonic, type, hand, { from = hand === 'R' ? 60 : 48, octs = 1, down = true, dur = 1 } = {}) {
  const names = scale(tonic, type);
  let F = null;
  if (['magg', 'min', 'arm', 'mel'].includes(type)) {
    F = (FING[type === 'magg' ? 'magg' : 'min'][tonic] || W)[hand];
    if (type === 'min' && hand === 'L' && tonic === 'G#') F = ['3213214', 3]; // settimo grado naturale su un tasto nero
    if (type === 'mel' && hand === 'R' && MEL_R[tonic]) F = MEL_R[tonic];
  }
  const out = [];
  let m = atOrAbove(tonic, from) - 1;
  for (let o = 0; o < octs; o++) {
    names.forEach((n, i) => {
      m = atOrAbove(n, m + 1);
      const pat = F && (o ? F[2] || F[0] : F[0]);
      out.push(at(n, m) + (pat ? `:${pat[i]}` : ''));
    });
  }
  m = atOrAbove(tonic, m + 1);
  out.push(at(tonic, m) + (F ? `:${F[1]}` : ''));
  const all = down ? [...out, ...out.slice(0, -1).reverse()] : out;
  return all.map((t, i) => `${t}/${i === all.length - 1 ? dur * 2 : dur}`).join(' ');
}

// ---------------- accordi ----------------
export const QUAL = {
  '': { n: 'maggiore', iv: [I(0, 0), I(4, 2), I(7, 4)], l: ['1', '3', '5'] },
  m: { n: 'minore', iv: [I(0, 0), I(3, 2), I(7, 4)], l: ['1', '♭3', '5'] },
  dim: { n: 'diminuito', iv: [I(0, 0), I(3, 2), I(6, 4)], l: ['1', '♭3', '♭5'] },
  aug: { n: 'aumentato', iv: [I(0, 0), I(4, 2), I(8, 4)], l: ['1', '3', '♯5'] },
  sus2: { n: 'sospeso di seconda', iv: [I(0, 0), I(2, 1), I(7, 4)], l: ['1', '2', '5'] },
  sus4: { n: 'sospeso di quarta', iv: [I(0, 0), I(5, 3), I(7, 4)], l: ['1', '4', '5'] },
  7: { n: 'settima di dominante', iv: [I(0, 0), I(4, 2), I(7, 4), I(10, 6)], l: ['1', '3', '5', '♭7'] },
  maj7: { n: 'settima maggiore', iv: [I(0, 0), I(4, 2), I(7, 4), I(11, 6)], l: ['1', '3', '5', '7'] },
  m7: { n: 'minore settima', iv: [I(0, 0), I(3, 2), I(7, 4), I(10, 6)], l: ['1', '♭3', '5', '♭7'] },
  m7b5: { n: 'semidiminuito', iv: [I(0, 0), I(3, 2), I(6, 4), I(10, 6)], l: ['1', '♭3', '♭5', '♭7'] },
  dim7: { n: 'settima diminuita', iv: [I(0, 0), I(3, 2), I(6, 4), I(9, 6)], l: ['1', '♭3', '♭5', '♭♭7'] },
  6: { n: 'sesta', iv: [I(0, 0), I(4, 2), I(7, 4), I(9, 5)], l: ['1', '3', '5', '6'] },
};
const Q_IT = { dim: '°', aug: '+', m7b5: 'm7♭5', dim7: '°7' };

/** 'G7/B' -> {root, q, names, pcs, bass, it:'Sol7/Si'} */
export function chord(sym) {
  const m = /^([A-G](?:#|b)?)(maj7|m7b5|m7|m|dim7|dim|aug|sus2|sus4|7|6)?(?:\/([A-G](?:##|bb|#|b)?))?$/.exec(sym);
  if (!m) throw new Error(`Accordo non valido: "${sym}"`);
  const q = m[2] || '', def = QUAL[q];
  const names = def.iv.map(([s, l]) => up(m[1], s, l));
  return {
    sym, root: m[1], q, names, pcs: names.map((n) => note(n).pc), labels: def.l, bass: m[3] || m[1],
    it: it(m[1]) + (Q_IT[q] ?? q) + (m[3] ? `/${it(m[3])}` : ''), qn: def.n,
  };
}

// numeri romani -> [semitoni, gradi, qualità]
export const ROMAN = {
  magg: {
    I: [0, 0, ''], ii: [2, 1, 'm'], iii: [4, 2, 'm'], IV: [5, 3, ''], V: [7, 4, ''], vi: [9, 5, 'm'], 'vii°': [11, 6, 'dim'],
    V7: [7, 4, '7'], Imaj7: [0, 0, 'maj7'], ii7: [2, 1, 'm7'], IVmaj7: [5, 3, 'maj7'], vi7: [9, 5, 'm7'],
    I7: [0, 0, '7'], IV7: [5, 3, '7'], 'V7/V': [2, 1, '7'], 'V7/vi': [4, 2, '7'], iv: [5, 3, 'm'],
  },
  min: {
    i: [0, 0, 'm'], 'ii°': [2, 1, 'dim'], III: [3, 2, ''], iv: [5, 3, 'm'], V: [7, 4, ''], VI: [8, 5, ''], VII: [10, 6, ''],
    V7: [7, 4, '7'], i7: [0, 0, 'm7'], iv7: [5, 3, 'm7'],
  },
};
export const DIATONIC = { magg: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], min: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'] };
export function degree(key, mode, rn) {
  const d = ROMAN[mode][rn];
  if (!d) throw new Error(`Grado sconosciuto: ${rn} (${mode})`);
  return up(key, d[0], d[1]) + d[2];
}
export const keyName = (key, mode) => `${it(key)} ${mode === 'magg' ? 'maggiore' : 'minore'}`;

export const INTERVALS = [
  { s: 1, l: 1, n: 'seconda minore' }, { s: 2, l: 1, n: 'seconda maggiore' }, { s: 3, l: 2, n: 'terza minore' },
  { s: 4, l: 2, n: 'terza maggiore' }, { s: 5, l: 3, n: 'quarta giusta' }, { s: 6, l: 3, n: 'tritono' },
  { s: 7, l: 4, n: 'quinta giusta' }, { s: 8, l: 5, n: 'sesta minore' }, { s: 9, l: 5, n: 'sesta maggiore' },
  { s: 10, l: 6, n: 'settima minore' }, { s: 11, l: 6, n: 'settima maggiore' }, { s: 12, l: 7, n: 'ottava giusta' },
];

/** Dita per un accordo in posizione stretta (note dal grave all'acuto). */
export function chordFingers(midis, hand) {
  const n = midis.length, g = midis.slice(1).map((m, i) => m - midis[i]);
  if (n === 3) return hand === 'R' ? (g[1] >= 5 ? [1, 2, 5] : [1, 3, 5]) : g[0] >= 5 ? [5, 2, 1] : [5, 3, 1];
  if (n === 4) return hand === 'R' ? (g[2] <= 2 ? [1, 2, 4, 5] : [1, 2, 3, 5]) : g[0] <= 2 ? [5, 4, 2, 1] : [5, 3, 2, 1];
  if (n === 2) {
    const d = g[0];
    const hi = d <= 2 ? 2 : d <= 4 ? 3 : d <= 5 ? 4 : 5;
    return hand === 'R' ? [1, hi] : [hi, 1];
  }
  return null;
}
// Domande: a scelta multipla, a orecchio, "suona sulla tastiera". Usate nelle lezioni e in Palestra.
import { interval } from './schemi.js';
import * as T from './theory.js';
import * as audio from './audio.js';

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const EASY = ['C', 'G', 'F', 'D', 'A', 'E', 'Bb', 'Eb'];
const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const list = (names) => names.map(T.it).join(' – ');

/** scelta multipla con risposta giusta `good` e al massimo 4 opzioni */
function choice(good, pool, extra) {
  const others = shuffle([...new Set(pool)].filter((x) => x !== good)).slice(0, 3);
  const opts = shuffle([good, ...others]);
  return { opts, a: opts.indexOf(good), ...extra };
}
/** note dell'accordo in posizione stretta a partire da un'altezza */
export function voice(sym, from = 57, inv = 0) {
  const c = T.chord(sym);
  const names = [...c.names.slice(inv), ...c.names.slice(0, inv)];
  let m = from - 1;
  return names.map((n) => (m = T.atOrAbove(n, m + 1)));
}
const seqSound = (chords, gap = 1.1) => chords.map((ms, i) => ({ ms, at: i * gap, dur: gap * 0.95 }));

export const GEN = {
  nota({ black } = {}) {
    const n = pick(black ? ['C#', 'Eb', 'F#', 'Ab', 'Bb', 'Db', 'D#', 'Gb', 'G#', 'A#'] : WHITE);
    return { d: `Suona un <b>${T.it(n)}</b>, in un'ottava qualsiasi.`, expect: { names: [n] }, w: black ? 'Il diesis alza di un semitono, il bemolle abbassa di un semitono.' : 'Orientati con i gruppi di 2 e di 3 tasti neri.' };
  },
  nome() {
    const n = pick(WHITE), m = T.atOrAbove(n, pick([48, 60, 72]));
    return choice(T.it(n), WHITE.map(T.it), { d: 'Che nota è il tasto illuminato?', marks: [{ midi: m, kind: 'ch', text: '?' }], w: `È un ${T.it(n)}.` });
  },
  intOr({ set = [2, 4, 7, 12] } = {}) {
    const I = T.INTERVALS.filter((x) => set.includes(x.s)), x = pick(I), b = 55 + rnd(10);
    return choice(x.n, I.map((y) => y.n), { d: 'Ascolta: che intervallo è?', sound: [{ ms: [b], at: 0, dur: 0.7 }, { ms: [b + x.s], at: 0.75, dur: 0.7 }, { ms: [b, b + x.s], at: 1.6, dur: 1.3 }], w: `${x.n}: ${x.s} semitoni.` });
  },
  intSu({ set = [3, 4, 5, 7] } = {}) {
    const x = pick(T.INTERVALS.filter((y) => set.includes(y.s))), r = pick(EASY), n = T.up(r, x.s, x.l);
    return { d: `Suona <b>${T.it(r)}</b> e poi la sua <b>${x.n}</b> sopra.`, expect: { names: [r, n], ord: true }, w: `${T.it(r)} → ${T.it(n)}: ${x.s} semitoni.` };
  },
  intNome() {
    const L = 'CDEFGAB', st = rnd(7), l = 1 + rnd(6), a = L[st] + 4, b = L[(st + l) % 7] + (st + l > 6 ? 5 : 4), v = interval(a, b), names = Array.from({ length: l + 1 }, (_, i) => T.it(L[(st + i) % 7]));
    const wrong = [1, 2, 3, 4, 5, 6].flatMap((i) => (i === 3 || i === 4 ? ['giusta', i === 3 ? 'aumentata' : 'diminuita'] : ['maggiore', 'minore']).map((k) => `${['', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima'][i]} ${k}`));
    return choice(v.n, wrong, { d: `Che intervallo è <b>${T.it(a.slice(0, 1))}–${T.it(b.slice(0, 1))}</b>, salendo?`, marks: [a, b].map((n) => ({ midi: T.note(n).midi, kind: 'ch', text: T.note(n).it })), w: `${names.join(' ')}: ${l + 1} nomi. I semitoni sono ${v.s}, quindi ${v.n}.` });
  },
  triSu({ q = ['', 'm'], keys = EASY } = {}) {
    const c = T.chord(pick(keys) + pick(q));
    return { d: `Suona l'accordo di <b>${c.it}</b> <span class="mut">(${c.sym} · ${c.qn})</span>.`, expect: { names: c.names }, w: `${c.it} = ${list(c.names)}.` };
  },
  triOr({ q = ['', 'm'] } = {}) {
    const k = pick(q), s = pick(['C', 'D', 'E', 'F', 'G', 'A']) + k, ms = voice(s, 55);
    return choice(T.QUAL[k].n, q.map((y) => T.QUAL[y].n), { d: 'Ascolta: che tipo di accordo è?', sound: [...ms.map((m, i) => ({ ms: [m], at: i * 0.35, dur: 0.4 })), { ms, at: ms.length * 0.35 + 0.1, dur: 1.5 }], w: `Era ${T.chord(s).it}, ${T.QUAL[k].n}.` });
  },
  inv() {
    const c = T.chord(pick(['C', 'F', 'G', 'D', 'Am', 'Em', 'Dm'])), i = 1 + rnd(2);
    return { d: `Suona <b>${c.it}</b> in <b>${i === 1 ? 'primo' : 'secondo'} rivolto</b>.`, expect: { names: c.names, bass: c.names[i] }, w: `Al basso va ${T.it(c.names[i])}, cioè la ${i === 1 ? 'terza' : 'quinta'} dell'accordo.` };
  },
  gradoSu({ mode = 'magg', keys = mode === 'magg' ? ['C', 'G', 'F', 'D'] : ['A', 'E', 'D'], deg = mode === 'magg' ? ['I', 'ii', 'IV', 'V', 'vi'] : ['i', 'iv', 'V', 'VI', 'VII'] } = {}) {
    const k = pick(keys), g = pick(deg), c = T.chord(T.degree(k, mode, g));
    return { d: `Tonalità di <b>${T.keyName(k, mode)}</b>: suona il grado <b>${g}</b>.`, expect: { names: c.names }, w: `${g} di ${T.keyName(k, mode)} = ${c.it} (${list(c.names)}).` };
  },
  gradoNome({ mode = 'magg' } = {}) {
    const k = pick(mode === 'magg' ? ['C', 'G', 'F', 'D', 'Bb'] : ['A', 'E', 'D']), D = T.DIATONIC[mode], g = pick(D);
    const nm = (x) => T.chord(T.degree(k, mode, x)).it;
    return choice(nm(g), D.map(nm), { d: `In <b>${T.keyName(k, mode)}</b>, che accordo è il grado <b>${g}</b>?`, w: `Gradi: ${D.map((x) => `${x} = ${nm(x)}`).join(', ')}.` });
  },
  armat() {
    const mode = pick(['magg', 'min']), k = pick(T.KEYS[mode]), n = T.armature(k, mode);
    const f = (x) => (x === 0 ? 'nessuna alterazione' : `${Math.abs(x)} ${x > 0 ? 'diesis' : 'bemolli'}`.replace('1 bemolli', '1 bemolle'));
    return choice(f(n), [0, 1, 2, 3, 4, 5, -1, -2, -3, -4, -5].map(f), { d: `Quante alterazioni ha in chiave <b>${T.keyName(k, mode)}</b>?`, w: `${T.keyName(k, mode)}: ${f(n)}.` });
  },
  scalaSu({ types = ['magg'], keys = ['C', 'G', 'F', 'D'] } = {}) {
    const k = pick(keys), t = pick(types), names = [...T.scale(k, t), k];
    return { d: `Suona salendo la scala di <b>${T.it(k)} ${T.SCALES[t].n}</b>, dalla tonica alla tonica.`, expect: { names, ord: true }, w: list(names) };
  },
  cadOr({ set = ['autentica', 'plagale', 'sospesa', "d'inganno"] } = {}) {
    const C = { autentica: ['I', 'IV', 'V', 'I'], plagale: ['I', 'vi', 'IV', 'I'], sospesa: ['I', 'IV', 'I', 'V'], "d'inganno": ['I', 'IV', 'V', 'vi'] };
    const e = pick(set), k = pick(['C', 'D', 'F', 'G']);
    const V = { I: [0, [12, 16, 19]], IV: [5, [12, 17, 21]], V: [7, [11, 14, 19]], vi: [9, [12, 16, 21]] };
    const b = T.atOrAbove(k, 41);
    return choice(e, set, { d: 'Ascolta il finale della frase: che cadenza è?', sound: seqSound(C[e].map((g) => { const [r, u] = V[g]; return [b + r, ...u.map((x) => b + x)]; })), w: `${C[e].join(' – ')}: cadenza ${e}.` });
  },
  estranea() {
    const c = T.chord(pick(['C', 'F', 'G', 'Am', 'Dm', 'Em'])), sc = T.scale('C', 'magg');
    const non = pick(sc.filter((n) => !c.names.includes(n)));
    const opts = shuffle([...c.names, non]);
    return { d: `La mano sinistra tiene <b>${c.it}</b>. Quale di queste note <b>non</b> fa parte dell'accordo?`, opts: opts.map(T.it), a: opts.indexOf(non), w: `${c.it} = ${list(c.names)}. ${T.it(non)} è una nota estranea: va condotta di grado verso una nota vicina.` };
  },
};

export const GYM = [
  { t: 'Note', it: [['Trova la nota', 'nota', {}], ['Trova diesis e bemolli', 'nota', { black: 1 }], ['Che nota è?', 'nome', {}]] },
  { t: 'Intervalli', it: [['Suona l’intervallo', 'intSu', { set: [1, 2, 3, 4, 5, 7] }], ['A orecchio, facile', 'intOr', { set: [2, 4, 7, 12] }], ['A orecchio, completo', 'intOr', { set: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }]] },
  { t: 'Scale e tonalità', it: [['Suona la scala maggiore', 'scalaSu', { keys: ['C', 'G', 'D', 'F', 'Bb', 'A'] }], ['Suona la scala minore', 'scalaSu', { types: ['min', 'arm'], keys: ['A', 'E', 'D'] }], ['Alterazioni in chiave', 'armat', {}]] },
  { t: 'Accordi', it: [['Maggiori e minori', 'triSu', {}], ['Rivolti', 'inv', {}], ['Settime', 'triSu', { q: ['7', 'maj7', 'm7'] }], ['Orecchio: maggiore o minore', 'triOr', {}], ['Orecchio: quattro colori', 'triOr', { q: ['', 'm', 'dim', 'aug'] }], ['Orecchio: settime', 'triOr', { q: ['7', 'maj7', 'm7', 'm7b5'] }]] },
  { t: 'Armonia', it: [['Suona il grado (maggiore)', 'gradoSu', {}], ['Suona il grado (minore)', 'gradoSu', { mode: 'min' }], ['Riconosci il grado', 'gradoNome', {}], ['Cadenze a orecchio', 'cadOr', {}], ['Nota estranea', 'estranea', {}]] },
];

/** Mostra una domanda e aspetta la risposta. */
export class Quiz {
  constructor(piano) { this.piano = piano; this.active = null; this.timers = []; }

  clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.active?.marks) this.piano.setMarks([]);
    this.active = null;
  }

  ask(el, q, onResult) {
    this.clear();
    const st = { q, tries: 0, got: [], done: false, onResult, marks: q.marks };
    this.active = st;
    if (q.opts && q.fixed !== true && !q.sh) { // mescola le opzioni delle domande scritte a mano
      const good = q.opts[q.a], o = shuffle(q.opts);
      st.q = q = { ...q, opts: o, a: o.indexOf(good), sh: true };
    }
    el.innerHTML = `<div class="quiz"><p class="qd">${q.d}</p>
      ${q.sound ? '<button class="btn" data-again>▶ Riascolta</button>' : ''}
      ${q.opts ? `<div class="opts">${q.opts.map((o, i) => `<button class="opt" data-o="${i}">${o}</button>`).join('')}</div>` : ''}
      ${q.expect ? '<p class="mut">Rispondi sulla tastiera qui sotto, o sul tuo pianoforte. <button class="lnk" data-help>Mostra la soluzione</button></p>' : ''}
      <p class="fb" role="status"></p></div>`;
    st.fb = el.querySelector('.fb');
    if (q.marks) this.piano.setMarks(q.marks);
    el.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
      audio.initAudio();
      if (st.done) return;
      const ok = +b.dataset.o === q.a;
      b.classList.add(ok ? 'good' : 'bad');
      if (ok) this.end(st); else { st.tries++; st.fb.innerHTML = 'Non ancora: prova un’altra risposta.'; }
    }));
    el.querySelector('[data-again]')?.addEventListener('click', () => { audio.initAudio(); this.play(q.sound); });
    el.querySelector('[data-help]')?.addEventListener('click', () => { st.tries++; this.solution(q); });
    if (q.sound && q.auto !== false) this.play(q.sound);
  }

  play(snd) {
    audio.stopAll();
    snd.forEach((s) => audio.playAll(s.ms, s.dur, 0.6, s.at));
  }

  solution(q) {
    let m = q.expect.bass ? T.atOrAbove(q.expect.bass, 60) - 1 : 59;
    const names = q.expect.bass ? [...q.expect.names.slice(q.expect.names.indexOf(q.expect.bass)), ...q.expect.names.slice(0, q.expect.names.indexOf(q.expect.bass))] : q.expect.names;
    this.active.marks = true;
    this.piano.setMarks(names.map((n) => { m = T.atOrAbove(n, m + 1); return { midi: m, kind: 'ch', text: T.it(n) }; }));
  }

  end(st) {
    st.done = true;
    st.fb.innerHTML = `<b class="good">Giusto.</b> ${st.q.w || ''}`;
    st.onResult?.(st.tries === 0);
  }

  /** nota dall'utente: true se la domanda l'ha usata */
  input(midi) {
    const st = this.active;
    if (!st || st.done || !st.q.expect) return false;
    const { names, ord, bass } = st.q.expect;
    const pcs = names.map((n) => T.note(n).pc), pc = T.mod(midi, 12);
    const bad = (msg) => { st.tries++; st.got = []; this.piano.flash(midi, 'bad'); st.fb.innerHTML = msg; return true; };
    if (ord) {
      const i = st.got.length;
      if (pc !== pcs[i]) return bad(i ? 'Non è la nota giusta: ricomincia dalla prima.' : 'Non è la nota giusta: riprova.');
      if (i && midi < st.got[i - 1]) return bad('Nota giusta, ma va suonata salendo: ricomincia dalla prima.');
      st.got.push(midi);
    } else {
      if (!pcs.includes(pc)) return bad(`${pcs.length > 1 ? 'Questa nota non fa parte dell’accordo: ricomincia.' : 'Non è questa: riprova.'}`);
      if (!st.got.includes(midi)) st.got.push(midi);
    }
    this.piano.flash(midi, 'ok');
    const complete = ord ? st.got.length === pcs.length : new Set(st.got.map((m) => T.mod(m, 12))).size === new Set(pcs).size;
    if (!complete) { st.fb.innerHTML = `${ord ? st.got.length : new Set(st.got.map((m) => T.mod(m, 12))).size} di ${pcs.length}`; return true; }
    if (bass && T.mod(Math.min(...st.got), 12) !== T.note(bass).pc) return bad(`Le note sono giuste, ma la più grave deve essere <b>${T.it(bass)}</b>. Ricomincia.`);
    this.end(st);
    return true;
  }
}
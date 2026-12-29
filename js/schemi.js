// Schemi delle lezioni: figure calcolate dalla teoria (theory.js), mai disegnate a mano.
// Nei passi: fig: [['tipo', opzioni], …]. draw() è pura (testo HTML), schemi() la mette in pagina e collega i suoni.
import * as T from './theory.js';
import * as audio from './audio.js';

const NAT = [0, 2, 4, 5, 7, 9, 11], BLACK = new Set([1, 3, 6, 8, 10]);
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const isB = (m) => BLACK.has(T.mod(m, 12));
export const svg = (w, h, label, body) => `<svg${w > 420 ? ' class="wide"' : ''} viewBox="0 0 ${w} ${h}" style="max-width:${w}px" role="img" aria-label="${label}">${body}</svg>`;
export const txt = (x, y, s, c = '') => `<text x="${x}" y="${y}" class="${c}">${s}</text>`;

// ---------------- nomi degli intervalli ----------------
const NUM = ['unisono', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava'];
const PERF = [0, 3, 4, 7], BASE = [...NAT, 12];
/** da due note con ottava ('C4','Eb4') -> {l nomi contati - 1, s semitoni, n nome completo, k tipo} */
export function interval(a, b) {
  const A = T.note(a), B = T.note(b), l = (B.oct - A.oct) * 7 + B.step - A.step, s = B.midi - A.midi, d = s - BASE[l];
  const k = PERF.includes(l) ? { 0: 'giusta', 1: 'aumentata', '-1': 'diminuita' }[d] : { 0: 'maggiore', '-1': 'minore', 1: 'aumentata', '-2': 'diminuita' }[d];
  if (!k || !NUM[l]) throw new Error(`Intervallo non previsto: ${a} ${b}`);
  return { l, s, k, n: `${NUM[l]} ${k}` };
}
const sem = (n) => `${n} ${n === 1 ? 'semitono' : 'semitoni'}`;

// ---------------- tastiera piccola ----------------
export const W = 40, KH = 104, BH = 62, PAD = 6;
export function keys(lo, hi, top) {
  while (isB(lo)) lo--; while (isB(hi)) hi++;
  const whites = []; for (let m = lo; m <= hi; m++) if (!isB(m)) whites.push(m);
  const x = (m) => (isB(m) ? PAD + (whites.indexOf(m - 1) + 1) * W : PAD + (whites.indexOf(m) + 0.5) * W);
  let s = whites.map((m) => `<rect class="kw" x="${x(m) - W / 2}" y="${top}" width="${W}" height="${KH}"/>`).join('');
  for (let m = lo; m <= hi; m++) if (isB(m)) s += `<rect class="kb" x="${x(m) - 12}" y="${top}" width="24" height="${BH}"/>`;
  return { s, x, w: whites.length * W + PAD * 2, y: (m) => top + (isB(m) ? BH - 15 : KH - 18) };
}
export const dot = (K, m, t, c = '') => `<circle class="dot ${c}" cx="${K.x(m)}" cy="${K.y(m)}" r="${isB(m) ? 10.5 : 13}"/>${txt(K.x(m), K.y(m) + 5, t, 'dt')}`;
const arc = (x1, x2, y, h, c) => `<path class="${c}" d="M${x1} ${y} Q${(x1 + x2) / 2} ${y - h * 2} ${x2} ${y}"/>`;

const seqOf = (ms, d = 0.45) => ms.map((m, i) => [[m], i * d, d + 0.15]);
const both = (a, b) => [[[a], 0, 0.7], [[b], 0.7, 0.7], [[a, b], 1.45, 1.4]];
/** scala con ottave: ['C4', …, 'C5'] */
export function scaleNotes(k, t, from = 60) {
  let p = T.atOrAbove(k, from) - 1;
  return [...T.scale(k, t), k].map((n) => T.at(n, (p = T.atOrAbove(n, p + 1))));
}
const STEP = { 1: ['S', 'as'], 2: ['T', 'at'], 3: ['T+S', 'ax'] };

const F = {
  /** scala sui tasti: archi T/S sopra, gradi nei cerchi, nomi sotto */
  scala({ k = 'C', t = 'magg', hot = [] }) {
    const N = scaleNotes(k, t).map(T.note), top = 40, K = keys(N[0].midi, N[7].midi, top);
    const arcs = N.slice(1).map((n, i) => { const [l, c] = STEP[n.midi - N[i].midi], a = K.x(N[i].midi), b = K.x(n.midi); return arc(a + 2, b - 2, top - 3, 9, c) + txt((a + b) / 2, top - 17, l, `lb ${c}`); }).join('');
    const names = N.map((n) => txt(K.x(n.midi), top + KH + (isB(n.midi) ? 36 : 18), n.it, `nm${isB(n.midi) ? ' nb' : ''}`)).join('');
    const nome = `${T.it(k)} ${T.SCALES[t].n}`;
    return { h: svg(K.w, top + KH + 42, `Scala di ${nome}`, K.s + arcs + N.map((n, i) => dot(K, n.midi, i === 7 ? 1 : i + 1, hot.includes(i + 1) ? 'hot' : i % 7 === 0 ? 'ton' : '')).join('') + names),
      c: `<b>${cap(nome)}</b>`, play: seqOf(N.map((n) => n.midi)), marks: N };
  },

  /** un intervallo: i nomi si contano sotto, i semitoni sopra */
  intervallo({ a, b }) {
    const A = T.note(a), B = T.note(b), v = interval(a, b), top = 40;
    const K = keys(T.mod(A.pc, 12) < 5 && B.midi < 72 ? 60 : A.midi, Math.max(B.midi, A.midi + 7), top);
    let up = '', low = '';
    for (let i = 0; i < v.s; i++) { const p = K.x(A.midi + i), q = K.x(A.midi + i + 1); up += arc(p + 1, q - 1, top - 3, 7, 'as') + txt((p + q) / 2, top - 15, i + 1, 'lb as'); }
    const pos = []; // nomi sotto i tasti, scostati quando un nero è attaccato a un bianco
    for (let i = 0; i <= v.l; i++) {
      const st = A.step + i, m = i === 0 ? A.midi : i === v.l ? B.midi : (A.oct + 1 + Math.floor(st / 7)) * 12 + NAT[st % 7];
      const name = i === 0 ? A.it : i === v.l ? B.it : T.it('CDEFGAB'[st % 7]), e = i === 0 || i === v.l;
      pos.push({ x: K.x(m), name, e });
    }
    pos.forEach((p, i) => { const q = pos[i + 1]; if (q && q.x - p.x < 36) { const d = (36 - q.x + p.x) / 2; p.x -= d; q.x += d; } });
    pos.forEach((p, i) => { low += txt(p.x, top + KH + 18, p.name, p.e ? 'nm' : 'nm soft') + txt(p.x, top + KH + 38, i + 1, 'ct'); });
    return { h: svg(K.w, top + KH + 46, `${A.it}–${B.it}: ${v.n}`, K.s + up + dot(K, A.midi, '', 'ton') + dot(K, B.midi, '', 'hot') + low),
      c: `<b>${A.it}–${B.it}: ${v.n}</b><br><span class="ct">${v.l + 1} nomi</span> → ${NUM[v.l]} · <span class="as">${sem(v.s)}</span> → ${v.k}`, play: both(A.midi, B.midi), marks: [A, B] };
  },

  /** intervallo e suo rivolto: insieme riempiono l'ottava */
  rivolto({ a, b }) {
    const A = T.note(a), B = T.note(b), c = a.slice(0, -1) + (A.oct + 1), C = T.note(c), v = interval(a, b), r = interval(b, c), top = 52, K = keys(A.midi, C.midi, top);
    const bar = (p, q, cl, l) => { const x1 = K.x(p) + 1.5, x2 = K.x(q) - 1.5; return `<rect class="bar ${cl}" x="${x1}" y="8" width="${x2 - x1}" height="30" rx="4"/>` + txt((x1 + x2) / 2, 28, l, 'bt'); };
    return { h: svg(K.w, top + KH + 24, `${v.n} e ${r.n}`, K.s + bar(A.midi, B.midi, 'b1', v.s) + bar(B.midi, C.midi, 'b2', r.s) + [A, B, C].map((n) => dot(K, n.midi, '', n === B ? 'hot' : 'ton') + txt(K.x(n.midi), top + KH + 18, n.it, 'nm')).join('')),
      c: `<b><span class="b1">${cap(v.n)}</span> ↔ <span class="b2">${r.n}</span></b><br>nomi: ${v.l + 1} + ${r.l + 1} = 9 · semitoni: ${v.s} + ${r.s} = 12`, play: [[[A.midi, B.midi], 0, 1], [[B.midi, C.midi], 1.1, 1.4]], marks: [A, B, C] };
  },

  /** più scale sulla stessa griglia di semitoni: in rosso ciò che cambia rispetto alla prima */
  confronto({ k, rows }) {
    const cw = 36, ref = T.SCALES[rows[0]].iv.map(([s]) => s); let s = '', y = 0;
    rows.forEach((t, r) => {
      const iv = [...T.SCALES[t].iv, [12, 7]];
      s += txt(PAD, y + 15, cap(T.SCALES[t].n), 'rl');
      for (let i = 0; i <= 12; i++) s += `<rect class="cell" x="${PAD + i * cw}" y="${y + 22}" width="${cw}" height="30"/>`;
      iv.forEach(([st, l]) => { const d = r && st < 12 && !ref.includes(st); s += `<rect class="on${d ? ' df' : st % 12 ? '' : ' tn'}" x="${PAD + st * cw + 1.5}" y="${y + 23.5}" width="${cw - 3}" height="27" rx="4"/>` + txt(PAD + (st + 0.5) * cw, y + 42, T.it(T.up(k, st, l % 7)), 'cn') + txt(PAD + (st + 0.5) * cw, y + 65, l === 7 ? 1 : l + 1, 'dg'); });
      y += 76;
    });
    return { h: svg(cw * 13 + PAD * 2, y - 4, `Confronto fra scale di ${T.it(k)}`, s), c: 'Ogni casella è un semitono. In <span class="df">rosso</span> le note che cambiano rispetto alla prima riga.' };
  },

  /** le stesse sette note, due case */
  relative({ k = 'C' }) {
    const m = T.up(k, 9, 5), lo = T.atOrAbove(m, 57), N = [...scaleNotes(m, 'min', lo).slice(0, 7), ...scaleNotes(k, 'magg', lo).slice(5)].map(T.note);
    const cw = 30, x = (n) => PAD + 15 + (n.midi - lo) * cw, kk = N.findIndex((n) => n.pc === T.note(k).pc), end = N.length - 1;
    const br = (i, j, y, d, c, l) => `<path class="br ${c}" d="M${x(N[i])} ${y + d * 10} V${y} H${x(N[j])} V${y + d * 10}"/>` + txt((x(N[i]) + x(N[j])) / 2, y + (d > 0 ? -7 : 18), l, `lb ${c}`);
    return { h: svg(cw * 15 + 30 + PAD * 2, 132, 'Scale relative', br(kk, end, 26, 1, 'c1', T.keyName(k, 'magg')) + br(0, 7, 106, -1, 'c2', T.keyName(m, 'min')) + N.map((n, i) => `<circle class="dot ${i === kk || i === end ? 'ton' : i === 0 || i === 7 ? 'hot' : ''}" cx="${x(n)}" cy="66" r="15"/>` + txt(x(n), 71, n.it, 'dt')).join('')),
      c: 'I cerchi più vicini distano un semitono. Le note sono le stesse: cambia quella che fa da casa.', play: seqOf(N.slice(0, 8).map((n) => n.midi)), marks: N.slice(0, 8) };
  },

  /** scala maggiore = due metà uguali; la seconda metà è la prima della tonalità una quinta sopra */
  meta({ k = 'C', next = false }) {
    const cw = 24, lo = T.atOrAbove(k, 60), g = T.up(k, 7, 4), w = PAD * 2 + 30 + (next ? 19 : 12) * (next ? cw : 34), u = next ? cw : 34, x = (m) => PAD + 15 + (m - lo) * u;
    const row = (key, from, y) => { const N = scaleNotes(key, 'magg', from).map(T.note);
      return txt(x(N[0].midi) - 13, y - 26, T.keyName(key, 'magg'), 'rl') + [N.slice(0, 4), N.slice(4)].map((h, i) => `<rect class="half h${(key !== k) ^ i}" x="${x(h[0].midi) - 14}" y="${y - 17}" width="${x(h[3].midi) - x(h[0].midi) + 28}" height="34" rx="7"/>`).join('')
        + N.map((n) => txt(x(n.midi), y + 5, n.it, `cn${key !== k && !T.scale(k, 'magg').includes(n.s.slice(0, -1)) ? ' new' : ''}`)).join('')
        + N.slice(1).map((n, i) => txt((x(n.midi) + x(N[i].midi)) / 2, y + 34, STEP[n.midi - N[i].midi][0], `st ${STEP[n.midi - N[i].midi][1]}`)).join(''); };
    return { h: svg(w, next ? 164 : 84, `Le due metà di ${T.keyName(k, 'magg')}`, row(k, lo, 44) + (next ? row(g, lo + 7, 124) : '')),
      c: next ? `La seconda metà di ${T.it(k)} (arancio) è la prima di ${T.it(g)}. Per completare la ricetta serve una sola nota nuova.` : 'Due metà uguali, <b>T T S</b>, separate da un tono.' };
  },

  /** note in fila per quinte: ogni tonalità maggiore è una finestra di sette */
  catena({ k = 'C', next = 'G' }) {
    const C = ['Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], cw = 46, i1 = C.indexOf(k) - 1, i2 = C.indexOf(next) - 1;
    const win = (i, y, d, c, l) => `<path class="br ${c}" d="M${PAD + i * cw + 3} ${y + d * 9} V${y} H${PAD + (i + 7) * cw - 3} V${y + d * 9}"/>` + txt(PAD + (i + 3.5) * cw, y + (d > 0 ? -7 : 18), l, `lb ${c}`);
    return { h: svg(C.length * cw + PAD * 2, 122, 'Note in fila per quinte', win(i1, 26, 1, 'c1', T.keyName(k, 'magg')) + win(i2, 96, -1, 'c2', T.keyName(next, 'magg'))
      + C.map((n, i) => { const o = i >= i1 && i < i1 + 7, p = i >= i2 && i < i2 + 7; return `<rect class="on${o && p ? '' : o ? ' out' : p ? ' df' : ' off'}" x="${PAD + i * cw + 2}" y="44" width="${cw - 4}" height="34" rx="5"/>` + txt(PAD + (i + 0.5) * cw, 66, T.it(n), `cn${o || p ? '' : ' soft'}${o && !p ? ' dk' : ''}`); }).join('')),
      c: `Da una casella alla successiva c’è una quinta. Spostando la finestra di un posto esce ${T.it(C[i1])} ed entra <span class="df">${T.it(C[i2 + 6])}</span>: sei note restano.` };
  },

  /** gradi fermi e gradi che spingono */
  forza() {
    const g = 58, x = (i) => 34 + i * g, st = [0, 2, 4, 7], ar = (a, b, d) => { const p = x(a), q = x(b), s = Math.sign(q - p); return `<path class="go" d="M${p} 44 Q${(p + q) / 2} ${d} ${q - s * 4} 42"/><path class="go" d="M${q - s * 14} ${36} L${q - s * 3} 43 L${q - s * 2} 29"/>`; };
    return { h: svg(x(7) + 34, 116, 'Gradi stabili e gradi mobili', ar(1, 0, 8) + ar(3, 2, 8) + ar(5, 4, 8) + ar(6, 7, 8) + ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'].map((n, i) => `<circle class="dot ${st.includes(i) ? 'ton' : 'mob'}" cx="${x(i)}" cy="66" r="${st.includes(i) ? 19 : 16}"/>` + txt(x(i), 72, i === 7 ? 1 : i + 1, st.includes(i) ? 'dt big' : 'cn dk') + txt(x(i), 108, n, 'nm')).join('')),
      c: 'Cerchi pieni: note ferme. Cerchi vuoti: note che spingono verso il vicino, seguendo la freccia.' };
  },

  /** perché i gradi si chiamano così: tutto è misurato dalla tonica */
  nomi() {
    const u = 32, x = (s) => 16 + (s + 7) * u, P = [[-7, 'Fa', 4], [-3, 'La', 6], [-1, 'Si', 7], [0, 'Do', 1], [2, 'Re', 2], [4, 'Mi', 3], [7, 'Sol', 5]];
    const lab = (s, y, t, a = '') => `<path class="ld" d="M${x(s)} ${y < 90 ? 74 : 106} V${y < 90 ? y + 5 : y - 13}"/>` + txt(x(s), y, t, `nm ${a}`);
    return { h: svg(x(7) + 18, 186, 'I nomi dei gradi attorno alla tonica', `<path class="ld" d="M${x(-7)} 90 H${x(7)}"/>` + arc(x(-7), x(0), 70, 26, 'at') + arc(x(0), x(7), 70, 26, 'at') + txt(x(-3.5), 36, 'quinta sotto', 'lb at') + txt(x(3.5), 36, 'quinta sopra', 'lb at')
      + lab(-7, 128, 'sottodominante', 'sx') + lab(0, 128, 'tonica') + lab(7, 128, 'dominante', 'dx') + lab(-3, 152, 'sopradominante') + lab(4, 152, 'mediante') + lab(-1, 176, 'sensibile', 'dx') + lab(2, 176, 'sopratonica')
      + P.map(([s, n, d]) => `<circle class="dot ${s === 0 ? 'ton' : Math.abs(s) === 7 ? 'hot' : ''}" cx="${x(s)}" cy="90" r="15"/>` + txt(x(s), 95, d, 'dt')).join('')),
      c: 'La tonica (1) sta al centro: gli altri nomi dicono dove si trova ogni grado rispetto a lei. Esempio in Do: Fa La Si <b>Do</b> Re Mi Sol.' };
  },

  /** tutti gli intervalli: righe = nomi, colonne = semitoni */
  tabella() {
    const cw = 32, lw = 74, rh = 31, R = [[1, [1, 'm'], [2, 'M']], [2, [3, 'm'], [4, 'M']], [3, [5, 'G'], [6, '+']], [4, [6, '–'], [7, 'G']], [5, [8, 'm'], [9, 'M']], [6, [10, 'm'], [11, 'M']], [7, [12, 'G']]];
    const K = { m: 'im', M: 'iM', G: 'iG', '+': 'iT', '–': 'iT' };
    let s = ''; for (let i = 1; i <= 12; i++) s += txt(lw + (i - 0.5) * cw, 16, i, 'dg');
    R.forEach(([l, ...c], r) => { const y = 24 + r * rh; s += `<path class="ld" d="M0 ${y} H${lw + cw * 12}"/>` + txt(0, y + 21, cap(NUM[l]), 'rl');
      c.forEach(([n, q]) => { const b = T.at(T.up('C', n % 12, l % 7), 60 + n), v = interval('C4', b); s += `<g class="iv ${K[q]}" data-b="${b}" tabindex="0" role="button" aria-label="${v.n}, ${sem(n)}"><rect x="${lw + (n - 1) * cw + 1}" y="${y + 2}" width="${cw - 2}" height="${rh - 4}" rx="5"/>${txt(lw + (n - 0.5) * cw, y + 21, q, 'cn')}</g>`; }); });
    return { h: svg(lw + cw * 12, 24 + R.length * rh + 2, 'Tabella degli intervalli', s).replace('role="img"', 'role="group"'),
      c: '<span class="say"><b>Tocca una casella</b> per sentire l’intervallo partendo da Do.</span><br><b>m</b> minore · <b>M</b> maggiore · <b>G</b> giusta · <b>+</b> aumentata · <b>–</b> diminuita. In alto i semitoni.' };
  },

  /** dal più fermo al più teso */
  tensione() {
    const G = [['Fermi', 'le due note si fondono', ['C5', 'G4', 'F4'], 'iG'], ['Dolci', 'distesi e pieni', ['E4', 'Eb4', 'A4', 'Ab4'], 'iM'], ['Tesi', 'vogliono muoversi', ['D4', 'Bb4', 'F#4', 'B4', 'Db4'], 'iT']];
    return { h: `<div class="tens">${G.map(([t, d, L, c]) => `<div class="${c}"><b>${t}</b><small>${d}</small>${L.map((b) => `<button class="iv" data-b="${b}">${cap(b === 'F#4' ? 'tritono' : interval('C4', b).n)}</button>`).join('')}</div>`).join('')}</div>`,
      c: '<span class="say"><b>Toccali uno dopo l’altro</b> e ascolta: partono tutti da Do.</span>' };
  },

  /** sul rigo: linee e spazi dicono il nome dell'intervallo */
  rigo({ list }) {
    const g = 58, x0 = 62, y = (n) => 78 - (n.oct * 7 + n.step - 30) * 5; // Mi4 = prima linea
    const w = x0 + list.length * g, note = (n, x) => `<ellipse class="hd" cx="${x}" cy="${y(n)}" rx="6.6" ry="4.9" transform="rotate(-18 ${x} ${y(n)})"/>${n.oct * 7 + n.step <= 28 ? `<path class="sl" d="M${x - 11} 88 H${x + 11}"/>` : ''}`;
    return { h: svg(w, 134, 'Intervalli sul pentagramma', staff(w) + list.map(([a, b], i) => { const A = T.note(a), B = T.note(b), v = interval(a, b), x = x0 + i * g + 14; return note(A, x) + note(B, x + 17) + txt(x + 8, 112, NUM[v.l], 'st') + txt(x + 8, 128, v.l + 1, `dg ${v.l % 2 ? 'evn' : 'odd'}`); }).join('')),
      c: '<span class="odd"><b>Dispari</b></span> (3, 5, 7): linea–linea o spazio–spazio. <span class="evn"><b>Pari</b></span> (2, 4, 6, 8): una su linea, l’altra su spazio.' };
  },

  /** ordine fisso delle alterazioni in chiave */
  armatura({ alt }) {
    const L = alt > 0 ? ['F5', 'C5', 'G5', 'D5', 'A4', 'E5', 'B4'] : ['B4', 'E5', 'A4', 'D5', 'G4', 'C5', 'F4'], g = 44, w = 62 + L.length * g, sg = alt > 0 ? '♯' : '♭';
    return { h: svg(w, 124, alt > 0 ? 'Ordine dei diesis' : 'Ordine dei bemolli', staff(w) + L.map((n, i) => { const N = T.note(n), x = 74 + i * g; return txt(x, 78 - (N.oct * 7 + N.step - 30) * 5 + (alt > 0 ? 8 : 5), sg, 'acc') + txt(x, 114, N.it, 'nm'); }).join('')),
      c: alt > 0 ? '<b>Diesis</b>: si aggiungono sempre in quest’ordine, salendo per quinte.' : '<b>Bemolli</b>: stesso ordine, letto al contrario.' };
  },
};

const CLEF = 'M1 4C-5 3-5-6 2-6.5C11-7 12 8 1 10C-10 11-15-2-7-13C-2-20 6-25 5-34C4-41-1-38-2-31C-3-22 3 5 4 17C4 25-6 25-6 19';
const staff = (w) => [0, 1, 2, 3, 4].map((i) => `<path class="sl" d="M4 ${38 + i * 10} H${w - 2}"/>`).join('') + `<path class="clef" transform="translate(28 68)" d="${CLEF}"/><circle cx="24.5" cy="87" r="3.2" class="hd"/>`;

export const FIGS = Object.keys(F);
/** aggiunge altri tipi di schema (vedi schemi2.js) */
export function add(more) { Object.assign(F, more); FIGS.push(...Object.keys(more)); }
export function draw(kind, o = {}) {
  if (!F[kind]) throw new Error(`Schema sconosciuto: ${kind}`);
  return F[kind](o);
}

/** mette in pagina gli schemi di un passo */
export function schemi(el, env, list, demo) {
  const run = (seq) => { audio.initAudio(); env.dock.stop(); audio.stopAll(); seq.forEach(([ms, at, d]) => audio.playAll(ms, d, 0.65, at)); };
  const mark = (N) => { const m = N.map((n) => n.midi); if (!env.dock.seq) env.piano.setRange(Math.min(...m) - 8, Math.max(...m) + 8); env.piano.setMarks(N.map((n) => ({ midi: n.midi, kind: 'ch', text: n.it }))); };
  const mount = (box, kind, o) => {
    const f = draw(kind, { demo, ...o });
    box.innerHTML = `${f.h}<figcaption>${f.c}${f.play ? ' <button class="lnk" data-play>Ascolta</button>' : ''}</figcaption>`;
    const p = box.querySelector('[data-play]');
    if (p) p.onclick = () => { run(f.play); mark(f.marks); };
    box.querySelectorAll('.snd').forEach((g) => {
      const go = () => { const N = g.dataset.n.split(' ').map(T.note); box.querySelectorAll('.snd.sel').forEach((e) => e.classList.remove('sel')); g.classList.add('sel'); run([[N.map((n) => n.midi), 0, 1.5]]); mark(N); };
      g.onclick = go;
      g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    box.querySelectorAll('.iv').forEach((g) => {
      const go = () => {
        const A = T.note('C4'), B = T.note(g.dataset.b), v = interval('C4', g.dataset.b);
        box.querySelectorAll('.iv.on').forEach((e) => e.classList.remove('on')); g.classList.add('on');
        box.querySelector('.say').innerHTML = `<b>${cap(v.n)}</b>${v.s === 6 ? ' (tritono)' : ''}: Do–${B.it}, ${sem(v.s)}.`;
        run(both(A.midi, B.midi)); mark([A, B]);
      };
      g.onclick = go;
      if (g.tagName !== 'BUTTON') g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  };
  el.classList.toggle('duo', list.length === 2 && list.every(([k]) => k === 'intervallo' || k === 'accordo'));
  list.forEach(([kind, o = {}]) => {
    const fig = document.createElement('figure');
    fig.className = 'fig';
    if (kind !== 'tutte') { mount(fig, kind, o); el.appendChild(fig); return; }
    // consultazione: scegli tonica e tipo
    const mode = o.t[0] === 'magg' ? 'magg' : 'min', box = document.createElement('div');
    let k = T.KEYS[mode][0], t = o.t[0];
    fig.innerHTML = `<div class="flds"><label class="fld"><span>Tonica</span><select data-k>${T.KEYS[mode].map((x) => `<option value="${x}">${T.it(x)}</option>`).join('')}</select></label>${o.t.length > 1 ? `<label class="fld"><span>Tipo</span><select data-t>${o.t.map((x) => `<option value="${x}">${T.SCALES[x].n}</option>`).join('')}</select></label>` : ''}</div>`;
    fig.appendChild(box);
    const upd = () => { mount(box, 'scala', { k, t }); mark(scaleNotes(k, t).map(T.note)); };
    fig.querySelector('[data-k]').onchange = (e) => { k = e.target.value; upd(); };
    if (o.t.length > 1) fig.querySelector('[data-t]').onchange = (e) => { t = e.target.value; upd(); };
    upd();
    el.appendChild(fig);
  });
}

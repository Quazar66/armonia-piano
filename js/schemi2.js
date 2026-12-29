// Altri schemi: accordi, funzioni, condotta delle voci, melodia, ritmo, diteggiatura.
// Dove è possibile la figura si ricava dall'esempio del passo (demo): disegno e suono coincidono sempre.
import * as T from './theory.js';
import { add, cap, isB, svg, txt, keys, dot, KH, PAD } from './schemi.js';
import { parseVoice, build, TAGS } from './dock.js';

const TW = 468; // larghezza utile delle figure larghe
const dia = (n) => { const x = T.note(n.name); return x.oct * 7 + x.step; };
const rect = (x, y, w, h, c, r = 5) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
/** note di un accordo dal grave, con ottava */
export function spread(sym, from = 60) {
  const c = T.chord(sym), k = Math.max(0, c.names.indexOf(c.bass)), names = [...c.names.slice(k), ...c.names.slice(0, k)];
  let m = T.atOrAbove(names[0], from) - 1;
  return names.map((n) => T.at(n, (m = T.atOrAbove(n, m + 1))));
}
const snd = (names, body, label) => `<g class="snd" data-n="${names.join(' ')}" tabindex="0" role="button" aria-label="${label}">${body}</g>`;
const ROLE = ['tn', 'r3', 'r5', 'r7'];
const inHand = (demo, h) => parseVoice(h === 'L' ? demo.l : demo.r, h).evs.filter((e) => e.notes.length);
const TAP = ' Tocca per ascoltare.';

// ---------------- tastiera con etichette ----------------
/** N: [{midi, t testo nel cerchio, c classe, it nome}], G: [[da, a, testo]] parentesi sopra i tasti */
function board(N, G, label, { lo, hi, due } = {}) {
  const top = G.length ? 40 : 8, ms = N.map((n) => n.midi), K = keys(lo ?? Math.min(...ms), hi ?? Math.max(...ms), top);
  const br = G.map(([a, b, t, c = 'c1']) => `<path class="br ${c}" d="M${K.x(a) - 11} ${top - 4} V${top - 13} H${K.x(b) + 11} V${top - 4}"/>` + txt((K.x(a) + K.x(b)) / 2, top - 20, t, `lb ${c}`)).join('');
  const nm = N.map((n) => (due && isB(n.midi) ? txt(K.x(n.midi), top + KH + 18, T.it(T.up('C', T.mod(n.midi, 12), { 1: 0, 3: 1, 6: 3, 8: 4, 10: 5 }[T.mod(n.midi, 12)])), 'nm nb') + txt(K.x(n.midi), top + KH + 36, T.it(T.up('C', T.mod(n.midi, 12), { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }[T.mod(n.midi, 12)])), 'nm nb c2') : txt(K.x(n.midi), top + KH + (isB(n.midi) ? 36 : 18), n.it, isB(n.midi) ? 'nm nb' : 'nm'))).join('');
  return svg(K.w, top + KH + (N.some((n) => isB(n.midi)) ? 42 : 24), label, K.s + br + N.map((n) => dot(K, n.midi, n.t, n.c)).join('') + nm);
}
const CLS = { '*': 'ton', '!': 'hot', '^': 'npb' };

add({
  /** n: 'C4=1* E4=3' (nota=testo, * tonica, ! in evidenza, ^ viola) */
  tasti({ n, g = [], c, ...o }) {
    const N = n.split(' ').map((x) => { const m = /^([^=*!^]+)(?:=([^*!^]*))?([*!^])?$/.exec(x), v = T.note(m[1]); return { midi: v.midi, it: v.it, t: m[2] || '', c: CLS[m[3]] || '' }; });
    return { h: board(N, g.map(([a, b, ...r]) => [T.note(a).midi, T.note(b).midi, ...r]), 'Note sulla tastiera', { ...o, lo: o.lo && T.note(o.lo).midi, hi: o.hi && T.note(o.hi).midi }), c };
  },

  /** diteggiatura delle prime n note di una mano, con i gruppi di dita */
  dita({ demo, h = 'R', n = 8, c }) {
    const N = inHand(demo, h).slice(0, n).map((e) => e.notes[0]), G = [[N[0]]];
    N.slice(1).forEach((x, i) => { const p = N[i]; if (h === 'R' ? x.finger <= p.finger : x.finger >= p.finger) G.push([]); G.at(-1).push(x); });
    const big = G.length < 5 ? G.map((q, i) => [q[0].midi, q.at(-1).midi, q.length < 2 ? q[0].finger : q.map((x) => x.finger).join('-'), i % 2 ? 'c2' : 'c1']) : [];
    return { h: board(N.map((x) => ({ midi: x.midi, it: x.it, t: x.finger, c: h === 'R' ? 'hR' : 'hL' })), big, `Diteggiatura, mano ${h === 'R' ? 'destra' : 'sinistra'}`),
      c: `<b>Mano ${h === 'R' ? 'destra' : 'sinistra'}</b>, salendo. Nei cerchi le dita${big.length > 1 ? '; ogni parentesi è una posizione della mano' : ''}. ${c || ''}` };
  },

  /** le due mani nota per nota */
  coppie({ demo, n = 8, c }) {
    const R = inHand(demo, 'R').slice(0, n), L = inHand(demo, 'L').slice(0, n), u = Math.min(56, (TW - 78) / R.length), x = (i) => 82 + (i + 0.5) * u;
    const row = (E, y, cl) => E.map((e, i) => { const f = e.notes[0], o = (cl === 'hR' ? L : R)[i], same = o && o.notes[0].finger === f.finger; return txt(x(i), cl === 'hR' ? y - 22 : y + 32, f.it, 'nm') + `<circle class="dot ${cl}" cx="${x(i)}" cy="${y}" r="14"/>` + txt(x(i), y + 5, f.finger, 'dt') + (same && cl === 'hR' ? `<path class="com" d="M${x(i)} ${y + 15} V${y + 41}"/>` : ''); }).join('');
    return { h: svg(82 + R.length * u + 4, 146, 'Dita delle due mani', txt(0, 45, 'Destra', 'rl hRt') + txt(0, 101, 'Sinistra', 'rl hLt') + row(R, 40, 'hR') + row(L, 96, 'hL')), c: `Dove c’è la barretta verde le due mani usano <b>lo stesso dito</b> nello stesso momento. ${c || ''}` };
  },

  /** numeri delle dita */
  mani() {
    const D = [[46, 34, 62, -8, 2], [68, 22, 74, -2, 3], [90, 30, 66, 4, 4], [111, 48, 50, 11, 5]];
    const shape = rect(42, 88, 86, 74, 'skin', 24) + '<rect class="skin" x="42" y="90" width="21" height="70" rx="10.5" transform="rotate(-42 52 150)"/>' + D.map(([x, y, h, a]) => `<rect class="skin" x="${x}" y="${y}" width="19" height="${h + 14}" rx="9.5" transform="rotate(${a} ${x + 9} ${y + h})"/>`).join('');
    const P = D.map(([x, y, h, a, n]) => { const r = a * Math.PI / 180; return [x + 9 + Math.sin(r) * (h - 10), y + h - Math.cos(r) * (h - 10), n]; }).concat([[19, 113, 1]]);
    const hand = (cl, l) => `<g transform="${l ? 'translate(176 0) scale(-1 1)' : 'translate(230 0)'}">${shape}</g>` + P.map(([x, y, n]) => { const X = l ? 176 - x : x + 230; return `<circle class="dot ${cl}" cx="${X}" cy="${y}" r="11"/>` + txt(X, y + 5, n, 'dt'); }).join('');
    return { h: svg(400, 190, 'Numeri delle dita', hand('hL', true) + hand('hR', false) + txt(90, 184, 'Sinistra', 'hLt') + txt(315, 184, 'Destra', 'hRt')), c: 'Le mani viste dall’alto, come quando suoni. I numeri partono sempre dal <b>pollice</b>.' };
  },

  /** posizioni della mano prima e dopo uno spostamento: p [[da, a, testo], …] */
  posizioni({ p, c, hi }) {
    const M = p.map(([a, b, t]) => [T.note(a), T.note(b), t]), all = M.flatMap(([a, b]) => [a.midi, b.midi]), top = 20 + p.length * 32, K = keys(Math.min(...all), Math.max(...all), top);
    return { h: svg(K.w, top + KH + 24, 'Posizioni della mano', K.s + M.map(([a, b, t], i) => { const x1 = K.x(a.midi) - 16, x2 = K.x(b.midi) + 16, y = 6 + i * 32; return rect(x1, y, x2 - x1, 26, `bar b${(i % 2) + 1}`, 6) + txt((x1 + x2) / 2, y + 18, t, 'bt') + `<path class="grid" d="M${x1} ${y + 26} V${top} M${x2} ${y + 26} V${top}"/>`; }).join('')
      + [...new Map(M.flatMap(([a, b]) => [a, b]).concat(hi ? [T.note(hi)] : []).map((n) => [n.midi, n])).values()].map((n) => (n.s === hi ? dot(K, n.midi, '', 'hot') : '') + txt(K.x(n.midi), top + KH + 18, n.it, 'nm')).join('')), c };
  },

  // ---------------- accordi ----------------
  /** un accordo sui tasti: sopra i semitoni fra una nota e l'altra */
  accordo({ s, from = 60, c }) {
    const C = T.chord(s), N = spread(s, from).map(T.note), top = 46, K = keys(N[0].midi, Math.max(N.at(-1).midi, N[0].midi + 7), top);
    const bars = N.slice(1).map((n, i) => { const a = K.x(N[i].midi) + 1.5, b = K.x(n.midi) - 1.5; return rect(a, 6, b - a, 28, `bar b${(i % 2) + 1}`, 4) + txt((a + b) / 2, 25, n.midi - N[i].midi, 'bt'); }).join('');
    return { h: svg(K.w, top + KH + 42, `Accordo di ${C.it}`, K.s + bars + N.map((n, i) => dot(K, n.midi, C.labels[i], ['ton', 'r3', 'r5', 'r7'][i]) + txt(K.x(n.midi), top + KH + (isB(n.midi) ? 36 : 18), n.it, isB(n.midi) ? 'nm nb' : 'nm')).join('')),
      c: `<b>${C.it}</b> (${C.qn}): ${N.slice(1).map((n, i) => n.midi - N[i].midi).join(' + ')} semitoni. ${c || ''}`, play: [...N.map((n, i) => [[n.midi], i * 0.4, 0.5]), [N.map((n) => n.midi), N.length * 0.4 + 0.1, 1.5]], marks: N };
  },

  /** più accordi sulla stessa griglia di semitoni; rows: 'C' o 'Am@57'; hot: note da evidenziare */
  accordi({ rows, hot, l, c }) {
    const R = rows.map((r) => { const [s, f] = r.split('@'); return [T.chord(s), spread(s, +f || 60).map(T.note), f]; }), all = R.flatMap(([, N]) => N.map((n) => n.midi));
    const lo = Math.min(...all), cols = Math.max(...all) - lo + 1, cw = Math.min(44, TW / cols); let y = 0, s = '';
    for (const [r, [C, N]] of R.entries()) {
      let b = rect(0, y, cw * cols + 12, 72, 'hit', 0).replace('class="hit"', 'class="hit" fill="transparent"') + txt(PAD, y + 15, `${C.it} · ${C.qn} · ${N.slice(1).map((n, i) => n.midi - N[i].midi).join(' + ')}`, 'rl');
      for (let i = 0; i < cols; i++) b += `<rect class="cell" x="${PAD + i * cw}" y="${y + 22}" width="${cw}" height="30"/>`;
      N.forEach((n, i) => { const x = PAD + (n.midi - lo) * cw, h = hot && hot.includes(n.s.slice(0, -1)); b += rect(x + 1.5, y + 23.5, cw - 3, 27, `on ${hot ? (h ? 'df' : 'fN') : ROLE[C.names.indexOf(n.s.slice(0, -1))]}`, 4) + txt(x + cw / 2, y + 42, n.it, 'cn') + txt(x + cw / 2, y + 66, l ? l[r].split(' ')[i] : C.labels[C.names.indexOf(n.s.slice(0, -1))], 'dg'); });
      s += snd(N.map((n) => n.s), b, C.it); y += 78;
    }
    return { h: svg(cw * cols + PAD * 2, y - 6, 'Accordi a confronto', s).replace('role="img"', 'role="group"'), c: `${c || 'Ogni casella è un semitono.'}${TAP}` };
  },

  /** gli accordi costruiti su ogni grado */
  gradi({ k = 'C', mode = 'magg', c }) {
    const D = T.DIATONIC[mode], u = TW / 7;
    return { h: svg(TW + PAD * 2, 96, `Accordi di ${T.keyName(k, mode)}`, D.map((rn, i) => { const C = T.chord(T.degree(k, mode, rn)), q = { '': 'fT', m: 'fS', dim: 'fD' }[C.q], N = spread(C.sym, T.atOrAbove(k, 57) + T.ROMAN[mode][rn][0]); return snd(N, rect(PAD + i * u + 2, 4, u - 4, 60, `on ${q}`, 7) + txt(PAD + (i + 0.5) * u, 30, rn, 'wb') + txt(PAD + (i + 0.5) * u, 52, C.it, 'w') + txt(PAD + (i + 0.5) * u, 84, { '': 'magg.', m: 'min.', dim: 'dim.' }[C.q], 'dg'), `${rn} ${C.it}`); }).join('')).replace('role="img"', 'role="group"'),
      c: `<b>${cap(T.keyName(k, mode))}</b>: <b class="fT">maggiori</b>, <b class="fS">minori</b>, <b class="fD">diminuito</b>. ${c || ''}${TAP}` };
  },

  /** tonica, sottodominante, dominante */
  funzioni() {
    const B = [[6, 92, 'fT', 'Tonica: casa', 'I · vi · iii', 'Do · Lam · Mim'], [167, 4, 'fS', 'Sottodominante', 'IV · ii', 'Fa · Rem'], [328, 92, 'fD', 'Dominante', 'V · vii°', 'Sol · Si°']];
    const ar = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), p = (o) => `${x2 - 12 * Math.cos(a + o)} ${y2 - 12 * Math.sin(a + o)}`; return `<path class="go" d="M${x1} ${y1} L${x2} ${y2} M${p(0.5)} L${x2} ${y2} L${p(-0.5)}"/>`; };
    return { h: svg(480, 176, 'Le tre funzioni', B.map(([x, y, c, a, b, d]) => rect(x, y, 146, 72, `on ${c}`, 9) + txt(x + 73, y + 21, a, 'w') + txt(x + 73, y + 43, b, 'w') + txt(x + 73, y + 63, d, 'w')).join('') + ar(98, 88, 160, 48) + ar(320, 48, 384, 88) + ar(322, 128, 158, 128) + txt(92, 60, 'parto', 'as') + txt(390, 60, 'tensione', 'as') + txt(240, 119, 'ritorno', 'as')),
      c: 'Il viaggio in Do maggiore: esci di casa, crei tensione, torni.' };
  },

  /** successione di accordi colorati per funzione; lab: scritte sotto; row: quanti per riga */
  giro({ k = 'C', mode = 'magg', seq, row = 4, lab = [], c, title }) {
    const FN = { I: 'T', vi: 'T', iii: 'T', i: 'T', III: 'T', IV: 'S', ii: 'S', iv: 'S', 'ii°': 'S', ii7: 'S', V: 'D', V7: 'D', 'vii°': 'D', 'V7/V': 'D', 'V7/vi': 'D', I7: 'T', IV7: 'S', Imaj7: 'T', VI: 'N', VII: 'N' };
    const L = seq.split(' '), n = Math.min(row, L.length), u = Math.min(116, TW / n), rh = lab.length ? 84 : 66, rows = Math.ceil(L.length / row), top = title ? 22 : 2;
    return { h: svg(n * u + PAD * 2, top + rows * rh, 'Successione di accordi', (title ? txt(PAD, 15, title, 'rl') : '') + L.map((rn, i) => { const x = PAD + (i % row) * u, y = top + Math.floor(i / row) * rh, C = T.chord(T.degree(k, mode, rn)); return snd(spread(C.sym, T.atOrAbove(C.names[0], 55)), rect(x + 3, y + 2, u - 6, 54, `on f${FN[rn] || 'N'}`, 7) + txt(x + u / 2, y + 25, rn, 'wb') + txt(x + u / 2, y + 46, C.it, 'w'), `${rn} ${C.it}`) + (lab[i] ? txt(x + u / 2, y + 73, lab[i], 'st') : ''); }).join('')).replace('role="img"', 'role="group"'),
      c: `${c || ''} <b class="fT">Tonica</b>, <b class="fS">sottodominante</b>, <b class="fD">dominante</b>.${TAP}` };
  },

  /** accordi comuni a due tonalità */
  perno({ a = 'C', b = 'G', hot = 'Am' }) {
    const set = (k) => T.DIATONIC.magg.map((rn) => [rn, T.chord(T.degree(k, 'magg', rn))]), A = set(a), B = set(b), u = 58, x0 = 62;
    const row = (k, S, O, y) => txt(0, y + 26, T.it(k), 'rl') + A.map(([, c0], i) => { const [rn, C] = S.find(([, c]) => c.names[0][0] === c0.names[0][0]), com = O.some(([, c]) => c.sym === C.sym); return snd(spread(C.sym, 57), rect(x0 + i * u + 2, y, u - 4, 44, `on ${C.sym === hot ? 'df' : com ? '' : 'off'}`, 6) + txt(x0 + (i + 0.5) * u, y + 19, rn, com ? 'w' : 'cn dk') + txt(x0 + (i + 0.5) * u, y + 37, C.it, com ? 'w' : 'cn dk'), C.it); }).join('');
    return { h: svg(x0 + 7 * u + 4, 104, 'Accordi in comune', row(a, A, B, 2) + row(b, B, A, 56)).replace('role="img"', 'role="group"'), c: `In verde gli accordi che esistono in tutte e due le tonalità: possono fare da ponte. In <span class="df">rosso</span> il perno dell’esempio.${TAP}` };
  },

  // ---------------- condotta delle voci ----------------
  /** ogni voce dell'accordo è una linea; cols: accordi scritti a mano, altrimenti dal demo */
  voci({ demo, from = 0, to = 9, cols, lab, c, h = 'R' }) {
    const names = (n) => ({ midi: n.midi, name: n.name || n.s, it: n.it }), bd = cols ? null : build(demo);
    const E = cols ? cols.map((x, i) => ({ t: i, notes: x.split(' ').map((s) => names(T.note(s))) })) : inHand(demo, h).slice(from, to);
    const bass = !cols && h === 'R' && demo.l ? E.map((e) => inHand(demo, 'L').findLast((q) => q.t <= e.t + 0.004)?.notes[0]) : [];
    const u = Math.min(96, (TW - 52) / Math.max(1, E.length - 1)), x = (i) => 32 + i * u, all = E.flatMap((e) => e.notes.map(dia)), hi = Math.max(...all), lo = Math.min(...all), top = 54, st = cols ? 9 : 21, y = (n) => top + (hi - dia(n)) * st;
    const yb0 = top + (hi - lo) * st + 42, bs = bass.filter(Boolean).map(dia), bh = bs.length ? Math.max(...bs) : 0, yb = (n) => yb0 + (bh - dia(n)) * 7;
    const line = (a, b, ya, yb1, i) => `<path class="${a.midi === b.midi ? 'com' : Math.abs(a.midi - b.midi) === 1 ? 'semi' : 'mov'}" d="M${x(i)} ${ya} L${x(i + 1)} ${yb1}"/>`;
    const pill = (n, i, yy, cl) => rect(x(i) - 19, yy - 10, 38, 20, cl, 10) + txt(x(i), yy + 5, n.it, 'w');
    let s = '';
    if (!cols) E.slice(0, -1).forEach((e, i) => { const q = E[i + 1].notes; e.notes.forEach((n, j) => { const m = q.length === e.notes.length ? q[j] : q.reduce((a, b) => (Math.abs(b.midi - n.midi) < Math.abs(a.midi - n.midi) ? b : a)); s += line(n, m, y(n), y(m), i); }); if (bass[i] && bass[i + 1]) s += line(bass[i], bass[i + 1], yb(bass[i]), yb(bass[i + 1]), i); });
    E.forEach((e, i) => { e.notes.forEach((n) => { s += pill(n, i, y(n), 'on hR'); }); if (bass[i]) s += pill(bass[i], i, yb(bass[i]), 'on hL'); const k = bd?.chords.findLast((q) => q.t <= e.t + 0.004); s += txt(x(i), 16, lab ? lab[i] : k?.c?.it || '', u < 60 ? 'st' : 'nm') + txt(x(i), 34, k?.deg || '', 'dg'); });
    const H = bs.length ? yb0 + (bh - Math.min(...bs)) * 7 + 14 : top + (hi - lo) * st + 14;
    return { h: svg(x(E.length - 1) + 32, H, 'Movimento delle voci', s), c: cols ? c : `<b class="fT">Linea verde</b>: la nota resta ferma. <span class="df">Rossa</span>: si muove di un semitono. Grigia: di più.${bs.length ? ' In arancio il basso.' : ''} ${c || ''}` };
  },

  // ---------------- melodia e ritmo ----------------
  /** melodia nel tempo: in verde le note dell'accordo, in viola le estranee; n = battiti mostrati */
  linea({ demo, h = 'R', n = 8, c, top: peak }) {
    const E = inHand(demo, h).filter((e) => e.t < n - 0.004), b = build(demo), u = TW / Math.min(n, b.len), N = E.flatMap((e) => e.notes), D = N.map(dia), hi = Math.max(...D), lo = Math.min(...D), st = 13, y0 = demo.ch ? 30 : 8, H = y0 + (hi - lo) * st + 20, mm = Math.max(...N.map((q) => q.midi)), m = demo.m || 4;
    let s = ''; const len = Math.min(n, b.len);
    for (let t = 0; t <= len + 0.01; t++) s += `<path class="grid${t % m ? '' : ' st'}" d="M${PAD + t * u} ${y0 - 4} V${H}"/>`;
    for (let t = 0; t < len; t++) s += txt(PAD + (t + 0.5) * u, H + 16, (t % m) + 1, t % m === 0 || (m === 4 && t % m === 2) ? 'nm' : 'dg');
    b.chords.filter((k) => k.t < len).forEach((k) => { s += txt(PAD + k.t * u + 4, 18, k.c ? k.c.it : '', 'rl'); });
    N.forEach((q) => { const w = Math.min(q.dur, len - q.t) * u - 2, yy = y0 + (hi - dia(q)) * st; s += rect(PAD + q.t * u + 1, yy, Math.max(3, w), 15, `on ${peak && q.midi === mm ? 'df' : q.tag ? 'npb' : ''}`, 4) + (w >= q.it.length * 8 + 2 ? txt(PAD + q.t * u + 1 + w / 2, yy + 12, q.it, 'w s') : ''); });
    const tags = [...new Set(N.filter((q) => q.tag).map((q) => TAGS[q.tag].replace('pass.', 'passaggio')))];
    return { h: svg(TW + PAD * 2, H + 24, 'La melodia nel tempo', s), c: `Verso destra passa il tempo, verso l’alto i suoni salgono.${tags.length ? ` <b class="fT">Verde</b>: note dell’accordo. <b class="np">Viola</b>: ${tags.join(', ')}.` : ''} ${c || ''}` };
  },

  /** quando suona ogni mano */
  battiti({ demo, n = 4, c }) {
    const m = demo.m || 4, u = TW / n; let s = '', y = 26;
    for (let t = 0; t < n; t++) s += txt(PAD + t * u + 9, 16, (t % m) + 1, t % m === 0 || (m === 4 && t % m === 2) ? 'nm' : 'dg');
    for (const h of ['R', 'L']) { const E = parseVoice(h === 'R' ? demo.r : demo.l, h).evs.filter((e) => e.t < n - 0.004 && e.notes.length); if (!E.length) continue;
      s += txt(PAD, y + 13, h === 'R' ? 'Destra' : 'Sinistra', `rl h${h}t`) + E.map((e) => { const w = Math.min(e.dur * (demo.stac || 1), n - e.t) * u - 3, x = PAD + e.t * u + 1, t = e.notes.length > 1 ? 'accordo' : e.notes[0].it; return rect(x, y + 20, Math.max(3, w), 28, `on h${h}`, 5) + (w > t.length * 8 + 3 ? txt(x + w / 2, y + 39, t, 'w') : ''); }).join(''); y += 60; }
    const g = Array.from({ length: n + 1 }, (_, t) => `<path class="grid${t % m ? '' : ' st'}" d="M${PAD + t * u} 22 V${y - 6}"/>`).join('');
    return { h: svg(TW + PAD * 2, y, 'Le mani nel tempo', g + s), c: `I numeri sono i battiti. ${c || ''}` };
  },

  /** righe di durate: rows [[titolo, [[durata, testo, classe], …]], …]; durata negativa = silenzio */
  ritmo({ rows, m = 4, c }) {
    const u = TW / m; let y = 24, s = Array.from({ length: m }, (_, t) => txt(PAD + (t + 0.5) * u, 15, t + 1, t % 2 ? 'dg' : 'nm')).join('');
    for (const [l, R] of rows) { let t = 0; s += txt(PAD, y + 13, l, 'rl'); for (const [d, x = '', k = 'hR'] of R) { if (d > 0) s += rect(PAD + t * u + 1.5, y + 19, d * u - 3, 28, `on ${k}`, 5) + txt(PAD + (t + d / 2) * u, y + 38, x, 'w'); t += Math.abs(d); } y += 58; }
    const g = Array.from({ length: m + 1 }, (_, t) => `<path class="grid" d="M${PAD + t * u} 20 V${y - 8}"/>`).join('');
    return { h: svg(TW + PAD * 2, y - 4, 'Durate nel tempo', g + s), c };
  },

  /** disegno di un abbellimento: note a distanza uguale, ! = nota principale */
  contorno({ n, c }) {
    const N = n.split(' ').map((x) => ({ ...T.note(x.replace('!', '')), main: x.endsWith('!') })), D = N.map((q) => q.oct * 7 + q.step), hi = Math.max(...D), u = Math.min(74, 440 / N.length), x = (i) => PAD + u * (i + 0.5), y = (i) => 24 + (hi - D[i]) * 30;
    return { h: svg(PAD * 2 + u * N.length, y(D.indexOf(Math.min(...D))) + 24, 'Disegno dell’abbellimento', `<path class="mov" d="M${N.map((_, i) => `${x(i)} ${y(i)}`).join(' L')}"/>` + N.map((q, i) => `<circle class="dot ${q.main ? 'ton' : 'npb'}" cx="${x(i)}" cy="${y(i)}" r="${q.main ? 21 : 15}"/>` + txt(x(i), y(i) + 5, q.it, 'dt')).join('')), c: `Cerchio grande: nota principale. <b class="np">Viola</b>: abbellimento. ${c || ''}` };
  },

  /** blocchi in fila: b [[titolo, sotto, peso, classe], …] */
  blocchi({ b, c, title }) {
    const tot = b.reduce((a, q) => a + (q[2] || 1), 0), top = title ? 24 : 2; let t = 0;
    return { h: svg(TW + PAD * 2, top + 78, title || 'Schema', (title ? txt(PAD, 15, title, 'rl') : '') + b.map(([a, d, w = 1, k = 'fT']) => { const x = PAD + (t / tot) * TW, W = (w / tot) * TW; t += w; return rect(x + 2, top, W - 4, 48, `on ${k}`, 7) + txt(x + W / 2, top + 30, a, 'wb') + txt(x + W / 2, top + 68, d, 'st'); }).join('')), c };
  },
});

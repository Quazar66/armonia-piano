// Guida alle sigle degli accordi: legge una sigla (inglese o italiana), la smonta e la fa sentire.
import * as T from './theory.js';
import * as audio from './audio.js';

// etichetta -> [semitoni, gradi sopra la fondamentale, nome]
const TONE = {
  1: [0, 0, 'fondamentale'], 2: [2, 1, 'seconda'], '♭3': [3, 2, 'terza minore'], 3: [4, 2, 'terza maggiore'], 4: [5, 3, 'quarta'],
  '♭5': [6, 4, 'quinta abbassata'], 5: [7, 4, 'quinta'], '♯5': [8, 4, 'quinta alzata'], 6: [9, 5, 'sesta'],
  '♭♭7': [9, 6, 'settima diminuita'], '♭7': [10, 6, 'settima minore'], 7: [11, 6, 'settima maggiore'],
  '♭9': [1, 1, 'nona abbassata'], 9: [2, 1, 'nona'], '♯9': [3, 1, 'nona alzata'], 11: [5, 3, 'undicesima'], '♯11': [6, 3, 'undicesima alzata'],
  '♭13': [8, 5, 'tredicesima abbassata'], 13: [9, 5, 'tredicesima'],
};

// chiave | nome | note | destra (la sinistra tiene il basso) | altre grafie | spiegazione
const row = (s) => { const [k, n, t, r, a, d] = s.split('|').map((x) => x.trim()); return { k, n, t: t.split(' '), r: r.split(' '), a: a ? a.split(' ') : [], d }; };
export const GROUPS = [
  ['Tre note', `
 | maggiore | 1 3 5 | 1 3 5 | maj M | Solo la lettera: accordo maggiore. Non c’è altro da aggiungere.
m | minore | 1 ♭3 5 | 1 ♭3 5 | min mi - | La «m» minuscola abbassa la terza di un semitono.
dim | diminuito | 1 ♭3 ♭5 | 1 ♭3 ♭5 | ° | Terza minore e quinta abbassata. Suona teso e vuole muoversi.
aug | aumentato | 1 3 ♯5 | 1 3 ♯5 | + 5+ (#5) +5 | Accordo maggiore con la quinta alzata.`],
  ['Sospesi e note aggiunte', `
sus4 | sospeso di quarta | 1 4 5 | 1 4 5 | sus 4 | «Sus» vuol dire sospeso: la terza sparisce e al suo posto c’è la quarta. Di solito poi la quarta scende alla terza.
sus2 | sospeso di seconda | 1 2 5 | 1 2 5 | 2 | La terza sparisce e al suo posto c’è la seconda. Né maggiore né minore: suono aperto.
add9 | con nona aggiunta | 1 3 5 9 | 1 9 3 5 | add2 | «Add» vuol dire aggiungi: la triade resta intera e si aggiunge la nona. La settima non c’è, e questa è la differenza con il 9.
madd9 | minore con nona aggiunta | 1 ♭3 5 9 | 1 9 ♭3 5 | madd2 | Triade minore più la nona, senza settima.
6 | sesta | 1 3 5 6 | 1 3 5 6 | maj6 M6 add6 | Triade maggiore più la sesta. Chiude un brano con dolcezza.
m6 | minore sesta | 1 ♭3 5 6 | 1 ♭3 5 6 | min6 -6 | Triade minore più la sesta maggiore: la sesta non cambia, la «m» riguarda solo la terza.
69 | sesta e nona | 1 3 5 6 9 | 3 5 6 9 | 6/9 6add9 9/6 | Sesta e nona insieme, senza settima.`],
  ['Settime', `
7 | settima di dominante | 1 3 5 ♭7 | 1 3 5 ♭7 | dom7 | Il 7 da solo è sempre la settima minore. È l’accordo che tira verso casa.
maj7 | settima maggiore | 1 3 5 7 | 1 3 5 7 | M7 ma7 Δ △ Δ7 7+ j7 7M | Attenzione: «maj» parla della settima, non della terza. La settima è a un semitono dall’ottava.
m7 | minore settima | 1 ♭3 5 ♭7 | 1 ♭3 5 ♭7 | min7 mi7 -7 | La «m» abbassa la terza, il 7 aggiunge la settima minore.
mMaj7 | minore con settima maggiore | 1 ♭3 5 7 | 1 ♭3 5 7 | mM7 m(maj7) m7+ -maj7 minmaj7 -Δ | Due indicazioni diverse: «m» per la terza, «maj7» per la settima.
m7b5 | semidiminuito | 1 ♭3 ♭5 ♭7 | 1 ♭3 ♭5 ♭7 | ø ø7 min7b5 -7b5 m7(b5) | Minore settima con la quinta abbassata. È il ii grado in minore.
dim7 | settima diminuita | 1 ♭3 ♭5 ♭♭7 | 1 ♭3 ♭5 ♭♭7 | °7 | Tutte terze minori. La settima è abbassata due volte, quindi suona come una sesta.
7sus4 | settima sospesa | 1 4 5 ♭7 | 1 4 5 ♭7 | 7sus 7/4 7(4) | Settima di dominante con la quarta al posto della terza.
aug7 | settima con quinta alzata | 1 3 ♯5 ♭7 | 1 3 ♯5 ♭7 | 7#5 +7 7(#5) 7aug | Settima di dominante con la quinta alzata di un semitono.
7b5 | settima con quinta abbassata | 1 3 ♭5 ♭7 | 1 3 ♭5 ♭7 | 7-5 7(b5) | Settima di dominante con la quinta abbassata di un semitono.`],
  ['None, undicesime, tredicesime', `
9 | nona di dominante | 1 3 5 ♭7 9 | 3 5 ♭7 9 | 7/9 7(9) 7add9 | Un 9 da solo comprende già la settima minore. La nona è la seconda, un’ottava sopra.
maj9 | nona con settima maggiore | 1 3 5 7 9 | 3 5 7 9 | M9 ma9 Δ9 maj7/9 maj7(9) | Come il maj7, più la nona.
m9 | minore nona | 1 ♭3 5 ♭7 9 | ♭3 5 ♭7 9 | min9 mi9 -9 m7/9 m7(9) | Come il m7, più la nona. La «m» riguarda la terza, non la nona.
9sus4 | nona sospesa | 1 4 5 ♭7 9 | 5 ♭7 9 4 | 9sus | Nona di dominante con la quarta al posto della terza.
11 | undicesima | 1 3 5 ♭7 9 11 | 5 ♭7 9 11 | 7/11 | L’undicesima è la quarta, un’ottava sopra. La terza di solito si toglie, perché le sta troppo vicina.
m11 | minore undicesima | 1 ♭3 5 ♭7 9 11 | ♭7 9 ♭3 11 | min11 -11 | Come il m9, più l’undicesima. Qui la terza può restare: non si urta con l’undicesima.
13 | tredicesima | 1 3 5 ♭7 9 13 | ♭7 9 3 13 | 7/13 7(13) | La tredicesima è la sesta, un’ottava sopra. Si suonano terza, settima e tredicesima; la quinta si toglie.
maj13 | tredicesima con settima maggiore | 1 3 5 7 9 13 | 7 9 3 13 | M13 ma13 Δ13 | Come il maj9, più la tredicesima.`],
  ['Alterati', `
7b9 | settima con nona abbassata | 1 3 5 ♭7 ♭9 | 3 5 ♭7 ♭9 | 7(b9) 7-9 | Dominante con la nona abbassata di un semitono. Molto comune prima di un accordo minore.
7#9 | settima con nona alzata | 1 3 5 ♭7 ♯9 | 3 5 ♭7 ♯9 | 7(#9) 7+9 | La nona alzata suona come una terza minore sopra quella maggiore: colore blues e rock.
7#11 | settima con undicesima alzata | 1 3 5 ♭7 9 ♯11 | ♭7 9 3 ♯11 | 7(#11) 9#11 | Dominante brillante: l’undicesima alzata non urta la terza.
maj7#11 | settima maggiore con undicesima alzata | 1 3 5 7 9 ♯11 | 7 9 3 ♯11 | maj7(#11) M7#11 maj9#11 Δ#11 | Il colore «lidio», sospeso e luminoso.
7b13 | settima con tredicesima abbassata | 1 3 5 ♭7 ♭13 | ♭7 1 3 ♭13 | 7(b13) | Dominante con la sesta abbassata un’ottava sopra. Si toglie la quinta.`],
].map(([t, s]) => ({ t, q: s.slice(1).split('\n').map(row) }));
export const SIGLE = Object.fromEntries(GROUPS.flatMap((g) => g.q).map((q) => [q.k, q]));

const canon = (s) => s.replace(/[\s,]/g, '').replace(/[♭]/g, 'b').replace(/[♯]/g, '#').replace(/△/g, 'Δ').replace(/º/g, '°');
const ALIAS = {};
for (const q of Object.values(SIGLE)) for (const a of [q.k, ...q.a]) { ALIAS[canon(a)] = q.k; }
const EN = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
const rootOf = (s) => { const m = /^(do|re|mi|fa|sol|la|si|[a-g])(b|#)?$/i.exec(s); return m && (EN[m[1].toLowerCase()] || m[1].toUpperCase()) + (m[2] || ''); };

/** 'Solm7/Sib', 'F#ø', 'C7(b9)' -> {root, q, bass} oppure null */
export function parse(text) {
  let s = canon(text), bass = null;
  const cut = s.lastIndexOf('/');
  if (cut > 0 && rootOf(s.slice(cut + 1))) { bass = rootOf(s.slice(cut + 1)); s = s.slice(0, cut); }
  // prima i nomi italiani («Fa7»), poi le lettere («Fadd9» = F + add9)
  for (const re of [/^(do|re|mi|fa|sol|la|si)([b#]?)(.*)$/i, /^([a-g])([b#]?)(.*)$/i]) {
    const m = re.exec(s);
    if (!m) continue;
    const q = [m[3], m[3].toLowerCase()].map((x) => (Object.hasOwn(ALIAS, x) ? ALIAS[x] : null)).find((x) => x !== null);
    if (q !== undefined) { const root = rootOf(m[1] + m[2]); return { root, q, bass: bass || root }; }
  }
  return null;
}

/** note, sigla nelle due grafie e disposizione a due mani */
export function info({ root, q, bass }) {
  const d = SIGLE[q], pretty = q.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯'), nm = (l) => T.up(root, TONE[l][0], TONE[l][1]);
  const tones = d.t.map((l) => ({ l, n: TONE[l][2], name: nm(l) }));
  let right = d.r.map((l) => nm(l));
  if (bass !== root && !right.includes(root)) { // con un altro basso la fondamentale deve sentirsi a destra
    const at = [right.indexOf(bass), d.r.indexOf('5'), 0].find((i) => i >= 0);
    right.splice(at, 1, root);
    const span = (a) => { let m = 0; a.forEach((n, i) => { if (i) m += T.mod(T.note(n).pc - T.note(a[i - 1]).pc, 12); }); return m; };
    right.sort((a, b) => T.note(a).pc - T.note(b).pc);
    right = right.map((_, i) => [...right.slice(i), ...right.slice(0, i)]).sort((a, b) => span(a) - span(b))[0];
  }
  let m = 56;
  const rm = right.map((n) => (m = T.atOrAbove(n, m + 1))), lm = T.atOrAbove(bass, 41), f = T.chordFingers(rm, 'R');
  const tok = right.map((n, i) => `${T.at(n, rm[i])}:${f[i]}`);
  const slash = bass === root ? '' : bass, bs = (s) => s.replace('b', '♭').replace('#', '♯');
  const left = tones.filter((t) => t.name !== bass && !right.includes(t.name));
  return {
    d, tones, rm, lm, left, en: bs(root) + pretty + (slash && `/${bs(slash)}`), it: T.it(root) + pretty + (slash && `/${T.it(slash)}`),
    demo: { bpm: 72, r: `${tok.join('/1 ')}/1 ${tok.join('+')}/4`, l: `${T.at(bass, lm)}/${right.length + 4}` },
  };
}

const RULES = [
  ['Prima la lettera', 'La lettera è la fondamentale: A = La, B = Si, C = Do, D = Re, E = Mi, F = Fa, G = Sol. Un ♯ o un ♭ subito dopo appartiene alla lettera: in B♭9 la nota è Si♭ e il 9 è normale.'],
  ['Poi la terza', 'Niente = maggiore. «m» = minore. «sus» = la terza non c’è.'],
  ['Poi il numero', '7 è la settima minore, maj7 quella maggiore. 9, 11 e 13 comprendono già la settima; con «add» invece si aggiunge solo quella nota.'],
  ['Poi le alterazioni', '♭5, ♯5, ♭9, ♯9, ♯11, ♭13: quella nota si abbassa o si alza di un semitono. Le altre restano com’erano.'],
  ['Infine la barra', 'La nota dopo la barra va al basso: C/E è un accordo di Do con il Mi alla sinistra.'],
  ['Sigle e numeri romani', 'La sigla (G7) dice quali note suonare. Il numero romano (V7) dice che ruolo ha l’accordo nella tonalità. Nell’armonia classica un piccolo 6 accanto al numero romano indica il primo rivolto, non la sesta aggiunta di C6.'],
];
const NAP = [['A', 'La minore'], ['D', 'Re minore'], ['E', 'Mi minore'], ['G', 'Sol minore'], ['C', 'Do minore']];

export function napoletana(k) {
  const n = (s, g) => T.up(k, s, g), II = n(1, 1), iv = n(5, 3), VI = n(8, 5), V = n(7, 4), sens = n(11, 6), re = n(2, 1), III = n(3, 2);
  const seq = (names, from) => { let m = from - 1; return names.map((x) => (m = T.atOrAbove(x, m + 1))); };
  const base = T.atOrAbove(iv, 57), low = T.atOrAbove(k, 40);
  const tok = (names, from) => { const ms = seq(names, from), f = T.chordFingers(ms, 'R'); return `${names.map((x, i) => `${T.at(x, ms[i])}:${f[i]}`).join('+')}/4`; };
  const bass = (x) => T.at(x, T.atOrAbove(x, low));
  return {
    chords: [`${II}/${iv}`, `${V}7`, `${k}m`], notes: [iv, VI, II],
    demo: { title: `Napoletana in ${T.it(k)} minore`, bpm: 60, r: [tok([k, III, V], base - 5), tok([iv, VI, II], base), tok([sens, re, V], base - 6), tok([k, III, V], base - 5)].join(' '), l: [k, iv, V, k].map((x) => `${bass(x)}/4`).join(' '), ch: `${k}m=i@4 ${II}/${iv}=♭II6@4 ${V}7=V7@4 ${k}m=i@4` },
  };
}

export function sigle(el, env) {
  const S = env.store.sig ||= { root: 'C', q: '7', bass: 'C' };
  const ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  el.innerHTML = `<h1>Sigle degli accordi</h1><p class="lead">Scrivi la sigla che trovi sopra il pentagramma, oppure toccane una: vedi da quali note è fatta e la senti.</p>
    <div class="flds"><label class="fld"><span>Sigla (Dm7, Sol7/Si, F#m7b5…)</span><input id="sT" class="search" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <label class="fld"><span>Nota di partenza</span><select id="sR"></select></label></div>
    <div id="sI" class="sig" aria-live="polite"></div>
    ${GROUPS.map((g, i) => `<h3>${g.t}</h3><div class="chips" data-i="${i}"></div>`).join('')}
    <h2 class="sech">Come si legge una sigla</h2><dl>${RULES.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
    <h2 class="sech" id="sNap">La sesta napoletana</h2>
    <p class="txt">Non è una nona, è una <b>sesta</b>: un accordo maggiore costruito sul secondo grado abbassato, di solito in primo rivolto (il «6» indica proprio il rivolto). Arriva quasi sempre prima della dominante, soprattutto in minore. In sigla si riconosce dalla barra.</p>
    <div class="flds"><label class="fld"><span>Tonalità</span><select id="sN">${NAP.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><button class="btn pri" id="sNb">Mettila sulla tastiera</button></div><p id="sNi"></p>`;
  const $ = (s) => el.querySelector(s), box = $('#sI');
  const paint = (sound) => {
    let x;
    try { x = info(S); } catch (e) { box.innerHTML = '<p>Questa sigla richiederebbe alterazioni triple: prova con il nome equivalente, per esempio Mi♭ invece di Re♯.</p>'; env.dock.unload(); env.piano.setMarks([]); return; }
    env.save();
    $('#sR').innerHTML = [...new Set([...ROOTS, S.root])].map((r) => `<option value="${r}"${r === S.root ? ' selected' : ''}>${T.it(r)} (${r.replace('b', '♭').replace('#', '♯')})</option>`).join('');
    el.querySelectorAll('[data-i]').forEach((c) => (c.innerHTML = GROUPS[c.dataset.i].q.map((q) => `<button class="chip${q.k === S.q ? ' on' : ''}" data-q="${q.k}" aria-pressed="${q.k === S.q}">${S.root.replace('b', '♭').replace('#', '♯')}${q.k.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯')}<small>${q.n}</small></button>`).join('')));
    box.innerHTML = `<h2>${x.en} <span class="mut">${x.it} · ${x.d.n}</span></h2>
      <ul class="tones">${x.tones.map((t) => `<li><b>${T.it(t.name)}</b><span>${t.l}</span><small>${t.n}</small></li>`).join('')}</ul>
      <p>${x.d.d}${S.bass !== S.root ? ` La barra mette <b>${T.it(S.bass)}</b> al basso.` : ''}</p>
      ${x.left.length ? `<p class="mut">Sulla tastiera qui manca ${x.left.map((t) => `${T.it(t.name)} (${t.n})`).join(' e ')}: negli accordi grandi si toglie qualche nota per lasciare chiare le altre.</p>` : ''}
      ${x.d.a.length ? `<p class="mut">Si trova scritto anche: ${x.d.a.map((a) => S.root.replace('b', '♭').replace('#', '♯') + a.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯')).join(' · ')}</p>` : ''}`;
    env.dock.load({ title: `${x.en}: una nota alla volta, poi insieme`, ...x.demo });
    if (sound) { audio.initAudio(); audio.playAll([x.lm, ...x.rm], 1.6, 0.6); }
  };
  const set = (o, sound = true) => { Object.assign(S, o); paint(sound); };
  $('#sT').oninput = (e) => {
    const v = e.target.value.trim(), p = v && parse(v);
    e.target.setAttribute('aria-invalid', !!v && !p);
    if (p) set(p, false);
    else if (v) { box.innerHTML = '<p>Non riconosco ancora questa sigla. Controlla l’elenco qui sotto.</p>'; env.dock.unload(); }
    else paint(false);
  };
  $('#sR').onchange = (e) => { $('#sT').value = ''; set({ root: e.target.value, bass: e.target.value }); };
  el.onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b || !el.contains(b)) return;
    $('#sT').value = '';
    set({ q: b.dataset.q, bass: S.root });
    el.querySelector(`[data-q="${b.dataset.q}"]`).focus({ preventScroll: true });
    if (box.getBoundingClientRect().top < el.getBoundingClientRect().top) box.scrollIntoView({ block: 'start' });
  };
  const nap = (load) => {
    const x = napoletana($('#sN').value), c = x.chords.map((s) => T.chord(s));
    $('#sNi').innerHTML = `<b>${x.chords.map((s) => s.replace(/b/g, '♭').replace(/#/g, '♯')).join(' → ')}</b> <span class="mut">(${c.map((y) => y.it).join(' → ')})</span><br>Note della napoletana, dal basso: ${x.notes.map(T.it).join(' – ')}.`;
    if (load) env.dock.load(x.demo);
  };
  $('#sN').onchange = () => nap(true);
  $('#sNb').onclick = () => nap(true);
  nap(false);
  paint(false);
  return { leave() { el.onclick = null; } };
}

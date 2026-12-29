// Pagine-laboratorio: Atlante, Improvvisa, Componi, più il circolo delle quinte.
// Ogni pagina riceve (el, env) e restituisce { input(midi), leave() }.
import * as T from './theory.js';
import * as audio from './audio.js';
import { STYLES, PROGS, NEXT, FUNZ, leftHand, scaleFor, spell, analyze, propose, musicXML } from './arrangia.js';
import { voice } from './palestra.js';
import { TAGS } from './dock.js';

const opt = (list, sel) => list.map(([v, n]) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>${n}</option>`).join('');
const field = (label, id, options) => `<label class="fld"><span>${label}</span><select id="${id}">${options}</select></label>`;
const keyOpts = (mode, sel) => opt(T.KEYS[mode].map((k) => [k, T.keyName(k, mode)]), sel);
const chName = (key, mode, rn) => T.chord(T.degree(key, mode, rn)).it;

// ---------------- circolo delle quinte ----------------
export function circle(el, env) {
  const M = T.KEYS.magg, m = T.KEYS.min, P = (r, i) => { const a = (i * 30 - 90) * Math.PI / 180; return [130 + r * Math.cos(a), 130 + r * Math.sin(a)]; };
  const node = (k, i, mode, r, rad) => {
    const [x, y] = P(r, i), n = T.armature(k, mode);
    return `<g class="cq ${mode}" data-k="${k}" data-m="${mode}" tabindex="0" role="button" aria-label="${T.keyName(k, mode)}"><circle cx="${x}" cy="${y}" r="${rad}"/><text x="${x}" y="${y + (mode === 'magg' ? 1 : 4)}">${T.it(k)}${mode === 'min' ? 'm' : ''}</text>${mode === 'magg' ? `<text class="nn" x="${x}" y="${y + 13}">${n === 0 ? '0' : Math.abs(n) + (n > 0 ? '♯' : '♭')}</text>` : ''}</g>`;
  };
  const box = document.createElement('div');
  box.className = 'circle';
  box.innerHTML = `<svg viewBox="0 0 260 260" role="group" aria-label="Circolo delle quinte"><circle class="ring" cx="130" cy="130" r="104"/><circle class="ring" cx="130" cy="130" r="64"/>${M.map((k, i) => node(k, i, 'magg', 104, 21)).join('')}${m.map((k, i) => node(k, i, 'min', 64, 15)).join('')}</svg><p class="mut">Tocca una tonalità: ne senti l’accordo e ne vedi la scala. Fuori le maggiori, dentro le relative minori.</p>`;
  box.querySelectorAll('.cq').forEach((g) => {
    const f = () => {
      audio.initAudio();
      const { k, m: mode } = g.dataset;
      box.querySelector('.cq.on')?.classList.remove('on');
      g.classList.add('on');
      audio.playAll(voice(T.degree(k, mode, mode === 'magg' ? 'I' : 'i'), 55), 1.4, 0.6);
      env.dock.unload();
      env.piano.setRange(58, 86);
      let p = T.atOrAbove(k, 60) - 1;
      env.piano.setMarks([...T.scale(k, mode), k].map((n, i) => { p = T.atOrAbove(n, p + 1); return { midi: p, kind: [0, 2, 4, 7].includes(i) ? 'ch' : 'sc', text: T.it(n) }; }));
    };
    g.onclick = f;
    g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  });
  el.appendChild(box);
}

// ---------------- Atlante ----------------
export function atlante(el, env) {
  const S = env.store.atl ||= { what: 'magg', key: 'C', octs: 1 };
  const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const isScale = () => !!T.SCALES[S.what];
  const keys = () => (!isScale() ? ROOTS : ['magg', 'penM', 'mix'].includes(S.what) ? T.KEYS.magg : T.KEYS.min);
  const draw = () => {
    if (!keys().includes(S.key)) S.key = keys().find((k) => T.note(k).pc === T.note(S.key).pc) || 'C';
    el.innerHTML = `<h1>Atlante</h1><p class="lead">Ogni scala e ogni accordo, con le dita giuste, da ascoltare e suonare.</p>
      <div class="flds">${field('Che cosa', 'aW', `<optgroup label="Scale">${opt(Object.entries(T.SCALES).map(([k, v]) => [k, `Scala ${v.n}`]), S.what)}</optgroup><optgroup label="Accordi">${opt(Object.entries(T.QUAL).map(([k, v]) => [`a:${k}`, `Accordo ${v.n}`]), S.what)}</optgroup>`)}
      ${field('Nota di partenza', 'aK', opt(keys().map((k) => [k, T.it(k)]), S.key))}
      ${isScale() ? field('Ottave', 'aO', opt([[1, 'una'], [2, 'due']], S.octs)) : ''}</div><div id="aInfo"></div>`;
    el.querySelector('#aW').onchange = (e) => { S.what = e.target.value; draw(); };
    el.querySelector('#aK').onchange = (e) => { S.key = e.target.value; draw(); };
    if (isScale()) el.querySelector('#aO').onchange = (e) => { S.octs = +e.target.value; draw(); };
    env.save();
    const info = el.querySelector('#aInfo');
    env.piano.setMarks([]);
    if (isScale()) {
      const sc = T.SCALES[S.what], names = T.scale(S.key, S.what), seven = names.length === 7;
      const o = { octs: S.octs, dur: 0.5 }, big = T.note(S.key).pc >= 7;
      env.dock.load({ title: `${T.it(S.key)} ${sc.n}`, bpm: 72, r: T.scaleSeq(S.key, S.what, 'R', { ...o, from: big ? 55 : 60 }), l: seven ? T.scaleSeq(S.key, S.what, 'L', { ...o, from: big ? 43 : 48 }) : '' });
      const mode = S.what === 'magg' ? 'magg' : S.what === 'min' || S.what === 'arm' ? 'min' : null;
      info.innerHTML = `<p><b>${names.map(T.it).join(' – ')}</b><br><span class="mut">Ricetta: ${sc.f}${seven ? '' : ' · dita proposte dall’app'}</span></p>${mode ? `<h3>Gli accordi di ${T.keyName(S.key, mode)}</h3><div class="chips">${T.DIATONIC[mode].map((g) => `<button class="chip" data-g="${g}"><small>${g}</small>${chName(S.key, mode, g)}</button>`).join('')}</div>` : ''}`;
      info.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { audio.initAudio(); show(T.degree(S.key, mode, b.dataset.g)); }));
    } else {
      const c = T.chord(S.key + S.what.slice(2)), n = c.names.length;
      const inv = (h, from) => c.names.map((_, i) => {
        const ns = [...c.names.slice(i), ...c.names.slice(0, i)];
        let m = T.atOrAbove(c.root, from) - 1;
        if (i) for (let k = 0; k < i; k++) m = T.atOrAbove(c.names[k], m + 1);
        return `${ns.map((x) => { m = T.atOrAbove(x, m + 1); return T.at(x, m); }).join('+')}/2`;
      }).join(' ');
      env.dock.load({ title: `${c.it}: stato fondamentale e rivolti`, bpm: 60, r: inv('R', 57), l: inv('L', 40), ch: c.names.map((x, i) => `${c.root}${c.q}${i ? `/${x}` : ''}=${['fond.', '1°riv.', '2°riv.', '3°riv.'][i]}@2`).join(' ') });
      info.innerHTML = `<p><b>${c.names.map((x, i) => `${T.it(x)} <span class="mut">${c.labels[i]}</span>`).join(' &nbsp; ')}</b><br><span class="mut">Sigla ${c.sym} · ${c.qn} · ${n} note, ${n - 1} rivolti</span></p>`;
    }
  };
  const show = (sym) => {
    const c = T.chord(sym), ms = voice(sym, 60);
    env.dock.stop();
    env.piano.clear(); env.piano.resetHands();
    env.piano.setMarks(ms.map((m, i) => ({ midi: m, kind: 'ch', text: T.it(c.names[i]) })));
    audio.playAll(ms, 1.4, 0.6);
  };
  draw();
  return { leave() {} };
}

// ---------------- Improvvisa ----------------
const HINTS = { ch: 'Solo note dell’accordo', pen: 'Pentatonica', sc: 'Tutta la scala', blues: 'Scala blues', no: 'Nessun aiuto' };
export function improvvisa(el, env, preset) {
  const S = env.store.imp ||= { key: 'C', mode: 'magg', prog: 0, style: 'quinta', bpm: 72, hint: 'ch', both: 0 };
  if (preset) Object.assign(S, { both: 0 }, preset);
  let cur = null, pending = null, cnt = { ch: 0, ok: 0, sos: 0 }, ex = '';
  const degs = () => PROGS[S.mode][S.prog][1].split(' ');
  const draw = () => {
    if (!PROGS[S.mode][S.prog]) S.prog = 0;
    if (!T.KEYS[S.mode].includes(S.key)) S.key = S.mode === 'magg' ? 'C' : 'A';
    el.innerHTML = `<h1>Improvvisa</h1><p class="lead">L’app gira gli accordi, tu inventi con la destra dal Do centrale in su. Sui tasti vedi <b class="ch">l’accordo del momento</b> e le altre note possibili.</p>
      <div class="flds">${field('Modo', 'iM', opt([['magg', 'Maggiore'], ['min', 'Minore']], S.mode))}${field('Tonalità', 'iK', keyOpts(S.mode, S.key))}
      ${field('Giro di accordi', 'iP', opt(PROGS[S.mode].map((p, i) => [i, p[0]]), S.prog))}${field('Mano sinistra', 'iS', opt(Object.entries(STYLES), S.style))}
      ${field('Aiuto sui tasti', 'iH', opt(Object.entries(HINTS), S.hint))}
      <label class="fld"><span>Battiti al minuto</span><input type="number" id="iB" min="40" max="160" step="2" value="${S.bpm}"></label>
      <label class="chk"><input type="checkbox" id="iL"${S.both ? '' : ' checked'}> L’app suona la sinistra</label></div>
      <div class="acts"><button class="btn pri" id="iGo">▶ Avvia il giro</button><button class="btn" id="iEx">Fammi un esempio</button></div>
      <p class="live" id="iMsg" role="status">Avvia il giro, ascolta una volta, poi entra con una nota sola.</p>
      <p class="mut" id="iCnt"></p>`;
    const on = (id, k, num) => { el.querySelector(id).onchange = (e) => { S[k] = num ? Math.max(40, Math.min(160, +e.target.value || 72)) : e.target.value; if (k === 'prog') S.prog = +S.prog; env.save(); ex = ''; draw(); }; };
    on('#iM', 'mode'); on('#iK', 'key'); on('#iP', 'prog'); on('#iS', 'style'); on('#iH', 'hint'); on('#iB', 'bpm', 1);
    el.querySelector('#iL').onchange = (e) => { S.both = e.target.checked ? 0 : 1; env.save(); ex = ''; draw(); };
    el.querySelector('#iGo').onclick = () => { audio.initAudio(); if (env.dock.mode === 'listen') env.dock.stop(); else { if (ex) { ex = ''; load(); } env.dock.listen(); } };
    el.querySelector('#iEx').onclick = () => {
      audio.initAudio();
      const d = degs(), mel = propose(d, S.key, S.mode), tg = analyze(mel, d, S.key, S.mode);
      ex = mel.map((x, i) => `${x.n}/${x.d}${tg[i].tag ? `~${tg[i].tag}` : ''}`).join(' ');
      load(); env.dock.listen();
      msg('Esempio inventato ora dall’app: note vicine, reali sui battiti forti. Rubagli un’idea e poi riavvia il giro da solo.');
    };
    env.save();
    load();
  };
  const msg = (h) => { const m = el.querySelector('#iMsg'); if (m) m.innerHTML = h; };
  const load = () => {
    const d = degs(), syms = d.map((g) => T.degree(S.key, S.mode, g));
    env.dock.load({ title: `${T.keyName(S.key, S.mode)} · ${PROGS[S.mode][S.prog][0]}`, bpm: S.bpm, r: ex, l: leftHand(syms, S.style), ch: syms.map((s, i) => `${s}=${d[i]}`).join(' '), loop: 1, muteL: S.both, range: [36, 84] });
    chord(0);
  };
  const chord = (i) => {
    const g = degs()[i], c = T.chord(T.degree(S.key, S.mode, g));
    cur = { c, g };
    const extra = { ch: [], no: [], pen: T.scale(S.key, S.mode === 'magg' ? 'penM' : 'penm'), sc: scaleFor(S.key, S.mode, g), blues: T.scale(S.key, 'blues') }[S.hint];
    const marks = [];
    if (S.hint !== 'no') for (let m = 60; m <= 84; m++) {
      const pc = T.mod(m, 12), k = c.pcs.indexOf(pc);
      if (k >= 0) marks.push({ midi: m, kind: 'ch', text: c.labels[k] });
      else { const n = extra.find((x) => T.note(x).pc === pc); if (n) marks.push({ midi: m, kind: 'sc', text: '' }); }
    }
    env.piano.setMarks(marks);
  };
  env.dock.onEvent = (i, e) => { if (e.chord) chord(Math.round(e.t / 4) % degs().length); };
  env.dock.onState = (m) => { const b = el.querySelector('#iGo'); if (b) b.textContent = m === 'listen' ? '■ Ferma' : '▶ Avvia il giro'; };
  draw();
  return {
    input(midi) {
      if (midi < 60 || env.dock.mode !== 'listen') return false;
      const name = T.it(spell(midi, S.key, S.mode, cur.g).replace(/-?\d$/, '')), real = cur.c.pcs.includes(T.mod(midi, 12));
      if (real) {
        cnt.ch++;
        if (pending) {
          const d = Math.abs(midi - pending.m);
          if (d <= 2 && d) { cnt.ok++; msg(`<b class="good">${pending.name} → ${name}</b>: nota estranea risolta di grado. Suona intenzionale.`); }
          else if (d) { cnt.sos++; msg(`<b>${pending.name}</b> è rimasto in sospeso: la prossima volta fallo scivolare sul tasto vicino che è nell’accordo.`); }
          pending = null;
        } else msg(`<b class="ch">${name}</b>: ${{ 1: 'fondamentale', 3: 'terza, la nota che dà colore', '♭3': 'terza minore, la nota che dà colore', 5: 'quinta' }[cur.c.labels[cur.c.pcs.indexOf(T.mod(midi, 12))]] || 'settima'} di ${cur.c.it}.`);
      } else {
        pending = { m: midi, name };
        msg(`<b class="np">${name}</b> non è in ${cur.c.it}: ora muoviti di grado verso una nota verde.`);
      }
      el.querySelector('#iCnt').textContent = `Note reali ${cnt.ch} · estranee risolte ${cnt.ok} · in sospeso ${cnt.sos}`;
      return false;
    },
    leave() { env.dock.onEvent = env.dock.onState = null; env.piano.setMarks([]); },
  };
}

// ---------------- Componi ----------------
export function componi(el, env) {
  const P = env.store.pieces ||= [];
  const fresh = () => ({ title: 'Pezzo senza titolo', key: 'C', mode: 'magg', degs: ['I', 'IV', 'V', 'I'], style: 'quinta', bpm: 80, mel: [] });
  let S = env.store.draft ||= fresh();
  let bar = S.degs.length - 1, dur = 1, write = true;
  const used = () => S.mel.reduce((a, x) => a + x.d, 0);
  const cap = () => S.degs.length * 4;
  const load = () => {
    const syms = S.degs.map((g) => T.degree(S.key, S.mode, g));
    const tg = analyze(S.mel, S.degs, S.key, S.mode);
    const r = S.mel.map((x, i) => `${x.n}/${x.d}${tg[i].tag ? `~${tg[i].tag}` : ''}`);
    if (S.mel.length && cap() - used() > 0.01) r.push(`-/${cap() - used()}`);
    S.l = leftHand(syms, S.style);
    env.dock.load({ title: S.title, bpm: S.bpm, r: r.join(' '), l: S.l, ch: syms.map((s, i) => `${s}=${S.degs[i]}`).join(' '), range: [36, 84] });
    return tg;
  };
  const report = (tg) => {
    const n = S.mel.filter((x) => x.n !== '-').length;
    if (!n) return 'Suona sulla tastiera: ogni nota si aggiunge alla melodia con la durata scelta.';
    const c = {};
    S.mel.forEach((x, i) => { if (x.n !== '-') c[tg[i].tag || 'reali'] = (c[tg[i].tag || 'reali'] || 0) + 1; });
    const warn = tg.map((x, i) => ({ ...x, n: S.mel[i].n })).filter((x, i) => (x.tag === 'q' || x.tag === 's') && (i < S.mel.length - 1 || Math.abs(used() - cap()) < 0.01));
    const leaps = S.mel.filter((x, i) => i && x.n !== '-' && S.mel[i - 1].n !== '-' && Math.abs(T.note(x.n).midi - T.note(S.mel[i - 1].n).midi) > 9).length;
    const tips = [];
    if (warn.length) tips.push(`Battuta ${[...new Set(warn.map((w) => w.bar + 1))].join(', ')}: ${warn.map((w) => T.it(w.n.replace(/-?\d$/, ''))).join(', ')} non si risolve di grado. Muovila al tasto vicino, oppure cambia accordo.`);
    if (leaps) tips.push(`Ci sono ${leaps} salti oltre la sesta: dopo un salto grande torna indietro di grado.`);
    if (Math.abs(used() - cap()) < 0.01) {
      const last = S.mel[S.mel.length - 1];
      if (last.n !== '-' && T.note(last.n).pc !== T.note(S.key).pc) tips.push('L’ultima nota non è la tonica: il finale resta aperto. Se vuoi chiudere, termina sulla tonica.');
      else tips.push('La melodia è completa e finisce a casa.');
    } else tips.push(`Mancano ${String(cap() - used()).replace('.', ',')} battiti alla fine.`);
    return `${Object.entries(c).map(([k, v]) => `${k === 'reali' ? 'note reali' : TAGS[k]}: <b>${v}</b>`).join(' · ')}<br>${tips.join('<br>')}`;
  };
  const draw = () => {
    bar = Math.min(bar, S.degs.length - 1);
    const g = S.degs[bar], pal = [...T.DIATONIC[S.mode], ...(S.mode === 'magg' ? ['V7', 'V7/V', 'V7/vi', 'iv'] : ['V7'])];
    const pb = bar ? S.degs[bar - 1] : null, sug = pb ? NEXT[S.mode][pb] || [] : [S.mode === 'magg' ? 'I' : 'i'];
    const tg = load();
    el.innerHTML = `<div class="row"><h1>Componi</h1><input id="cT" class="title" value="" aria-label="Titolo" maxlength="60">
        <span class="grow"></span><button class="btn" id="cSave">Salva</button><button class="btn" id="cNew">Nuovo</button><button class="btn" id="cXml">Esporta MusicXML</button></div>
      <div class="flds">${field('Modo', 'cM', opt([['magg', 'Maggiore'], ['min', 'Minore']], S.mode))}${field('Tonalità', 'cK', keyOpts(S.mode, S.key))}${field('Mano sinistra', 'cS', opt(Object.entries(STYLES), S.style))}
        <label class="fld"><span>Battiti al minuto</span><input type="number" id="cB" min="40" max="160" step="2" value="${S.bpm}"></label></div>
      <h3>1. Gli accordi, uno per battuta</h3>
      <div class="bars">${S.degs.map((d, i) => `<button class="chip${i === bar ? ' on' : ''}" data-b="${i}"><small>${i + 1} · ${d}</small>${chName(S.key, S.mode, d)}</button>`).join('')}<button class="chip add" id="cAdd" ${S.degs.length >= 16 ? 'disabled' : ''} aria-label="Aggiungi una battuta">+</button>${S.degs.length > 2 ? '<button class="chip add" id="cDel" aria-label="Togli l’ultima battuta">−</button>' : ''}</div>
      <p class="mut">Battuta ${bar + 1}${pb ? `: dopo ${chName(S.key, S.mode, pb)} scorrono bene gli accordi evidenziati` : ': si comincia di solito da casa'}.</p>
      <div class="chips">${pal.map((x) => `<button class="chip${x === g ? ' on' : ''}${sug.includes(x) ? ' sug' : ''}" data-g="${x}"><small>${x} · ${FUNZ[S.mode][x]}</small>${chName(S.key, S.mode, x)}</button>`).join('')}</div>
      <h3>2. La melodia</h3>
      <div class="acts"><button class="btn${write ? ' pri' : ''}" id="cW" aria-pressed="${write}">${write ? 'Scrittura attiva' : 'Scrittura spenta'}</button>
        <span class="seg">${[0.5, 1, 1.5, 2, 3, 4].map((d) => `<button data-d="${d}" class="${d === dur ? 'on' : ''}">${{ 0.5: '½', 1: '1', 1.5: '1½', 2: '2', 3: '3', 4: '4' }[d]}</button>`).join('')}</span><span class="mut">battiti</span>
        <button class="btn" id="cP">Pausa</button><button class="btn" id="cU">Cancella ultima</button><button class="btn" id="cE">Svuota</button><button class="btn" id="cG">Proponi una melodia</button></div>
      <p class="live" id="cR">${report(tg)}</p>
      ${P.length ? `<h3>I tuoi pezzi</h3><div class="chips">${P.map((x, i) => `<span class="piece"><button class="chip" data-p="${i}"></button><button class="lnk" data-x="${i}">elimina</button></span>`).join('')}</div>` : ''}`;
    const q = (s) => el.querySelector(s);
    q('#cT').value = S.title;
    el.querySelectorAll('[data-p]').forEach((b) => { b.textContent = P[b.dataset.p].title; b.onclick = () => { S = env.store.draft = structuredClone(P[b.dataset.p]); bar = 0; upd(); }; });
    el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => { if (confirm(`Eliminare «${P[b.dataset.x].title}»?`)) { P.splice(b.dataset.x, 1); upd(); } }));
    q('#cT').onchange = (e) => { S.title = e.target.value.trim() || 'Pezzo senza titolo'; upd(); };
    q('#cM').onchange = (e) => { S.mode = e.target.value; S.key = S.mode === 'magg' ? 'C' : 'A'; S.degs = S.mode === 'magg' ? ['I', 'IV', 'V', 'I'] : ['i', 'iv', 'V', 'i']; S.mel = []; bar = 0; upd(); };
    q('#cK').onchange = (e) => {
      const d = T.mod(T.note(e.target.value).pc - T.note(S.key).pc + 6, 12) - 6; // la melodia si traspone con la tonalità
      S.key = e.target.value;
      let t = 0;
      S.mel = S.mel.map((x) => { const b = Math.min(S.degs.length - 1, Math.floor(t / 4)); t += x.d; return x.n === '-' ? x : { n: spell(T.note(x.n).midi + d, S.key, S.mode, S.degs[b]), d: x.d }; });
      upd();
    };
    q('#cS').onchange = (e) => { S.style = e.target.value; upd(); };
    q('#cB').onchange = (e) => { S.bpm = Math.max(40, Math.min(160, +e.target.value || 80)); upd(); };
    el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { bar = +b.dataset.b; upd(); hear(); }));
    el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { S.degs[bar] = b.dataset.g; upd(); hear(); }));
    q('#cAdd').onclick = () => { const l = S.degs[S.degs.length - 1]; S.degs.push(NEXT[S.mode][l][0]); bar = S.degs.length - 1; upd(); hear(); };
    if (q('#cDel')) q('#cDel').onclick = () => { S.degs.pop(); while (used() > cap() + 0.01) S.mel.pop(); upd(); };
    q('#cW').onclick = () => { write = !write; draw(); };
    el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { dur = +b.dataset.d; draw(); }));
    q('#cP').onclick = () => add('-');
    q('#cU').onclick = () => { S.mel.pop(); upd(); };
    q('#cE').onclick = () => { S.mel = []; upd(); };
    q('#cG').onclick = () => { audio.initAudio(); if (S.mel.length && !S.gen && !confirm('Sostituire la melodia che hai scritto?')) return; S.mel = propose(S.degs, S.key, S.mode); S.gen = 1; upd(); env.dock.listen(); };
    q('#cSave').onclick = () => { const i = P.findIndex((x) => x.title === S.title); if (i >= 0) P[i] = structuredClone(S); else P.push(structuredClone(S)); upd(); env.toast(`Salvato: ${S.title}`); };
    q('#cNew').onclick = () => { S = env.store.draft = fresh(); bar = 0; upd(); };
    q('#cXml').onclick = () => {
      const m = S.mel.map((x) => `${x.n}/${x.d}`);
      if (cap() - used() > 0.01) m.push(`-/${cap() - used()}`);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([musicXML({ ...S, r: m.join(' ') })], { type: 'application/vnd.recordare.musicxml+xml' }));
      a.download = `${S.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'pezzo'}.musicxml`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
  };
  const hear = () => { audio.initAudio(); audio.playAll(voice(T.degree(S.key, S.mode, S.degs[bar]), 52), 1.1, 0.5); };
  const upd = () => { env.save(); const y = el.scrollTop; draw(); el.scrollTop = y; };
  const add = (n) => {
    const left = cap() - used();
    if (left < 0.01) { env.toast('La melodia riempie già tutte le battute: aggiungi una battuta o cancella.'); return; }
    S.gen = 0;
    S.mel.push({ n, d: Math.min(dur, left) });
    upd();
    env.dock.scrollTo(used());
  };
  draw();
  return {
    input(midi) {
      if (!write || env.dock.mode !== 'idle') return false;
      const b = Math.min(S.degs.length - 1, Math.floor(used() / 4 + 1e-6));
      add(spell(midi, S.key, S.mode, S.degs[b]));
      return true;
    },
    leave() {},
  };
}

// ---------------- Glossario ----------------
const G = `Accordo|Tre o più note suonate insieme, costruite di solito per terze sovrapposte.
Acciaccatura|Notina rapidissima prima della nota principale, che non le toglie quasi tempo.
Alterazione|Diesis, bemolle o bequadro: alza, abbassa o riporta al naturale una nota.
Anticipazione|Nota dell’accordo successivo suonata un attimo prima che l’accordo arrivi.
Appoggiatura|Nota estranea sul tempo forte che si risolve di grado sulla nota reale.
Armatura di chiave|I diesis o i bemolli scritti all’inizio del rigo, validi per tutto il brano.
Arpeggio|Le note di un accordo suonate una dopo l’altra.
Basso albertino|Accompagnamento spezzato: grave, acuto, medio, acuto.
Battuta|Gruppo di battiti con il primo accentato.
Blue note|Terza, quinta o settima abbassata, tipica del blues.
Cadenza|Formula di accordi che chiude o sospende una frase: autentica V–I, plagale IV–I, sospesa …–V, d’inganno V–vi.
Circolo delle quinte|Le dodici tonalità ordinate per quinte: vicine = poche note di differenza.
Condotta delle voci|L’arte di muovere ogni nota di un accordo verso la più vicina del successivo.
Cromatico|Che si muove per semitoni, usando note fuori dalla scala.
Diteggiatura|La scelta delle dita, da 1 (pollice) a 5 (mignolo).
Dominante|Il V grado e la sua funzione: tensione verso la tonica.
Dominante secondaria|La dominante di un accordo diverso dalla tonica, per esempio V7/V.
Grado|La posizione di una nota nella scala, da 1 a 7. I numeri romani indicano gli accordi.
Gruppetto|Abbellimento che gira attorno alla nota: sopra, nota, sotto, nota.
Intervallo|La distanza fra due note.
Intervallo maggiore o minore|Le due misure normali di seconde, terze, seste e settime: maggiore è la più grande, minore ha un semitono in meno.
Rivolto di un intervallo|Lo stesso intervallo con la nota grave portata un’ottava sopra: terza ↔ sesta, quarta ↔ quinta. Maggiore ↔ minore, giusto ↔ giusto.
Intervallo giusto|Quarta (5 semitoni), quinta (7) e ottava (12): hanno una sola misura di base e un suono molto stabile. Allargate di un semitono sono aumentate, strette sono diminuite.
Legato|Note unite senza silenzio in mezzo.
Modulazione|Passaggio da una tonalità a un’altra dentro il brano.
Mordente|Alternanza rapidissima: nota, vicina, nota.
Motivo|La più piccola idea riconoscibile di un brano.
Nona|La seconda un’ottava sopra. Un 9 nella sigla comprende anche la settima; add9 no.
Nota di passaggio|Nota estranea che collega di grado due note reali diverse, nella stessa direzione.
Nota di volta|Nota estranea che si allontana di grado da una nota reale e ci ritorna.
Nota estranea|Nota della melodia che non appartiene all’accordo del momento.
Nota reale|Nota della melodia che appartiene all’accordo.
Pedale|1. La leva che lascia risuonare le corde. 2. Una nota tenuta al basso mentre gli accordi cambiano.
Pentatonica|Scala di cinque note, senza semitoni.
Periodo|Frase di domanda più frase di risposta, spesso quattro battute più quattro.
Progressione|Una serie di accordi; oppure un motivo ripetuto più in alto o più in basso.
Relativa|La tonalità minore (o maggiore) che usa le stesse note.
Ritardo|Nota dell’accordo precedente trattenuta, che si risolve scendendo.
Rivolto|Accordo con al basso una nota diversa dalla fondamentale.
Scavalco|Il 3 o il 4 che passa sopra il pollice.
Semitono|La distanza più piccola: dal tasto a quello subito vicino.
Sensibile|Il 7° grado a un semitono dalla tonica: vuole salire.
Settima|Quarta nota aggiunta a una triade; oppure l’intervallo di sette gradi.
Sfuggita|Nota estranea presa di grado e lasciata di salto.
Sesta napoletana|Accordo maggiore sul secondo grado abbassato, in primo rivolto, prima della dominante. In La minore: Si♭/Re.
Sigla|Lettera e simboli scritti sopra il rigo che indicano l’accordo, per esempio Dm7.
Sincope|Nota che comincia sul debole e si prolunga sul forte.
Sospeso (sus)|Accordo in cui la quarta o la seconda prende il posto della terza.
Sostituzione|Cambio di dito su un tasto tenuto premuto.
Sottodominante|Il IV grado e la sua funzione: allontanarsi da casa.
Tonica|Il I grado: la casa, il punto di riposo.
Triade|Accordo di tre note: fondamentale, terza, quinta.
Trillo|Alternanza veloce e continua fra una nota e la superiore.
Tritono|Intervallo di tre toni (6 semitoni), instabile: il motore della settima di dominante.
Voci guida|Terza e settima di un accordo: bastano loro a farne sentire il tipo.`.split('\n').map((l) => l.split('|'));
export function glossario(el) {
  el.innerHTML = '<h1>Glossario</h1><p>Per leggere Dm7, sus4, 7♭9 e le altre sigle apri <a href="#/sigle">Sigle degli accordi</a>.</p><input id="gQ" class="search" type="search" placeholder="Cerca una parola" aria-label="Cerca nel glossario"><dl id="gL"></dl>';
  const draw = (q) => { el.querySelector('#gL').innerHTML = G.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(q)).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('') || '<dd>Nessuna voce trovata.</dd>'; };
  el.querySelector('#gQ').oninput = (e) => draw(e.target.value.trim().toLowerCase());
  draw('');
  return { leave() {} };
}
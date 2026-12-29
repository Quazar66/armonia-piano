import P1 from './corso1.js';
import P2 from './corso2.js';
import P3 from './corso3.js';
import TEC from './tecnica.js';
import * as T from './theory.js';
import * as audio from './audio.js';
import { Dock } from './dock.js';
import { GEN, GYM, Quiz } from './palestra.js';
import { makePiano } from './piano.js';
import { MidiInput, MicInput } from './input.js';
import { sigle } from './sigle.js';
import { schemi } from './schemi.js';
import './schemi2.js';
import { atlante, improvvisa, componi, glossario, circle } from './lab.js';

const $ = (s) => document.querySelector(s);
const ARM = [...P1, ...P2, ...P3];
const TRACKS = { armonia: ARM, tecnica: TEC };
const LESSONS = {};
for (const [track, parts] of Object.entries(TRACKS)) {
  const flat = parts.flatMap((p) => p.lessons.map((l) => ({ ...l, part: p, track })));
  flat.forEach((l, i) => { l.n = i + 1; l.next = flat[i + 1]?.id; LESSONS[l.id] = l; });
}
// a fine lezione di armonia, che cosa studiare in parallelo nella tecnica
const PAIR = { mano: 'postura', ritmo: 'cinquedita', maggiore: 'pollice', minore: 'ditescale', quinte: 'cromatica', triadi: 'arpeggi', rivolti: 'accorditecnica', duemani: 'tocco', progressioni: 'pedale', passaggio: 'collegare', volta: 'abbellimenti', cromatico: 'transizioni', formule: 'metodo' };

// lezioni in cui il movimento conta più delle note: si aprono nella vista Movimento
const MOV = new Set(['pollice', 'ditescale', 'cromatica', 'arpeggi', 'abbellimenti', 'transizioni', 'passaggio', 'volta']);

// ---------------- dati salvati ----------------
const KEY = 'armonia-piano-1';
let store;
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
store.done ||= {}; store.best ||= {}; store.set ||= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* memoria non disponibile */ } };
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); };

let piano, dock, quiz, page = null;
const env = { store, save, toast, go: (h) => { location.hash = h; } };
const main = $('#page');

// ---------------- pagine ----------------
function home(track) {
  const parts = TRACKS[track], all = parts.flatMap((p) => p.lessons), done = all.filter((l) => store.done[l.id]?.ok).length;
  const next = all.find((l) => !store.done[l.id]?.ok);
  const arm = track === 'armonia';
  main.innerHTML = `<div class="hero"><div><h1>${arm ? 'Dall’alfabeto dei tasti al tuo primo pezzo' : 'Tecnica pianistica'}</h1>
      <p class="lead">${arm ? 'Lezioni brevi, una dopo l’altra: leggi, ascolta, suona. Ogni regola si prova subito sulla tastiera.' : 'Mano, diteggiatura, passaggio del pollice, abbellimenti, transizioni. Da affiancare al percorso di armonia, pochi minuti per volta.'}</p></div>
      ${next ? `<a class="btn pri big" href="#/l/${next.id}/${store.done[next.id]?.at || 0}">${done || store.done[next.id] ? 'Continua' : 'Comincia'}: ${next.t}</a>` : '<b class="good">Percorso completato. Ora: improvvisa e componi.</b>'}</div>
    <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${done}" aria-label="Lezioni completate"><i style="width:${(100 * done) / all.length}%"></i></div><p class="mut">${done} lezioni su ${all.length}</p>
    <div class="parts">${parts.map((p) => `<section><h2>${p.t}</h2><p class="mut">${p.d}</p><ol>${p.lessons.map((l) => {
    const s = store.done[l.id], L = LESSONS[l.id];
    return `<li><a href="#/l/${l.id}/${s && !s.ok ? s.at : 0}" class="${s?.ok ? 'ok' : s ? 'mid' : ''}"><span class="no">${s?.ok ? '✓' : L.n}</span><span>${l.t}</span><small>${s && !s.ok ? `passo ${s.at + 1} di ${l.steps.length}` : `${l.steps.length} passi`}</small></a></li>`;
  }).join('')}</ol></section>`).join('')}</div>`;
  piano.setRange(48, 84);
  return { leave() {} };
}

function lesson(id, i) {
  const L = LESSONS[id];
  if (!L) { env.go('#/'); return null; }
  i = Math.max(0, Math.min(L.steps.length - 1, i | 0));
  const s = L.steps[i], last = i === L.steps.length - 1, rec = store.done[id] ||= { at: 0 };
  rec.at = i;
  if (last) rec.ok = 1;
  save();
  const pair = last && PAIR[id] && !store.done[PAIR[id]]?.ok ? LESSONS[PAIR[id]] : null;
  main.innerHTML = `<div class="lesson"><nav class="steps" aria-label="Passi della lezione"><a class="back" href="${L.track === 'armonia' ? '#/' : '#/tecnica'}">‹ ${L.part.t}</a><b>${L.t}</b>
      <ol>${L.steps.map((x, k) => `<li><a href="#/l/${id}/${k}" ${k === i ? 'aria-current="step"' : ''}>${x.h}</a></li>`).join('')}</ol></nav>
    <article><p class="crumb">${L.t} · passo ${i + 1} di ${L.steps.length}</p><h1>${s.h}</h1>${s.fig ? '<div class="two"><div>' : ''}${s.p ? `<p class="txt">${s.p}</p>` : ''}
      ${s.rule ? `<p class="rule">${s.rule}</p>` : ''}
      <div id="extra"></div>${s.fig ? '</div><div id="figs"></div></div>' : ''}
      ${s.lab ? '<button class="btn pri" id="toLab">Apri il laboratorio</button>' : ''}
      ${pair ? `<p class="pair">Da abbinare in Tecnica: <a href="#/l/${pair.id}/0">${pair.t}</a></p>` : ''}
      <div class="nav">${i ? `<a class="btn" href="#/l/${id}/${i - 1}">Indietro</a>` : '<span></span>'}
      ${last ? (L.next ? `<a class="btn pri" href="#/l/${L.next}/0">Prossima lezione: ${LESSONS[L.next].t}</a>` : `<a class="btn pri" href="${L.track === 'armonia' ? '#/componi' : '#/tecnica'}">Fine del percorso</a>`) : `<a class="btn" href="#/l/${id}/${i + 1}">Avanti</a>`}</div></article></div>`;
  if (s.show) {
    const ms = s.show.split(' ').map((x) => { const [n, t] = x.split('='); return { midi: T.note(n).midi, kind: 'ch', text: t }; });
    piano.setMarks(ms);
    const m = ms.map((x) => x.midi);
    piano.setRange(Math.min(...m) - 5, Math.max(...m) + 5);
  }
  if (s.demo) dock.load({ mov: MOV.has(id), ...s.demo });
  else if (!s.show) piano.setRange(48, 84);
  const x = $('#extra');
  if (s.fig) schemi($('#figs'), env, s.fig, s.demo);
  if (s.circle) circle(x, env);
  if (s.q) quiz.ask(x, { ...s.q }, () => {});
  if (s.gen) series(x, s.gen[0], s.gen[1], s.gen[2]);
  if (s.lab) $('#toLab').onclick = () => { env.preset = s.lab[1]; env.go(`#/${s.lab[0]}`); };
  return { leave() {} };
}

/** n domande generate di fila (n = 0: senza fine) */
function series(el, kind, o, n, onEach) {
  let k = 0, good = 0;
  el.innerHTML = '<p class="cnt"></p><div class="qbox"></div><div class="acts"></div>';
  const [cnt, box, acts] = el.children;
  const ask = () => {
    acts.innerHTML = '';
    cnt.textContent = n ? `Domanda ${k + 1} di ${n}` : '';
    quiz.ask(box, GEN[kind](o), (first) => {
      k++; if (first) good++;
      onEach?.(first);
      if (n && k >= n) {
        cnt.textContent = '';
        acts.innerHTML = `<b class="good">Serie finita: ${good} su ${n} al primo colpo.</b><button class="btn">Altra serie</button>`;
        acts.querySelector('button').onclick = () => { k = good = 0; ask(); };
      } else {
        acts.innerHTML = '<button class="btn pri">Prossima</button>';
        acts.firstChild.onclick = ask;
        if (box.contains(document.activeElement)) acts.firstChild.focus();
      }
    });
  };
  ask();
}

function palestra(sel) {
  piano.setRange(48, 84);
  const cur = sel ? GYM.flatMap((g) => g.it)[+sel] : null;
  if (cur) {
    let streak = 0;
    main.innerHTML = `<div class="narrow"><p class="crumb"><a href="#/palestra">‹ Palestra</a></p><h1>${cur[0]}</h1><p class="mut" id="stk"></p><div id="gx"></div></div>`;
    const paint = () => { $('#stk').textContent = `Di fila: ${streak} · record: ${store.best[cur[0]] || 0}`; };
    paint();
    series($('#gx'), cur[1], cur[2], 0, (first) => { streak = first ? streak + 1 : 0; if (streak > (store.best[cur[0]] || 0)) { store.best[cur[0]] = streak; save(); } paint(); });
    return { leave() {} };
  }
  let i = 0;
  main.innerHTML = `<h1>Palestra</h1><p class="lead">Esercizi senza fine. Rispondi giusto al primo colpo per allungare la serie.</p><div class="parts">${GYM.map((g) => `<section><h2>${g.t}</h2><ol>${g.it.map((x) => `<li><a href="#/palestra/${i++}"><span>${x[0]}</span><small>${store.best[x[0]] ? `record ${store.best[x[0]]}` : ''}</small></a></li>`).join('')}</ol></section>`).join('')}</div>`;
  return { leave() {} };
}

function route() {
  const [, a, b, c] = location.hash.split('/');
  page?.leave?.();
  page = null;
  quiz.clear();
  dock.unload();
  piano.setMarks([]);
  main.scrollTop = 0;
  main.className = '';
  document.body.dataset.page = a || 'home';
  document.querySelectorAll('#nav a').forEach((x) => {
    const h = x.getAttribute('href').slice(2), on = a === 'l' ? LESSONS[b]?.track === (h || 'armonia') : (a || '') === h;
    on ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current');
  });
  const pr = env.preset; env.preset = null;
  page = a === 'l' ? lesson(b, c) : a === 'tecnica' ? home('tecnica') : a === 'palestra' ? palestra(b) : a === 'improvvisa' ? improvvisa(main, env, pr)
    : a === 'componi' ? componi(main, env) : a === 'atlante' ? atlante(main, env) : a === 'sigle' ? sigle(main, env) : a === 'glossario' ? glossario(main) : home('armonia');
}

// ---------------- note in arrivo: tocco, tastiera del PC, MIDI, microfono ----------------
function noteOn(midi, src) {
  audio.initAudio();
  if (src === 'mic' && audio.recentlyPlayed(midi)) return;
  if (src === 'touch' || src === 'key' || (src === 'midi' && store.set.midiSound)) audio.play(midi, 0.9, 0.78);
  if (src === 'midi') piano.press(midi, 'midi', true);
  const used = dock.input(midi, src) || quiz.input(midi) || page?.input?.(midi);
  if (!used && (src === 'mic' || src === 'key')) piano.flash(midi, 'hit');
}
function noteOff(midi, src) { if (src === 'midi') piano.press(midi, 'midi', false); }

const PC = 'awsedftgyhujkolp';
let shift = 60;
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,dialog')) return;
  if (e.code === 'Space' && !e.target.closest('a,button,[role=button]') && dock.seq) { e.preventDefault(); $('#bListen').click(); return; }
  const k = e.key.toLowerCase();
  if (k === 'z') { shift = Math.max(36, shift - 12); toast(`Tastiera del computer da ${T.it('C')}${shift / 12 - 1}`); return; }
  if (k === 'x') { shift = Math.min(84, shift + 12); toast(`Tastiera del computer da ${T.it('C')}${shift / 12 - 1}`); return; }
  const i = PC.indexOf(k);
  if (i >= 0) noteOn(shift + i, 'key');
});

function setStatus(t, cls = '') { const s = $('#inStat'); s.textContent = t; s.className = `pill ${cls}`; }

async function start() {
  piano = await makePiano($('#piano'), (m) => noteOn(m, 'touch'), () => {});
  env.piano = piano;
  env.dock = dock = new Dock(piano);
  quiz = new Quiz(piano);
  dock.anyOct = !!store.set.anyOct;
  audio.onAudioStatus((s) => { $('#bar').title = s === 'piano' ? 'Suono: pianoforte campionato' : 'Suono: sintetizzatore (campioni in caricamento)'; });

  const midi = new MidiInput({
    onNoteOn: noteOn, onNoteOff: noteOff,
    onChange: (ev, name, list) => {
      if (list.length) { setStatus(`Pianoforte: ${list[0]}`, 'on'); if (ev !== 'disconnected') toast(`Pianoforte collegato: ${name}`); }
      else { setStatus('Tocco e tastiera PC'); toast('Pianoforte scollegato'); }
    },
  });
  const mic = new MicInput({ onNoteOn: noteOn, onNoteOff: noteOff });
  $('#bMic').onclick = async () => {
    audio.initAudio();
    if (mic.active) mic.stop();
    else { try { await mic.start(); toast('Microfono attivo: suona una nota alla volta, anche negli accordi.'); } catch (e) { toast('Microfono non disponibile: controlla i permessi del browser.'); } }
    $('#bMic').setAttribute('aria-pressed', mic.active);
  };
  const dl = $('#dlg');
  $('#bSet').onclick = () => {
    $('#sOct').checked = !!store.set.anyOct; $('#sMidi').checked = !!store.set.midiSound; $('#sBig').checked = !!store.set.big;
    dl.showModal();
  };
  const applySet = () => { document.body.classList.toggle('big', !!store.set.big); dock.anyOct = !!store.set.anyOct; };
  dl.addEventListener('change', () => { store.set = { anyOct: $('#sOct').checked, midiSound: $('#sMidi').checked, big: $('#sBig').checked }; save(); applySet(); });
  $('#sReset').onclick = () => { if (confirm('Azzerare i progressi delle lezioni e i record? I tuoi pezzi restano.')) { store.done = {}; store.best = {}; save(); dl.close(); route(); } };
  applySet();

  addEventListener('hashchange', route);
  route();
  if (new URLSearchParams(location.search).has('test')) window.__t = { noteOn, dock, quiz, piano, LESSONS, store }; // per test/prova.html
  document.body.dataset.ready = '1';
  midi.init();
  if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start().catch((e) => { console.error(e); main.textContent = `L’app non è partita: ${e.message}`; });
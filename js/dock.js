// Il "leggio" sotto la lezione: suona gli esempi, fa esercitare, mostra la striscia delle note.
//
// Un brano si scrive così:
//   { title, bpm, m (tempi per battuta), r: 'E4:3/1 D4:2/1~p', l: 'C3+E3+G3/4', ch: 'C=I@4 G7=V7@4', ped }
//   nota:dito  ·  '+' unisce le note di un accordo  ·  /durata in quarti  ·  '-' pausa  ·  ~x tipo di nota
import { note, chord, chordFingers } from './theory.js';
import { assignFingering } from './fingering.js';
import * as audio from './audio.js';
import { track, at as gesturesAt } from './movimento.js';

export const TAGS = {
  p: 'passaggio', c: 'pass. cromatico', v: 'volta', a: 'appoggiatura', r: 'ritardo', n: 'anticipo',
  s: 'sfuggita', k: 'pedale', x: 'abbellim.', b: 'blue note', q: 'da risolvere',
};
const EPS = 0.004;

export function parseVoice(str, hand) {
  let t = 0;
  const out = [];
  for (const tok of (str || '').trim().split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const m = /^(.+?)(?:\/([\d.]+))?(?:~([a-z]))?$/.exec(tok);
    const dur = m[2] ? parseFloat(m[2]) : 1;
    if (!(dur > 0)) throw new Error(`Durata non valida: ${tok}`);
    if (m[3] && !TAGS[m[3]]) throw new Error(`Tipo di nota sconosciuto: ${tok}`);
    const notes = m[1] === '-' ? [] : m[1].split('+').map((x) => {
      const [nm, f] = x.split(':');
      const n = note(nm);
      if (n.midi === null) throw new Error(`Manca l'ottava: ${tok}`);
      return { midi: n.midi, name: nm, it: n.it, finger: f ? +f : null, hand, tag: m[3] || null, t, dur };
    }).sort((a, b) => a.midi - b.midi);
    out.push({ t, dur, notes });
    t += dur;
  }
  fillFingers(out, hand);
  return { evs: out, len: t };
}

function fillFingers(evs, hand) {
  const groups = evs.filter((e) => e.notes.length);
  groups.forEach((e) => {
    if (e.notes.length > 1 && e.notes.every((n) => !n.finger)) {
      const f = chordFingers(e.notes.map((n) => n.midi), hand);
      if (f) e.notes.forEach((n, i) => (n.finger = f[i]));
    }
  });
  if (groups.some((e) => e.notes.some((n) => !n.finger))) {
    const copy = groups.map((e) => e.notes.map((n) => ({ midi: n.midi, dur: n.dur / 4 })));
    assignFingering(copy, hand, groups.map((e) => e.t / 4)); // tempi in semibrevi
    groups.forEach((e, i) => e.notes.forEach((n, j) => { if (!n.finger) n.finger = copy[i][j].finger; }));
  }
}

export function build(demo) {
  const R = parseVoice(demo.r, 'R'), L = parseVoice(demo.l, 'L');
  const chords = [];
  let ct = 0;
  for (const tok of (demo.ch || '').trim().split(/\s+/)) {
    if (!tok) continue;
    const m = /^([^=@]+)(?:=([^@]+))?(?:@([\d.]+))?$/.exec(tok);
    const dur = m[3] ? +m[3] : 4;
    chords.push({ t: ct, dur, c: m[1] === '-' ? null : chord(m[1]), deg: m[2] || '' });
    ct += dur;
  }
  const len = Math.max(R.len, L.len);
  const all = [...R.evs, ...L.evs];
  const times = [];
  [...all.map((e) => e.t), ...chords.map((c) => c.t).filter((t) => t < len - EPS)].sort((a, b) => a - b)
    .forEach((t) => { if (!times.length || t - times[times.length - 1] > EPS) times.push(t); });
  const events = times.map((t, i) => {
    const next = i + 1 < times.length ? times[i + 1] : len;
    const attack = [], held = [];
    all.forEach((e) => e.notes.forEach((n) => {
      if (Math.abs(n.t - t) <= EPS) attack.push({ ...n, held: false });
      else if (n.t < t && n.t + n.dur > t + EPS) held.push({ ...n, held: true });
    }));
    const c = chords.find((k) => Math.abs(k.t - t) <= EPS);
    return { t, dur: next - t, attack, held, chord: c || null };
  });
  const midis = all.flatMap((e) => e.notes.map((n) => n.midi));
  return { events, chords, len, lo: Math.min(...midis), hi: Math.max(...midis), hands: { R: R.evs.some((e) => e.notes.length), L: L.evs.some((e) => e.notes.length) } };
}

const $ = (s) => document.querySelector(s);

export class Dock {
  constructor(piano) {
    this.piano = piano;
    this.mode = 'idle';
    this.speed = 1; this.metro = false; this.loop = false; this.hints = true; this.handsOn = true;
    this.sel = 'both';
    this.i = 0;
    this.timers = new Set();
    this.onDone = null; this.onEvent = null; this.onListenEnd = null;
    $('#bListen').onclick = () => { audio.initAudio(); this.mode === 'listen' ? this.stop() : this.listen(); };
    $('#bPractice').onclick = () => { audio.initAudio(); this.mode === 'practice' ? this.stop() : this.practice(); };
    $('#speed').oninput = (e) => { this.slowed = false; this.speed = e.target.value / 100; $('#speedOut').textContent = `${e.target.value}%`; };
    const tog = (id, k, fn) => {
      const b = $(id);
      const paint = () => b.setAttribute('aria-pressed', this[k]);
      b.onclick = () => { this[k] = !this[k]; paint(); fn?.(); };
      paint();
    };
    tog('#bMetro', 'metro'); tog('#bLoop', 'loop');
    tog('#bHints', 'hints', () => this.show(this.i, true));
    tog('#bHands', 'handsOn', () => this.show(this.i, true));
    this.mov = false; this.track = null; this.t = 0;
    $('#bMov').hidden = !piano.setMotion; // la tastiera 2D di riserva non ha le mani
    $('#bMov').onclick = () => { const t = this.mode === 'idle' ? this.i : 0; this.stop(true); this.setMov(!this.mov); this.show(t, true); };
    $('#mvT').oninput = (e) => this.seek(+e.target.value);
    $('#mvP').onclick = () => this.gesture(-1);
    $('#mvN').onclick = () => this.gesture(1);
    $('#handSel').onchange = (e) => { this.sel = e.target.value; const was = this.mode; this.stop(); if (was === 'practice') this.practice(); else this.show(0, true); };
  }

  load(demo) {
    this.stop(true);
    this.demo = demo;
    this.seq = build(demo);
    this.i = 0;
    const two = this.seq.hands.R && this.seq.hands.L;
    this.sel = 'both';
    $('#handSel').value = 'both';
    $('#handSel').hidden = !two;
    $('#bar').hidden = false;
    $('#demoTitle').textContent = demo.title || '';
    this.setResult('');
    this.renderStrip();
    this.piano.resetHands();
    this.fit();
    this.setMov(!!demo.mov);
    // gli esempi veloci, nella vista Movimento, partono al rallentatore; il cursore resta libero
    const quick = this.mov && Math.min(...this.seq.events.map((e) => e.dur)) * 60 / (demo.bpm || 80) < 0.45;
    if (quick || this.slowed) { this.speed = quick ? 0.5 : 1; this.slowed = quick; $('#speed').value = this.speed * 100; $('#speedOut').textContent = `${this.speed * 100}%`; }
    this.show(0, true);
  }

  /** vista Movimento: mani continue nel tempo, dito protagonista, frecce e moviola */
  setMov(on) {
    on = !!(on && this.seq && this.piano.setMotion);
    this.mov = on;
    this.track = on ? track(this.seq) : null;
    $('#bMov').setAttribute('aria-pressed', on);
    $('#mov').hidden = !on;
    document.body.classList.toggle('mov', on);
    this.piano.setMotion?.(this.track);
    if (this.seq) this.fit();
    cancelAnimationFrame(this.raf);
    if (!on) return;
    $('#mvT').max = this.seq.len;
    $('#mvP').hidden = $('#mvN').hidden = !this.track.gestures.length;
    this.paintMov(0);
  }

  /** frase e cursore della moviola all'istante t */
  paintMov(t) {
    this.t = t;
    if (document.activeElement !== $('#mvT') || this.mode !== 'idle') $('#mvT').value = t;
    const gs = gesturesAt(this.track, t).filter((g) => this.seq.hands[g.h]);
    const two = this.seq.hands.R && this.seq.hands.L;
    const txt = gs.slice(0, 2).map((g) => `${two ? `<span class="${g.h}">${g.h === 'R' ? 'Destra' : 'Sinistra'}</span> ` : ''}${g.text}`).join('<br>')
      || (this.track.gestures.length ? 'Trascina il cursore, oppure salta da un gesto all’altro con le frecce.' : 'La mano resta in posizione: ogni dito ha già il suo tasto.');
    if (txt !== this.movTxt || !$('#mvC').innerHTML) { this.movTxt = txt; $('#mvC').innerHTML = `<span>${txt}</span>`; }
  }

  /** le mani vanno all'istante t, in ms millisecondi */
  glide(t, ms) {
    if (!this.mov) return;
    this.piano.motionTo(t, ms);
    cancelAnimationFrame(this.raf);
    const a = this.t, t0 = performance.now();
    const f = () => {
      if (!this.mov) return;
      const u = ms > 0 ? Math.min(1, (performance.now() - t0) / ms) : 1;
      this.paintMov(a + (t - a) * u);
      if (u < 1) this.raf = requestAnimationFrame(f);
    };
    f();
  }

  /** moviola: ferma tutto e mostra l'istante t; la nota suona quando il cursore la incontra */
  seek(t) {
    if (this.mode !== 'idle') this.stop(true);
    const evs = this.seq.events;
    let i = evs.findLastIndex((e) => e.t <= t + EPS);
    if (i < 0) i = 0;
    if (i !== this.i) { audio.initAudio(); this.sound(evs[i], evs[i].attack); }
    this.i = i;
    this.show(i, true, t);
  }

  /** gesto precedente o successivo, al rallentatore */
  gesture(d) {
    const T = [...new Set(this.track.gestures.map((g) => g.t))], now = this.gt ?? -1;
    const cur = this.t;
    const g = d > 0 ? T.find((t) => t > Math.max(now, cur - 1) + EPS) ?? T[0] : T.findLast((t) => t < (now >= 0 ? now : cur) - EPS) ?? T.at(-1);
    const G = this.track.gestures.find((x) => x.t === g);
    this.seek(G.t0 + EPS);
    this.gt = g;
    this.slow(G);
  }

  slow(G) { // mostra il gesto una volta, lentamente, con il suono al momento giusto
    const ms = 1700, span = G.t1 - G.t0;
    this.glide(G.t1 - 2 * EPS, ms * 1.4);
    for (const e of this.seq.events) if (e.t > G.t0 + EPS && e.t < G.t1 - EPS) this.later(() => { this.i = this.seq.events.indexOf(e); this.show(this.i, true, null); this.sound(e, e.attack); }, (ms * 1.4 * (e.t - G.t0)) / span / 1000);
  }

  fit() {
    if (this.demo.range) return this.piano.setRange(...this.demo.range);
    const mid = (this.seq.lo + this.seq.hi) / 2, half = Math.max(this.mov && innerWidth < 600 ? 5 : 12, (this.seq.hi - this.seq.lo) / 2 + 2);
    this.piano.setRange(Math.round(mid - half), Math.round(mid + half));
  }

  unload() {
    this.stop(true);
    this.setMov(false);
    this.demo = this.seq = null;
    $('#bar').hidden = true;
    $('#strip').hidden = true;
    this.piano.clear();
    this.piano.setPlaying([]);
    this.piano.resetHands();
  }

  setResult(html) { $('#result').innerHTML = html; }

  beat() { return 60 / ((this.demo.bpm || 80) * this.speed); }
  mine(n) { return this.sel === 'both' || n.hand === this.sel; }
  later(fn, s) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, s * 1000);
    this.timers.add(id);
  }

  stop(silent) {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.gt = null;
    const was = this.mode;
    this.mode = 'idle';
    audio.stopAll();
    this.piano.setPlaying([]);
    this.buttons();
    if (!silent && was !== 'idle' && this.seq) { this.setResult(''); this.show(0, true); }
  }

  buttons() {
    $('#bListen').textContent = this.mode === 'listen' ? '■ Ferma' : '▶ Ascolta';
    $('#bPractice').textContent = this.mode === 'practice' ? '■ Ferma' : 'Suona tu';
    document.body.dataset.mode = this.mode;
    this.onState?.(this.mode);
  }

  /** disegna l'evento i su tastiera, mani e striscia */
  show(i, still, t) {
    if (!this.seq) return;
    const e = this.seq.events[i];
    if (!e) return;
    const vis = this.hints || this.mode !== 'practice';
    this.piano.clear();
    const notes = [...e.attack, ...e.held];
    if (vis) notes.forEach((n) => this.piano.highlight(n.midi, n.hand, n.finger, !this.mine(n), n.tag));
    this.piano.updateHands(vis && this.handsOn ? notes.map((n) => ({ midi: n.midi, finger: n.finger, hand: n.hand, held: n.held, accomp: !this.mine(n) })) : [], {
      show: { R: vis && this.handsOn && this.seq.hands.R, L: vis && this.handsOn && this.seq.hands.L },
      nums: true, dur: e.dur * this.beat() * 1000,
    });
    if (this.mov) {
      if (t === null) { /* il gesto è già in corso: vedi slow() */ }
      else if (t !== undefined) this.glide(t, 0);
      else if (this.mode === 'listen') { this.t = e.t; this.piano.motionTo(e.t, 0); this.glide(e.t + e.dur - 2 * EPS, e.dur * this.beat() * 1000); }
      else this.glide(e.t, Math.min(700, 260 + 300 * Math.abs(e.t - this.t)));
      if (this.mode !== 'listen') this.piano.setPlaying(this.mode === 'idle' ? notes.map((n) => n.midi) : []);
    }
    if (!still) return;
    this.mark(i);
  }

  mark(i) {
    const s = $('#strip');
    s.querySelector('.cur')?.classList.remove('cur');
    const c = s.children[i];
    if (!c) return;
    c.classList.add('cur');
    s.scrollLeft = c.offsetLeft - s.clientWidth * 0.35;
  }

  /** porta in vista il punto t (in battiti) della striscia */
  scrollTo(t) {
    const i = this.seq.events.findIndex((e) => e.t >= t - EPS);
    this.show(Math.max(0, (i < 0 ? this.seq.events.length : i) - 1), true);
  }

  sound(e, notes, delay = 0) {
    const b = this.beat();
    notes.forEach((n) => {
      if (this.demo.muteL && n.hand === 'L') return;
      let d = n.dur;
      if (this.demo.ped) {
        const c = this.seq.chords.find((k) => k.t > n.t + EPS);
        d = Math.max(d, (c ? c.t : this.seq.len) - n.t);
      }
      audio.play(n.midi, d * b * (n.dur < 0.3 || this.demo.ped ? 1 : 0.96) * (this.demo.stac || 1), n.hand === 'L' ? 0.55 : 0.78, delay);
    });
  }

  listen(from = 0) {
    if (!this.seq) return;
    this.stop(true);
    this.mode = 'listen';
    this.setResult('');
    this.buttons();
    this.next = performance.now() + 80;
    this.later(() => this.tick(from), 0.08);
  }

  tick(i) {
    if (this.mode !== 'listen') return;
    const evs = this.seq.events;
    if (i >= evs.length) {
      if (this.loop || this.demo.loop) { this.tick(0); return; }
      this.mode = 'idle';
      this.piano.setPlaying([]);
      this.buttons();
      this.onListenEnd?.();
      return;
    }
    const e = evs[i], b = this.beat();
    this.i = i;
    this.show(i);
    this.mark(i);
    this.sound(e, e.attack);
    if (this.metro) {
      const m = this.demo.m || 4;
      for (let k = Math.ceil(e.t - EPS); k < e.t + e.dur - EPS; k++) audio.click(k % m === 0, Math.max(0, (k - e.t) * b));
    }
    this.piano.setPlaying(e.held.map((n) => n.midi));
    const down = [...e.held, ...e.attack].map((n) => n.midi);
    this.later(() => this.mode === 'listen' && this.piano.setPlaying(down), Math.min(0.03, e.dur * b * 0.2));
    this.onEvent?.(i, e);
    this.next += e.dur * b * 1000;
    this.later(() => this.tick(i + 1), Math.max(0, this.next - performance.now()) / 1000);
  }

  // ---------------- "Suona tu": l'app aspetta la nota giusta ----------------
  practice() {
    if (!this.seq) return;
    this.stop(true);
    this.mode = 'practice';
    this.buttons();
    this.errs = 0; this.clean = 0; this.asked = 0;
    [...$('#strip').children].forEach((c) => c.classList.remove('ok', 'bad'));
    this.goto(0);
  }

  goto(i) {
    if (this.mode !== 'practice') return;
    const evs = this.seq.events;
    if (i >= evs.length) return this.finish();
    this.i = i;
    const e = evs[i];
    this.want = e.attack.filter((n) => this.mine(n));
    this.got = new Set();
    this.wrong = 0;
    this.show(i);
    this.mark(i);
    if (!this.want.length) { // tocca solo all'altra mano (o c'è una pausa)
      if (e.attack.length) this.sound(e, e.attack);
      this.later(() => this.goto(i + 1), e.attack.length ? e.dur * this.beat() : 0);
      return;
    }
    this.setResult(`<b>${i + 1}</b> di ${evs.length}`);
  }

  /** nota suonata dall'utente; true se l'esercizio l'ha usata */
  input(midi, src) {
    if (this.mode !== 'practice' || !this.want?.length) return false;
    const loose = src === 'mic' || this.anyOct;
    const hit = this.want.find((n) => !this.got.has(n.midi) && (n.midi === midi || (loose && (n.midi - midi) % 12 === 0)))
      || this.want.find((n) => n.midi === midi);
    if (!hit) {
      this.wrong++; this.errs++;
      this.got.clear();
      this.piano.flash(midi, 'bad');
      if (this.hints || this.wrong >= 2) this.piano.pulse(this.want.map((n) => n.midi));
      this.setResult(`Cerca <b>${this.want.map((n) => n.it).join(' + ')}</b>`);
      return true;
    }
    this.got.add(hit.midi);
    this.piano.flash(midi, 'ok');
    if (this.got.size < this.want.length) return true;
    const e = this.seq.events[this.i];
    this.sound(e, e.attack.filter((n) => !this.mine(n)));
    this.asked++;
    if (!this.wrong) this.clean++;
    $('#strip').children[this.i]?.classList.add(this.wrong ? 'bad' : 'ok');
    this.want = [];
    this.later(() => this.goto(this.i + 1), 0.09);
    return true;
  }

  finish() {
    const pct = this.asked ? Math.round((100 * this.clean) / this.asked) : 100;
    this.mode = 'idle';
    this.buttons();
    this.setResult(`<b class="good">Fatto: ${pct}%</b> al primo colpo`);
    if (this.loop) this.later(() => this.practice(), 1);
    else this.show(0, true);
    this.onDone?.(pct);
  }

  renderStrip() {
    const s = $('#strip');
    s.hidden = false;
    s.innerHTML = '';
    const two = this.seq.hands.R && this.seq.hands.L, hasCh = this.seq.chords.length > 0;
    this.seq.events.forEach((e, i) => {
      const c = document.createElement('button');
      c.className = 'ev';
      const cell = (h) => {
        const ns = e.attack.filter((n) => n.hand === h).sort((a, b) => b.midi - a.midi);
        const tag = ns[0]?.tag;
        return `<span class="v ${h}">${ns.map((n) => `<span class="n${tag ? ' np' : ''}">${n.it}<i>${n.finger ?? ''}</i></span>`).join('') || '<span class="n none">·</span>'}${tag ? `<em>${TAGS[tag]}</em>` : ''}</span>`;
      };
      c.innerHTML = (hasCh ? `<span class="c">${e.chord?.c ? `${e.chord.c.it}${e.chord.deg ? `<small>${e.chord.deg}</small>` : ''}` : ''}</span>` : '')
        + (this.seq.hands.R ? cell('R') : '') + (this.seq.hands.L ? cell('L') : '');
      const m = this.demo.m || 4;
      if (i && Math.abs(e.t / m - Math.round(e.t / m)) < EPS) c.classList.add('bar');
      c.onclick = () => {
        audio.initAudio();
        if (this.mode === 'practice') return this.goto(i);
        if (this.mode === 'listen') return this.listen(i);
        this.i = i; this.show(i, true); this.sound(e, e.attack);
      };
      s.appendChild(c);
    });
    s.classList.toggle('two', two);
  }
}
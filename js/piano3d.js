// Pianoforte 3D con le mani del pianista.
// Tastiera completa (88 tasti) in prospettiva; due mani 3D articolate
// (modello "generic-hand" di WebXR Input Profiles, licenza MIT) le cui dita
// vengono piegate con una cinematica inversa (CCD) fino al tasto da suonare,
// secondo la diteggiatura calcolata dall'app.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { isBlack } from './fingering.js';
import { pose, at as gesturesAt, whiteX, OFF } from './movimento.js';

// --- misure reali in metri ---
const LO = 21, HI = 108;            // La0 … Do8
const WW = 0.0235;                  // larghezza tasto bianco
const WL = 0.15;                    // lunghezza tasto bianco
const BW = 0.0128, BL = 0.095;      // tasto nero
const BH = 0.011;                   // il nero sporge sopra il bianco
const WHITE_NAMES = { 0: 'Do', 2: 'Re', 4: 'Mi', 5: 'Fa', 7: 'Sol', 9: 'La', 11: 'Si' };
// profondità del polpastrello sul tasto bianco (il pollice e il mignolo suonano più vicini al bordo)
const TIPZ = [0, -0.006, -0.03, -0.032, -0.03, -0.02];
const FNAME = [null, 'thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];

const COL = {
  white: new THREE.Color('#f3f1ea'), black: new THREE.Color('#141414'),
  R: { w: new THREE.Color('#6fa8ff'), b: new THREE.Color('#2f74e0') },
  L: { w: new THREE.Color('#ffb062'), b: new THREE.Color('#e2780a') },
  acc: { w: new THREE.Color('#ddd6c8'), b: new THREE.Color('#6d6558') },
  // colori didattici: nota estranea all'accordo, nota dell'accordo, nota della scala, fondamentale
  np: { w: new THREE.Color('#c79bf2'), b: new THREE.Color('#8b46cf') },
  ch: { w: new THREE.Color('#8fd6c4'), b: new THREE.Color('#1f8f78') },
  sc: { w: new THREE.Color('#dfe6d2'), b: new THREE.Color('#5d6a4c') },
  ok: new THREE.Color('#18a34a'), bad: new THREE.Color('#dc2626'),
};

const BG = new THREE.Color('#0c0d10'), BG_MOV = new THREE.Color('#aeb9c4');
/** mano "a disegno" per la vista Movimento: contorno netto e interno quasi vuoto, senza luci né ombre */
function outlineMaterial() {
  const m = new THREE.MeshStandardMaterial({ transparent: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - abs(dot(normalize(vViewPosition), normalize(normal)));
      float line = smoothstep(0.5, 0.78, rim);
      outgoingLight = mix(vec3(0.95, 0.72, 0.56), vec3(0.20, 0.07, 0.03), line);
      diffuseColor.a = mix(0.20, 0.95, line);
      #include <opaque_fragment>`);
  };
  return m;
}

const v3 = () => new THREE.Vector3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Piano3D {
  /** container: elemento HTML; onPress/onRelease(midi) per il tocco sui tasti. */
  constructor(container, onPress, onRelease) {
    this.el = container;
    this.onPress = onPress;
    this.onRelease = onRelease;
    this.keys = new Map();
    this.hl = new Map();        // midi -> {hand, acc}
    this.flashes = new Map();   // midi -> {color, until}
    this.strikes = new Map();   // midi -> {up, end}: attacco (tasto su, poi giù e lampo)
    this.pulses = new Map();    // midi -> until
    this.marks = new Map();     // midi -> {kind, text}: etichette didattiche sui tasti
    this.pressedBy = new Map(); // midi -> Set(motivi)
    this.view = { lo: 48, hi: 84 };
    this.nums = true;
    this.handsData = { R: null, L: null };
    this.cur = [];
    this.show = { R: true, L: true };
    this.dur = 400;
    this.cx = 0;
    this.lastActive = performance.now();
    this.running = false;
  }

  async init() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    this.el.appendChild(r.domElement);
    this.overlay = document.createElement('div');
    this.overlay.className = 'p3d-overlay';
    this.el.appendChild(this.overlay);

    const sc = new THREE.Scene();
    sc.background = BG;
    this.scene = sc;
    // angolo stretto e telecamera lontana: quasi una vista frontale, i tasti neri ai lati non coprono i bianchi
    this.camera = new THREE.PerspectiveCamera(8, 2, 0.1, 30);

    sc.add(new THREE.HemisphereLight(0xfff4ea, 0x202028, 1.1));
    const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    const sc2 = key.shadow.camera;
    sc2.left = -0.5; sc2.right = 0.5; sc2.top = 0.35; sc2.bottom = -0.35; sc2.near = 0.1; sc2.far = 2;
    sc.add(key, key.target);
    this.keyLight = key;
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
    fill.position.set(0.6, 0.5, 0.8);
    sc.add(fill);

    this.buildPiano();
    await this.loadHands();
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.resize();
    this.kick();
  }

  // ---------------- tastiera ----------------
  buildPiano() {
    let whites = 0;
    for (let m = LO; m <= HI; m++) if (!isBlack(m)) whites++;
    this.totalW = whites * WW;
    const x0 = -this.totalW / 2;
    const gW = new THREE.BoxGeometry(WW - 0.0009, 0.02, WL);
    gW.translate(0, -0.01, WL / 2);
    const gB = new THREE.BoxGeometry(BW, 0.02, BL);
    gB.translate(0, BH - 0.01, BL / 2);
    // smussa leggermente gli spigoli del nero (piramide tronca)
    const pos = gB.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > BH - 0.005) pos.setX(i, pos.getX(i) * 0.82);
    }
    gB.computeVertexNormals();
    let wi = 0;
    for (let m = LO; m <= HI; m++) {
      const black = isBlack(m);
      const x = black ? x0 + wi * WW : x0 + (wi + 0.5) * WW;
      const mat = new THREE.MeshStandardMaterial({
        color: black ? COL.black : COL.white,
        roughness: black ? 0.3 : 0.28,
        metalness: 0,
      });
      const mesh = new THREE.Mesh(black ? gB : gW, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.midi = m;
      const pivot = new THREE.Group();
      pivot.position.set(x, 0, -WL);
      pivot.add(mesh);
      if (!black) {
        const lab = this.label(m);
        if (lab) pivot.add(lab);
        wi++;
      }
      this.scene.add(pivot);
      this.keys.set(m, { m, black, x, pivot, mesh, mat, angle: 0 });
    }
    // corpo del pianoforte: piano dei tasti, listello frontale, leggio/cassa dietro
    const dark = this.dark = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.22, metalness: 0.1 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(this.totalW + 0.1, 0.03, WL + 0.06), dark);
    bed.position.set(0, -0.037, -WL / 2 - 0.01);
    bed.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(this.totalW + 0.1, 0.09, 0.05), dark);
    back.position.set(0, 0.02, -WL - 0.03);
    back.receiveShadow = true;
    const felt = new THREE.Mesh(new THREE.BoxGeometry(this.totalW, 0.004, 0.004),
      new THREE.MeshStandardMaterial({ color: '#6e1420', roughness: 0.9 }));
    felt.position.set(0, 0.004, -WL - 0.004);
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, WL + 0.08), dark);
    cheekL.position.set(-this.totalW / 2 - 0.025, 0.005, -WL / 2 - 0.02);
    const cheekR = cheekL.clone();
    cheekR.position.x = -cheekL.position.x;
    this.scene.add(bed, back, felt, cheekL, cheekR);
  }

  label(m) {
    const pc = m % 12;
    const txt = WHITE_NAMES[pc] + (pc === 0 ? Math.floor(m / 12) - 1 : '');
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = pc === 0 ? '#3a3f4a' : '#7a7f88';
    g.font = `${pc === 0 ? 'bold ' : ''}22px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, 32, 17);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(WW * 0.9, WW * 0.45),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, 0.0004, WL - 0.012);
    return p;
  }

  keyX(m) { return this.keys.get(m)?.x ?? null; }

  // ---------------- mani ----------------
  async loadHands() {
    const loader = new GLTFLoader();
    const base = new URL('../models/', import.meta.url).href;
    const [l, r] = await Promise.all([loader.loadAsync(base + 'hand-left.glb'), loader.loadAsync(base + 'hand-right.glb')]);
    this.hands = { L: this.setupHand(l.scene, 'L'), R: this.setupHand(r.scene, 'R') };
  }

  setupHand(gscene, h) {
    gscene.updateMatrixWorld(true);
    const bones = {};
    gscene.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    // nel modello le ossa sono tutte sorelle: ricostruisce le catene dito per dito
    const chain = (names) => {
      for (let i = 1; i < names.length; i++) bones[names[i - 1]].attach(bones[names[i]]);
    };
    chain(['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']);
    for (const f of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) {
      chain(['wrist', `${f}-metacarpal`, `${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`]);
    }
    const skin = new THREE.MeshPhysicalMaterial({
      color: '#e7b296', roughness: 0.52, metalness: 0,
      sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb48f'),
      clearcoat: 0.08, clearcoatRoughness: 0.6, transparent: true, opacity: 1,
    });
    gscene.traverse((o) => {
      if (o.isMesh) {
        o.material = skin;
        o.castShadow = true;
        o.frustumCulled = false;
        o.geometry.computeVertexNormals();
      }
    });
    // orientamento: dita in avanti verso il leggio, palmo verso i tasti
    const P = (n) => { const p = v3(); bones[n].getWorldPosition(p); return p; };
    const d = P('middle-finger-phalanx-proximal').sub(P('wrist')).normalize();
    const l = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal'));
    l.addScaledVector(d, -l.dot(d)).normalize();
    const c = v3().crossVectors(d, l);
    const dT = new THREE.Vector3(0, -0.18, -1).normalize();
    const lT = new THREE.Vector3(h === 'R' ? -1 : 1, 0, 0);
    lT.addScaledVector(dT, -lT.dot(dT)).normalize();
    const cT = v3().crossVectors(dT, lT);
    const Ms = new THREE.Matrix4().makeBasis(d, l, c);
    const Mt = new THREE.Matrix4().makeBasis(dT, lT, cT);
    const Rm = Mt.multiply(Ms.transpose());
    // misure di riposo nello spazio del modello (prima di orientare la mano)
    const knuckleLocal = P('middle-finger-phalanx-proximal');
    const dirsLocal = [];
    for (let f = 1; f <= 5; f++) {
      const n = FNAME[f];
      dirsLocal[f] = P(`${n}-tip`).sub(P(f === 1 ? `${n}-metacarpal` : `${n}-phalanx-proximal`)).normalize();
    }
    // avambraccio: prosegue il polso verso il pianista
    const wristP = P('wrist');
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.3, 28, 1, true), skin);
    arm.geometry.translate(0, 0.15, 0);
    arm.geometry.scale(1, 1, 0.72);
    const dorsalM = h === 'R' ? c.clone() : c.clone().negate();
    const back = d.clone().negate().addScaledVector(dorsalM, -0.3).normalize();
    const ax = l.clone().addScaledVector(back, -l.dot(back)).normalize();
    const az = v3().crossVectors(ax, back);
    // un secondo guscio con le sole dita da mettere in evidenza (vista Movimento)
    const focus = this.focusMesh(gscene, h);
    const armBasis = new THREE.Matrix4().makeBasis(ax, back, az);
    arm.quaternion.setFromRotationMatrix(armBasis);
    arm.position.copy(wristP).addScaledVector(d, 0.016);
    arm.castShadow = true;
    gscene.add(arm);
    const root = new THREE.Group();
    root.quaternion.setFromRotationMatrix(Rm);
    const s = 1.1;
    root.scale.setScalar(s);
    root.add(gscene);
    this.scene.add(root);
    // il dorso: c per la destra, -c per la sinistra (mano specchiata)
    const dorsalLocal = (h === 'R' ? c.clone() : c.clone().negate());

    const H = { h, focus, arm, solid: [], baseQ: root.quaternion.clone(), root, bones, skin, dorsalLocal, knuckleLocal, s, fingers: [], targets: [], goals: [], pos: v3(), goalPos: v3(), adj: v3(), visible: false, acc: false };
    gscene.traverse((o) => { if (o.isMesh && o !== arm && o !== focus?.m) H.solid.push(o); });
    H.ghost = outlineMaterial();
    H.pre = new THREE.MeshBasicMaterial({ colorWrite: false }); // solo profondità: l'interno della mano non si disegna su sé stesso
    root.visible = false;
    // dati di riposo per ogni dito
    for (let f = 1; f <= 5; f++) {
      const n = FNAME[f];
      const joints = f === 1
        ? [bones[`${n}-metacarpal`], bones[`${n}-phalanx-proximal`], bones[`${n}-phalanx-distal`]]
        : [bones[`${n}-phalanx-proximal`], bones[`${n}-phalanx-intermediate`], bones[`${n}-phalanx-distal`]];
      const tip = bones[`${n}-tip`];
      const dirLocal = dirsLocal[f];
      H.fingers[f] = {
        f, joints, tip, dirLocal,
        rest: joints.map((j) => j.quaternion.clone()),
        ang: joints.map(() => ({ flex: 0, abd: 0 })),
      };
      H.targets[f] = null;
      H.goals[f] = v3();
    }
    // posizione naturale delle dita rispetto alla nocca del medio (mano appoggiata)
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const kW = knuckleLocal.clone().applyMatrix4(root.matrixWorld);
    H.restX = [];
    for (let f = 1; f <= 5; f++) {
      const b = f === 1 ? bones['thumb-tip'] : bones[`${FNAME[f]}-phalanx-proximal`];
      const p = v3();
      b.getWorldPosition(p);
      H.restX[f] = p.x - kW.x;
    }
    return H;
  }

  // ---------------- API usata dall'app ----------------
  setRange(lo, hi) { this.view = { lo, hi }; this.kick(); }

  clear() { this.hl.clear(); this.kick(); }

  /** Etichette fisse sui tasti: [{midi, kind:'ch'|'sc'|'np', text}] */
  setMarks(list) { this.marks = new Map(list.map((m) => [m.midi, m])); this.kick(); }

  highlight(midi, hand, finger, acc = false, tag = null) { this.hl.set(midi, { hand: hand === 'L' ? 'L' : 'R', acc, tag }); this.kick(); }

  flash(midi, kind) {
    const now = performance.now();
    if (kind === 'ok') this.flashes.set(midi, { color: COL.ok, until: now + 600 });
    else if (kind === 'bad') this.flashes.set(midi, { color: COL.bad, until: now + 700 });
    // ogni nota suonata (tocco, MIDI, microfono) abbassa brevemente il tasto
    this.press(midi, 'hit', true);
    clearTimeout(this.keys.get(midi)?._ht);
    const k = this.keys.get(midi);
    if (k) k._ht = setTimeout(() => this.press(midi, 'hit', false), 160);
    this.kick();
  }

  pulse(midis) {
    const until = performance.now() + 1300;
    midis.forEach((m) => this.pulses.set(m, until));
    this.kick();
  }

  reveal() { /* la telecamera segue già le mani */ }

  /** Tasto abbassato per un motivo ('play', 'hit', 'midi', 'touch'). */
  press(midi, why, on) {
    let s = this.pressedBy.get(midi);
    if (!s) { s = new Set(); this.pressedBy.set(midi, s); }
    if (on) s.add(why); else s.delete(why);
    this.kick();
  }

  setPlaying(midis) {
    for (const [m, s] of this.pressedBy) if (s.has('play') && !midis.includes(m)) s.delete('play');
    midis.forEach((m) => this.press(m, 'play', true));
  }

  resetHands() {
    this.handsData = { R: null, L: null };
    this.cur = [];
    if (this.hands) for (const h of ['R', 'L']) this.hands[h].visible = false;
    this.kick();
  }

  /** Stessa interfaccia delle mani 2D: notes [{midi, finger, hand, held, accomp}] */
  updateHands(notes, opts = {}) {
    this.cur = notes;
    if (opts.show) this.show = opts.show;
    if (opts.nums !== undefined) this.nums = opts.nums;
    if (opts.dur) this.dur = opts.dur;
    if (!this.hands) return;
    if (this.mot) { this.kick(); return; } // vista Movimento: le mani seguono il tempo, non la singola nota
    for (const h of ['R', 'L']) this.planHand(h, true);
    this.kick();
  }

  // ---------------- vista Movimento ----------------
  /** triangoli del guscio divisi per dito, per colorarne uno alla volta */
  focusMesh(gscene, h) {
    let src = null;
    gscene.traverse((o) => { if (o.isSkinnedMesh) src ||= o; });
    if (!src) return null;
    const g = src.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index;
    const fingerOf = src.skeleton.bones.map((b) => (/phalanx|tip|thumb-meta/.test(b.name) ? FNAME.findIndex((n) => n && b.name.startsWith(n)) : 0));
    const vf = [];
    for (let v = 0; v < si.count; v++) {
      const w = [0, 0, 0, 0, 0, 0];
      for (let k = 0; k < 4; k++) w[Math.max(0, fingerOf[si.getComponent(v, k)] ?? 0)] += sw.getComponent(v, k);
      vf[v] = w.indexOf(Math.max(...w));
    }
    const tris = [null, [], [], [], [], []];
    for (let i = 0; i < idx.count; i += 3) {
      const a = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)], f = vf[a[0]];
      if (f && a.every((v) => vf[v] === f)) tris[f].push(...a);
    }
    const geo = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(g.attributes)) geo.setAttribute(n, a);
    const mat = new THREE.MeshStandardMaterial({ color: h === 'R' ? '#1668e8' : '#ee7a00', emissive: h === 'R' ? '#0a3f9c' : '#a34a00', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.SkinnedMesh(geo, mat);
    m.frustumCulled = false;
    m.visible = false;
    src.parent.add(m);
    m.position.copy(src.position); m.quaternion.copy(src.quaternion); m.scale.copy(src.scale);
    m.bind(src.skeleton, src.bindMatrix);
    return { m, tris, key: '' };
  }

  /** copia invisibile della mano che riempie solo la profondità, disegnata prima del contorno */
  depthPass(H, on) {
    if (on && !H.depth) H.depth = H.solid.map((o) => {
      const d = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, H.pre) : new THREE.Mesh(o.geometry, H.pre);
      d.frustumCulled = false;
      o.parent.add(d);
      d.position.copy(o.position); d.quaternion.copy(o.quaternion); d.scale.copy(o.scale);
      if (o.isSkinnedMesh) d.bind(o.skeleton, o.bindMatrix);
      return d;
    });
    H.depth?.forEach((d) => { d.visible = on; });
    // ordine: tasti e dito in evidenza (0), profondità (2), contorno (3)
    H.pre.transparent = true;
    H.depth?.forEach((d) => { d.renderOrder = 2; });
    H.solid.forEach((o) => { o.renderOrder = on ? 3 : 0; });
  }

  setFocus(H, fingers) {
    const F = H.focus;
    if (!F) return;
    const key = fingers.join('');
    if (key !== F.key) { F.key = key; F.m.geometry.setIndex(fingers.flatMap((f) => F.tris[f])); }
    F.m.visible = fingers.length > 0;
  }

  /** tr: traccia di movimento.js oppure null per tornare alla vista normale */
  setMotion(tr) {
    this.mot = tr ? { tr, t: 0, run: null } : null;
    this.scene.background = tr ? BG_MOV : BG;
    this.keyLight.castShadow = !tr;
    this.dark.color.set(tr ? '#aeb9c4' : '#0b0b0c'); // mobile chiaro: polso e pollice si staccano dal fondo
    this.dark.roughness = tr ? 0.95 : 0.22;
    if (this.hands) for (const h of ['R', 'L']) {
      const H = this.hands[h];
      H.root.quaternion.copy(H.baseQ);
      H.adj.set(0, 0, 0);
      this.setFocus(H, []);
      H.arm.visible = !tr;
      H.solid.forEach((o) => { o.material = tr ? H.ghost : H.skin; });
      this.depthPass(H, !!tr);
      if (!tr) { H.visible = false; H.skin.opacity = 1; H.targets = H.targets.map((x) => x && v3().set(x.x, x.y, x.z)); }
    }
    this.handsData = { R: null, L: null };
    this.drawArrows([]);
    this.placeCamera();
    this.kick();
  }

  /** porta le mani all'istante t (in battiti); ms > 0 = ci arriva con un movimento continuo */
  motionTo(t, ms = 0) {
    if (!this.mot) return;
    if (ms > 0) this.mot.run = { from: this.mot.t, to: t, at: performance.now(), ms };
    else { this.mot.t = t; this.mot.run = null; }
    this.kick();
  }

  stepMotion(dt, now) {
    const M = this.mot;
    if (M.run) {
      const u = clamp((now - M.run.at) / M.run.ms, 0, 1);
      M.t = M.run.from + (M.run.to - M.run.from) * u;
      if (u >= 1) M.run = null;
    }
    let moving = !!M.run;
    const X0 = this.keyX(24), kx = (w) => X0 + (w - whiteX(24)) * WW; // tasti bianchi -> metri
    const gs = gesturesAt(M.tr, M.t).filter((g) => this.show[g.h]);
    for (const h of ['R', 'L']) {
      const H = this.hands[h], tr = M.tr.hands[h];
      H.visible = H.root.visible = !!(tr && this.show[h]);
      if (!H.visible) continue;
      const p = pose(tr, M.t), dir = tr.dir;
      H.acc = false;
      const g = gs.filter((x) => x.h === h);
      const nowDown = [1, 2, 3, 4, 5].filter((f) => p.f[f].down);
      const lead = g.length ? [...new Set(g.map((x) => x.finger))] : gs.length ? [] : nowDown;
      this.setFocus(H, lead.sort());
      let sx = 0;
      for (let f = 1; f <= 5; f++) sx += kx(p.anchor + dir * OFF[f]) - H.restX[f];
      H.pos.set(sx / 5, 0.054 + 0.006 * p.black + 0.022 * p.lift, 0.002 - 0.034 * p.black);
      H.placed = true;
      H.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw * 0.26).multiply(H.baseQ);
      for (let f = 1; f <= 5; f++) {
        const q = p.f[f], F = H.fingers[f], T = H.targets[f] ||= v3();
        T.set(kx(q.x), q.black * BH + 0.0055 + 0.0135 * q.y + 0.02 * p.lift * (q.down ? 0 : 1), this.tipZ(f, false) * (1 - q.black) + this.tipZ(f, true) * q.black);
        F.down = q.down; F.midi = q.midi;
      }
      // la mano si sposta quanto serve perché il dito che suona arrivi davvero al tasto
      const place = () => {
        H.root.position.set(0, 0, 0);
        H.root.updateMatrixWorld(true);
        const kW = H.knuckleLocal.clone().applyMatrix4(H.root.matrixWorld);
        H.root.position.copy(H.pos).add(H.adj).sub(kW);
        H.root.updateMatrixWorld(true);
        for (let f = 1; f <= 5; f++) this.solveFinger(H, f, H.targets[f]);
      };
      place();
      const err = v3(), tp = v3();
      nowDown.forEach((f) => { H.fingers[f].tip.getWorldPosition(tp); err.add(H.targets[f].clone().sub(tp)); });
      if (nowDown.length) err.divideScalar(nowDown.length);
      const k = 1 - Math.exp(-dt / 0.05);
      if (err.length() > 0.0006) { H.adj.addScaledVector(err, k); H.adj.set(clamp(H.adj.x, -0.05, 0.05), clamp(H.adj.y, -0.022, 0.01), clamp(H.adj.z, -0.035, 0.03)); moving = true; place(); }
    }
    this.drawArrows(gs);
    return moving;
  }

  /** frecce dei gesti: sotto = curva verso chi suona, sopra = curva verso il leggio */
  drawArrows(gs) {
    if (!this.svg) {
      if (!gs.length) return;
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('class', 'mv');
      this.overlay.appendChild(this.svg);
    }
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const P = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(this.camera); return [(p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h]; };
    const arc = (g, m1, m2, up, cls, label) => {
      const x1 = this.keyX(m1), x2 = this.keyX(m2), z = up ? -0.062 : 0.004, bend = up ? -0.062 : 0.05; // sopra: oltre la punta del dito, che resta visibile
      const a = P(x1, 0.004, z), b = P(x2, 0.004, z), c = P((x1 + x2) / 2, 0.004, z + bend);
      const ang = Math.atan2(b[1] - c[1], b[0] - c[0]), tip = (o) => `${b[0] - 11 * Math.cos(ang + o)} ${b[1] - 11 * Math.sin(ang + o)}`;
      const top = [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
      const d = `M${a} Q${c} ${b} M${tip(0.5)} L${b} L${tip(-0.5)}`;
      return `<g class="${cls}"><path class="halo" d="${d}"/><path d="${d}"/>${label ? `<text x="${top[0]}" y="${top[1] + (up ? -10 : w < 600 ? 16 : 18)}">${label}</text>` : ''}</g>`;
    };
    this.svg.innerHTML = gs.map((g) => {
      const f = g.finger;
      if (g.k === 'sotto') {
        const from = this.mot.tr.hands[g.h].fingers[1].findLast((n) => n.t < g.t - 1e-4);
        const near = from && Math.abs(from.x - g.b.x) < 6 && from.midi !== g.b.midi ? from.midi : g.a.midi;
        return arc(g, near, g.b.midi, false, g.h, '1 sotto');
      }
      if (g.k === 'sopra') return arc(g, g.a.midi, g.b.midi, true, g.h, `${f} sopra`);
      if (g.k === 'volta') return arc(g, g.a.midi, g.b.midi, true, 'np', 'va') + arc(g, g.b.midi, g.c.midi, false, 'np', 'torna');
      if (g.k === 'passaggio') return arc(g, g.a.midi, g.b.midi, true, 'np', '') + arc(g, g.b.midi, g.c.midi, true, 'np', '');
      if (g.k === 'cambio') return '';
      return arc(g, g.a.midi, g.b.midi, true, g.h, { salto: 'salto', espansione: 'si apre', contrazione: 'si chiude' }[g.k]);
    }).join('');
  }

  // ---------------- pianificazione della posa ----------------
  planHand(h, fresh) {
    const H = this.hands[h];
    const dir = h === 'R' ? 1 : -1;
    // le note tenute restano sotto le dita solo se compatibili con quelle nuove
    // (ordine delle dita e apertura della mano): altrimenti il pianista le ha già lasciate
    const now = [];
    const cand = this.cur.filter((n) => n.hand === h && n.finger >= 1 && n.finger <= 5 && this.keyX(n.midi) != null);
    const ordered = [...cand.filter((n) => !n.held), ...cand.filter((n) => n.held)];
    for (const n of ordered) {
      const x = this.keyX(n.midi);
      const ok = now.every((o) => {
        if (o.finger === n.finger) return false;
        const dx = (x - this.keyX(o.midi)) * dir, df = n.finger - o.finger;
        if (!n.held) return true;
        if (dx * df <= 0) return false;
        const thumb = n.finger === 1 || o.finger === 1;
        return Math.abs(dx) <= WW * (1.6 * Math.abs(df) + (thumb ? 2.6 : 0.7));
      });
      if (ok) now.push(n);
    }
    if (!this.show[h]) { H.visible = false; return; }
    if (now.length) {
      this.handsData[h] = now.map((n) => ({ midi: n.midi, finger: n.finger, held: n.held }));
      H.acc = now.every((n) => n.accomp);
    }
    const ref = this.handsData[h];
    if (!ref) { H.visible = false; return; }
    const known = new Map();
    ref.forEach((n) => { const x = this.keyX(n.midi); if (x != null && !known.has(n.finger)) known.set(n.finger, { x, midi: n.midi }); });
    if (!known.size) { H.visible = false; return; }
    const xs = [];
    for (let f = 1; f <= 5; f++) {
      if (known.has(f)) { xs[f] = known.get(f).x; continue; }
      let lo = null, hi = null;
      for (let g = f - 1; g >= 1; g--) if (known.has(g)) { lo = g; break; }
      for (let g = f + 1; g <= 5; g++) if (known.has(g)) { hi = g; break; }
      if (lo && hi) {
        const a = known.get(lo).x, b = known.get(hi).x;
        xs[f] = a + (b - a) * (OFF[f] - OFF[lo]) / (OFF[hi] - OFF[lo]);
      } else if (lo) xs[f] = known.get(lo).x + dir * (OFF[f] - OFF[lo]) * WW;
      else xs[f] = known.get(hi).x - dir * (OFF[hi] - OFF[f]) * WW;
    }
    const down = new Map();
    if (now.length) now.forEach((n) => { if (!down.has(n.finger)) down.set(n.finger, n); });
    // posizione della mano: media degli scarti rispetto alla posizione naturale
    // (in profondità: la mano avanza verso il leggio quando le dita vanno sui tasti neri)
    let sx = 0, cnt = 0, sz = 0, cz = 0, anyBlack = false;
    for (let f = 1; f <= 5; f++) {
      const dn = down.get(f);
      const w = dn ? 4 : 1;
      sx += (xs[f] - H.restX[f]) * w;
      cnt += w;
      if (dn) {
        const black = isBlack(dn.midi);
        if (black) anyBlack = true;
        sz += this.tipZ(f, black) - (TIPZ[f] - 0.016);
        cz++;
      }
    }
    const kx = sx / cnt;
    const kz = cz ? clamp(sz / cz, -0.04, 0.018) : 0.016;
    H.goalPos.set(kx, anyBlack ? 0.06 : 0.054, kz);
    if (!H.visible) {
      H.visible = true;
      H.pos.copy(H.goalPos);
      H.placed = false;
    }
    for (let f = 1; f <= 5; f++) {
      const n = down.get(f);
      const thumb = f === 1;
      const g = H.goals[f];
      if (n) {
        const black = isBlack(n.midi);
        const top = black ? BH : 0;
        g.set(xs[f], top + 0.0055, this.tipZ(f, black));
        // nuovo attacco (anche sulla stessa nota): il dito si alza, poi ricade sul tasto,
        // il tasto risale e si riabbassa con un breve lampo
        const t = H.targets[f];
        if (fresh && !n.held) {
          const now = performance.now();
          const up = clamp((this.dur || 400) * 0.3, 55, 140);
          H.fingers[f].strikeUntil = now + up;
          this.strikes.set(n.midi, { up: now + up, end: now + up + 260 });
          if (t) t.y = Math.max(t.y, top + 0.012);
        }
      } else {
        g.set(xs[f], 0.019 + (H.goalPos.y - 0.054), TIPZ[f] - 0.004 + (H.goalPos.z - 0.016));
      }
      H.fingers[f].down = !!n;
      H.fingers[f].midi = n ? n.midi : null;
      if (!H.targets[f]) H.targets[f] = g.clone();
    }
  }

  /** profondità del polpastrello sul tasto: sui neri verso la punta del tasto nero */
  tipZ(f, black) {
    if (!black) return TIPZ[f];
    return -WL + BL - (f === 1 ? 0.008 : 0.014);
  }

  // ---------------- animazione ----------------
  kick() {
    this.lastActive = performance.now();
    if (!this.running && this.renderer) {
      this.running = true;
      this.prevT = performance.now();
      requestAnimationFrame((t) => this.frame(t));
    }
  }

  frame(t) {
    if (!this.el.isConnected || !this.el.clientWidth) { this.running = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, (t - this.prevT) / 1000));
    this.prevT = t;
    const moving = this.step(dt, t);
    this.renderer.render(this.scene, this.camera);
    this.drawNums();
    this.drawMarks();
    if (moving || t - this.lastActive < 1200) requestAnimationFrame((tt) => this.frame(tt));
    else this.running = false;
  }

  step(dt, now) {
    let moving = false;
    const pnow = performance.now();
    // tasti: colore e abbassamento
    for (const k of this.keys.values()) {
      const m = k.m;
      const s = this.pressedBy.get(m);
      const pressed = s && s.size > 0;
      const st = this.strikes.get(m);
      if (st && st.end < pnow) this.strikes.delete(m);
      const rising = st && st.up > pnow; // fase di attacco: il tasto è appena stato lasciato
      const goal = pressed && !rising ? (k.black ? 0.07 : 0.045) : 0;
      if (st && st.end > pnow) moving = true;
      const a = k.angle + (goal - k.angle) * (1 - Math.exp(-dt / 0.03));
      if (Math.abs(a - k.angle) > 1e-5) moving = true;
      k.angle = a;
      k.pivot.rotation.x = a;
      let col = k.black ? COL.black : COL.white;
      const hl = this.hl.get(m);
      const mk = this.marks.get(m);
      if (hl) col = COL[hl.acc ? 'acc' : hl.tag ? 'np' : hl.hand][k.black ? 'b' : 'w'];
      else if (mk) col = COL[mk.kind][k.black ? 'b' : 'w'];
      const fl = this.flashes.get(m);
      if (fl) { if (fl.until > pnow) { col = fl.color; moving = true; } else this.flashes.delete(m); }
      k.mat.color.copy(col);
      const pu = this.pulses.get(m);
      if (pu && pu > pnow) {
        const v = 0.5 + 0.5 * Math.sin(pnow / 70);
        k.mat.emissive.setRGB(0.9 * v, 0.75 * v, 0.05 * v);
        moving = true;
      } else {
        if (pu) this.pulses.delete(m);
        // il tasto suonato "si accende" un po' per distinguersi da quelli solo tenuti
        if (pressed && hl && !hl.acc) {
          // lampo al contatto del dito, poi luce normale del tasto suonato
          const flash = st && !rising ? Math.max(0, 1 - (pnow - st.up) / (st.end - st.up)) : 0;
          k.mat.emissive.copy(col).multiplyScalar((k.black ? 0.35 : 0.22) + flash * (k.black ? 0.8 : 0.6));
          if (flash > 0) k.mat.emissive.addScalar(flash * 0.25); // un po' di bianco al contatto
        }
        else k.mat.emissive.setRGB(0, 0, 0);
      }
    }
    if (!this.hands) return moving;
    if (this.mot) moving = this.stepMotion(dt, pnow) || moving;
    // mani
    const tauHand = clamp(this.dur / 1000 * 0.3, 0.05, 0.16);
    const tauF = clamp(this.dur / 1000 * 0.18, 0.025, 0.07);
    if (!this.mot) for (const h of ['R', 'L']) {
      const H = this.hands[h];
      H.root.visible = H.visible;
      if (!H.visible) continue;
      const kH = 1 - Math.exp(-dt / tauHand);
      const before = H.pos.clone();
      const settled = H.pos.distanceTo(H.goalPos) < 0.003;
      H.pos.lerp(H.goalPos, H.placed ? kH : 1);
      H.placed = true;
      if (before.distanceToSquared(H.pos) > 1e-10) moving = true;
      H.skin.opacity = H.acc ? 0.55 : 1;
      H.skin.color.set(H.acc ? '#c9b8ad' : '#e7b296');
      // posiziona la mano: la nocca del medio in H.pos
      H.root.position.set(0, 0, 0);
      H.root.updateMatrixWorld(true);
      const kW = H.knuckleLocal.clone().applyMatrix4(H.root.matrixWorld);
      H.root.position.copy(H.pos).add(H.adj).sub(kW);
      H.root.updateMatrixWorld(true);
      const kF = 1 - Math.exp(-dt / tauF);
      for (let f = 1; f <= 5; f++) {
        const T = H.targets[f];
        // le dita libere seguono la mano (compreso lo spostamento di compensazione)
        const G = H.fingers[f].down ? H.goals[f] : H.goals[f].clone().add(H.adj);
        // traiettoria ad arco quando il dito cambia tasto
        const lift = Math.min(0.02, Math.abs(T.x - G.x) * 0.7);
        // attacco: il dito resta sollevato per un istante, poi scende sul tasto
        const striking = H.fingers[f].down && H.fingers[f].strikeUntil > pnow;
        if (striking) moving = true;
        // (vista dall'alto: oltre ad alzarsi il dito si ritrae verso il palmo, così si vede)
        const gy = G.y + lift + (striking ? 0.022 : 0);
        const gz = G.z + (striking ? 0.028 : 0);
        const ox = T.x, oy = T.y, oz = T.z;
        T.x += (G.x - T.x) * kF;
        T.y += (gy - T.y) * kF;
        T.z += (gz - T.z) * kF;
        if (Math.abs(T.x - ox) + Math.abs(T.y - oy) + Math.abs(T.z - oz) > 1e-6) moving = true;
        this.solveFinger(H, f, T);
      }
      // se un dito che deve suonare non arriva al tasto, la mano si sposta verso di lui
      // (come fa il pianista che apre la mano o avanza il polso)
      const err = v3(), tp = v3();
      let nd = 0, still = true;
      for (let f = 1; f <= 5; f++) {
        const F = H.fingers[f];
        if (!F.down) continue;
        if (H.targets[f].distanceTo(H.goals[f]) > 0.002) still = false;
        F.tip.getWorldPosition(tp);
        err.add(H.targets[f].clone().sub(tp));
        nd++;
      }
      if (nd && settled && still) {
        err.divideScalar(nd);
        if (err.length() > 0.0008) {
          H.adj.addScaledVector(err, 1 - Math.exp(-dt / 0.06));
          H.adj.set(clamp(H.adj.x, -0.05, 0.05), clamp(H.adj.y, -0.022, 0.006), clamp(H.adj.z, -0.035, 0.02));
          moving = true;
        }
      } else if (!nd) H.adj.multiplyScalar(Math.exp(-dt / 0.4));
    }
    // telecamera: segue le mani
    const hs = ['R', 'L'].map((h) => this.hands[h]).filter((H) => H.visible);
    let goalX;
    const ra = this.keyX(clamp(this.view.lo, LO, HI)), rb = this.keyX(clamp(this.view.hi, LO, HI));
    // se l'esercizio sta tutto nell'inquadratura la telecamera resta ferma
    if (rb - ra + WW * 1.5 <= this.viewW) goalX = (ra + rb) / 2;
    else if (hs.length) goalX = hs.reduce((a, H) => a + H.pos.x, 0) / hs.length;
    else {
      const a = this.keyX(clamp(this.view.lo, LO, HI)), b = this.keyX(clamp(this.view.hi, LO, HI));
      goalX = ((a ?? 0) + (b ?? 0)) / 2;
    }
    const half = this.viewW / 2;
    // schermo più largo della tastiera intera: resta centrata (prima finiva tutta a sinistra)
    goalX = half >= this.totalW / 2 ? 0 : clamp(goalX, -this.totalW / 2 + half - 0.03, this.totalW / 2 - half + 0.03);
    const ncx = this.cx + (goalX - this.cx) * (1 - Math.exp(-dt / 0.35));
    if (Math.abs(ncx - this.cx) > 1e-5) moving = true;
    this.cx = ncx;
    this.placeCamera();
    return moving;
  }

  /**
   * Posa di un dito senza memoria (niente accumulo di errori fra un fotogramma e l'altro):
   * 1) abduzione alla base, quanto basta per allineare il dito al bersaglio;
   * 2) flessione nel piano del dito, con la falangetta che segue la falangina
   *    (accoppiamento naturale), risolta in forma chiusa / bisezione.
   */
  solveFinger(H, f, target) {
    const F = H.fingers[f];
    const thumb = f === 1;
    const L = thumb
      ? { abd: this.mot ? 1.15 : 0.75, f1: [-0.7, 0.85], f2: [-0.4, 0.95], c: 0.6 }
      : { abd: f === 5 ? 0.55 : f === 2 ? 0.36 : 0.26, f1: [-0.3, 1.35], f2: [0.05, 1.6], c: 0.66 };
    F.joints.forEach((j, i) => j.quaternion.copy(F.rest[i]));
    F.joints[0].updateMatrixWorld(true);
    const wq = new THREE.Quaternion();
    H.root.getWorldQuaternion(wq);
    const D = H.dorsalLocal.clone().applyQuaternion(wq).normalize();
    const P = (o) => { const p = v3(); o.getWorldPosition(p); return p; };
    const rotate = (j, axis, ang) => {
      if (Math.abs(ang) < 1e-7) return;
      const qW = new THREE.Quaternion().setFromAxisAngle(axis, ang);
      const cur = new THREE.Quaternion(); j.getWorldQuaternion(cur);
      const par = new THREE.Quaternion(); j.parent.getWorldQuaternion(par);
      j.quaternion.copy(par.invert().multiply(qW.multiply(cur)));
      j.updateMatrixWorld(true);
    };
    const p0 = P(F.joints[0]);
    // 1) abduzione
    const flat = (v) => v.clone().addScaledVector(D, -v.dot(D));
    const fd = flat(P(F.tip).sub(p0)), td = flat(target.clone().sub(p0));
    let abd = 0;
    if (fd.lengthSq() > 1e-10 && td.lengthSq() > 1e-10) {
      abd = Math.atan2(v3().crossVectors(fd, td).dot(D), fd.dot(td));
      abd = clamp(abd, -L.abd, L.abd);
      rotate(F.joints[0], D, abd);
    }
    // 2) flessione nel piano del dito
    const p1 = P(F.joints[1]), p2 = P(F.joints[2]), pt = P(F.tip);
    const ex = pt.clone().sub(p0).normalize();
    const a = v3().crossVectors(D, ex).normalize();
    const ey = v3().crossVectors(a, ex);
    const to2 = (v) => [v.dot(ex), v.dot(ey)];
    const v1 = to2(p1.clone().sub(p0)), v2 = to2(p2.clone().sub(p1)), v3_ = to2(pt.clone().sub(p2));
    const t2 = to2(target.clone().sub(p0));
    const R = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
    const add = (u, v) => [u[0] + v[0], u[1] + v[1]];
    const w = (t2a) => add(v1, R(add(v2, R(v3_, L.c * t2a)), t2a));
    const len = (v) => Math.hypot(v[0], v[1]);
    const want = len(t2);
    let lo = L.f2[0], hi = L.f2[1];
    let th2;
    if (len(w(lo)) <= want) th2 = lo;
    else if (len(w(hi)) >= want) th2 = hi;
    else {
      for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (len(w(m)) > want) lo = m; else hi = m; }
      th2 = (lo + hi) / 2;
    }
    const W = w(th2);
    const th1 = clamp(Math.atan2(W[0] * t2[1] - W[1] * t2[0], W[0] * t2[0] + W[1] * t2[1]), L.f1[0], L.f1[1]);
    rotate(F.joints[0], a, th1);
    rotate(F.joints[1], a, th2);
    rotate(F.joints[2], a, L.c * th2);
    F.ang[0].abd = abd; F.ang[0].flex = th1; F.ang[1].flex = th2; F.ang[2].flex = L.c * th2;
  }

  // ---------------- telecamera e dimensioni ----------------
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.placeCamera(true);
    this.kick();
  }

  placeCamera() {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 300;
    const a = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // vista dall'alto (quasi a piombo): i tasti premuti restano visibili oltre le punte delle dita
    const elev = THREE.MathUtils.degToRad(this.mot ? 52 : 74); // Movimento: più bassa, si vede chi passa sopra e chi sotto
    const lo = this.keyX(clamp(this.view.lo, LO, HI)) ?? -0.3, hi = this.keyX(clamp(this.view.hi, LO, HI)) ?? 0.3;
    // larghezza: l'estensione del brano (almeno 2 ottave e mezzo) riempie lo schermo
    const want = Math.max(Math.abs(hi - lo) + WW * 3, WW * (this.mot ? (w < 600 ? 9.5 : 13) : 18));
    const maxW = Math.min(this.totalW + 0.02, (w / 15) * WW); // tasti bianchi di almeno ~15 px
    const viewW = clamp(want, 0.3, maxW);
    let D = viewW / (2 * t * a);
    // profondità inquadrata: tastiera + dita/dorso della mano, non di più
    const dOf = (d) => d * Math.sin(elev) / (2 * t);
    // schermi molto larghi e bassi: pur di riempire la larghezza con la tastiera intera,
    // si accetta di tagliare un po' il dorso delle mani
    const minDepth = viewW >= this.totalW ? 0.185 : 0.23;
    D = clamp(D, dOf(minDepth), dOf(0.33));
    this.viewW = 2 * D * t * a;
    const vis = 2 * D * t / Math.sin(elev);           // profondità visibile sul piano dei tasti
    const top = -WL - 0.018;                           // bordo superiore: subito dietro i tasti
    const look = new THREE.Vector3(this.cx, 0.0, top + vis / 2);
    this.camera.position.set(look.x, look.y + D * Math.sin(elev), look.z + D * Math.cos(elev));
    this.camera.lookAt(look);
    this.keyLight.position.set(this.cx - 0.25, 0.8, 0.35);
    this.keyLight.target.position.set(this.cx, 0, -0.05);
  }

  // numeri delle dita sopra i tasti premuti
  drawNums() {
    if (!this.numEls) this.numEls = {};
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const used = new Set();
    if (this.hands && this.nums) {
      for (const hName of ['R', 'L']) {
        const H = this.hands[hName];
        if (!H.visible) continue;
        for (let f = 1; f <= 5; f++) {
          const F = H.fingers[f];
          if (!F.down || F.midi == null) continue;
          const k = this.keys.get(F.midi);
          if (!k) continue;
          const p = new THREE.Vector3(k.x, k.black ? BH : 0, -WL + 0.012).project(this.camera);
          const id = hName + f;
          let el = this.numEls[id];
          if (!el) {
            el = document.createElement('span');
            el.className = 'num on';
            el.dataset.hand = hName;
            el.textContent = f;
            this.overlay.appendChild(el);
            this.numEls[id] = el;
          }
          el.hidden = false;
          el.classList.toggle('acc', H.acc);
          // il numero si ingrandisce per un istante a ogni attacco
          const sk = this.strikes.get(F.midi), pn = performance.now();
          const pop = sk && sk.end > pn ? Math.max(0, 1 - Math.abs(pn - sk.up) / 200) : 0;
          el.style.transform = `translate(-50%, -100%) scale(${(1 + pop * 0.35).toFixed(3)})`;
          el.style.left = `${(p.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-p.y * 0.5 + 0.5) * h}px`;
          used.add(id);
        }
      }
    }
    for (const [id, el] of Object.entries(this.numEls)) if (!used.has(id)) el.hidden = true;
  }

  // etichette didattiche (gradi, nomi) vicino al bordo del tasto
  drawMarks() {
    if (!this.markEls) this.markEls = new Map();
    const w = this.el.clientWidth, h = this.el.clientHeight;
    for (const [m, el] of this.markEls) if (!this.marks.has(m)) { el.remove(); this.markEls.delete(m); }
    for (const mk of this.marks.values()) {
      const k = this.keys.get(mk.midi);
      if (!k || !mk.text) continue;
      let el = this.markEls.get(mk.midi);
      if (!el) {
        el = document.createElement('span');
        this.overlay.appendChild(el);
        this.markEls.set(mk.midi, el);
      }
      if (el.textContent !== mk.text) el.textContent = mk.text;
      el.className = `mk ${mk.kind}`;
      const p = new THREE.Vector3(k.x, k.black ? BH : 0, k.black ? -WL + BL - 0.022 : -0.036).project(this.camera);
      el.style.left = `${(p.x * 0.5 + 0.5) * w}px`;
      el.style.top = `${(-p.y * 0.5 + 0.5) * h}px`;
    }
  }

  // ---------------- tocco sui tasti ----------------
  bindInput() {
    const ray = new THREE.Raycaster();
    const meshes = [...this.keys.values()].map((k) => k.mesh);
    const active = new Map();
    const pick = (e) => {
      const r = this.renderer.domElement.getBoundingClientRect();
      const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(p, this.camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      return hit ? hit.object.userData.midi : null;
    };
    const cv = this.renderer.domElement;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => {
      const m = pick(e);
      if (m == null) return;
      e.preventDefault();
      cv.setPointerCapture?.(e.pointerId);
      active.set(e.pointerId, m);
      this.press(m, 'touch', true);
      this.onPress?.(m);
    });
    const up = (e) => {
      const m = active.get(e.pointerId);
      if (m == null) return;
      active.delete(e.pointerId);
      this.press(m, 'touch', false);
      this.onRelease?.(m);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  }
}

/** Verifica rapida del supporto WebGL. */
export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}

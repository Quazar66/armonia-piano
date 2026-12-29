// Tastiera: 3D con le mani se c'è WebGL, altrimenti 2D con gli stessi comandi.
import { Piano3D, webglAvailable } from './piano3d.js';
import { Keyboard } from './keyboard.js';

class Piano2D extends Keyboard {
  setMarks(list) {
    this.marks = list;
    for (const k of this.keys.values()) { k.classList.remove('mk-ch', 'mk-sc', 'mk-np'); k.querySelector('.mk')?.remove(); }
    list.forEach((m) => {
      const k = this.keys.get(m.midi);
      if (!k) return;
      k.classList.add(`mk-${m.kind}`);
      if (m.text) { const s = document.createElement('span'); s.className = `mk ${m.kind}`; s.textContent = m.text; k.appendChild(s); }
    });
  }
  setRange(lo, hi) { super.setRange(lo, hi); this.setMarks(this.marks || []); this.layout(); }
  clear() { super.clear(); for (const k of this.keys.values()) k.classList.remove('np'); }
  highlight(m, hand, f, acc, tag) { super.highlight(m, hand, f, acc); if (tag) this.keys.get(m)?.classList.add('np'); }
  flash(m, kind) { super.flash(m, kind); }
  press(m, why, on) { this.keys.get(m)?.classList.toggle('pressed', on); }
  setPlaying(ms) { for (const [m, k] of this.keys) k.classList.toggle('pressed', ms.includes(m)); }
  resetHands() {}
  updateHands() {}
}

export async function makePiano(el, onPress, onRelease) {
  if (webglAvailable() && !new URLSearchParams(location.search).has('2d')) {
    try {
      const p = new Piano3D(el, onPress, onRelease);
      await p.init();
      return p;
    } catch (e) { console.warn('Vista 3D non disponibile, passo alla 2D:', e); el.innerHTML = ''; }
  }
  el.classList.add('keyboard');
  return new Piano2D(el, onPress, onRelease);
}
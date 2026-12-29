// L'app funziona anche senza rete dopo la prima apertura.
const VERSION = 'armonia-piano-v5';
const SHELL = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/theory.js', 'js/audio.js', 'js/dock.js', 'js/palestra.js', 'js/arrangia.js', 'js/lab.js', 'js/sigle.js', 'js/movimento.js', 'js/schemi.js', 'js/schemi2.js', 'js/piano.js', 'js/piano3d.js', 'js/keyboard.js',
  'js/fingering.js', 'js/input.js', 'js/corso1.js', 'js/corso2.js', 'js/corso3.js', 'js/tecnica.js',
  'js/vendor/three.module.min.js', 'js/vendor/GLTFLoader.js', 'js/vendor/BufferGeometryUtils.js', 'models/hand-left.glb', 'models/hand-right.glb'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('armonia-piano') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), own = url.origin === self.location.origin;
  if (e.request.method !== 'GET' || (!own && url.host !== 'tonejs.github.io')) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    if (!own) { // campioni del pianoforte: prima la copia salvata
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }
    try { // file dell'app: prima la rete, così gli aggiornamenti arrivano subito
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch (err) { return (await c.match(e.request, { ignoreSearch: true })) || (await c.match('index.html')); }
  })());
});
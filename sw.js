const V = 'edit-pdf-mx9dwa7v';
const FILES = ["./","index.html","manifest.webmanifest","lib/fflate.js","lib/pdf-lib.min.js","lib/pdf.min.js","lib/pdf.worker.min.js","lib/tesseract.min.js","tess/eng.traineddata.gz","tess/tesseract-core-lstm.wasm.js","tess/tesseract-core-simd-lstm.wasm.js","tess/worker.min.js","qpdf/qpdf.js","qpdf/qpdf.wasm","fonts/dancing-script.woff2","fonts/great-vibes.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  if (page) { // the app page itself: always try the network first so a new version shows straight away; saved copy only when offline
    e.respondWith(caches.open(V).then(async c => {
      try { const r = await Promise.race([fetch(e.request, {cache: 'no-store'}), new Promise((_, no) => setTimeout(no, 5000))]); if (r.ok) c.put(e.request, r.clone()); return r; }
      catch (err) { return (await c.match(e.request, {ignoreSearch: true})) || (await c.match('index.html')); }
    }));
    return;
  }
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, {ignoreSearch: true});
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

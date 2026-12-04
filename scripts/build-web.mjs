// Builds the app's web layer from src/index.html into:
//   www/  -> bundled inside the iOS and Android apps (fully offline)
//   pwa/  -> the installable home-screen web app (GitHub Pages)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const copyDir = (from, to) => { fs.mkdirSync(to, {recursive: true}); for (const f of fs.readdirSync(from)) fs.copyFileSync(path.join(from, f), path.join(to, f)); };

function localise(html, {pwa}) {
  let h = html.replace("const ASSETS = 'tess/', LANG_B64 = true, PWA = false;", `const ASSETS = 'tess/', LANG_B64 = false, PWA = ${pwa};`);
  h = h.replace(/<link rel="preconnect"[^\n]*\n/g, '').replace(/<link href="https:\/\/fonts\.googleapis\.com[^\n]*\n/g, '');
  h = h.replaceAll('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', 'lib/')
       .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/', 'lib/')
       .replaceAll('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/', 'lib/')
       .replaceAll('https://cdn.jsdelivr.net/npm/fflate@0.8.3/umd/index.js', 'lib/fflate.js')
       .replaceAll('https://cdn.jsdelivr.net/npm/@neslinesli93/qpdf-wasm@0.3.1/dist/', 'qpdf/');
  if (/cdnjs|jsdelivr|googleapis/.test(h)) throw new Error('remote URL left in build');
  return h;
}
const pwaHead = `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="icon" href="icons/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Edit PDF">`;

for (const [dir, pwa] of [['www', false], ['pwa', true]]) {
  const out = path.join(root, dir);
  fs.rmSync(out, {recursive: true, force: true});
  for (const d of ['lib', 'tess', 'qpdf', 'fonts', 'icons']) copyDir(path.join(root, 'vendor', d), path.join(out, d));
  let h = localise(src, {pwa});
  h = h.replace('<!--PWA-HEAD-->', pwa ? pwaHead : '');
  fs.writeFileSync(path.join(out, 'index.html'), h);
  if (pwa) {
    fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({
      name: 'Edit PDF', short_name: 'Edit PDF', description: 'Edit, annotate, sign, scan and OCR PDFs on your device.',
      start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#0b1433', theme_color: '#0b1433',
      icons: [{src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png'}, {src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'},
              {src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'}]}, null, 1));
    const files = ['./', 'index.html', 'manifest.webmanifest'];
    for (const d of ['lib', 'tess', 'qpdf', 'fonts', 'icons']) for (const f of fs.readdirSync(path.join(out, d))) files.push(`${d}/${f}`);
    const ver = 'edit-pdf-' + Date.now().toString(36);
    fs.writeFileSync(path.join(out, 'sw.js'), `const V = '${ver}';
const FILES = ${JSON.stringify(files)};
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
`);
    fs.writeFileSync(path.join(out, '.nojekyll'), '');
    for (const f of ['privacy.html', 'support.html', 'page.css']) fs.copyFileSync(path.join(root, 'src', f), path.join(out, f));
  }
  console.log('built', dir);
}

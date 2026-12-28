// HaseBau – Service Worker: App-Dateien offline verfügbar (Netz zuerst, sonst Cache)
const V = '22', CACHE = 'hasenbau-v' + V;
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest?v=4', 'icons/icon.svg?v=4', 'icons/icon-192.png?v=4', 'icons/icon-512.png?v=4', 'icons/apple-touch-icon.png?v=4',
  ...['style.css', 'app.js', 'snoop.js', 'logik.js', 'karte.js', 'graph.js', 'config.js', 'welt/plan.js', 'welt/hohl.js', 'welt/formen.js', 'welt/szene.js', 'welt/welt.js'].map((d) => d + '?v=' + V),
  'schriften/figtree.woff2', 'schriften/figtree-ext.woff2', 'schriften/bricolage-grotesque.woff2',
  'vendor/supabase/supabase.js', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'vendor/webawesome/webawesome.loader.js', 'vendor/webawesome/styles/themes/default.css', 'vendor/chartjs/chart.umd.min.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase, Karte, MVG direkt
  e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});

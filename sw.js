// Hasenbau – Service Worker: App-Dateien offline verfügbar (Netz zuerst, sonst Cache)
const CACHE = 'hasenbau-v21';
const DATEIEN = ['./', 'index.html', 'style.css?v=21', 'app.js?v=21', 'snoop.js?v=21', 'logik.js?v=21', 'karte.js?v=21', 'graph.js?v=21', 'config.js?v=21', 'schriften/figtree.woff2', 'schriften/figtree-ext.woff2', 'schriften/bricolage-grotesque.woff2', 'vendor/supabase/supabase.js', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'manifest.webmanifest?v=3', 'vendor/webawesome/webawesome.loader.js', 'vendor/webawesome/styles/themes/default.css', 'vendor/chartjs/chart.umd.min.js', 'vendor/lucide/lucide-auswahl.js', 'icons/icon-192.png?v=3', 'icons/icon-512.png?v=3', 'icons/apple-touch-icon.png?v=3'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase, Karte, MVG direkt
  e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});

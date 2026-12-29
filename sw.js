// HaseBau – Service Worker: App-Dateien offline verfügbar (Netz zuerst, sonst Cache)
const V = '26', CACHE = 'hasebau-v' + V, EIGENE = ['hasedb-', 'hasenbau-', 'hasebau-'];   // andere Apps auf derselben Domain behalten ihre Caches
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest?v=4', 'icons/icon.svg?v=4', 'icons/icon-192.png?v=4', 'icons/icon-512.png?v=4', 'icons/apple-touch-icon.png?v=4',
  ...['style.css', 'app.js', 'seiten.js', 'wischen.js', 'erinnerung.js', 'snoop.js', 'logik.js', 'karte.js', 'graph.js', 'config.js', 'welt/plan.js', 'welt/hohl.js', 'welt/formen.js', 'welt/szene.js', 'welt/welt.js'].map((d) => d + '?v=' + V),
  'schriften/figtree.woff2', 'schriften/figtree-ext.woff2', 'schriften/bricolage-grotesque.woff2',
  'vendor/supabase/supabase.js', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'vendor/webawesome/webawesome.loader.js', 'vendor/webawesome/styles/themes/default.css', 'vendor/chartjs/chart.umd.min.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && EIGENE.some((e) => x.startsWith(e))).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase, Karte, MVG direkt
  e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
// Erinnerung: Jeder Push zeigt eine Mitteilung, auch bei leerem oder kaputtem Inhalt – sonst entzieht iOS die Erlaubnis
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json() || {}; } catch (x) { /* dann der feste Titel und Text */ }
  const aus = (w, sonst) => (typeof w === 'string' && w ? w : sonst);
  const titel = aus(d.titel, 'Snoop'), text = aus(d.text, 'Heute schon 🐰 geraucht?');
  e.waitUntil(self.registration.showNotification(titel, { body: text, icon: 'icons/icon-192.png?v=4', tag: 'erinnerung', renotify: true, lang: 'de' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const start = self.registration.scope;   // auf derselben Domain laufen auch andere Apps
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((f) => { const da = f.find((c) => c.url.startsWith(start)); return da ? da.focus().catch(() => self.clients.openWindow(start)) : self.clients.openWindow(start); }));
});

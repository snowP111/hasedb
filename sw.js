// Purrpose – Service Worker: App-Dateien offline verfügbar. Die Startseite kommt aus dem Netz (nach 1 s aus dem Speicher), alles andere gleich aus dem Speicher:
// Eigene Dateien tragen ihre Version in der Adresse, und jede Version hat ihren eigenen Speicher. Wer etwas in vendor/ oder schriften/ tauscht, muss die Version hochzählen
const V = '41', CACHE = 'hasebau-v' + V, EIGENE = ['hasedb-', 'hasenbau-', 'hasebau-'];   // andere Apps auf derselben Domain behalten ihre Caches. Der Name bleibt, damit v34 den Speicher von v33 aufräumt
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest?v=5', 'icons/icon.svg?v=5', 'icons/icon-192.png?v=5', 'icons/icon-512.png?v=5', 'icons/apple-touch-icon.png?v=5',
  ...['style.css', 'app.js', 'seiten.js', 'wischen.js', 'symbole.js', 'griff.js', 'gefuehl.js', 'erinnerung.js', 'ablage.js', 'arten.js', 'laden.js', 'bande.js', 'vergleich.js', 'neues.js', 'rundgang.js', 'speichern.js', 'warten.js', 'rueckblick.js', 'kater.js', 'logik.js', 'karte.js', 'graph.js', 'config.js', 'welt/formen.js', 'welt/figur.js', 'welt/haeuser.js'].map((d) => d + '?v=' + V),
  'schriften/jost.woff2',
  'vendor/supabase/supabase.js', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'vendor/webawesome/webawesome.loader.js', 'vendor/webawesome/styles/themes/default.css', 'vendor/chartjs/chart.umd.min.js',
  // Das Theme holt diese über @import nach. Sie halten den ganzen Aufbau der Seite auf
  ...['layers', 'color/variants', ...['default', 'base'].map((k) => 'color/palettes/' + k), ...['brand', 'neutral', 'success', 'warning', 'danger'].map((k) => 'color/variants/' + k)].map((k) => `vendor/webawesome/styles/${k}.css`),
  // Dialog, Blatt und Schalter laden ihre Teile erst bei Bedarf: ohne diese Liste gäbe es sie ohne Netz nach einem Update nicht (ein Test prüft sie)
  ...['button', 'dialog', 'drawer', 'icon', 'radio-group', 'radio', 'switch', 'tooltip'].map((k) => `vendor/webawesome/components/${k}/${k}.js`),
  ...'3H2FQERJ 3MSWQ3RG 3NKIHICW 3T2TLFR7 4HQY23R2 4IALDZ4Y 4PRG3UYP 4UQ6FTDX 4ZAKP7NY 5K63RKJ2 6HRWWGLY 6TJ3RFTS 6UKH7CFD 763SWQQU A2LTQBCN AIEZ5JNI ANNJ3J2Z BC3PCNTX BKE5EYM3 C6JJRQDZ DITA2S5A E4Q7ZNYW EBW6IKG2 EFUXUR2V F25QOBDY GHFPEUXQ GWSUX3V5 H23DVATU HBPMJ6IW HGBRCPUS HOKYDFUG HXIKEY5H IUGEPFVM JATN5J6W JE7SQLHI K5EDTD7G K5PGSX5Q KBS6YHTA KJZB46P5 KK2FLQMI KWDPKKFO L5A4HNJK LIGH2U7A LRYJ2M5H M6BWZJW5 MEATLWHD MHOHBKM7 MQODJ75V N2TXQSKF N6MLWEOM NRKYOGEO O6IZ4I7T PM4OOGCP PX3HMKF7 PZAN6FPN QM7GEEPS QZ7SZGGB R7QX4M6R RMZ7BVDM RPQJAXXR RWNXKUCF TSXUPA5T VC3BPUZJ WDIIGUNP WPGIUBTW WX3XEGH7 XC5QPDAN XFLJYDTL XWWK6N36 YDQCS2HK YYVK75NH ZFSRFTCP ZWQCGLB5'.split(' ').map((k) => `vendor/webawesome/chunks/chunk.${k}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && EIGENE.some((e) => x.startsWith(e))).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase, Karte, MVG direkt
  const holen = () => fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)).catch(() => {}); } return r; });
  const gemerkt = () => caches.match(e.request, { ignoreVary: true });
  const seite = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname);
  if (!seite) { e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreVary: true })).catch(() => null).then((r) => r || holen().catch(async (x) => (await gemerkt()) || Promise.reject(x)))); return; }
  // Nur die Startseite fragt zuerst das Netz, sonst käme eine neue Version nie an. Antwortet es nicht gleich, kommt sie aus dem Speicher
  const netz = holen(), zuLangsam = new Promise((f) => { setTimeout(f, 1000); }).then(gemerkt).then((r) => r || netz);
  e.respondWith(Promise.race([netz, zuLangsam]).catch(async (x) => (await gemerkt()) || Promise.reject(x)));
});
// Titel und Text kommen aus der Funktion „erinnerung“, der Ersatz hier lautet gleich. Keine Art nennen, man liest es auf dem Sperrbildschirm mit
// Mitteilungen (Erinnerung und Challenge): Jeder Push zeigt eine Mitteilung, auch bei leerem oder kaputtem Inhalt – sonst entzieht iOS die Erlaubnis
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json() || {}; } catch (x) { /* dann der feste Titel und Text */ }
  const aus = (w, sonst) => (typeof w === 'string' && w ? w : sonst);
  const titel = aus(d.titel, 'Boris'), text = aus(d.text, 'Na, heute schon eingetragen?');
  // Eigener tag je Art, sonst ersetzt eine Mitteilung die andere. Anstupser von verschiedenen Personen bleiben nebeneinander stehen
  const marke = ['challenge-neu', 'challenge-ende'].includes(d.art) ? d.art : d.art === 'anstupser' ? 'anstupser-' + titel : '';
  // Eine Erinnerung gehört zu dem Tag, an dem sie ankommt (Berliner Zeit wie beim Versand, sie verfällt spätestens um Mitternacht). Der gleiche tag lässt die von 21:00 die von 14:30 ersetzen. Angetippt wird sie vielleicht erst danach
  let tag = ''; if (!marke) try { tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()); } catch (x) { /* dann öffnet sich nur die App */ }
  e.waitUntil(self.registration.showNotification(titel, { body: text, icon: 'icons/icon-192.png?v=5', tag: marke || 'erinnerung', renotify: true, lang: 'de', data: { ansicht: d.art === 'anstupser' ? 'vergleich' : marke ? 'smoke' : '', tag } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const start = self.registration.scope;   // auf derselben Domain laufen auch andere Apps
  const { ansicht, tag } = e.notification.data || {}, ziel = start + (ansicht ? '#' + ansicht : tag ? '#tag=' + tag : '');   // Reiter: offene App per Nachricht, sonst über die Adresse
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((f) => { const da = f.find((c) => c.url.startsWith(start)); if (!da) return self.clients.openWindow(ziel); if (ansicht) da.postMessage({ ansicht }); else if (tag) da.postMessage({ tag }); return da.focus().catch(() => self.clients.openWindow(ziel)); }));
});

/* Purrpose – Reiter Karte (ehemals mapApp): 3D-Karte München, Orte (für alle oder für die eigene Gruppe), A*-Wegfinder, eigener Standort.
 * Wird erst beim ersten Öffnen des Reiters gestartet: Karte.start({ sb, user, name(uid), gruppeVon(uid), meldung }). MapLibre kommt erst dann dazu, oder vorher in Ruhe über Karte.voraus() */
window.Karte = (function () {
  'use strict';
  const CFG = window.HASE_CONFIG.karte;
  let X = null;            // Verbindung zur App: sb, user, name(uid), meldung
  let map = null;
  const W = window.Wegfinder;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  // ------------------------------------------------------------------ Speicher (Browser)
  const lokal = {
    get(k, d) { try { const v = localStorage.getItem('hasedb.karte.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('hasedb.karte.' + k, JSON.stringify(v)); } catch (e) { /* voll oder gesperrt */ } },
    del(k) { try { localStorage.removeItem('hasedb.karte.' + k); } catch (e) { /* egal */ } },
  };
  // IndexedDB für die großen Straßendaten
  const idb = {
    _db: null,
    async db() {
      if (this._db) return this._db;
      this._db = await new Promise((res, rej) => {
        const r = indexedDB.open('mapapp', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('daten');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
      return this._db;
    },
    async get(k) {
      try { const db = await this.db(); return await new Promise((res, rej) => { const q = db.transaction('daten').objectStore('daten').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
      catch (e) { return undefined; }
    },
    async set(k, v) {
      try { const db = await this.db(); await new Promise((res, rej) => { const t = db.transaction('daten', 'readwrite'); t.objectStore('daten').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
      catch (e) { /* ohne Cache weiter */ }
    },
  };

  // ------------------------------------------------------------------ Kategorien & Symbole
  const IK = {   // gefüllte, runde Formen wie die übrigen Symbole
    alle: '<g fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="3"/><rect x="13" y="3" width="8" height="8" rx="3"/><rect x="3" y="13" width="8" height="8" rx="3"/><rect x="13" y="13" width="8" height="8" rx="3"/></g>',
    wichtig: '<path d="M10.300 3.300c.7-1.500 2.700-1.500 3.400 0l1.700 3.500 3.900.6c1.600.2 2.200 2.200 1 3.300l-2.800 2.700.7 3.900c.2 1.600-1.400 2.800-2.800 2L12 17.500l-3.400 1.800c-1.400.8-3-.4-2.800-2l.7-3.900-2.800-2.700c-1.200-1.100-.6-3.100 1-3.300l3.900-.6z" fill="currentColor"/>',
    essen: '<g fill="currentColor"><path d="M4.500 3.500a1.300 1.300 0 0 1 2.600 0V7h.7V3.500a1.300 1.300 0 0 1 2.600 0V8c0 2-1 3.200-2.200 3.700v8a1.700 1.700 0 0 1-3.400 0v-8C5.500 11.200 4.500 10 4.500 8z"/><path d="M19 4v15.700a1.700 1.700 0 0 1-3.400 0V15h-1.100c-.8 0-1.400-.6-1.400-1.400C13.100 8 14.500 4 17.300 2.500 18.200 2 19 2.700 19 4z"/></g>',
    einkaufen: '<path fill="currentColor" fill-rule="evenodd" d="M12 2a4.700 4.700 0 0 0-4.700 4.700V7H6.500a2.500 2.500 0 0 0-2.500 2.300l-.7 9A3 3 0 0 0 6.300 21.500h11.400a3 3 0 0 0 3-3.200l-.7-9A2.500 2.500 0 0 0 17.500 7h-.8v-.3A4.700 4.700 0 0 0 12 2zm2.300 5h-4.600v-.3a2.300 2.300 0 0 1 4.600 0z"/>',
    freizeit: '<g fill="currentColor"><path d="M12 2.500c4 0 6.500 3.200 6.500 7s-2.700 6-6.500 6-6.500-2.200-6.500-6 2.500-7 6.500-7z"/><rect x="10.600" y="12" width="2.800" height="9.500" rx="1.400"/></g>',
    arbeit: '<path fill="currentColor" fill-rule="evenodd" d="M9.500 3A2.500 2.500 0 0 0 7 5.500V7H5a3 3 0 0 0-3 3v7.500a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V10a3 3 0 0 0-3-3h-2V5.500A2.500 2.500 0 0 0 14.500 3zm5.200 4H9.300V5.800c0-.3.200-.5.500-.5h4.400c.3 0 .5.200.5.500z"/>',
    sonstiges: '<path d="M12 21.500c-3.600-4-6.800-7.200-6.800-11.700a6.800 6.800 0 0 1 13.600 0c0 4.500-3.200 7.700-6.800 11.700z" fill="currentColor"/>',
  };
  const KAT = [
    { id: 'wichtig', name: 'Wichtig' }, { id: 'essen', name: 'Essen & Trinken' }, { id: 'einkaufen', name: 'Einkaufen' },
    { id: 'freizeit', name: 'Freizeit' }, { id: 'arbeit', name: 'Uni & Arbeit' },
    { id: 'sonstiges', name: 'Sonstiges' },
  ];
  const katName = (id) => (KAT.find((k) => k.id === id) || KAT[KAT.length - 1]).name;
  const ikon = (id, cls) => `<svg class="ikon ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${IK[id] || IK.sonstiges}</svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /** Gewählt: sichtbar und für VoiceOver. */
  const waehlt = (b, an) => { b.classList.toggle('aktiv', an); b.setAttribute('aria-pressed', an); };
  // Filter und Orte sind Listen: Eingabetaste und Leertaste wirken wie ein Tipp, der Fokus bleibt auf der Zeile
  for (const id of ['#filter', '#orte-liste']) $(id).addEventListener('keydown', (e) => {
    const li = e.target.closest('li[role="button"]'); if (!li || (e.key !== 'Enter' && e.key !== ' ')) return;
    const art = li.dataset.k ? 'k' : 'id', wert = li.dataset[art]; e.preventDefault(); li.click();
    if (!li.isConnected) $(`${id} [data-${art}="${CSS.escape(wert)}"]`)?.focus();
  });

  // ------------------------------------------------------------------ Vor dem Start
  const filterStand = () => lokal.get('filter', null) || Object.fromEntries(KAT.map((k) => [k.id, true]));
  function filterListe(f) {
    const alleAn = KAT.every((k) => f[k.id]);
    $('#filter').innerHTML = `<li data-k="alle" role="button" tabindex="0" aria-pressed="${alleAn}" class="${alleAn ? 'aktiv' : ''}">${ikon('alle')}<span>Alle</span></li>` +
      KAT.map((k) => `<li data-k="${k.id}" role="button" tabindex="0" aria-pressed="${!alleAn && !!f[k.id]}" class="${f[k.id] ? (alleAn ? '' : 'aktiv') : 'aus'}">${ikon(k.id)}<span>${k.name}</span></li>`).join('');
  }
  /** Beim Hinwischen: Felder und Kompass stehen schon wie nach dem Start, die Karte selbst lädt erst nach dem Einrasten. */
  function vorschau() {
    if (map) { map.triggerRepaint(); return; }
    filterListe(filterStand()); $('#feld-links').classList.toggle('zu', window.innerWidth <= 820);   // am iPhone gehört die Fläche der Karte, ein Tipp auf einen Reiter öffnet das Feld
    $('#kompass-nadel').style.transform = `rotate(${-CFG.start.bearing}deg)`;
  }

  // ------------------------------------------------------------------ Dateien holen, erst wenn die Karte gebraucht wird oder die App ruhig ist
  let bib = null, stil = null;
  /** MapLibre laden. Scheitert es, versucht es der nächste Aufruf neu. */
  function bibliothek() {
    if (window.maplibregl) return Promise.resolve();
    return bib = bib || Promise.all([['link', { rel: 'stylesheet', href: 'vendor/maplibre/maplibre-gl.css' }], ['script', { src: 'vendor/maplibre/maplibre-gl.js' }]].map(([art, o]) => new Promise((ja, nein) => {
      const e = Object.assign(document.createElement(art), o); e.onload = ja; e.onerror = () => { e.remove(); nein(new Error('Datei fehlt')); };
      document.head.insertBefore(e, $('link[href^="style.css"]'));             // vor style.css, damit die eigenen Regeln gewinnen
    }))).catch((x) => { bib = null; throw x; });
  }
  function stilHolen() { return stil = stil || fetch(CFG.kartenstil).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((x) => { stil = null; throw x; }); }
  const orteHolen = (sb) => window.Logik.alleZeilen((von, bis) => sb.from('orte').select('*', { count: 'exact' }).order('erstellt').order('id').range(von, bis));
  /** Vor dem ersten Öffnen: Bibliothek, Kartenstil mit seinen Beschreibungen und die Orte. Ohne Karte, ohne Standort, ohne Meldung. darf() = weitermachen? */
  async function voraus({ sb, user, darf }) {
    try {
      await bibliothek(); if (map || !darf()) return;
      const st = await stilHolen(); if (map || !darf()) return;
      const s = st.sprite && typeof st.sprite === 'string' ? ['.json', '.png'].map((e) => st.sprite + (devicePixelRatio > 1 ? '@2x' : '') + e) : [];
      await Promise.all([...Object.values(st.sources).map((q) => q.url).filter(Boolean), ...s].map((u) => fetch(u).then((r) => r.blob()).catch(() => {})));   // liegt danach im Speicher des Browsers
      if (map || !darf()) return;
      const { data, error } = await orteHolen(sb); if (!error && !map && darf()) lokal.set('orte-' + user.id, data);
    } catch (e) { /* dann lädt sie beim Öffnen */ }
  }
  let startet = null, raus = null;   // raus = nimmt Orte aus der offenen Karte
  /** Liefert true, sobald die Karte zu sehen ist, false, wenn sie sich nicht laden ließ. */
  function start(ctx) {
    vorschau();
    return startet = startet || bibliothek().then(() => new Promise((da) => { baue(ctx, da); setTimeout(da, 20000); })).then(() => true, () => { startet = null; ctx.meldung('Die Karte ließ sich nicht laden. Versuch es gleich noch einmal.', 5000); return false; });
  }

  function baue(ctx, zuSehen) {
  X = ctx;
  // ------------------------------------------------------------------ Zustand
  const S = {
    orte: lokal.get('orte-' + X.user.id, []).filter(X.sichtbar),
    filter: filterStand(),
    gewaehlt: null, marker: new Map(),
    modus: 'fuss', daten: null, graphen: {}, boxen: {}, grenze: null, klickZiel: null, punkte: { start: null, ziel: null },
    sb: null, user: null, neuPos: null, bearbeite: null, setzen: false,
  };

  const meldung = (t, ms) => X.meldung(t, ms);
  const eigen = (o) => !o.user_id || o.user_id === X.user.id;

  // ------------------------------------------------------------------ Karte & Stil
  const farbe = (n) => getComputedStyle(document.documentElement).getPropertyValue('--k-' + n).trim();   // alle Kartenfarben stehen in style.css
  map = new maplibregl.Map({
    container: 'karte-map', style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': farbe('grund') } }] },
    center: [CFG.start.lon, CFG.start.lat], zoom: CFG.start.zoom, pitch: CFG.start.pitch, bearing: CFG.start.bearing,
    maxPitch: 75, attributionControl: false, hash: false, trackResize: false,   // Größe: siehe passen()
    maxBounds: [[CFG.muenchen.w, CFG.muenchen.s], [CFG.muenchen.o, CFG.muenchen.n]], minZoom: 10.5, renderWorldCopies: false,
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

  function umfaerben(st) {
    const vec = Object.keys(st.sources).find((k) => st.sources[k].type === 'vector') || 'openmaptiles';
    st.light = { anchor: 'viewport', color: farbe('licht'), intensity: 0.3, position: [1.2, 210, 40] };
    const neu = [];
    let hat3d = false;
    for (const l of st.layers) {
      const id = l.id.toLowerCase(), sl = l['source-layer'] || '';
      l.paint = l.paint || {}; l.layout = l.layout || {};
      if (l.type === 'background') { l.paint['background-color'] = farbe('grund'); }
      else if (l.type === 'fill') {
        let c = farbe('grund');
        if (sl === 'water') c = farbe('wasser');
        else if (sl === 'park' || sl === 'landcover') c = farbe('park');
        else if (sl === 'building') { c = farbe('haus'); l.paint['fill-outline-color'] = farbe('haus-2'); }
        else if (sl === 'aeroway') c = farbe('haus');
        l.paint['fill-color'] = c; delete l.paint['fill-pattern'];
        if (sl !== 'building') delete l.paint['fill-outline-color'];
        if (sl !== 'water' && sl !== 'building') l.paint['fill-opacity'] = 0.9;
      } else if (l.type === 'line') {
        let c = farbe('grenze');
        if (sl === 'transportation') {
          if (/rail|transit|ferry|cable/.test(id)) { c = farbe('grenze'); }
          else if (/casing/.test(id)) { c = farbe('grund'); }
          else if (/motorway|trunk/.test(id)) c = farbe('strasse-1');
          else if (/primary/.test(id)) c = farbe('strasse-2');
          else if (/secondary|tertiary/.test(id)) c = farbe('strasse-3');
          else if (/path|pedestrian|footway|cycle|steps|track/.test(id)) c = farbe('weg');
          else c = farbe('strasse-4');
        } else if (sl === 'waterway') c = farbe('wasser');
        else if (sl === 'boundary') c = farbe('grenze');
        else if (sl === 'aeroway') c = farbe('haus-2');
        l.paint['line-color'] = c; delete l.paint['line-pattern'];
      } else if (l.type === 'fill-extrusion') {
        hat3d = true; extrusion(l);
      } else if (l.type === 'symbol') {
        if (sl === 'poi' || sl === 'aerodrome_label' || /poi|shield|oneway/.test(id)) { l.layout.visibility = 'none'; continue; }
        l.paint['text-color'] = sl === 'transportation_name' ? farbe('schrift-2') : sl === 'water_name' ? farbe('schrift-wasser') : farbe('schrift');
        l.paint['text-halo-color'] = farbe('grund'); l.paint['text-halo-width'] = 1.4;
        if (l.paint['icon-opacity'] === undefined) l.paint['icon-opacity'] = 0.6;
      } else if (l.type === 'hillshade' || l.type === 'raster') { l.layout.visibility = 'none'; }
    }
    if (!hat3d) {
      const l = { id: 'mapapp-3d', type: 'fill-extrusion', source: vec, 'source-layer': 'building', minzoom: 13, paint: {} };
      extrusion(l);
      const lbl = st.layers.findIndex((x) => x.type === 'symbol');
      if (lbl >= 0) st.layers.splice(lbl, 0, l); else neu.push(l);
    }
    st.layers.push(...neu);
    return st;
  }
  function extrusion(l) {
    l.paint = {
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, farbe('haus'), 25, farbe('haus-2'), 60, farbe('haus-3')],
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.92,
      'fill-extrusion-vertical-gradient': true,
    };
    l.layout = { visibility: lokal.get('3d', true) ? 'visible' : 'none' };
  }
  async function stilLaden() {
    try {
      map.setStyle(umfaerben(await stilHolen()), { diff: false });   // ohne diff: sonst bleiben eigene Ebenen (Route, Gebiet) weg
      map.once('idle', zuSehen);
    } catch (e) {
      zuSehen();
      meldung('Kartenstil konnte nicht geladen werden – Internet?', 5000);
    }
  }
  stilLaden();

  // Eigene Ebenen nach jedem Stilwechsel
  map.on('style.load', () => {
    // Umrandung: Stadtgrenze München (außen abgedunkelt) – kommt einmal von OpenStreetMap und wird gespeichert
    map.addSource('gebiet', { type: 'geojson', data: gebietDaten() });
    grenzeLaden();
    map.addLayer({ id: 'gebiet-maske', type: 'fill', source: 'gebiet', paint: { 'fill-color': farbe('aussen'), 'fill-opacity': 0.5 } });
    map.addLayer({ id: 'gebiet-rand', type: 'line', source: 'gebiet', paint: { 'line-color': farbe('schrift-2'), 'line-width': 1.2, 'line-opacity': 0.6, 'line-dasharray': [4, 3] } });
    map.addSource('route', { type: 'geojson', data: leer() });
    map.addLayer({ id: 'route-rand', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': farbe('grund'), 'line-width': 12 } });
    map.addLayer({ id: 'route-kern', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': farbe('route'), 'line-width': 7 } });
    if (S.letzteRoute) zeigeRoute(S.letzteRoute);
  });
  const leer = () => ({ type: 'FeatureCollection', features: [] });

  // Ort-Symbole beim Herauszoomen verkleinern (Zoom 16+ = volle Größe, ab 12 = 40 %)
  function mkGroesse() {
    const s = Math.max(0.4, Math.min(1, 0.4 + (map.getZoom() - 12) * 0.15));
    $('#karte-map').style.setProperty('--mk', s.toFixed(2));
  }
  map.on('zoom', mkGroesse); mkGroesse();

  // Kompass
  const nadel = $('#kompass-nadel');
  map.on('rotate', () => { nadel.style.transform = `rotate(${-map.getBearing()}deg)`; });
  nadel.style.transform = `rotate(${-map.getBearing()}deg)`;
  $('#kompass').addEventListener('click', () => map.easeTo({ bearing: 0, duration: 600 }));

  // ------------------------------------------------------------------ Reiter
  function zeigeReiter(r) {
    if (r !== 'karte' && window.innerWidth <= 820 && S.gewaehlt) schliesseOrt();
    $$('.unterreiter [data-reiter]').forEach((b) => waehlt(b, b.dataset.reiter === r));
    $$('#feld-links section').forEach((s) => { s.hidden = s.dataset.feld !== r; });
    $('#feld-links').classList.remove('zu');
    if (r === 'route') { fuellePunktWahl(); datenLaden(false).catch(() => {}); }
    if (r === 'orte') zeichneListe();
  }
  $$('.unterreiter button').forEach((b) => b.addEventListener('click', () => zeigeReiter(b.dataset.reiter)));
  $('#filter-zu').addEventListener('click', () => $('#feld-links').classList.toggle('zu'));

  // ------------------------------------------------------------------ Filter
  const zeichneFilter = () => filterListe(S.filter);
  $('#filter').addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    const k = li.dataset.k;
    if (k === 'alle') KAT.forEach((x) => { S.filter[x.id] = true; });
    else {
      const alleAn = KAT.every((x) => S.filter[x.id]);
      if (alleAn) KAT.forEach((x) => { S.filter[x.id] = x.id === k; });   // erster Klick: nur diese Kategorie
      else S.filter[k] = !S.filter[k];
      if (!KAT.some((x) => S.filter[x.id])) KAT.forEach((x) => { S.filter[x.id] = true; });
    }
    lokal.set('filter', S.filter);
    zeichneFilter(); zeichneMarker();
  });

  // ------------------------------------------------------------------ Markierungen
  function zeichneMarker() {
    const da = new Set();
    for (const o of S.orte) {
      da.add(o.id);
      let m = S.marker.get(o.id);
      if (!m) {
        const el = document.createElement('div');
        el.className = 'mk';
        el.addEventListener('click', (ev) => { ev.stopPropagation(); waehle(el.dataset.id); });
        m = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([o.lon, o.lat]).addTo(map);
        S.marker.set(o.id, m);
      }
      const el = m.getElement();
      el.dataset.id = o.id;
      m.setLngLat([o.lon, o.lat]);
      const gew = S.gewaehlt === o.id;
      el.className = 'mk' + (o.kategorie === 'wichtig' ? ' wichtig' : '') + (gew ? ' gewaehlt' : '') + (o.geteilt ? ' geteilt' : '');
      el.innerHTML = `<div class="mk-in"><div class="raute"></div>${ikon(o.kategorie)}</div>` + (gew ? `<div class="mk-schild">${esc(o.name)}<small>${esc(katName(o.kategorie))}</small></div>` : '');
      el.style.display = S.filter[o.kategorie] !== false ? '' : 'none';
      el.title = o.name;
    }
    for (const [id, m] of S.marker) if (!da.has(id)) { m.remove(); S.marker.delete(id); }
  }
  function waehle(id) {
    S.gewaehlt = id;
    const o = S.orte.find((x) => x.id === id);
    if (!o) { $('#feld-ort').hidden = true; S.gewaehlt = null; zeichneMarker(); return; }
    $('#ort-name').textContent = o.name;
    $('#ort-art').innerHTML = ikon(o.kategorie) + `<span>${esc(katName(o.kategorie))}</span>`;
    $('#ort-notiz').textContent = o.notiz || '';
    $('#ort-wer').textContent = (o.geteilt ? 'Für ' + X.fuerWen() : 'Privat') + (eigen(o) ? '' : ' · von ' + X.name(o.user_id));
    $('#ort-bearbeiten').hidden = !eigen(o); $('#ort-loeschen').hidden = !eigen(o);
    $('#feld-ort').hidden = false; document.body.classList.add('ort-offen');
    zeichneMarker();
  }
  function schliesseOrt() { S.gewaehlt = null; $('#feld-ort').hidden = true; document.body.classList.remove('ort-offen'); zeichneMarker(); }
  $('#ort-zu').addEventListener('click', schliesseOrt);
  $('#ort-route').addEventListener('click', () => {
    const id = S.gewaehlt; zeigeReiter('route');
    $('#route-ziel').value = 'ort:' + id;
    if ($('#route-start').value === 'ort:' + id) $('#route-start').value = 'pos';
    berechne();
  });
  $('#ort-bearbeiten').addEventListener('click', () => { const o = S.orte.find((x) => x.id === S.gewaehlt); if (o && eigen(o)) oeffneFenster(o); });
  $('#ort-loeschen').addEventListener('click', async () => {
    if (X.nurMitNetz()) return;
    const o = S.orte.find((x) => x.id === S.gewaehlt); if (!o || !eigen(o)) return;
    if (!(await X.frage(`„${o.name}“ löschen?`, 'Das lässt sich nicht rückgängig machen.'))) return;
    if (await X.warteAuf($('#ort-loeschen'), 'Wird gelöscht …', () => loescheOrt(o)) && S.gewaehlt === o.id) schliesseOrt();
  });

  // Liste
  function zeichneListe() {
    const q = ($('#orte-suche').value || '').toLowerCase().trim();
    const l = S.orte.filter((o) => !q || o.name.toLowerCase().includes(q) || (o.notiz || '').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    $('#orte-liste').innerHTML = l.length ? l.map((o) => `<li data-id="${esc(o.id)}" role="button" tabindex="0">${ikon(o.kategorie)}<div><div class="titel">${esc(o.name)}</div><div class="unter">${esc(katName(o.kategorie))}${o.geteilt ? ' · für ' + X.fuerWen() : ''}${eigen(o) ? '' : ' · von ' + esc(X.name(o.user_id))}</div></div></li>`).join('')
      : `<li class="leer">${S.orte.length ? 'Nichts gefunden.' : 'Noch keine Orte. Rechtsklick (iPhone: lange drücken) auf die Karte markiert einen Ort.'}</li>`;
  }
  $('#orte-suche').addEventListener('input', zeichneListe);
  $('#orte-liste').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    const o = S.orte.find((x) => x.id === li.dataset.id); if (!o) return;
    map.flyTo({ center: [o.lon, o.lat], zoom: Math.max(map.getZoom(), 16), duration: 900, offset: matchMedia('(max-width: 820px)').matches ? [0, -Math.round(map.getContainer().clientHeight * 0.22)] : [0, 0] });
    waehle(o.id);
  });

  // ------------------------------------------------------------------ Ort anlegen / bearbeiten
  let fKat = 'sonstiges';
  function oeffneFenster(o, pos) {
    if (X.nurMitNetz()) return;
    S.bearbeite = o || null; S.neuPos = pos || (o ? { lat: o.lat, lon: o.lon } : null);
    $('#fenster-ort').label = o ? 'Ort bearbeiten' : 'Ort markieren';
    $('#f-name').value = o ? o.name : '';
    $('#f-notiz').value = o ? o.notiz || '' : '';
    $('#f-geteilt').textContent = `Für ${X.fuerWen()} sichtbar`; $('#f-geteilt').checked = o ? !!o.geteilt : false;
    fKat = o ? o.kategorie : 'sonstiges';
    $('#f-kategorie').innerHTML = KAT.map((k) => `<button type="button" data-k="${k.id}" aria-pressed="${k.id === fKat}" class="${k.id === fKat ? 'aktiv' : ''}">${ikon(k.id)}${k.name}</button>`).join('');
    $('#fenster-ort').open = true;
  }
  $('#f-kategorie').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    fKat = b.dataset.k; $$('#f-kategorie button').forEach((x) => waehlt(x, x === b));
  });
  $('#fenster-ort').addEventListener('wa-after-show', () => $('#f-name').focus());
  $('#form-ort').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#f-name').value.trim(); if (!name) return;
    const daten = { name, kategorie: fKat, notiz: $('#f-notiz').value.trim(), lat: S.neuPos.lat, lon: S.neuPos.lon, geteilt: $('#f-geteilt').checked };
    // Das Fenster bleibt offen, bis der Server geantwortet hat: Scheitert es, ist nichts verloren
    const pos = S.neuPos, o = await X.warteAuf(e.target.querySelector('[type="submit"]'), 'Wird gespeichert …', () => (S.bearbeite ? aendereOrt(S.bearbeite, daten) : neuerOrt(daten)));
    if (!o) return;
    if (S.neuPos === pos) $('#fenster-ort').open = false;
    waehle(o.id);
  });
  function setzenModus(an) {
    S.setzen = an; document.body.classList.toggle('setzen', an);
    $('#knopf-neu').textContent = an ? 'Auf die Karte tippen …' : 'Ort markieren';
  }
  $('#knopf-neu').addEventListener('click', () => { if (S.setzen || !X.nurMitNetz()) setzenModus(!S.setzen); });

  map.on('contextmenu', (e) => { e.preventDefault(); oeffneFenster(null, { lat: e.lngLat.lat, lon: e.lngLat.lng }); });
  // Langes Drücken (iPhone)
  let druckT = 0, druckStart = null;
  map.on('touchstart', (e) => {
    if (e.originalEvent.touches.length !== 1) { clearTimeout(druckT); return; }
    druckStart = e.point; const ll = e.lngLat;
    druckT = setTimeout(() => { oeffneFenster(null, { lat: ll.lat, lon: ll.lng }); }, 600);
  });
  map.on('touchmove', (e) => { if (druckStart && (Math.abs(e.point.x - druckStart.x) > 8 || Math.abs(e.point.y - druckStart.y) > 8)) clearTimeout(druckT); });
  map.on('touchend', () => clearTimeout(druckT));
  map.on('touchcancel', () => clearTimeout(druckT));   // vom Rand aus gewischt
  map.on('movestart', () => clearTimeout(druckT));

  map.on('click', (e) => {
    const pos = { lat: e.lngLat.lat, lon: e.lngLat.lng };
    if (S.klickZiel) { setzePunkt(S.klickZiel, pos); return; }
    if (S.setzen) { setzenModus(false); oeffneFenster(null, pos); return; }
    if (S.gewaehlt) schliesseOrt();
  });

  // ------------------------------------------------------------------ Orte speichern (Supabase, Tabelle orte)
  function sichern() { lokal.set('orte-' + X.user.id, S.orte); zeichneFilter(); zeichneMarker(); if (!$('[data-feld="orte"]').hidden) zeichneListe(); }
  const zeile = (o) => ({ name: o.name, kategorie: o.kategorie, notiz: o.notiz || '', lat: o.lat, lon: o.lon, geteilt: !!o.geteilt });
  async function neuerOrt(d) {
    const { data, error } = await X.sb.from('orte').insert(zeile(d)).select().single();
    if (error) { meldung('Nicht gespeichert: ' + error.message, 4000); return null; }
    S.orte.push(data); sichern(); meldung('„' + data.name + '“ markiert');
    return data;
  }
  async function aendereOrt(alt, d) {
    const geaendert = new Date().toISOString();
    const { error } = await X.sb.from('orte').update({ ...zeile(d), geaendert }).eq('id', alt.id);
    if (error) { meldung('Nicht gespeichert: ' + error.message, 4000); return null; }
    Object.assign(alt, d, { geaendert }); sichern(); return alt;
  }
  async function loescheOrt(o) {
    const { error } = await X.sb.from('orte').delete().eq('id', o.id);
    if (error) { meldung('Löschen fehlgeschlagen: ' + error.message, 4000); return false; }
    S.orte = S.orte.filter((x) => x.id !== o.id); sichern(); return true;
  }
  async function orteLaden() {
    const { data, error } = await orteHolen(X.sb);
    if (error && X.ohneNetz()) return;   // die gemerkten Orte stehen schon da
    if (error) { meldung('Orte konnten nicht geladen werden: ' + error.message, 4000); return; }
    S.orte = data; sichern(); if (S.gewaehlt) waehle(S.gewaehlt);
  }

  // ------------------------------------------------------------------ Stadtgrenze München
  const GRENZE_KEY = 'grenze-muenchen-v1';
  function gebietDaten() {
    if (!S.grenze) return leer();
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], S.grenze] } };
  }
  let grenzeLaeuft = null;
  function grenzeLaden() {
    if (S.grenze) { if (map.getSource('gebiet')) map.getSource('gebiet').setData(gebietDaten()); return Promise.resolve(S.grenze); }
    if (grenzeLaeuft) return grenzeLaeuft;
    grenzeLaeuft = (async () => {
      let ring = (await idb.get(GRENZE_KEY)) || null;
      if (!ring) {
        const q = '[out:json][timeout:60];relation(' + CFG.grenzeRelation + ');out geom;';
        for (const url of CFG.overpass) {
          try {
            const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
            if (!r.ok) continue;
            const ringe = W.ringeAusRelation(await r.json());
            if (ringe.length) { ring = W.vereinfache(ringe[0], 0.0003); break; }
          } catch (e) { /* nächster Server */ }
        }
        if (ring) await idb.set(GRENZE_KEY, ring);
      }
      if (ring) { S.grenze = ring; if (map.getSource('gebiet')) map.getSource('gebiet').setData(gebietDaten()); }
      return ring;
    })().finally(() => { grenzeLaeuft = null; });
    return grenzeLaeuft;
  }
  /** In München? Mit geladener Stadtgrenze genau, sonst über das Kartenrechteck. */
  function inMuenchen(p) {
    if (S.grenze) return W.imPolygon(S.grenze, p.lat, p.lon);
    const m = CFG.muenchen; return p.lat >= m.s && p.lat <= m.n && p.lon >= m.w && p.lon <= m.o;
  }

  // ------------------------------------------------------------------ Straßendaten & Wegfinder
  const DATEN_KEY = 'strassen-v2-' + Object.values(CFG.gebiet).join('_');
  let ladeLaeuft = null;
  function datenInfo(t, fehler) {
    for (const id of ['#route-daten', '#daten-info']) { const el = $(id); el.textContent = t; el.classList.toggle('fehler', !!fehler); }
  }
  function datenLaden(neu) {
    if (S.daten && !neu) return Promise.resolve(S.daten);
    if (ladeLaeuft) return ladeLaeuft;
    ladeLaeuft = (async () => {
      if (!neu) {
        const c = await idb.get(DATEN_KEY);
        if (c && c.daten) { S.daten = c.daten; S.graphen = {}; datenInfo(infoText(c)); return S.daten; }
      }
      const g = CFG.gebiet;
      const q = `[out:json][timeout:180];way["highway"]["area"!="yes"](${g.s},${g.w},${g.n},${g.o});(._;>;);out body qt;`;
      let letzterFehler = null;
      // 1) fertige Datei im Repo (daten/strassen.json, schon kompakt), 2) Notfall: Overpass-Server nacheinander
      const quellen = [{ url: 'daten/strassen.json?v=1' }, ...CFG.overpass.map((url) => ({ url, post: true }))];
      for (const qu of quellen) {
        try {
          if (qu.post) datenInfo('Lade Straßendaten von OpenStreetMap … (einmalig, bis zu 1–2 Minuten)');
          const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), qu.post ? 200000 : 30000);
          const r = await fetch(qu.url, qu.post ? { method: 'POST', signal: ctl.signal, body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : { signal: ctl.signal });
          clearTimeout(t);
          if (!r.ok) throw new Error(qu.post ? 'Server ausgelastet (' + r.status + ')' : 'keine Datei');
          const json = await r.json();
          const daten = json.version === 1 && Array.isArray(json.lat) ? json : W.kompakt(json);
          const eintrag = { zeit: Date.now(), daten };
          await idb.set(DATEN_KEY, eintrag);
          S.daten = daten; S.graphen = {};
          datenInfo(infoText(eintrag));
          return daten;
        } catch (e) { letzterFehler = e; }
      }
      datenInfo('Straßendaten gerade nicht erreichbar (' + (letzterFehler && letzterFehler.message) + '). In ein paar Minuten erneut versuchen.', true);
      throw letzterFehler;
    })().finally(() => { ladeLaeuft = null; });
    return ladeLaeuft;
  }
  const infoText = () => '';
  $('#knopf-daten').addEventListener('click', (e) => X.warteAuf(e.currentTarget, 'Wird geladen …', () => datenLaden(true).catch(() => {}), 'graebt'));
  function graph(modus, eintrag) {
    const key = (eintrag ? eintrag.key : 'pasing') + ':' + modus;
    if (!S.graphen[key]) S.graphen[key] = W.baueGraph(eintrag ? eintrag.daten : S.daten, modus);
    return S.graphen[key];
  }

  // Außerhalb von Pasing-Obermenzing: Straßen rund um Start und Ziel live nachladen (einmal, dann gespeichert)
  const BOXEN_KEY = 'strassen-boxen-v1', MAX_BOXEN = 6;
  const boxName = (b) => [b.s, b.w, b.n, b.o].map((x) => x.toFixed(2)).join('_');
  async function datenFuer(a, b) {
    if (imGebiet(a) && imGebiet(b)) { await datenLaden(false); return null; }       // fertige Datei im Repo
    if (!inMuenchen(a) || !inMuenchen(b)) throw new Error((inMuenchen(a) ? 'Ziel' : 'Start') + ' liegt außerhalb von München (rot gestrichelt)');
    const box = W.routenBox(a, b);
    if (!box) throw new Error('Strecke zu lang für den Wegfinder – höchstens etwa 8 km Luftlinie.');
    const liste = (await idb.get(BOXEN_KEY)) || [];
    const treffer = liste.find((x) => W.enthaelt(x.box, box));
    if (treffer) {
      if (S.boxen[treffer.key]) return S.boxen[treffer.key];
      const c = await idb.get('strassen-box-' + treffer.key);
      if (c) { S.boxen[treffer.key] = c; return c; }
    }
    const q = `[out:json][timeout:180];way["highway"]["area"!="yes"](${box.s},${box.w},${box.n},${box.o});(._;>;);out body qt;`;
    let fehler = null;
    for (const url of CFG.overpass) {
      try {
        datenInfo('Lade Straßen für diese Strecke von OpenStreetMap … (einmalig, bis zu 1 Minute)');
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 120000);
        const r = await fetch(url, { method: 'POST', signal: ctl.signal, body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        clearTimeout(t);
        if (!r.ok) throw new Error('Server ausgelastet (' + r.status + ')');
        const eintrag = { key: boxName(box), box, daten: W.kompakt(await r.json()) };
        await idb.set('strassen-box-' + eintrag.key, eintrag);
        const neu = [{ key: eintrag.key, box }, ...liste.filter((x) => x.key !== eintrag.key)];
        for (const alt of neu.slice(MAX_BOXEN)) await idb.set('strassen-box-' + alt.key, null);   // ältere Strecken vergessen
        await idb.set(BOXEN_KEY, neu.slice(0, MAX_BOXEN));
        S.boxen[eintrag.key] = eintrag; datenInfo('');
        return eintrag;
      } catch (e) { fehler = e; }
    }
    datenInfo('');
    throw new Error('Straßen gerade nicht erreichbar' + (fehler && fehler.message ? ' (' + fehler.message + ')' : '') + ' – in ein paar Minuten erneut versuchen.');
  }

  $$('#modi button').forEach((b) => b.addEventListener('click', () => {
    S.modus = b.dataset.modus; $$('#modi button').forEach((x) => waehlt(x, x === b));
    if (!$('#route-ergebnis').hidden) berechne();
  }));
  function fuellePunktWahl() {
    for (const w of ['start', 'ziel']) {
      const sel = $('#route-' + w), alt = sel.value;
      const orte = S.orte.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
      sel.innerHTML = `<option value="pos">◎ Mein Standort</option>` +
        `<option value="karte">⌖ ${S.punkte[w] ? 'Punkt auf der Karte' : 'Auf der Karte wählen …'}</option>` +
        orte.map((o) => `<option value="ort:${esc(o.id)}">${esc(o.name)}</option>`).join('');
      if (alt && Array.from(sel.options).some((x) => x.value === alt)) sel.value = alt;
      else if (w === 'ziel' && orte.length) sel.value = 'ort:' + orte[0].id;
    }
  }
  $$('[data-klick]').forEach((b) => b.addEventListener('click', () => {
    const w = b.dataset.klick;
    S.klickZiel = S.klickZiel === w ? null : w;
    $$('[data-klick]').forEach((x) => x.classList.toggle('wartet', x.dataset.klick === S.klickZiel));
    document.body.classList.toggle('setzen', !!S.klickZiel);
    if (S.klickZiel) meldung((w === 'start' ? 'Start' : 'Ziel') + ': auf die Karte klicken');
  }));
  $('#route-start').addEventListener('change', (e) => { if (e.target.value === 'karte' && !S.punkte.start) $('[data-klick="start"]').click(); });
  $('#route-ziel').addEventListener('change', (e) => { if (e.target.value === 'karte' && !S.punkte.ziel) $('[data-klick="ziel"]').click(); });
  const punktMarker = {};
  function setzePunkt(w, pos, still) {
    S.punkte[w] = pos; S.klickZiel = null;
    $$('[data-klick]').forEach((x) => x.classList.remove('wartet')); document.body.classList.remove('setzen');
    fuellePunktWahl(); $('#route-' + w).value = 'karte';
    if (punktMarker[w]) punktMarker[w].remove();
    const el = document.createElement('div'); el.className = 'punkt-mk ' + w;
    punktMarker[w] = new maplibregl.Marker({ element: el }).setLngLat([pos.lon, pos.lat]).addTo(map);
    if (!still && S.punkte.start && S.punkte.ziel) berechne();
  }
  function standort() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) { rej(new Error('Kein GPS')); return; }
      navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), (e) => rej(e), { enableHighAccuracy: true, timeout: 10000 });
    });
  }
  async function punkt(w) {
    const v = $('#route-' + w).value;
    if (v === 'pos') return standort();
    if (v === 'karte') { if (!S.punkte[w]) throw new Error('Bitte ' + (w === 'start' ? 'Start' : 'Ziel') + ' auf der Karte wählen'); return S.punkte[w]; }
    const o = S.orte.find((x) => 'ort:' + x.id === v); if (!o) throw new Error('Ort nicht gefunden');
    return { lat: o.lat, lon: o.lon };
  }
  const fmtKm = (m) => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 1 : 2).replace('.', ',') + '<small>km</small>' : Math.round(m) + '<small>m</small>';
  const fmtMin = (s) => s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round((s % 3600) / 60) + ' min';
  function imGebiet(p) { const g = CFG.gebiet; return p.lat >= g.s && p.lat <= g.n && p.lon >= g.w && p.lon <= g.o; }

  $('#knopf-route').addEventListener('click', (e) => X.warteAuf(e.currentTarget, 'Wird berechnet …', berechne, 'graebt'));

  async function berechne() {
    try {
      const [a, b] = await Promise.all([punkt('start'), punkt('ziel')]);
      if (!imGebiet(a) || !imGebiet(b)) await grenzeLaden();
      const eintrag = await datenFuer(a, b);
      const g = graph(S.modus, eintrag);
      const na = W.naechster(g, a.lat, a.lon), nb = W.naechster(g, b.lat, b.lon);
      if (!na || !nb) throw new Error('Kein passender Weg in der Nähe');
      const r = W.aStern(g, na.i, nb.i);
      if (!r) throw new Error('Kein Weg gefunden – mit diesem Verkehrsmittel nicht erreichbar');
      S.letzteRoute = { r, a, b, na, nb, g };
      zeigeRoute(S.letzteRoute);
      navStart(fmtKm(gesamtVorab(r, na, nb)).replace(/<[^>]+>/g, ' '), fmtMin(W.dauer(r, S.modus) + (na.meter + nb.meter) / (5 / 3.6)));
      const gesamtM = r.meter + na.meter + nb.meter;
      const sek = W.dauer(r, S.modus) + (na.meter + nb.meter) / (5 / 3.6);
      const e = $('#route-ergebnis'); e.hidden = false;
      e.innerHTML = `<div class="gross">${fmtKm(gesamtM)} <small>· ${fmtMin(sek)}</small></div>` +
        `<ol>${r.strassen.filter((s) => s.meter >= 15).map((s) => `<li>${esc(s.name)}<span>${Math.round(s.meter)} m</span></li>`).join('')}</ol>`;
    } catch (err) {
      const e = $('#route-ergebnis'); e.hidden = false; e.innerHTML = `<div class="hinweis fehler" style="margin:0">${esc(err.message || 'Standort nicht verfügbar')}</div>`;
    }
  }
  const gesamtVorab = (r, na, nb) => r.meter + na.meter + nb.meter;
  function zeigeRoute(R) {
    if (!map.getSource('route')) return;
    const { r, a, b, g } = R, d = g.d;
    const koord = r.pfad.map((i) => [d.lon[i], d.lat[i]]);
    S.routeKoord = [[a.lon, a.lat], ...koord, [b.lon, b.lat]];
    const feats = [
      { type: 'Feature', geometry: { type: 'LineString', coordinates: koord } },
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [[a.lon, a.lat], koord[0]] } },
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [koord[koord.length - 1], [b.lon, b.lat]] } },
    ];
    map.getSource('route').setData({ type: 'FeatureCollection', features: feats });
    for (const [w, p] of [['start', a], ['ziel', b]]) {
      if (punktMarker[w]) punktMarker[w].remove();
      const el = document.createElement('div'); el.className = 'punkt-mk ' + w;
      punktMarker[w] = new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(map);
    }
    const bb = koord.reduce((m, c) => [[Math.min(m[0][0], c[0]), Math.min(m[0][1], c[1])], [Math.max(m[1][0], c[0]), Math.max(m[1][1], c[1])]], [[a.lon, a.lat], [a.lon, a.lat]]);
    const schmal = window.innerWidth <= 820;
    map.fitBounds(bb, { padding: schmal ? { top: 90, bottom: window.innerHeight * 0.5, left: 30, right: 30 } : { top: 110, bottom: 90, left: 400, right: 100 }, maxZoom: 17, duration: 900, pitch: map.getPitch(), bearing: map.getBearing() });
  }

  // ------------------------------------------------------------------ Route verfolgen (eigener Standort nur während einer Route)
  let navWatch = null, ichMarker = null, folgen = false;
  function navStart(gesamt, dauer) {
    $('#nav-text').textContent = `${gesamt.trim()} · ${dauer}`;
    $('#nav-rest').textContent = 'Route';
    $('#nav-leiste').hidden = false;
    if (window.innerWidth <= 820) $('#feld-links').classList.add('zu');
    if (navWatch === null && navigator.geolocation) {
      navWatch = navigator.geolocation.watchPosition(position, () => { $('#nav-rest').textContent = 'Standort aus'; }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    }
  }
  function position(p) {
    const ll = [p.coords.longitude, p.coords.latitude];
    if (!ichMarker) { const el = document.createElement('div'); el.className = 'ich-mk'; ichMarker = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); }
    else ichMarker.setLngLat(ll);
    if (folgen) map.easeTo({ center: ll, duration: 800 });
    // Restweg: nächster Punkt auf der Route, ab dort bis zum Ziel
    const k = S.routeKoord; if (!k || !k.length) return;
    let bi = 0, bd = Infinity;
    for (let i = 0; i < k.length; i++) { const dd = W.distanz(ll[1], ll[0], k[i][1], k[i][0]); if (dd < bd) { bd = dd; bi = i; } }
    let rest = bd;
    for (let i = bi; i + 1 < k.length; i++) rest += W.distanz(k[i][1], k[i][0], k[i + 1][1], k[i + 1][0]);
    $('#nav-rest').textContent = rest < 25 ? 'Ziel erreicht' : 'Noch ' + fmtKm(rest).replace(/<[^>]+>/g, ' ').trim();
  }
  function navEnde() {
    if (navWatch !== null) { navigator.geolocation.clearWatch(navWatch); navWatch = null; }
    if (ichMarker && ortWatch === null) { ichMarker.remove(); ichMarker = null; }
    folgen = false; $('#nav-folgen').classList.remove('aktiv');
    $('#nav-leiste').hidden = true; $('#route-ergebnis').hidden = true;
    S.letzteRoute = null; S.routeKoord = null;
    if (map.getSource('route')) map.getSource('route').setData(leer());
    for (const w of ['start', 'ziel']) if (punktMarker[w]) { punktMarker[w].remove(); punktMarker[w] = null; }
    S.punkte = { start: null, ziel: null };
  }
  $('#nav-ende').addEventListener('click', navEnde);
  $('#nav-folgen').addEventListener('click', () => {
    folgen = !folgen; $('#nav-folgen').classList.toggle('aktiv', folgen);
    if (folgen && ichMarker) map.easeTo({ center: ichMarker.getLngLat(), zoom: Math.max(map.getZoom(), 16.5), duration: 800 });
    if (folgen && !ichMarker) meldung('Warte auf deinen Standort …');
  });
  map.on('dragstart', () => { if (folgen) { folgen = false; $('#nav-folgen').classList.remove('aktiv'); } });

  // ------------------------------------------------------------------ Eigener Standort (Knopf ◎)
  // Einmal tippen: Standort als Punkt anzeigen und hinfahren · nochmal tippen: ausblenden
  let ortWatch = null;
  function standortAus() {
    if (ortWatch !== null) { navigator.geolocation.clearWatch(ortWatch); ortWatch = null; }
    if (ichMarker && navWatch === null) { ichMarker.remove(); ichMarker = null; }
    $('#standort').classList.remove('aktiv', 'sucht');
  }
  $('#standort').addEventListener('click', () => {
    if (ortWatch !== null) {
      if (ichMarker && !map.getBounds().contains(ichMarker.getLngLat())) { map.easeTo({ center: ichMarker.getLngLat(), duration: 800 }); return; }   // außer Sicht: erst hinfahren
      standortAus(); return;
    }
    if (!navigator.geolocation) { meldung('Dieses Gerät kann den Standort nicht bestimmen'); return; }
    $('#standort').classList.add('aktiv', 'sucht');
    let erstes = true;
    ortWatch = navigator.geolocation.watchPosition((p) => {
      $('#standort').classList.remove('sucht');
      const ll = [p.coords.longitude, p.coords.latitude];
      if (!ichMarker) { const el = document.createElement('div'); el.className = 'ich-mk'; ichMarker = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); }
      else ichMarker.setLngLat(ll);
      if (navWatch !== null) position(p);
      if (erstes) { erstes = false; map.easeTo({ center: ll, zoom: Math.max(map.getZoom(), 16), duration: 900 }); }
    }, (e) => {
      meldung(e.code === 1 ? 'Standort nicht erlaubt – in den iPhone-Einstellungen unter Datenschutz → Ortungsdienste erlauben' : 'Standort gerade nicht verfügbar', 5000);
      standortAus();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  });

  // ------------------------------------------------------------------ Einstellungen: Ansicht
  $('#opt-3d').checked = lokal.get('3d', true);
  $('#opt-3d').addEventListener('change', (e) => {
    lokal.set('3d', e.target.checked);
    for (const l of map.getStyle().layers) if (l.type === 'fill-extrusion') map.setLayoutProperty(l.id, 'visibility', e.target.checked ? 'visible' : 'none');
    map.easeTo({ pitch: e.target.checked ? CFG.start.pitch : 0, duration: 600 });
  });


  // ------------------------------------------------------------------ Tasten
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('#ansicht-karte').hidden) return;
    if ($('#fenster-ort').open || $('#bestaetigen').open) return;   // Dialog schließt sich selbst
    if (S.klickZiel || S.setzen) { S.klickZiel = null; setzenModus(false); $$('[data-klick]').forEach((x) => x.classList.remove('wartet')); document.body.classList.remove('setzen'); return; }
    if (S.gewaehlt) schliesseOrt();
  });

  raus = (sichtbar) => { const neu = S.orte.filter(sichtbar); if (neu.length === S.orte.length) return; S.orte = neu; if (S.gewaehlt && !neu.some((o) => o.id === S.gewaehlt)) schliesseOrt(); sichern(); };

  // ------------------------------------------------------------------ Start
  zeichneFilter(); zeichneMarker();
  orteLaden();
  window.__karte = { S, map, berechne, datenLaden, W };
  }

  /** Größe nur anpassen, wenn die Karte zu sehen ist und sich etwas geändert hat – nicht versteckt und nicht unter dem Finger. */
  function passen() {
    const el = $('#karte-map'), b = el.clientWidth, h = el.clientHeight; if (!map || !b || document.body.classList.contains('wischt')) return;
    const c = map.getCanvas(); if (c.clientWidth !== b || c.clientHeight !== h) map.resize();
  }
  new ResizeObserver(passen).observe($('#karte-map'));

  return {
    start, voraus,
    gestartet: () => !!map,
    vorschau,
    /** Gemerkte Orte, die niemand mehr sehen darf, vom Gerät nehmen, auch aus der offenen Karte */
    nurSichtbare(uid, sichtbar) {
      const alt = lokal.get('orte-' + uid, []), neu = alt.filter(sichtbar); if (neu.length < alt.length) lokal.set('orte-' + uid, neu);
      if (raus) raus(sichtbar);
    },
    zeigen() { if (map) setTimeout(passen, 30); },
    neuLaden() { if (window.__karte) window.__karte.datenLaden(true).catch(() => {}); },
  };
})();

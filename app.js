/* HaseBau (früher Hasenbau, Hasezähler, HaseDB) – Web-App für Mac und iPhone, mehrere Personen in Gruppen.
 * Sorten je Gruppe (Lucas + patong teilen eine Liste) mit Reviews je Person, Statistik,
 * Smoke-Counter je Person mit Vergleich aller, Karte (Orte für alle oder für die eigene Gruppe).
 * Gezählt werden Gras (rauchtage), Zigaretten, Bier … (zaehltage), siehe arten.js.
 * Daten: Supabase (Tabellen hases, reviews, rauchtage, zaehltage, gewohnheiten, ziele, profile, orte, challenges, challenge_teilnahme). Logik ohne Oberfläche: logik.js */
import * as F from './welt/formen.js?v=33';
import { kopfbild } from './welt/szene.js?v=33';
import { Welt } from './welt/welt.js?v=33';
import { Seiten } from './seiten.js?v=33';
import { rege } from './symbole.js?v=33';
import { griff } from './griff.js?v=33';
import { gefuehl } from './gefuehl.js?v=33';
import { erinnerung, ZEITEN, SATZ } from './erinnerung.js?v=33';
import { ablagen, verbindung, netzFehler, fremdeEintraege, verwirfFremde, vergissStaende, hatStand, entwuerfe, vergissEntwuerfe } from './ablage.js?v=33';
import { ARTEN, ALLE, zaehlt, verfolgte } from './arten.js?v=33';
import { hintergrund } from './speichern.js?v=33';
import { warteAuf, snoopWartet, wartet, pause } from './warten.js?v=33';
import { bildAlsPng, teile, texte, BREITE, HOEHE } from './rueckblick.js?v=33';

(function () {
  const C = window.HASE_CONFIG, L = window.Logik;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const zahl = (v, n) => Number(v).toFixed(n == null ? 1 : n).replace('.', ',');
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const WT_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const langesDatum = (d) => `${WT[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]} ${d.getFullYear()}`;

  // Schlechtes Netz antwortet manchmal nie: nach 15 Sekunden gilt eine Anfrage als gescheitert
  const mitFrist = (u, o) => { const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 15000); return fetch(u, { ...o, signal: ab.signal }).finally(() => clearTimeout(uhr)); };
  const sb = window.supabase.createClient(C.supabaseUrl.replace(/\/rest\/v1\/?$/, ''), C.supabaseKey, { global: { fetch: mitFrist } });
  const warte = (ms) => new Promise((f) => setTimeout(f, ms));

  const Z = {
    user: null, profile: {}, gruppe: {}, hases: [], tage: {}, ansicht: 'start',
    sort: { k: 'name', um: false }, getrennt: false, ohne: false,   // getrennt = kein Stand da, ohne = nur der gemerkte, das Laden ist gescheitert
    laedt: false, dauert: false, roh: null,   // laedt = der gemerkte steht da, der frische ist unterwegs. dauert = ein Laden braucht über 3 s. roh = Serverstand ohne Ungespeichertes
    filter: { name: '', thcMin: null, thcMax: null, terpene: [], bestrahlt: null, mitReview: null },
    art: 'gras', nacht: '', mehr: null, mehrFehlt: false, gewohnheiten: {}, ziele: {},   // art = gewählt auf Start und in Smoke. nacht = gestern, solange nachts dafür gezählt wird. mehr = Tage je weiterer Art und Person, null = gibt es nicht
    monat: null, tag: null, vglTage: 30, vglSort: 'serie', vglMit: null,
  };

  let meldungT = 0;
  /** Kurze Meldung unten/oben – als Popover im Top-Layer, damit sie auch über offenen Dialogen steht. zurueck = Knopf „Rückgängig“. */
  function meldung(t, ms, zurueck) {
    const el = $('#meldung'), k = $('#meldung-knopf'); $('#meldung-text').textContent = t; el.hidden = false;
    k.hidden = !zurueck; k.onclick = zurueck ? () => { el.hidden = true; try { if (el.hidePopover) el.hidePopover(); } catch (e) { /* egal */ } k.onclick = null; zurueck(); } : null;
    try { if (el.showPopover && !el.matches(':popover-open')) el.showPopover(); } catch (e) { /* ältere Browser: normal anzeigen */ }
    clearTimeout(meldungT);
    meldungT = setTimeout(() => { el.hidden = true; try { if (el.hidePopover) el.hidePopover(); } catch (e) { /* egal */ } }, ms || 2600);
  }

  // ------------------------------------------------------------------ Symbole, Kopfbilder, Diagramme, Rückfrage
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-s]').forEach((e) => { e.innerHTML = F.SYMBOL[e.dataset.s]; });
  /** Kopfbild einer Seite – nur neu zeichnen, wenn sich etwas geändert hat. */
  function bild(id, art, o) { const el = $(id), k = JSON.stringify([art, o]); if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = kopfbild(art, o); } }

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  if (window.Chart) {
    const D = Chart.defaults;
    D.font.family = css('--schrift'); D.font.size = 12; D.color = css('--text-2'); D.borderColor = css('--rand');
    D.plugins.legend.display = false;
    Object.assign(D.plugins.tooltip, { backgroundColor: css('--creme'), cornerRadius: 14, titleColor: css('--grund'), bodyColor: css('--grund'), bodyFont: { size: 14, weight: 600 }, padding: 12, displayColors: false, caretSize: 0 });
    D.elements.bar.borderRadius = 7; D.elements.bar.borderSkipped = false;
    D.animation.duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160;
  }
  const diagramme = new Map();
  /** Säulendiagramm (Chart.js) in el. reihen: [{ daten:[…] }] – Reihe 0 = du (Akzent), Reihe 1 = Vergleich (gedeckt). tips(i) = Text beim Antippen. */
  function saeulen(el, labels, reihen, tips, opts) {
    opts = opts || {};
    if (diagramme.has(el.id)) { diagramme.get(el.id).destroy(); diagramme.delete(el.id); }
    if (!window.Chart) { el.innerHTML = '<p class="leise">Diagramm nicht geladen.</p>'; return; }
    el.innerHTML = '<div class="diagramm"><canvas></canvas></div>';
    const farben = opts.farbe ? [opts.farbe] : [css('--akzent'), css('--daten')];
    // Eine Reihe: gedeckt, nur der höchste Wert trägt den Akzent. Zwei Reihen: du im Akzent, Vergleich gedeckt.
    const spitze = (d) => { const i = d.indexOf(Math.max(...d)); return d.map((x, j) => (x > 0 && j === i ? css('--akzent') : css('--daten'))); };
    diagramme.set(el.id, new Chart(el.querySelector('canvas'), {
      type: 'bar',
      data: { labels, datasets: reihen.map((r, k) => ({ data: r.daten, backgroundColor: !opts.farbe && reihen.length === 1 ? spitze(r.daten) : farben[k] || css('--daten'), hoverBackgroundColor: css('--text'), barPercentage: reihen.length > 1 ? 0.9 : 0.72, categoryPercentage: 0.8 })) },
      options: {
        responsive: true, maintainAspectRatio: false, ...((vorab || stumm) && { animation: false }),
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: opts.labels || 15 } },
          y: { display: !opts.schlicht, beginAtZero: true, border: { display: false }, grid: { color: css('--rand') }, ticks: { precision: 0, maxTicksLimit: 4 } },
        },
        plugins: { tooltip: { filter: (c) => c.datasetIndex === 0, callbacks: { title: () => '', label: (c) => tips(c.dataIndex) } } },
      },
    }));
  }

  /** Rückfrage vor dem Löschen (Dialog statt confirm()). Liefert true bei „Löschen“. ja = anderer Knopftext für etwas, das nichts löscht (rot = löscht doch). */
  function frage(titel, text, ja, rot, nein) {
    const d = $('#bestaetigen'), k = $('#bestaetigen-ja'); $('#bestaetigen-nein').textContent = nein || 'Abbrechen';
    k.textContent = ja || 'Löschen'; k.classList.toggle('loeschen', !ja || !!rot); k.classList.toggle('voll', !!ja && !rot);
    d.label = titel; $('#bestaetigen-text').textContent = text || '';
    pause(true);                                                               // jetzt wartet die App auf die Person
    return new Promise((fertig) => {
      let antwort = false;
      const ja = () => { antwort = true; d.open = false; };
      const nein = () => { d.open = false; };
      $('#bestaetigen-ja').onclick = ja; $('#bestaetigen-nein').onclick = nein;
      d.addEventListener('wa-after-hide', function zu(e) { if (e.target !== d) return; d.removeEventListener('wa-after-hide', zu); pause(false); fertig(antwort); });
      d.open = true;
    });
  }

  // Drawer: auf dem iPhone von unten, auf dem Mac von rechts
  const schmal = matchMedia('(max-width: 820px)');
  function drawerSeite() { for (const d of $$('wa-drawer')) d.placement = schmal.matches ? 'bottom' : 'end'; }
  drawerSeite(); schmal.addEventListener('change', drawerSeite);
  for (const d of $$('wa-drawer')) griff(d, ruhig);
  const Gefuehl = gefuehl(window);

  // ------------------------------------------------------------------ Personen
  const ich = () => Z.user.id;
  function name(uid) {
    if (Z.profile[uid]) return Z.profile[uid];
    if (uid === ich()) return (Z.user.email || 'Ich').split('@')[0];
    return 'Unbenannt';
  }
  const kuerzel = (uid) => name(uid).charAt(0).toUpperCase();
  const gruppeVon = (uid) => Z.gruppe[uid] || uid;
  /** Personen, die dieselbe Sortenliste teilen (Reviews). */
  const gruppe = () => personen().filter((p) => gruppeVon(p) === gruppeVon(ich()));
  function personen() {
    const ids = new Set([ich(), ...Object.keys(Z.profile), ...Object.keys(Z.tage)]);
    return [...ids].sort((a, b) => (a === ich() ? -1 : b === ich() ? 1 : name(a).localeCompare(name(b), 'de')));
  }

  // ------------------------------------------------------------------ Was gezählt wird (arten.js). Jede Art steht für sich, nichts wird über Arten zusammengezählt
  const meineArten = () => (Z.mehr ? verfolgte(Z.gewohnheiten[ich()]) : ['gras']);
  const aktArt = () => { const a = meineArten(); return a.includes(Z.art) ? Z.art : a[0]; };
  const verfolgt = (p, art) => (p === ich() ? meineArten().includes(art) : zaehlt(Z.gewohnheiten[p], art));
  const tageVon = (p, art) => (art === 'gras' ? Z.tage : (Z.mehr && Z.mehr[art]) || {})[p] || {};
  const meineZiele = (art) => (Z.ziele[ich()] || {})[art] || [];
  const nurGras = () => meineArten().join() === 'gras';
  /** Wort für einen freien Tag. Wer nur Gras zählt, liest „rauchfrei“ wie immer. */
  const freiWort = (art) => (art === 'gras' && nurGras() ? 'rauchfrei' : ARTEN[art].ohne);
  const gross = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const mitArt = (art, t) => (nurGras() ? t : `${ARTEN[art].name}: ${t}`);
  /** Der Tag, für den +1 zählt: heute, nachts auf Wunsch noch gestern. Ab 5 Uhr gilt immer heute. */
  const zaehltag = () => (Z.nacht && Z.nacht === L.nochGestern(new Date()) ? Z.nacht : L.iso(L.heute()));
  /** Tag in Worten, für Meldungen. Nachts immer mit Datum, damit klar ist, welcher gemeint ist. */
  function tagWort(k) {
    const d = L.ausIso(k), datum = `${d.getDate()}. ${MONATE[d.getMonth()]}`, h = L.iso(L.heute()), nachts = L.nochGestern(new Date());
    return k === h ? (nachts ? `Heute, ${datum}` : 'Heute') : nachts && k === nachts ? `Gestern, ${datum}` : datum;
  }
  /** Stand zum Ziel an einem Tag. Heute steht bei „höchstens“ noch nichts fest, darum nie „geschafft“. */
  function zielText(tage, ziele, k) {
    const g = L.grenzeAm(ziele, k), n = tage[k], h = L.iso(L.heute()); if (!g) return '';
    if (n > g) return `${n - g} über der Grenze`;
    if (k >= h) return n === 0 || n === g ? 'im Rahmen' : `noch ${g - (n || 0)} bis zur Grenze`;
    return n === undefined ? 'kein Eintrag' : 'geschafft';
  }
  /** Umschalter für Art und, von 0 bis 5 Uhr, für den Tag. Bleibt beim Neuzeichnen stehen, damit schnelle Tipps und der Fokus nichts verlieren. */
  function zeichneWahl(el, tag) {
    const arten = meineArten(), gestern = L.nochGestern(new Date()), key = arten.join() + gestern;
    el.hidden = arten.length < 2 && !gestern;
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.innerHTML = (arten.length > 1 ? `<div role="group" aria-label="Was zählen">${arten.map((a) => `<button data-art="${a}">${ARTEN[a].name}</button>`).join('')}</div>` : '')
        + (gestern ? `<div role="group" aria-label="Für welchen Tag zählen"><button data-nacht="">Heute</button><button data-nacht="${gestern}">Gestern</button></div>` : '');
    }
    for (const b of el.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.art ? b.dataset.art === aktArt() : tag === (b.dataset.nacht || L.iso(L.heute()))));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.wahl [data-art], .wahl [data-nacht]'); if (!b) return;
    Gefuehl.tipp(8);
    if (b.dataset.art) Z.art = b.dataset.art;
    else { const g = L.nochGestern(new Date()), h = L.heute(); Z.nacht = b.dataset.nacht && g; Z.tag = Z.nacht || L.iso(h); const d = L.ausIso(Z.tag); Z.monat = new Date(d.getFullYear(), d.getMonth(), 1); }
    zeichne();
  });

  // ------------------------------------------------------------------ Laden
  let A = null, H = null, ladeNr = 0;   // A = Ablage je Art: gemerkter Stand und wartende Einträge des angemeldeten Kontos (ablage.js). H = was gerade dahinter gespeichert wird (speichern.js)
  const ohneNetz = () => !navigator.onLine || Z.ohne;
  /** Sorten, Reviews, Karte, Challenge und Profil sind ohne Netz nur lesbar. */
  function nurMitNetz() { if (!ohneNetz()) return false; meldung('Geht nur mit Netz'); if (navigator.onLine) neuZeichnen(); return true; }

  /** true = neuer Stand. Sonst bleibt stehen, was da ist. */
  async function laden() {
    const seit = A.beginn(), hier = H.beginn(), nr = ++ladeNr, t0 = performance.now();
    const uhr = setTimeout(() => { if (nr === ladeNr && Z.geladen) { Z.dauert = true; neuesBild = true; leise(); } }, 3000);
    const d = await holeStand(); clearTimeout(uhr);
    const vor = bildVon(), lud = Z.laedt;
    if (nr === ladeNr) Z.dauert = false;
    if (!d) { if (nr === ladeNr) { Z.ohne = true; Z.laedt = false; } } else if (A.neuerStand(d, seit)) {        // sonst war ein jüngeres Laden schneller
      H.geladen(hier); uebernimm(d, Date.now()); Z.ohne = Z.laedt = false; ladeMs = performance.now() - t0;
    }
    if (vor !== bildVon()) neuesBild = true;
    if (lud && !Z.laedt) { if (Z.ansicht === 'smoke') neuesBild = true; else frisch.delete('smoke'); spaeteFeier(); }   // „Tage offen“ und Ergebnisse warten auf den frischen Stand
    if (d) setTimeout(() => { erinnertNeu(); zumZiel(); });
    return !!d;
  }
  let ladeMs = Infinity;
  /** Alles, was die Anzeige bestimmt. Kommt dasselbe noch einmal, wird nichts neu gezeichnet. */
  const bildVon = () => JSON.stringify([Z.hases, Z.profile, Z.gruppe, Z.zubehoer, Z.challenges, Z.challengeFehlt, Z.snoopSpalte, Z.tage, Z.mehr, Z.mehrFehlt, Z.gewohnheiten, Z.ziele, Z.ohne, Z.dauert, Z.getrennt]);
  async function holeStand() {
    // Ohne gültige Anmeldung käme eine leere Liste statt eines Fehlers. Die darf den gemerkten Stand nicht ersetzen.
    if (!navigator.onLine || (await Promise.race([A.sitzung(), warte(15000)])) !== ich()) return null;
    const [h, r, t, p, zb, ch, ...mehr] = await Promise.all([
      L.alleZeilen((von, bis) => sb.from('hases').select('id,name,thc,terpene,bestrahlt', { count: 'exact' }).order('id').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('reviews').select('hase_id,user_id,text,geaendert', { count: 'exact' }).order('hase_id').order('user_id').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('rauchtage').select('user_id,datum,anzahl', { count: 'exact' }).order('user_id').order('datum').range(von, bis)),
      sb.from('profile').select('user_id,name,gruppe'),
      sb.from('profile').select('user_id,snoop'),           // Snoop-Zubehör – Spalte gibt es erst mit umbau-snoop.sql
      // Die zwei neuesten genügen: höchstens eine geplante oder laufende und das letzte Ergebnis. Gibt es erst mit umbau-challenge.sql
      sb.from('challenges').select('id,ersteller,beginn,dauer,challenge_teilnahme(user_id)').order('erstellt', { ascending: false }).limit(2),
      // Weitere Arten: Die drei Tabellen gibt es erst mit umbau-gewohnheiten.sql
      L.alleZeilen((von, bis) => sb.from('zaehltage').select('user_id,datum,art,anzahl', { count: 'exact' }).order('user_id').order('datum').order('art').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('gewohnheiten').select('user_id,art,verfolgt,preis', { count: 'exact' }).order('user_id').order('art').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('ziele').select('user_id,art,ab,ziel,grenze', { count: 'exact' }).order('user_id').order('art').order('ab').range(von, bis)),
    ]);
    const mehrFehlt = mehr.some((x) => x.error && /^(42P01|42501|PGRST205)$/.test(x.error.code || ''));
    const fehler = h.error || r.error || t.error || p.error || (!mehrFehlt && mehr.map((x) => x.error).find(Boolean));
    if (fehler) {
      const umbau = /reviews|profile|user_id|gruppe|does not exist|schema cache/i.test(fehler.message);
      if (navigator.onLine && !netzFehler(fehler)) meldung(umbau ? 'Datenbank noch nicht umgebaut – bitte supabase/umbau-gruppen.sql ausführen.' : 'Laden fehlgeschlagen: ' + fehler.message, 8000);
      return null;
    }
    if ((await A.sitzung()) !== ich()) return null;
    const rev = new Map(), tage = {}, je = (zeilen, wert) => Object.fromEntries(zeilen.map((x) => [x.user_id, wert(x)]));
    for (const x of r.data) { if (!rev.has(x.hase_id)) rev.set(x.hase_id, []); rev.get(x.hase_id).push(x); }
    for (const x of t.data) { (tage[x.user_id] = tage[x.user_id] || {})[x.datum] = x.anzahl; }
    const [zt, gw, zl] = mehr.map((x) => x.data), m = mehrFehlt ? null : { tage: {}, gewohnheiten: {}, ziele: {} };
    if (m) {
      for (const x of zt) ((m.tage[x.art] ||= {})[x.user_id] ||= {})[x.datum] = x.anzahl;
      for (const x of gw) (m.gewohnheiten[x.user_id] ||= {})[x.art] = { verfolgt: x.verfolgt, preis: x.preis };
      for (const x of zl) ((m.ziele[x.user_id] ||= {})[x.art] ||= []).push({ ab: x.ab, ziel: x.ziel, grenze: x.grenze });
    }
    return {
      mehr: m, mehrFehlt,
      hases: h.data.map((x) => ({ ...x, reviews: (rev.get(x.id) || []).filter((y) => y.text && y.text.trim()) })), tage,
      profile: je(p.data, (x) => x.name), gruppe: je(p.data, (x) => x.gruppe), snoopSpalte: !zb.error, zubehoer: zb.error ? {} : je(zb.data, (x) => x.snoop || ''),
      challenges: ch.error ? null : ch.data, challengeFehlt: !!ch.error && /^(42P01|42501|PGRST200|PGRST205)$/.test(ch.error.code || ''),
    };
  }
  /** Stand vom Server oder aus dem Gerät anzeigen. Wartende Einträge liegen darüber, sonst spränge die Zahl zurück. */
  function uebernimm(d, zeit) {
    for (const k of ['gruppe', 'snoopSpalte', 'challenges', 'challengeFehlt']) Z[k] = d[k];
    Z.roh = d; belege(); Z.mehrFehlt = !!d.mehrFehlt;
    Z.tage = { ...d.tage, [ich()]: A.je('gras').tage() };
    Z.mehr = d.mehr ? { ...d.mehr.tage, ...Object.fromEntries(Object.entries(A.mehrTage()).map(([art, t]) => [art, { ...d.mehr.tage[art], [ich()]: t }])) } : null; Z.geladen = zeit; Z.getrennt = false;
    if (Z.snoopSpalte && Z.zubehoer[ich()] !== undefined) window.Snoop.merkeZubehoer(Z.zubehoer[ich()]);
  }
  /** Was noch gespeichert wird, liegt über dem Stand vom Server. */
  function belege() { Object.assign(Z, H.auf({ hases: Z.roh.hases, profile: { ...Z.roh.profile }, zubehoer: { ...Z.roh.zubehoer },
    gewohnheiten: structuredClone((Z.roh.mehr || {}).gewohnheiten || {}), ziele: structuredClone((Z.roh.mehr || {}).ziele || {}) })); }
  /** Nach einer Tat der Person: neu laden und gleich zeigen. */
  async function neuZeichnen() { await laden(); if (!Z.getrennt) { zeichne(); } klaere(); }
  /** Von selbst: neu laden und den neuen Stand leise nachziehen. */
  async function nachladen() { await laden(); if (Z.getrennt) klaere(); else leise(); }

  // ------------------------------------------------------------------ Leise nachziehen: nichts springt, verliert den Fokus oder ändert sich unter dem Finger
  let neuesBild = false, leiseT = 0, finger = false, beruehrt = 0, namenFragen = false;
  for (const [n, an] of [['touchstart', 1], ['mousedown', 1], ['touchend', 0], ['touchcancel', 0], ['mouseup', 0]]) addEventListener(n, (e) => { finger = !!an || !!(e.touches && e.touches.length); beruehrt = Date.now(); }, { capture: true, passive: true });
  addEventListener('scroll', () => { beruehrt = Date.now(); }, { capture: true, passive: true });
  function beschaeftigt() {
    const f = document.activeElement;
    return finger || Date.now() - beruehrt < 350 || wisch.aktiv || wisch.finger || ausklang || $('wa-drawer[open], wa-dialog[open]') || $('#app [aria-busy="true"]')
      || (f && f.matches('input, textarea, select') && $('#app').contains(f));
  }
  /** Jetzt oder, solange die Person etwas tut, gleich danach. */
  function leise() {
    clearTimeout(leiseT);
    if (geht || !bereit || Z.getrennt) return;
    if (beschaeftigt()) { leiseT = setTimeout(leise, 250); return; }
    if (neuesBild) zieheNach(); else { zeichneHinweis(); bereiteVor(); }
    klaere();
    if (namenFragen && !$('wa-drawer[open], wa-dialog[open]')) { namenFragen = false; fragNachName(); }
  }
  /** Ein Element nach dem Neuzeichnen wiederfinden: eigene id oder Merkmale unter dem nächsten Element mit id. */
  function merkmal(el) {
    if (el.id) return '#' + CSS.escape(el.id);
    const oben = el.closest('[id]'), d = [...el.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join('');
    return oben && d ? `#${CSS.escape(oben.id)} ${el.localName}${d}` : '';
  }
  /** Nach einer Tat per Tastatur: Wird dabei neu gezeichnet, bleibt der Fokus auf demselben Knopf. */
  function mitFokus(f) { const m = merkmal(document.activeElement); f(); if (m && document.activeElement === document.body) $(m)?.focus({ preventScroll: true }); }
  function zieheNach() {
    const s = $('#ansicht-' + Z.ansicht), f = document.activeElement, fokus = f && s.contains(f) && f !== s ? merkmal(f) : '';
    // Was oben im Bild steht, bleibt dort stehen, auch wenn darüber etwas dazukommt
    const o = s.getBoundingClientRect().top, halt = !s.classList.contains('werk') ? [] : [...s.querySelectorAll('.platte [id], .platte [data-hase]')].filter((x) => !x.closest('.stand, #offene, svg'))
      .map((x) => [merkmal(x), x.getBoundingClientRect()]).filter(([m, r]) => m && r.height && r.top >= o).slice(0, 40).map(([m, r]) => [m, r.top]);
    s.style.overflowAnchor = 'none'; stumm = true; zeichne(); stumm = false;
    for (const [m, y] of halt) { const x = $(m), r = x && x.getBoundingClientRect(); if (r && r.height) { if (Math.abs(r.top - y) > 0.5) s.scrollTop += r.top - y; break; } }
    s.style.overflowAnchor = '';
    if (fokus && document.activeElement !== f) { const x = $(fokus); if (x) x.focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------------ Hinweis auf Stand und wartende Einträge, Rückfrage bei Widerspruch
  const uhrzeit = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  function standText(ms) { const d = new Date(ms), t = L.iso(d), h = L.iso(L.heute()); return `${t === h ? 'heute' : t === L.plusIso(h, -1) ? 'gestern' : `${d.getDate()}.${d.getMonth() + 1}.`}, ${uhrzeit(d)}`; }
  const wartetText = (n) => `${n} ${n === 1 ? 'Eintrag wartet' : 'Einträge warten'}`;
  function zeichneHinweis() {
    const w = A.wartend().length, q = A.konflikte().length;
    const text = [(ohneNetz() || Z.dauert) && Z.geladen && 'Stand: ' + standText(Z.geladen), w && wartetText(w), q && (q === 1 ? '1 Tag klären' : q + ' Tage klären')].filter(Boolean).join(' · ');
    for (const b of $$('.stand')) { b.hidden = !text || Z.getrennt; if (b.textContent !== text) b.textContent = text; b.classList.toggle('klaeren', !!q); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.stand'); if (!b) return; if (A.konflikte().length) zeigeKlaerung(); else { A.senden(); erneut(b); } });
  const gefragt = new Set(), wertText = (n, art) => (n === null ? 'kein Eintrag' : n === 0 ? freiWort(art) : n + '×');
  /** Von selbst höchstens einmal je Widerspruch, und nie über ein offenes Fenster. Danach erinnert der Hinweis. */
  function klaere() {
    const q = A.konflikte().map((x) => JSON.stringify(x)); if (!bereit || Z.laedt || $('wa-drawer[open], wa-dialog[open]') || q.every((x) => gefragt.has(x))) return;
    zeigeKlaerung();
  }
  function zeigeKlaerung() {
    const q = A.konflikte(); if (!q.length) { blattZu(); return; }
    q.forEach((x) => gefragt.add(JSON.stringify(x)));
    blatt('Welcher Wert stimmt?', `<p class="hinweis">Ein anderes Gerät hat ${q.length === 1 ? 'diesen Tag' : 'diese Tage'} inzwischen geändert.</p>${q.map((x) => `<div class="klaerung"><b>${esc(mitArt(x.art, langesDatum(L.ausIso(x.tag)).replace(/ \d{4}$/, '')))}</b>
      <div class="knopfreihe">${[['hier', 'Hier', x.hier], ['dort', 'Anderes Gerät', x.dort]].map(([w, t, n]) => `<button class="knopf" data-wahl="${w}" data-art="${x.art}" data-tag="${x.tag}" data-dort="${x.dort ?? ''}"><span><small>${t}</small>${wertText(n, x.art)}</span></button>`).join('')}</div></div>`).join('')}`);
    $('#blatt-inhalt').onclick = (e) => {
      const b = e.target.closest('[data-wahl]'); if (!b) return;
      A.je(b.dataset.art).antwort(b.dataset.tag, b.dataset.wahl === 'hier', b.dataset.dort === '' ? null : +b.dataset.dort); zeigeKlaerung();
    };
  }

  // ------------------------------------------------------------------ iPhone: schwarzer Balken unten
  // Homescreen-Web-Apps auf iOS: Nach dem ersten Öffnen der Tastatur bleibt der Anzeigebereich zu klein,
  // fest unten sitzende Leisten rutschen hoch und darunter entsteht ein schwarzer Streifen.
  // Abhilfe: nach dem Schließen der Tastatur einmal kurz neu aufbauen lassen, dann misst WebKit die Höhe neu.
  (function viewportHeilen() {
    const homescreen = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    if (!homescreen) return;
    let maxH = window.innerHeight;
    addEventListener('resize', () => { maxH = Math.max(maxH, window.innerHeight); });
    addEventListener('orientationchange', () => { setTimeout(() => { maxH = window.innerHeight; }, 500); });
    function heilen() {
      if (document.activeElement && document.activeElement.matches('input, textarea, select')) return;   // Tastatur noch offen
      if (maxH - window.innerHeight <= 4) return;
      const main = $('#ansicht-' + Z.ansicht), pos = main ? main.scrollTop : 0;
      document.body.style.display = 'none';
      void document.body.offsetHeight;
      document.body.style.display = '';
      if (main) main.scrollTop = pos;
      window.scrollTo(0, 0);
    }
    document.addEventListener('focusout', (e) => { if (e.target.matches('input, textarea, select')) setTimeout(heilen, 140); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(heilen, 300); });
  })();

  // ------------------------------------------------------------------ Ansichten
  let ausklang = null;   // läuft gerade ein Übergang aus einem Raum, wird er hier sofort beendet
  /** aus = Rechteck eines Raums: Die neue Ansicht wächst aus ihm heraus. Ohne aus (Tab-Leiste) wechselt sie sofort. */
  function zeigeAnsicht(a, aus) {
    if (ausklang) ausklang();
    merkeStelle();
    if (wisch.aktiv) { const r = wisch.r; wisch.weg(); if (r !== nummer(Z.ansicht)) Z.ansicht = REITER[r]; aufraeumen(); }   // Tipp mitten im Einrasten
    const alt = $('#ansicht-' + Z.ansicht), neu = $('#ansicht-' + a), wechsel = alt !== neu;
    setzeAnsicht(a);
    neu.hidden = false; zeichneAnsicht(a);
    neu.scrollTop = wechsel ? stelle(a) : 0; rollt();
    const fertig = () => { ausklang = null; nurDiese(neu); if (a === 'karte') karteAuf(); };
    if (!aus || !wechsel || ruhig()) { fertig(); if (aus) neu.focus({ preventScroll: true }); return; }
    const r = neu.getBoundingClientRect();
    neu.classList.add('kommt');
    const auf = neu.animate([
      { clipPath: `inset(${aus.top - r.top}px ${r.right - aus.right}px ${r.bottom - aus.bottom}px ${aus.left - r.left}px round ${Math.min(aus.width, aus.height) * 0.45}px)`, opacity: 0.4 },
      { opacity: 1, offset: 0.3 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.23,1,.32,1)' });
    // Spätestens nach 420 ms ist Schluss, auch wenn der Browser gerade keine Bilder schafft
    const ende = () => { ausklang(); neu.focus({ preventScroll: true }); }, uhr = setTimeout(ende, 420);
    ausklang = () => { clearTimeout(uhr); auf.onfinish = null; auf.cancel(); neu.classList.remove('kommt'); fertig(); };
    auf.onfinish = ende;
  }
  $$('#reiter button').forEach((b) => b.addEventListener('click', (e) => {
    const a = b.dataset.ansicht, vor = nummer(Z.ansicht);
    if (a === Z.ansicht && !wisch.aktiv && !ausklang) nachOben(); else zeigeAnsicht(a);
    if (nummer(a) !== vor) Gefuehl.tipp(8);
    if (e.detail) rege(b);                                                     // detail 0 = Tastatur
  }));
  // Jeder Reiter öffnet dort, wo man war. Nach 10 Minuten oder an einem neuen Tag wieder oben (stelle in logik.js). Statistik beginnt immer oben
  const stellen = new Map(); let obenBis = 0;
  const jetztStand = (y) => ({ y, zeit: Date.now(), tag: L.iso(L.heute()) });
  function merkeStelle() { const s = $('#ansicht-' + Z.ansicht); if (s.classList.contains('werk') && !s.hidden) stellen.set(Z.ansicht, jetztStand(Date.now() < obenBis ? 0 : s.scrollTop)); obenBis = 0; }
  const stelle = (a) => (a === 'statistik' ? 0 : L.stelle(stellen.get(a), Date.now(), L.iso(L.heute())));
  /** Noch einmal auf den aktiven Reiter: nach oben. */
  function nachOben() {
    const s = $('#ansicht-' + Z.ansicht); fahne(-1);
    if (frisch.get(Z.ansicht) !== stand()) zeichneAnsicht(Z.ansicht);
    if (Z.ansicht === 'karte') karteAuf();
    obenBis = Date.now() + 500; s.scrollTo({ top: 0, behavior: ruhig() ? 'auto' : 'smooth' });
  }
  let wegSeit = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wegSeit = jetztStand(1); return; }
    const lang = wegSeit && !L.stelle(wegSeit, Date.now(), L.iso(L.heute())), f = document.activeElement; wegSeit = null; if (!lang) return;
    stellen.clear(); if (!wisch.aktiv && !$('wa-drawer[open], wa-dialog[open]') && !(f && f.matches('input, textarea, select'))) $('#ansicht-' + Z.ansicht).scrollTop = 0;
  });
  function setzeAnsicht(a) {
    if (a !== 'karte' && karteEnde) { karteEnde(); karteEnde = null; }
    Z.ansicht = a; fahne(-1); document.body.dataset.ansicht = a; markiere(nummer(a));
    $$('#reiter button').forEach((b, i) => { if (i === nummer(a)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  /** Markierung der Tab-Leiste: lage = Nummer des Reiters, beim Wischen auch dazwischen. */
  function markiere(lage) {
    $('#marke').style.transform = `translateX(${(Math.max(0, Math.min(REITER.length - 1, lage)) * 100).toFixed(2)}%)`;
    $$('#reiter button').forEach((b, i) => b.classList.toggle('aktiv', i === Math.round(lage)));
  }
  const nurDiese = (s) => $$('.ansicht').forEach((x) => { x.hidden = x !== s; });
  let karteDa = false, karteEnde = null;
  function karteAuf() {
    if (!karteDa) {
      if (karteEnde) karteEnde();
      const ende = karteEnde = snoopWartet('Karte wird geladen …', 'graebt');
      window.Karte.start({ sb, user: Z.user, name, gruppeVon, meldung, frage, nurMitNetz, ohneNetz, warteAuf }).then((da) => { karteDa = da; ende(); });
    }
    window.Karte.zeigen();
  }
  /** Gescrollter Inhalt läuft unter Uhrzeit (iPhone) und Navigation (Mac) weich aus. */
  const rollt = () => document.body.classList.toggle('gerollt', $('#ansicht-' + Z.ansicht).scrollTop > 60);
  $$('.werk').forEach((s) => s.addEventListener('scroll', () => { if (!wisch.aktiv) rollt(); }, { passive: true }));

  /** Neue Daten: die offene Ansicht zeichnen, die übrigen gelten als veraltet. Während eines Wischs erst danach. */
  function zeichne() { if (wisch.aktiv) { nachholen = true; return; } neuesBild = false; frisch.clear(); zeichneAnsicht(Z.ansicht); }
  /** still = im Voraus für den Wisch: ohne Feier, ohne Einblenden der Diagramme. */
  function zeichneAnsicht(a, still) {
    vorab = !!still; frisch.set(a, stand()); zeichneHinweis();
    const werk = $('#ansicht-' + a).querySelector('.platte'), leer = Z.getrennt && ['sorten', 'statistik', 'smoke'].includes(a);
    if (werk) { werk.classList.toggle('getrennt', leer); if (leer && !werk.querySelector('.ruhe')) werk.append(ruheBlock()); }
    if (leer) bild(`#${a}-bild`, a === 'smoke' ? 'smoke' : 'sorten', { sorten: 0 });
    else ({ start: zeichneStart, sorten: zeichneSorten, statistik: zeichneStatistik, smoke: zeichneSmoke, einstellungen: zeichneEinstellungen })[a]?.();
    vorab = false; if (!still) { bereiteVor(); feiereChallenge(); }
  }

  // ------------------------------------------------------------------ Wischen zwischen den Reitern (Rechnung: wischen.js, Finger und Trackpad: seiten.js)
  // Seite und Nachbar liegen nebeneinander. Damit der Nachbar beim ersten Bild schon fertig ist, wird er in Ruhe im Voraus gezeichnet.
  const REITER = $$('#reiter button').map((b) => b.dataset.ansicht), KARTE_RAND = 28;
  const nummer = (a) => REITER.indexOf(a === 'statistik' ? 'sorten' : a);   // Statistik gehört zu den Sorten
  const seite = (i) => $('#ansicht-' + (i === nummer(Z.ansicht) ? Z.ansicht : REITER[i]));
  const frisch = new Map(), stand = () => `${L.iso(L.heute())}${L.nochGestern(new Date())} ${$('#app').clientWidth}x${$('#app').clientHeight}`;
  let vorab = false, stumm = false, nachholen = false, vorT = 0;
  function zeichneVorab(a) {
    const s = $('#ansicht-' + a), zu = s.hidden; if (frisch.get(a) === stand()) return;
    if (zu) { s.classList.add('wartet'); s.hidden = false; }                // unsichtbar, aber mit Maßen
    zeichneAnsicht(a, true);
    if (zu) { s.hidden = true; s.classList.remove('wartet'); }
  }
  function bereiteVor() {
    clearTimeout(vorT);
    vorT = setTimeout(() => {
      if (document.hidden || ruhig()) return;
      if (wisch.aktiv || wisch.finger || ausklang) { bereiteVor(); return; }
      const i = nummer(Z.ansicht), a = [REITER[i + 1], REITER[i - 1]].find((n) => n && n !== 'karte' && frisch.get(n) !== stand());
      if (a) { zeichneVorab(a); bereiteVor(); }
    }, 250);
  }
  /** Seiten so hinlegen, dass „lage“ in der Mitte ist (1,3 = Sorten, zu 30 % schon Smoke). */
  function lege(lage) {
    const b = $('#app').clientWidth, l = Math.max(0, Math.floor(lage)), r = Math.min(REITER.length - 1, Math.ceil(lage)), x = (i) => ((i - lage) * b).toFixed(1);
    for (const i of [l, r]) {
      const s = seite(i); if (!s.hidden) continue;
      if (s.id === 'ansicht-karte') window.Karte.vorschau(); else zeichneVorab(REITER[i]);
      s.hidden = false; s.scrollTop = stelle(REITER[i]);
    }
    REITER.forEach((_, i) => { const s = seite(i); if (!s.hidden) s.style.transform = `translate3d(${x(i)}px,0,0)`; });
    // Die weichen Kanten oben und unten gehören zur Seite: Sie wandern mit, wenn der Nachbar keine hat
    const voll = [l, r].filter((i) => REITER[i] !== 'start' && REITER[i] !== 'karte');
    $('#untergrund').style.transform = `translate3d(${voll.length ? (l !== r && voll.length > 1 ? 0 : x(voll[0])) : b}px,0,0)`;
    $('#oberkante').style.transform = `translate3d(${x(nummer(Z.ansicht))}px,0,0)`;
    markiere(lage);
  }
  function aufraeumen() {
    document.body.classList.remove('wischt'); for (const s of [...$$('.ansicht'), $('#untergrund'), $('#oberkante')]) s.style.transform = '';
    if (nachholen) { nachholen = false; frisch.clear(); }
  }
  const wisch = new Seiten($('#app'), {
    letzter: REITER.length - 1, ruhig, lege, reiter: () => nummer(Z.ansicht),
    darf(ziel, x) {
      if (!Z.user || $('wa-drawer[open], wa-dialog[open]') || ziel.closest('input, textarea, select, [contenteditable], wa-switch, wa-slider')) return '';
      if (wisch.aktiv) return ziel.closest('#ansicht-karte') ? 'rand' : 'ja';
      return Z.ansicht !== 'karte' ? 'ja' : x < KARTE_RAND || x >= $('#app').clientWidth - KARTE_RAND ? 'rand' : '';   // sonst verschiebt der Finger die Karte
    },
    beginn() { if (ausklang) ausklang(); if (!ruhig()) document.body.classList.add('wischt'); welt.los(); },
    fertig(r) {
      const alt = seite(nummer(Z.ansicht)), neu = seite(r), fokus = alt.contains(document.activeElement), kante = $('#oberkante');
      if (alt !== neu) merkeStelle();
      aufraeumen();
      if (alt !== neu) { setzeAnsicht(REITER[r]); if (neu.hidden) { neu.hidden = false; neu.scrollTop = stelle(REITER[r]); } } else markiere(r);
      nurDiese(neu);
      kante.style.transition = 'none'; rollt(); void kante.offsetWidth; kante.style.transition = '';   // nicht über der neuen Seite ausblenden
      if (frisch.get(Z.ansicht) !== stand()) zeichneAnsicht(Z.ansicht); else { bereiteVor(); feiereChallenge(); }
      if (alt === neu) return;
      Gefuehl.tipp(8); rege($$('#reiter button')[r]);                          // erst jetzt, nach dem Einrasten
      if (fokus) neu.focus({ preventScroll: true });
      if (Z.ansicht === 'karte') karteAuf();
    },
  });

  // ------------------------------------------------------------------ Bausteine
  const kz = (titel, wert, haupt) => `<div class="${haupt ? 'haupt-wert' : ''}"><b>${esc(wert)}</b>${esc(titel)}</div>`;
  function reviewKuerzel(h) {
    return h.reviews.map((r) => `<span class="kuerzel${r.user_id === ich() ? ' ich' : ''}" title="${esc(name(r.user_id))}">${esc(kuerzel(r.user_id))}</span>`).join('');
  }
  function balken(werte, fmt) {
    const max = Math.max(1e-9, ...werte.map((x) => x.wert)), erster = werte.findIndex((x) => x.wert === max);
    if (!werte.length) return '<p class="leise">Noch keine Daten.</p>';
    return '<div class="balken">' + werte.map((x, j) => `<div class="balken-zeile" title="${esc(x.tip || '')}"><span class="bn">${esc(x.name)}</span><span class="bb"><i class="${j === erster ? 'spitze' : ''}" style="width:${(100 * x.wert / max).toFixed(1)}%"></i></span><span class="bw">${esc(fmt ? fmt(x.wert) : x.wert)}</span></div>`).join('') + '</div>';
  }

  // ------------------------------------------------------------------ Start
  // Snoops Bau füllt den Bildschirm: rauchfreie Tage sind kleine Kammern, Rauchtage Erdhügel auf der Wiese.
  // Die vier großen Räume führen zu den Reitern (Zuordnung in welt/plan.js).
  /** Zubehör einer Person (eigenes notfalls aus dem Gerät, falls die Spalte noch fehlt). */
  const zubehoerVon = (p) => (Z.zubehoer && Z.zubehoer[p] !== undefined ? Z.zubehoer[p] : p === ich() ? window.Snoop.eigenesZubehoer() : '');
  const welt = new Welt($('#welt'), $('#tasten'));
  welt.ziehen($('#buehne'));
  let schnitt = [], offenerTag = -1, freude = false;

  /** 14 Tage mit Lauf (= wievielter rauchfreier Tag in Folge, auch von vor dem Fenster gezählt). */
  function schnittTage(r) {
    let lauf = 0;
    return r.letzteTage(400).map((t) => { lauf = t.anzahl === 0 ? lauf + 1 : 0; return { ...t, lauf }; }).slice(-14);
  }
  const tagText = (t, art = 'gras') => `${WT[t.datum.getDay()].slice(0, 2)}, ${t.datum.getDate()}. ${MONATE[t.datum.getMonth()]} · ${t.anzahl === null ? 'kein Eintrag' : t.anzahl === 0 ? freiWort(art) : t.anzahl + '×'}`;
  /** Fahne über einem Tag zeigen (−1 = schließen, derselbe Tag nochmal = schließen). */
  function fahne(i) {
    offenerTag = i === offenerTag ? -1 : i;
    const el = $('#fahne'), p = welt.punkte[offenerTag];
    if (p) {
      el.textContent = tagText(schnitt[offenerTag]);
      const halb = el.offsetWidth / 2, x = Math.min(welt.el.clientWidth - halb - 12, Math.max(halb + 12, p.x));
      el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', p.y - 14 + 'px'); el.style.setProperty('--spitze', Math.max(-halb + 24, Math.min(halb - 24, p.x - x)) + 'px');
    }
    el.classList.toggle('auf', !!p);
  }

  function zeichneStart() {
    const r = L.rauch(Z.tage[ich()] || {}, L.heute()), h = r.heute, offline = Z.getrennt;   // Der Bau zeigt immer Gras. Snoop schläft nur, wenn es gar keinen Stand gibt
    const art = aktArt(), k = zaehltag(), tage = tageVon(ich(), art), n = tage[k], grenze = L.grenzeAm(meineZiele(art), k), mehrere = meineArten().length > 1;
    // Zahlen zuerst, die Welt danach
    $('#kapsel').hidden = Z.getrennt; $('#getrennt').hidden = !Z.getrennt;
    const serie = grenze ? L.zielSerie(tage, meineZiele(art)).serie : art === 'gras' ? r.serie : L.rauch(tage, L.heute()).serie;
    $('#serie').textContent = serie; $('#serie-t').textContent = `${serie === 1 ? 'Tag' : 'Tage'} ${grenze ? 'geschafft' : mehrere ? 'frei' : freiWort(art)}`;
    $('#serie-ziel').textContent = zielText(tage, meineZiele(art), k); zeichneWahl($('#start-wahl'), k);
    zaehlerSetzen($('#start-heute'), n, art); $('[data-smoke="minus"]').disabled = !(n > 0); $('[data-smoke="plus"]').setAttribute('aria-label', ARTEN[art].mehr);
    $('#start-zaehler').setAttribute('aria-label', `${k === L.iso(L.heute()) ? 'Heute' : 'Gestern'}: ${ARTEN[art].name}`);
    schnitt = schnittTage(r);
    const kapsel = Z.getrennt ? $('#getrennt') : $('#kapsel');
    const dazu = Math.max(0, kapsel.offsetHeight - 52); $('#ansicht-start').style.setProperty('--dazu', dazu + 'px');   // zweite Zeile der Kapsel: Der Bau rückt entsprechend tiefer
    const neu = welt.zeige(schnitt, { oben: Math.max(0, kapsel.offsetTop - 6 + dazu), titel: (i) => tagText(schnitt[i]), tageAktiv: !Z.getrennt, zuhause: offline, zeug: zubehoerVon(ich()), sorten: Z.hases.length, haltung: offline ? 'schlaf' : feierHeute() && h === 0 ? 'feiert' : '' });
    if (neu && offenerTag >= 0) { const i = offenerTag; offenerTag = -1; fahne(i); }
    // „Heute rauchfrei“ sagt Snoop auf der Wiese. Sitzt er schon im Bau (Gras ist eingetragen), steht der Knopf unter der Kapsel
    const s = $('#start-frei'); s.hidden = offline || n !== undefined; s.textContent = `${k === L.iso(L.heute()) ? 'Heute' : 'Gestern'} ${freiWort(art)}`; s.classList.toggle('frei-stehend', !welt.kopf);
    if (!welt.kopf) s.style.left = s.style.top = ''; else { const b = s.offsetWidth, x = Math.min(welt.el.clientWidth - b - 14, welt.kopf.x - b / 2); s.style.left = x + 'px'; s.style.top = welt.kopf.y - 50 + 'px'; s.style.setProperty('--spitze', welt.kopf.x - x - b / 2 + 'px'); }
    if (vorab) return;
    if (feierJetzt) { const f = feierJetzt; feierJetzt = null; freude = false; feierMeldung(f); window.Snoop.feiern($('#welt'), $('#buehne')); }
    if (freude) { freude = false; window.Snoop.hopp($('#welt')); }
  }
  /** Zahl im Zähler: „–“ heißt offen, 0 heißt rauchfrei. */
  function zaehlerSetzen(o, n, art) { const t = n === undefined ? '–' : String(n); if (o.textContent !== t) o.innerHTML = `<i>${t}</i>`; o.setAttribute('aria-label', n === undefined ? 'noch offen' : n === 0 ? freiWort(art) : n + '×'); }
  new ResizeObserver(() => { if (Z.user && Z.ansicht === 'start' && !wisch.aktiv) zeichneStart(); }).observe($('#welt'));

  $('#tasten').addEventListener('click', (e) => {
    const tag = e.target.closest('.tag'); if (tag) { e.stopPropagation(); fahne(+tag.dataset.tagNr); return; }
    const raum = e.target.closest('.raum'); if (!raum) return;
    // Der Raum gibt kurz nach, dann öffnet sich seine Ansicht aus ihm heraus
    welt.druck(raum.dataset.raum, true);
    setTimeout(() => { zeigeAnsicht(raum.dataset.ansicht, raum.getBoundingClientRect()); setTimeout(() => welt.druck(raum.dataset.raum, false), 340); }, ruhig() ? 0 : 90);
  });
  $('#buehne').addEventListener('click', (e) => {
    fahne(-1);
    if (welt.kopf && Math.abs(e.clientX - welt.kopf.x) < 50 && e.clientY > welt.kopf.y) window.Snoop.hopp($('#welt'));   // Snoop auf der Wiese
  });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-geh]'); if (g) { zeigeAnsicht(g.dataset.geh); return; }
    const h = e.target.closest('[data-hase]'); if (h) { details(Z.hases.find((x) => x.id === +h.dataset.hase)); return; }
    const sm = e.target.closest('[data-smoke]');
    if (sm) { Gefuehl.tipp(12); freude = true; speichereTag(aktArt(), zaehltag(), { schritt: sm.dataset.smoke === 'plus' ? 1 : -1 }); }
  });
  $('#start-frei').addEventListener('click', () => { Gefuehl.tipp(12); freude = true; speichereTag(aktArt(), zaehltag(), { wert: 0 }); });

  // ------------------------------------------------------------------ Sorten (Datenbank + Filter & Suche)
  function filterLesen() {
    const f = Z.filter, num = (id) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : null; };
    f.name = $('#such-name').value; f.thcMin = num('#f-thc-min'); f.thcMax = num('#f-thc-max');
  }
  const snoopSuche = window.Snoop.erzeuge(); window.Snoop.schnuppern(snoopSuche, true);
  /** Glas einer Sorte: Füllstand = THC (35 % und mehr = voll). */
  const glas = (h) => `<svg viewBox="-14 -35 28 37" aria-hidden="true"><rect x="-11" y="-26" width="22" height="26" rx="8" fill="#b98a66"/>${F.glas(Math.max(0.3, Math.min(0.92, h.thc / 35)), h.id)}</svg>`;
  function zeichneSorten() {
    filterLesen();
    const f = Z.filter, s = L.statistik(Z.hases);
    bild('#sorten-bild', 'sorten', { sorten: Z.hases.length, zeug: zubehoerVon(ich()), haltung: 'offen' });
    $('#f-terpene').innerHTML = s.terpene.map((t) => `<button type="button" data-t="${esc(t.name)}" aria-pressed="${f.terpene.includes(t.name)}" class="${f.terpene.includes(t.name) ? 'aktiv' : ''}">${esc(t.name)} <small>${t.wert}</small></button>`).join('') || '<span class="leise">Noch keine Terpene.</span>';
    const aktivFilter = f.thcMin != null || f.thcMax != null || f.terpene.length || f.bestrahlt != null || f.mitReview != null;
    $('#filter-auf').classList.toggle('aktiv', !!aktivFilter); $('#filter-auf').setAttribute('aria-label', aktivFilter ? 'Filter und Sortierung, Filter aktiv' : 'Filter und Sortierung');
    const k = Z.sort.k, um = Z.sort.um ? -1 : 1, nachName = (a, b) => a.name.localeCompare(b.name, 'de');
    const liste = Z.hases.filter((h) => L.passt(h, f)).sort((a, b) => um * (k === 'thc' ? b.thc - a.thc || nachName(a, b) : k === 'bestrahlt' ? (b.bestrahlt - a.bestrahlt) || nachName(a, b) : nachName(a, b)));
    $('#treffer').textContent = liste.length === Z.hases.length ? '' : `${liste.length} von ${Z.hases.length}`;
    $('#sorten-liste').innerHTML = liste.length ? liste.map((h) => `<li><button data-hase="${h.id}">${glas(h)}<span><b>${esc(h.name)}</b><small>${esc([L.terpenListe(h.terpene).join(', '), h.bestrahlt ? 'bestrahlt' : ''].filter(Boolean).join(' · '))}</small></span><span class="wert">${zahl(h.thc, 2).replace(/0$/, '')} %<small>${reviewKuerzel(h)}</small></span></button></li>`).join('')
      : `<li class="leer"><div class="leer-snoop"></div>${Z.hases.length ? 'Nichts gefunden' : 'Noch keine Sorten'}${Z.hases.length ? '<button class="knopf" id="filter-weg">Filter zurücksetzen</button>' : '<button class="knopf" id="erste-sorte">Neue Sorte</button>'}</li>`;
    const leer = $('#sorten-liste .leer-snoop'); if (leer) leer.append(snoopSuche);
  }
  $('#sorten-liste').addEventListener('click', (e) => { if (e.target.id === 'erste-sorte') formular(null); if (e.target.id === 'filter-weg') filterWeg(); });
  $('#such-name').addEventListener('input', zeichneSorten);
  $('#f-thc-min').addEventListener('input', zeichneSorten);
  $('#f-thc-max').addEventListener('input', zeichneSorten);
  $('#filter-auf').addEventListener('click', () => { $('#filterfeld').open = true; });
  $('#f-terpene').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-t]'); if (!b) return;
    const t = b.dataset.t, l = Z.filter.terpene;
    Z.filter.terpene = l.includes(t) ? l.filter((x) => x !== t) : [...l, t];
    mitFokus(zeichneSorten);
  });
  for (const [id, feld] of [['#f-bestrahlt', 'bestrahlt'], ['#f-review', 'mitReview']]) {
    $(id).addEventListener('change', (e) => {
      const w = e.target.closest('wa-radio-group').value;
      Z.filter[feld] = !w ? null : w === 'ja';
      zeichneSorten();
    });
  }
  function filterWeg() {
    Z.filter = { name: '', thcMin: null, thcMax: null, terpene: [], bestrahlt: null, mitReview: null };
    for (const id of ['#such-name', '#f-thc-min', '#f-thc-max']) $(id).value = '';
    for (const id of ['#f-bestrahlt', '#f-review']) $(id).value = '';
    zeichneSorten();
  }
  $('#filter-reset').addEventListener('click', filterWeg);
  $('#f-sort').addEventListener('change', (e) => { Z.sort.k = e.target.closest('wa-radio-group').value || 'name'; zeichneSorten(); });
  $('#f-um').addEventListener('change', (e) => { Z.sort.um = e.target.checked; zeichneSorten(); });
  $('#sorte-neu').addEventListener('click', () => formular(null));

  // ------------------------------------------------------------------ Blatt: Details, Formular
  function blatt(titel, html) { const d = $('#blatt'), i = $('#blatt-inhalt'); d.label = titel; delete i.dataset.sorte; delete i.dataset.erinnert; i.onclick = i.oninput = i.onchange = null; i.innerHTML = html; d.open = true; }
  function blattZu() { $('#blatt').open = false; }
  $('#blatt').addEventListener('wa-after-hide', (e) => { if (e.target.id === 'blatt') { $('#blatt-inhalt').innerHTML = ''; delete $('#blatt-inhalt').dataset.erinnert; } });

  const finde = (id) => Z.hases.find((x) => x.id === id);
  // ---- Speichern ohne Warten (speichern.js). Der Text liegt als Entwurf auf dem Gerät, bis der Server ihn hat
  const gleichText = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** key = Name der Änderung und ihres Entwurfs. sorte = zu welchem offenen Blatt sie gehört. */
  function speichereDahinter(key, wert, entwurf, { lege, schicke, was, sorte, gut }) {
    const E = entwuerfe(window, ich()); E.setz(key, entwurf);
    H.setz(key, wert, { lege, schicke,
      gut: () => { if (gleichText(E.lies(key), entwurf)) E.weg(key); if (gut) gut(); nachladen(); },
      schlecht: (w, f) => {
        if (E.lies(key) === null) E.setz(key, entwurf);
        belege(); neuesBild = true; leise();
        // Das offene Blatt zeigt wieder den alten Wert und darunter den Entwurf, außer die Person schreibt dort gerade
        const i = $('#blatt-inhalt'); if (sorte && $('#blatt').open && i.dataset.sorte === String(sorte) && !i.querySelector('textarea')) details(finde(sorte));
        meldung(`${was} nicht gespeichert${netzFehler(f) ? ', keine Verbindung' : ': ' + f.message}. Dein Text ist noch da.`, 6000);
        nachladen();                                                           // ging nur die Antwort verloren, steht der Wert doch auf dem Server
      } });
    belege(); zeichne();
  }
  const speichereReview = (id, text) => speichereDahinter('review.' + id, text, text, { was: 'Review', sorte: id,
    lege: (d, t) => { d.hases = d.hases.map((x) => (x.id !== id ? x : { ...x, reviews: [...x.reviews.filter((y) => y.user_id !== ich()), { hase_id: id, user_id: ich(), text: t }] })); },
    schicke: (t) => sb.from('reviews').upsert({ hase_id: id, user_id: ich(), text: t, geaendert: new Date().toISOString() }, { onConflict: 'hase_id,user_id' }) });
  const speichereSorte = (id, zeile, entwurf) => speichereDahinter('sorte.' + id, zeile, entwurf, { was: 'Änderung', sorte: id,
    lege: (d, z) => { d.hases = d.hases.map((x) => (x.id !== id ? x : { ...x, ...z })); }, schicke: (z) => sb.from('hases').update(z).eq('id', id) });

  function details(h) {
    if (!h) return;
    const reviews = gruppe().map((p) => {
      const r = h.reviews.find((x) => x.user_id === p), meins = p === ich();
      return `<div class="review${meins ? ' ich' : ''}" data-person="${p}">
        <div class="review-wer"><span>${esc(name(p))}</span>${meins ? `<button class="verlinkt" data-aktion="review">${r ? 'Bearbeiten' : 'Schreiben'}</button>` : ''}</div>
        <div class="review-text${r ? '' : ' leer'}">${r ? esc(r.text) : 'Noch kein Review.'}</div></div>`;
    }).join('');
    const E = entwuerfe(window, ich()), entwurf = 'review.' + h.id, sorteKey = 'sorte.' + h.id;
    blatt(h.name, `${E.lies(sorteKey) && !H.laeuft(sorteKey) ? '<div class="entwurf"><span>Änderung nicht gespeichert</span><button class="verlinkt" data-aktion="bearbeiten">Ansehen</button></div>' : ''}<div class="detail-kopf">${glas(h)}<div class="detail-werte"><div><span>THC</span><b>${zahl(h.thc, 2)} %</b></div><div><span>Bestrahlt</span><b>${h.bestrahlt ? 'Ja' : 'Nein'}</b></div></div></div>
      <label class="beschr">Terpene</label>
      <div class="detail-terp">${L.terpenListe(h.terpene).map((t) => `<span class="etikett">${esc(t)}</span>`).join('') || '<span class="leise">–</span>'}</div>
      <label class="beschr">Reviews</label>${reviews}
      <div class="knopfreihe"><button class="knopf" data-aktion="bearbeiten">Bearbeiten</button><button class="knopf gefahr" data-aktion="loeschen">Löschen</button></div>`);
    const inhalt = $('#blatt-inhalt'); inhalt.dataset.sorte = h.id;
    const gespeichert = () => ((finde(h.id) || h).reviews.find((x) => x.user_id === ich()) || {}).text || '';
    /** Textfeld statt des Reviews. Was darin steht, bleibt erhalten, bis es gespeichert oder verworfen ist. */
    function schreiben(text, angefangen) {
      const box = inhalt.querySelector(`.review[data-person="${ich()}"]`);
      box.querySelector('.review-text').outerHTML = `${angefangen ? '<div class="entwurf"><span>Noch nicht gespeichert</span><button class="verlinkt" data-aktion="verwerfen">Verwerfen</button></div>' : ''}
        <textarea class="eingabe" rows="5" aria-label="Dein Review" placeholder="Geschmack, Wirkung, Preis-Leistung …">${esc(text)}</textarea>
        <div class="knopfreihe"><button class="knopf voll" data-aktion="review-speichern">Review speichern</button></div>`;
      box.querySelector('[data-aktion="review"]').hidden = true;
      return box.querySelector('textarea');
    }
    let angefangen = E.lies(entwurf);
    if (typeof angefangen === 'string' && angefangen.trim() === gespeichert().trim()) { angefangen = null; if (!H.laeuft(entwurf)) E.weg(entwurf); }   // schon gespeichert oder gerade unterwegs
    if (typeof angefangen === 'string' && inhalt.querySelector('.review.ich')) schreiben(angefangen, true);
    inhalt.oninput = (e) => { if (e.target.matches('.review.ich textarea')) { const t = e.target.value; if (t.trim() === gespeichert().trim() && !H.laeuft(entwurf)) E.weg(entwurf); else E.setz(entwurf, t); } };
    inhalt.onclick = async (e) => {
      const a = e.target.closest('[data-aktion]'); if (!a) return;
      const art = a.dataset.aktion;
      if (art === 'verwerfen') { E.weg(entwurf); details(finde(h.id) || h); return; }           // geht auch ohne Netz
      if (nurMitNetz()) return;
      if (art === 'bearbeiten') formular(finde(h.id) || h);
      if (art === 'loeschen') {
        if (!(await frage(`„${h.name}“ löschen?`, 'Auch alle Reviews dazu werden gelöscht. Das lässt sich nicht rückgängig machen.'))) return;
        const { error } = await warteAuf(a, 'Wird gelöscht …', async () => { await H.ruhe(); return sb.from('hases').delete().eq('id', h.id); }) || { error: { message: 'läuft schon' } };
        if (error) { meldung('Löschen fehlgeschlagen: ' + error.message, 5000); return; }
        E.weg(entwurf); E.weg(sorteKey); if (inhalt.dataset.sorte === String(h.id)) blattZu(); meldung('Gelöscht'); neuZeichnen();
      }
      if (art === 'review') schreiben(gespeichert()).focus();
      if (art === 'review-speichern') {
        const text = inhalt.querySelector('.review.ich textarea').value.trim();
        if (text) { speichereReview(h.id, text); details(finde(h.id)); return; }
        if (!gespeichert()) { E.weg(entwurf); details(finde(h.id)); return; }
        // Leer heißt löschen, das wartet auf den Server
        const r = await warteAuf(a, 'Wird gelöscht …', async () => { await H.ruhe(); const x = await sb.from('reviews').delete().eq('hase_id', h.id).eq('user_id', ich()); if (!x.error) await laden(); return x; });
        if (!r) return;
        if (r.error) { meldung('Review nicht gelöscht: ' + r.error.message, 5000); return; }
        E.weg(entwurf); zeichne(); if (inhalt.dataset.sorte === String(h.id)) details(finde(h.id));
      }
    };
  }

  function formular(h) {
    if (nurMitNetz()) return;
    const neu = !h, E = entwuerfe(window, ich()), key = neu ? 'sorte' : 'sorte.' + h.id, alt = neu || !H.laeuft(key) ? E.lies(key) : null, w = alt || {};
    const vor = (feld, sonst) => esc(neu || alt ? w[feld] || '' : sonst);
    blatt(neu ? 'Neuer Eintrag' : 'Eintrag bearbeiten', `<form id="hase-form">
      ${alt ? `<div class="entwurf"><span>${neu ? 'Angefangener Eintrag' : 'Noch nicht gespeichert'}</span><button class="verlinkt" type="button" id="form-verwerfen">Verwerfen</button></div>` : ''}
      <label class="beschr" for="form-name">Name</label><input class="eingabe" id="form-name" name="name" placeholder="z. B. Lava Cake" value="${vor('name', h?.name)}" autocomplete="off">
      <div class="zwei-felder"><div><label class="beschr" for="form-thc">THC (%)</label><input class="eingabe" id="form-thc" name="thc" inputmode="decimal" placeholder="z. B. 24,5" value="${vor('thc', h && zahl(h.thc, 2).replace(/,?0+$/, ''))}"></div>
      <div><wa-radio-group id="form-bestrahlt" label="Bestrahlt" orientation="horizontal" value="${(neu || alt ? w.bestrahlt === 'ja' : h.bestrahlt) ? 'ja' : 'nein'}"><wa-radio appearance="button" value="nein">Nein</wa-radio><wa-radio appearance="button" value="ja">Ja</wa-radio></wa-radio-group></div></div>
      <label class="beschr" for="form-terpene">Terpene</label><input class="eingabe" id="form-terpene" name="terpene" placeholder="z. B. Myrcen, Limonen" value="${vor('terpene', h?.terpene)}" autocomplete="off">
      ${neu ? `<label class="beschr" for="form-review">Dein Review (optional)</label><textarea class="eingabe" id="form-review" name="review" rows="3" placeholder="Wie war's?">${vor('review')}</textarea>` : ''}
      <p class="fehler" id="form-fehler"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">${neu ? 'Hinzufügen' : 'Speichern'}</button>${neu ? '' : '<button class="knopf" type="button" id="form-abbrechen">Abbrechen</button>'}</div></form>`);
    const form = $('#hase-form');
    if (alt) $('#form-verwerfen').onclick = () => { E.weg(key); formular(neu ? null : finde(h.id) || h); };
    if (!neu) $('#form-abbrechen').onclick = () => details(finde(h.id) || h);
    else {
      const merke = () => {
        const d = { name: form.name.value, thc: form.thc.value, terpene: form.terpene.value, review: form.review.value, bestrahlt: $('#form-bestrahlt').value };
        if ([d.name, d.thc, d.terpene, d.review].some((x) => x.trim()) || d.bestrahlt === 'ja') E.setz('sorte', d); else E.weg('sorte');
      };
      $('#blatt-inhalt').oninput = $('#blatt-inhalt').onchange = merke;
    }
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (ohneNetz()) { $('#form-fehler').textContent = 'Geht nur mit Netz.'; return; }
      const nameT = form.name.value.trim(), thcT = form.thc.value.trim().replace(',', '.'), terp = form.terpene.value.trim();
      if (!nameT || !thcT || !terp) { $('#form-fehler').textContent = 'Bitte fülle Name, THC und Terpene aus.'; return; }
      const thc = Number(thcT);
      if (!Number.isFinite(thc) || thc < 0 || thc > 100) { $('#form-fehler').textContent = 'Bitte gib einen THC-Wert zwischen 0 und 100 ein.'; form.thc.focus(); return; }
      const zeileH = { name: nameT, thc, terpene: terp, bestrahlt: $('#form-bestrahlt').value === 'ja' };
      if (neu) {
        const rv = form.review.value.trim(), r = await warteAuf(form.querySelector('[type="submit"]'), 'Wird hinzugefügt …', async () => {
          const { data, error } = await sb.from('hases').insert(zeileH).select('id').single(); if (error) return { error };
          return { data, fehlt: rv && (await sb.from('reviews').insert({ hase_id: data.id, user_id: ich(), text: rv })).error };
        });
        if (!r) return;
        if (r.error) { if (form.isConnected) $('#form-fehler').textContent = 'Die Datenbank meldet: ' + r.error.message; else meldung('Sorte nicht gespeichert: ' + r.error.message, 5000); return; }
        const { data, fehlt } = r;
        E.weg('sorte'); if (fehlt) E.setz('review.' + data.id, rv);
        if (form.isConnected) blattZu(); meldung(fehlt ? '„' + nameT + '“ hinzugefügt. Das Review steht noch bei der Sorte, bitte dort speichern.' : '„' + nameT + '“ hinzugefügt', fehlt ? 6000 : undefined); neuZeichnen();
      } else {
        speichereSorte(h.id, zeileH, { name: nameT, thc: form.thc.value, terpene: terp, bestrahlt: zeileH.bestrahlt ? 'ja' : 'nein' }); details(finde(h.id));
      }
    };
  }

  // ------------------------------------------------------------------ Statistik
  function zeichneStatistik() {
    const s = L.statistik(Z.hases);
    bild('#statistik-bild', 'sorten', { sorten: Z.hases.length, zeug: zubehoerVon(ich()), haltung: 'frei', dx: 30 });
    $('#stat-kennzahlen').innerHTML =
      kz('Sorten', s.anzahl) +
      kz('Ø THC', s.leer ? '–' : zahl(s.schnitt) + ' %', true) +
      kz('THC von – bis', s.leer ? '–' : `${zahl(s.min, 0)}–${zahl(s.max, 0)} %`) +
      kz('Terpene', s.terpene.length);
    const v = L.thcVerteilung(Z.hases, 2);
    if (v.length) saeulen($('#stat-verteilung'), v.map((x) => x.name), [{ daten: v.map((x) => x.wert) }], (i) => `${v[i].name} % THC: ${v[i].wert} ${v[i].wert === 1 ? 'Eintrag' : 'Einträge'}`);
    else $('#stat-verteilung').innerHTML = '<p class="leise">Noch keine Daten.</p>';
    $('#stat-terpene').innerHTML = balken(s.terpene.slice(0, 7).map((t) => ({ name: t.name, wert: t.wert, tip: `${t.name}: in ${t.wert} Einträgen` })));
    const ges = Math.max(1, s.anzahl);
    $('#stat-bestrahlung').innerHTML = balken([
      { name: 'Bestrahlt', wert: s.bestrahlt, tip: `${s.bestrahlt} von ${s.anzahl}` },
      { name: 'Nicht bestrahlt', wert: s.anzahl - s.bestrahlt, tip: `${s.anzahl - s.bestrahlt} von ${s.anzahl}` },
    ], (w) => Math.round(100 * w / ges) + ' %');
    $('#stat-top').innerHTML = balken(s.top.map((t) => ({ name: t.name, wert: t.wert })), (w) => zahl(w) + ' %');
  }

  // ------------------------------------------------------------------ Smoke-Counter
  // Die Zahl springt sofort um, gespeichert wird dahinter (ablage.js). Ohne Netz wartet der Eintrag auf dem Gerät.
  const vorher = new Map();   // Tag → Serie und Rekord vor dem Tipp, für die Feier
  /** tat: { schritt: ±1 } oder { wert: 0 | null } (null = Eintrag entfernen) */
  /** Liefert die Funktion zum Zurücknehmen, sonst undefined (nichts geändert). still = ohne Meldung (im Blatt nicht antippbar). */
  function speichereTag(art, k, tat, still) {
    const a = A.je(art), alt = a.tage()[k], r = art === 'gras' && L.rauch(Z.tage[ich()] || {}, L.heute());   // gefeiert wird bisher nur Gras
    if (r && !vorher.has(k)) vorher.set(k, { serie: r.serie, rekord: r.rekord, alt, vorlaeufig: Z.laedt });
    if (imTipp(() => a.eintragen(k, tat)) === 'frage') { if (r) vorher.delete(k); freude = false; zeigeKlaerung(); return; }
    freude = false;
    const neu = a.tage()[k];
    if (neu === alt) return;
    const zuruecknehmen = () => {
      letzteRuecknahme = null;
      const gegen = L.gegenTat(tat, alt, neu, a.tage()[k]);
      if (!gegen) { meldung('Inzwischen geändert, nichts zurückgenommen', 4000); return; }
      if (r) vorher.delete(k);
      if (imTipp(() => a.eintragen(k, gegen)) === 'frage') zeigeKlaerung(); else if (!still) meldung(mitArt(art, 'Zurückgenommen'));
    };
    if (!still) {
      letzteRuecknahme = { bis: Date.now() + ZURUECK_MS, f: zuruecknehmen };
      const was = neu === undefined ? 'entfernt' : wertText(neu, art);
      meldung(`${tagWort(k)}: ${nurGras() || neu === 0 ? was : `${ARTEN[art].name} ${was}`}`, ZURUECK_MS, zuruecknehmen);
    }
    return zuruecknehmen;
  }
  const ZURUECK_MS = 5000;
  let letzteRuecknahme = null;
  /** Eine Feier-Meldung darf „Rückgängig“ nicht verdrängen. */
  const feierMeldung = (f) => meldung(feierText(f), ZURUECK_MS, letzteRuecknahme && letzteRuecknahme.bis > Date.now() ? letzteRuecknahme.f : null);
  /** Sicher auf dem Server oder auf dem Gerät: Jetzt darf Snoop feiern, je Tipp nur einmal. */
  function tagErledigt(k, wert, art) {
    if (art !== 'gras') return;
    const v = vorher.get(k); vorher.delete(k);
    if (v && wert === 0) {
      // Beim Tipp galt noch der gemerkte Stand: Seine Serie kann überholt sein, gerechnet wird mit dem frischen
      if (v.vorlaeufig) { spaeter.set(k, v.alt); if (Z.laedt) return; spaeteFeier(); } else pruefeFeier(v);
      if (feierJetzt && Z.ansicht === 'start') zeichne();
    }
  }
  const spaeter = new Map();   // Tag → Wert vor dem Tipp
  /** Der frische Stand ist da: Feiern nachholen, die auf ihn gewartet haben. */
  function spaeteFeier() {
    for (const [k, alt] of spaeter) {
      const t = { ...(Z.tage[ich()] || {}) }; if (t[k] !== 0) continue;
      if (alt === undefined) delete t[k]; else t[k] = alt;
      pruefeFeier(L.rauch(t, L.heute())); if (feierJetzt) neuesBild = true;
    }
    spaeter.clear();
  }
  let tippt = false;
  const imTipp = (f) => { tippt = true; try { return f(); } finally { tippt = false; } };
  function neueAblage() {
    H = hintergrund({ weg: () => geht });
    A = ablagen({ arten: ALLE, uid: ich(), db: (art) => verbindung(sb, ich(), art), fenster: window, melde: (t, ms, art) => meldung(mitArt(art, t), ms), erledigt: tagErledigt, wechsel: (art) => {
      if (art === 'gras') Z.tage[ich()] = A.je(art).tage(); else if (Z.mehr) (Z.mehr[art] ||= {})[ich()] = A.je(art).tage();
      if (tippt) { zeichne(); klaere(); } else { neuesBild = true; leise(); } } });
    A.sitzung = verbindung(sb, ich()).sitzung;
  }
  // Meilenstein oder neuer Rekord: Snoop feiert – einmal pro Tag und Person (gemerkt im Browser)
  const FEIER_KEY = () => 'hasezaehler.feier.' + ich();
  function feierHeute() {
    try { const f = JSON.parse(localStorage.getItem(FEIER_KEY()) || 'null'); return f && f.datum === L.iso(L.heute()) ? f : null; } catch (e) { return null; }
  }
  let feierJetzt = null;
  function pruefeFeier(vorher) {
    const nachher = L.rauch(Z.tage[ich()] || {}, L.heute());
    const f = L.feier(vorher.serie, nachher.serie, vorher.rekord);
    const schon = feierHeute();
    if (!f || (schon && schon.tage >= f.tage)) return;
    try { localStorage.setItem(FEIER_KEY(), JSON.stringify({ ...f, datum: L.iso(L.heute()) })); } catch (e) { /* egal */ }
    feierJetzt = f; frisch.clear();
    if (Z.ansicht !== 'start') { feierJetzt = null; feierMeldung(f); }
  }
  const feierText = (f) => (f.art === 'rekord' ? `Neuer Rekord: ${f.tage} ${f.tage === 1 ? 'Tag' : 'Tage'} rauchfrei` : `${f.tage} Tage rauchfrei`);
  $('#kal-zurueck').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() - 1, 1); zeichneSmoke(); });
  $('#kal-vor').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() + 1, 1); zeichneSmoke(); });

  // Rückblick: Das Bild entsteht beim Öffnen, damit „Teilen“ direkt auf den Tipp folgt (sonst lehnt iOS das Teilen ab)
  let rueckblickUrl = '';
  async function zeigeRueckblick() {
    const d = L.rueckblick(Z.tage[ich()] || {}, Z.monat.getFullYear(), Z.monat.getMonth(), L.heute()), t = texte(d);
    blatt('Rückblick', `<img class="rueckblick-bild" id="rueckblick-bild" width="${BREITE}" height="${HOEHE}" alt="${esc(t.alt)}">
      <p class="fehler" id="rueckblick-fehler" role="alert"></p><div class="knopfreihe"><button class="knopf voll" id="rueckblick-teilen" disabled>Teilen</button></div>`);
    const img = $('#rueckblick-bild'), knopf = $('#rueckblick-teilen');
    try {
      const blob = await bildAlsPng(d, zubehoerVon(ich()));
      if (!img.isConnected) return;                                            // inzwischen zu oder ein anderer Monat
      URL.revokeObjectURL(rueckblickUrl); img.src = rueckblickUrl = URL.createObjectURL(blob);
      knopf.disabled = false; knopf.onclick = () => teile(blob, t.datei, meldung);
    } catch (e) { if (img.isConnected) $('#rueckblick-fehler').textContent = 'Das Bild ließ sich nicht zeichnen. Schließ das Fenster und versuch es noch einmal.'; }
  }
  $('#kal-rueckblick').addEventListener('click', zeigeRueckblick);

  function zeichneSmoke() {
    const heute = L.heute(), hIso = L.iso(heute), art = aktArt(), A1 = A.je(art), T = ARTEN[art], tage = tageVon(ich(), art), ziele = meineZiele(art), r = L.rauch(tage, heute), gras = L.rauch(Z.tage[ich()] || {}, heute);
    if (Z.nacht && Z.nacht !== L.nochGestern(new Date())) { if (Z.tag === Z.nacht) Z.tag = null; Z.nacht = ''; }   // ab 5 Uhr wieder heute
    if (!Z.monat) Z.monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
    if (!Z.tag) Z.tag = hIso;
    if (Z.tagHeute && Z.tagHeute !== hIso && Z.tag === Z.tagHeute) { Z.tag = hIso; Z.monat = new Date(heute.getFullYear(), heute.getMonth(), 1); }   // nach Mitternacht mitgehen
    Z.tagHeute = hIso;
    const m = r.monat(heute.getFullYear(), heute.getMonth());
    zeichneWahl($('#smoke-wahl'), Z.tag); zeichneOffene();
    bild('#smoke-bild', 'smoke', { zeug: zubehoerVon(ich()), haltung: gras.heute === undefined ? 'offen' : gras.heute ? 'geraucht' : feierHeute() ? 'feiert' : 'frei' });
    $('#smoke-kennzahlen').innerHTML =
      kz('Serie', `${r.serie} ${r.serie === 1 ? 'Tag' : 'Tage'}`, true) +
      kz('Rekord', `${r.rekord} ${r.rekord === 1 ? 'Tag' : 'Tage'}`) +
      kz(`frei im ${MONATE[heute.getMonth()]}`, `${m.rauchfrei} ${m.rauchfrei === 1 ? 'Tag' : 'Tage'}`) +
      kz(T.je, r.schnittProRauchtag ? zahl(r.schnittProRauchtag) + '×' : '–');
    const g = L.grenzeAm(ziele, Z.tag), zs = L.zielSerie(tage, ziele, heute), preis = ((Z.gewohnheiten[ich()] || {})[art] || {}).preis, zEl = $('#smoke-ziel');
    zEl.hidden = g === null;
    if (g !== null) zEl.innerHTML = `<div><b>${g ? `Höchstens ${g} am Tag` : 'Ganz aufhören'}</b><span>${esc(zielText(tage, ziele, Z.tag))}</span></div><div><b>${tageWort(zs.serie)}</b><span>geschafft, Rekord ${zs.rekord}</span></div>`;
    $('#smoke-rat').hidden = !(g === 0 && T.hinweis); $('#smoke-rat').textContent = T.hinweis || '';
    $('#smoke-ausgaben').hidden = preis == null; $('#smoke-ausgaben').textContent = preis == null ? '' : `Ausgaben im ${MONATE[heute.getMonth()]}: ${zahl(m.einheiten * preis, 2)} €`;
    // Kalender
    const j = Z.monat.getFullYear(), mo = Z.monat.getMonth();
    $('#kal-titel').textContent = `${MONATE[mo]} ${j}`;
    $('#kal-vor').disabled = new Date(j, mo + 1, 1) > heute;
    const versatz = (new Date(j, mo, 1).getDay() + 6) % 7, tageImMonat = new Date(j, mo + 1, 0).getDate();
    const warten = new Set([...A1.wartend(), ...A1.konflikte().map((x) => x.tag)]);
    let k = WT_KURZ.map((w) => `<span>${w}</span>`).join('');
    let mitGrenze = false;
    for (let d = 1; d <= tageImMonat; d++) {
      const dat = new Date(j, mo, d), iso = L.iso(dat), a = tage[iso], zuk = dat > heute, w = warten.has(iso), drin = a > 0 && L.zielTag(tage, ziele, iso, hIso) === 'geschafft';
      if (L.grenzeAm(ziele, iso) > 0) mitGrenze = true;
      k += `<button class="${a === undefined ? '' : a === 0 ? 'frei' : drin ? 'rauch drin' : 'rauch'}${iso === hIso ? ' heute' : ''}${w ? ' offen' : ''}" ${d === 1 ? `style="grid-column:${versatz + 1}"` : ''} data-tag="${iso}" aria-pressed="${iso === Z.tag}" aria-label="${tagText({ datum: dat, anzahl: a ?? null }, art)}${drin ? ', geschafft' : ''}${w ? ', wartet' : ''}" ${zuk ? 'disabled' : ''}>${d}${a > 0 ? `<em>${a}</em>` : ''}</button>`;
    }
    $('#kal-legende').hidden = !mitGrenze; $('#kal-legende').innerHTML = `<i class="frei"></i>${freiWort(art)}<i class="drin"></i>in der Grenze<i class="rauch"></i>darüber`;
    $('#kal-rueckblick').hidden = art !== 'gras' || L.rueckblick(tage, j, mo, heute).leer;
    const kal = $('#kalender'), fokus = kal.contains(document.activeElement) ? document.activeElement.dataset.tag : ''; kal.innerHTML = k;
    if (fokus) kal.querySelector(`[data-tag="${fokus}"]`)?.focus({ preventScroll: true });
    // Editor: der gewählte Tag, sonst heute
    const a = tage[Z.tag], istHeute = Z.tag === hIso, ed = $('#tag-editor');
    if (!ed.firstChild) ed.innerHTML = `<div class="tag-zeile"><div><span></span><small></small></div><button class="textlink" data-ed="weg">Entfernen</button></div>
      <div class="heute"><div class="zaehler" role="group" aria-label="Anzahl"><button data-ed="minus" aria-label="Eins weniger">−1</button><output></output><button data-ed="plus" aria-label="Einmal geraucht">+1</button></div><button class="knopf voll" data-ed="frei"></button></div>`;
    const nachts = L.nochGestern(new Date()), gestern = nachts === Z.tag;
    ed.querySelector('.tag-zeile span').textContent = nachts && (istHeute || gestern) ? tagWort(Z.tag) : istHeute ? 'Heute' : langesDatum(L.ausIso(Z.tag)).replace(/ \d{4}$/, '');
    ed.querySelector('.tag-zeile small').textContent = A1.konflikte().some((x) => x.tag === Z.tag) ? 'zu klären' : warten.has(Z.tag) ? 'wartet auf Netz' : '';
    ed.querySelector('[data-ed="weg"]').hidden = a === undefined; ed.querySelector('[data-ed="minus"]').disabled = !(a > 0);
    zaehlerSetzen(ed.querySelector('output'), a, art); ed.querySelector('[data-ed="plus"]').setAttribute('aria-label', T.mehr);
    const frei = ed.querySelector('[data-ed="frei"]'); frei.hidden = a === 0; frei.textContent = nurGras() && istHeute ? 'Heute rauchfrei' : gross(freiWort(art));   // der Tag steht darüber, „Heute ohne Zigarette“ wäre zu breit
    // Diagramme
    const t30 = r.letzteTage(30), tag = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#smoke-30'), t30.map(tag), [{ daten: t30.map((t) => (t.anzahl > 0 ? t.anzahl : 0)) }],
      (i) => { const t = t30[i]; return `${WT[t.datum.getDay()].slice(0, 2)} ${tag(t)}: ${t.anzahl === null ? 'nicht eingetragen' : t.anzahl === 0 ? freiWort(art) : `${t.anzahl}× ${T.getan}`}`; }, { labels: 6 });
    const pw = r.proWochentag();
    saeulen($('#smoke-woche'), WT_KURZ, [{ daten: pw }], (i) => `${WT[(i + 1) % 7]}: ${pw[i]}× ${T.getan}`);
    zeichneChallenge();
    zeichneVergleich();
  }
  $('#kalender').addEventListener('click', (e) => { const b = e.target.closest('[data-tag]'); if (!b || b.disabled) return; Z.tag = b.dataset.tag;
    const g = L.nochGestern(new Date()); if (g && (Z.tag === g || Z.tag === L.iso(L.heute()))) { Z.nacht = Z.tag === g ? g : ''; frisch.delete('start'); }   // nachts zählt auch die Startseite für den gewählten Tag
    zeichneSmoke(); });
  $('#tag-editor').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ed]'); if (!b || b.disabled) return;
    if (b.dataset.ed !== 'weg') Gefuehl.tipp(12);
    speichereTag(aktArt(), Z.tag, { plus: { schritt: 1 }, minus: { schritt: -1 }, frei: { wert: 0 }, weg: { wert: null } }[b.dataset.ed]);
  });

  // ------------------------------------------------------------------ Vergessene Tage (Rechnung: logik.js). Trägt nie von selbst etwas ein
  const AUS_KEY = () => 'hasezaehler.offene.' + ich() + (aktArt() === 'gras' ? '' : '.' + aktArt());
  const ausgeblendet = new Map();   // Schlüssel → Tage, im Kopf, falls der Speicher gesperrt ist
  function ausgeblendeteTage() {
    if (ausgeblendet.has(AUS_KEY())) return ausgeblendet.get(AUS_KEY());
    try { return JSON.parse(localStorage.getItem(AUS_KEY())) || []; } catch (e) { return []; }
  }
  /** Ein Tag mit Widerspruch zwischen zwei Geräten ist nicht offen, sondern zu klären. */
  function offeneTage(art = aktArt()) {
    const klaeren = new Set(A.je(art).konflikte().map((x) => x.tag));
    return L.offeneTage(tageVon(ich(), art), L.heute()).filter((k) => !klaeren.has(k));
  }
  function zeichneOffene() {
    const offen = offeneTage(), aus = new Set(ausgeblendeteTage()), t = `${offen.length} ${offen.length === 1 ? 'Tag' : 'Tage'} offen`;
    $('#offene').hidden = Z.laedt || offen.every((k) => aus.has(k));
    $('#offene-los').textContent = t;
  }
  $('#offene-aus').addEventListener('click', () => {
    ausgeblendet.set(AUS_KEY(), offeneTage());
    try { localStorage.setItem(AUS_KEY(), JSON.stringify(offeneTage())); } catch (e) { /* dann bis zum Schließen der App */ }
    zeichneOffene();
  });
  const durchWahl = (n, art) => `<div class="durch-wahl"><button class="knopf voll" data-nach="frei">${gross(freiWort(art))}</button>
        <div class="heute"><div class="zaehler" role="group" aria-label="Anzahl"><button data-nach="minus" aria-label="Eins weniger" ${n > 1 ? '' : 'disabled'}>−1</button><output>${n}</output><button data-nach="plus" aria-label="Eins mehr">+1</button></div><button class="knopf" data-nach="zahl">${n}× eintragen</button></div></div>`;
  /** Nacheinander durch die offenen Tage: rauchfrei, eine Zahl oder überspringen. */
  function nachtragen() {
    const art = aktArt(), liste = offeneTage(art); if (!liste.length) return;
    let i = 0, anzahl = 1, letzter = null;
    const tagName = (k) => langesDatum(L.ausIso(k)).replace(/ \d{4}$/, '');
    function zeige() {
      while (i < liste.length && !offeneTage(art).includes(liste[i])) i++;
      const k = liste[i];
      const vor = letzter ? `<div class="entwurf"><span>${esc(letzter.text)}</span><button class="verlinkt" data-nach="zurueck">Rückgängig</button></div>` : '';
      blatt(k ? mitArt(art, tagName(k)) : 'Fertig', k ? `${vor}<p class="hinweis">Tag ${i + 1} von ${liste.length}</p>
        ${durchWahl(anzahl, art)}
        <div class="knopfreihe"><button class="knopf" data-nach="weiter">Überspringen</button></div>`
        : `${vor}<div class="knopfreihe"><button class="knopf" data-nach="zu">Schließen</button></div>`);
      $('#blatt-inhalt').onclick = (e) => {
        const b = e.target.closest('[data-nach]'); if (!b || b.disabled) return;
        const taste = b.dataset.nach; if (['frei', 'zahl', 'plus', 'minus'].includes(taste)) Gefuehl.tipp(12);
        if (taste === 'zu') { blattZu(); return; }
        if (taste === 'plus') anzahl = Math.min(200, anzahl + 1);
        if (taste === 'minus') anzahl = Math.max(1, anzahl - 1);
        if (taste === 'weiter') { i++; anzahl = 1; letzter = null; }
        if (taste === 'zurueck') { letzter.f(); i = letzter.i; anzahl = 1; letzter = null; }
        if (taste === 'frei' || taste === 'zahl') {
          const n = taste === 'frei' ? 0 : anzahl, f = speichereTag(art, k, { wert: n }, true);
          if (!$('#blatt-inhalt [data-nach]')) return;                           // stattdessen steht dort jetzt die Rückfrage
          letzter = f ? { i, f, text: `${tagName(k)}: ${wertText(n, art)}` } : null;
          if (f) { i++; anzahl = 1; }
        }
        mitFokus(zeige);
      };
    }
    zeige();
  }
  $('#offene-los').addEventListener('click', nachtragen);

  // ------------------------------------------------------------------ Erinnerung angetippt: genau diesen Tag beantworten. Trägt nie von selbst etwas ein
  function zeigeErinnert(k) {
    const h = L.iso(L.heute()), i = $('#blatt-inhalt'); if (k > h) k = h;      // Gerät in einer anderen Zeitzone
    const G = A.je('gras'); if (G.konflikte().some((x) => x.tag === k)) { zeigeKlaerung(); return; }   // erinnert wird bisher nur an Gras
    const d = L.ausIso(k), da = G.tage()[k]; let anzahl = 1;
    blatt(mitArt('gras', `${k === h ? 'Heute' : k === L.plusIso(h, -1) ? 'Gestern' : WT[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`),
      da === undefined ? durchWahl(1, 'gras') : `<div class="zahlen erinnert"><div><b>${wertText(da, 'gras')}</b>schon eingetragen</div></div><div class="knopfreihe"><button class="knopf" data-nach="zu">Schließen</button></div>`);
    if (da === undefined) i.dataset.erinnert = k;
    i.onclick = (e) => {
      const b = e.target.closest('[data-nach]'); if (!b || b.disabled) return;
      const taste = b.dataset.nach; if (taste === 'zu') { blattZu(); return; }
      Gefuehl.tipp(12);
      if (taste === 'plus' || taste === 'minus') {
        anzahl = Math.max(1, Math.min(200, anzahl + (taste === 'plus' ? 1 : -1)));
        i.querySelector('output').textContent = anzahl; i.querySelector('[data-nach="minus"]').disabled = anzahl < 2; i.querySelector('[data-nach="zahl"]').textContent = `${anzahl}× eintragen`;
        return;
      }
      if (i.dataset.erinnert !== k) return;                                    // zweiter Tipp, während das Blatt zugeht
      delete i.dataset.erinnert; freude = k === h;
      speichereTag('gras', k, { wert: taste === 'frei' ? 0 : anzahl });
      if (i.querySelector('[data-nach]')) blattZu();                           // sonst steht dort jetzt die Rückfrage
    };
  }
  /** Frischer Stand: Hat ein anderes Gerät den Tag schon eingetragen, zeigt das offene Blatt nur noch den Stand. Nie unter dem Finger. */
  function erinnertNeu() {
    const k = $('#blatt-inhalt').dataset.erinnert; if (!k || !$('#blatt').open || (A.je('gras').tage()[k] === undefined && !A.je('gras').konflikte().some((x) => x.tag === k))) return;
    if (finger) setTimeout(erinnertNeu, 250); else zeigeErinnert(k);
  }

  // ------------------------------------------------------------------ Meine Daten sichern: nur Eigenes und die eigene Sortenliste
  async function datenSichern() {
    if (nurMitNetz()) return;
    blatt('Meine Daten sichern', `<p class="hinweis" id="sichern-text" role="status">Wird zusammengestellt …</p><div class="knopfreihe"><button class="knopf voll" id="sichern-json" disabled>Alles (JSON)</button><button class="knopf" id="sichern-csv" disabled>${Z.mehr ? 'Einträge' : 'Rauchtage'} (CSV)</button></div>`);
    const text = $('#sichern-text'), ende = snoopWartet('Wird zusammengestellt …', 'graebt');
    await Promise.all([A.senden(), H.ruhe()]);
    const [da, orte] = await Promise.all([laden(), L.alleZeilen((von, bis) => sb.from('orte').select('*', { count: 'exact' }).eq('user_id', ich()).order('erstellt').order('id').range(von, bis))]);
    ende(); if (!text.isConnected) { leise(); return; }                          // Blatt inzwischen zu
    if (!da || orte.error) { text.textContent = 'Das Laden hat nicht geklappt. Schließ das Fenster und versuch es noch einmal.'; return; }
    zeichne();
    const tage = A.je('gras').tage(), stand = L.iso(L.heute());
    // Auch ausgeschaltete Arten gehören dazu
    const mehr = Z.mehr && { zaehltage: Object.fromEntries(Object.keys(Z.mehr).map((art) => [art, tageVon(ich(), art)])), gewohnheiten: Z.gewohnheiten[ich()] || {}, ziele: Z.ziele[ich()] || {} };
    const artName = (art) => (ARTEN[art] ? ARTEN[art].name : art), andere = Object.entries(mehr ? mehr.zaehltage : {}).filter(([, t]) => Object.keys(t).length);
    const d = L.sicherung({ uid: ich(), name: name(ich()), tage, hases: Z.hases, orte: orte.data, stand, mehr });
    const offen = A.konflikte().length;
    const je = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
    text.textContent = `${[...(andere.length ? [['gras', tage], ...andere].map(([art, t]) => `${artName(art)} an ${je(Object.keys(t).length, 'Tag', 'Tagen')}`) : [je(Object.keys(tage).length, 'Rauchtag', 'Rauchtage')]), je(d.reviews.length, 'Review', 'Reviews'), je(d.sorten.length, 'Sorte', 'Sorten'), je(d.orte.length, 'Ort', 'Orte')].join(', ')}.${offen ? ' Ein ungeklärter Tag steht mit dem Wert vom anderen Gerät darin.' : ''}`;
    const knopf = (id, inhalt, datei, typ) => {
      const k = $(id); k.disabled = false;
      k.onclick = () => teile(new Blob([inhalt], { type: typ }), datei, meldung, 'Datei gespeichert');
    };
    knopf('#sichern-json', JSON.stringify(d, null, 2), `hasebau-${stand}.json`, 'application/json');
    if (mehr) knopf('#sichern-csv', L.eintraegeCsv([['gras', tage], ...andere].map(([art, t]) => ({ name: artName(art), tage: t }))), `hasebau-eintraege-${stand}.csv`, 'text/csv');
    else knopf('#sichern-csv', L.rauchtageCsv(tage), `hasebau-rauchtage-${stand}.csv`, 'text/csv');
  }
  $('#daten-sichern').addEventListener('click', datenSichern);

  // ------------------------------------------------------------------ Challenge (Rechnung: logik.js, Rechte: supabase/umbau-challenge.sql)
  const undListe = (n) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]);
  const tageWort = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
  /** Mit Stand versehen: aktuell = geplant, laufend oder in Auswertung, letzte = jüngstes Ergebnis. */
  function challengeStand() {
    const alle = (Z.challenges || []).map((c) => ({ ...c, stand: L.challenge(c, c.challenge_teilnahme.map((t) => ({ id: t.user_id, name: name(t.user_id), tage: Z.tage[t.user_id] || {} })), new Date()) }));
    // Aus einem Stand von vor dem Ende lässt sich kein Ergebnis ablesen: Einträge der anderen fehlen vielleicht
    for (const c of alle) if (c.stand.phase === 'beendet' && Z.laedt) c.kommt = true; else if (c.stand.phase === 'beendet' && L.challenge(c, [], new Date(Z.geladen)).phase !== 'beendet') { c.stand.phase = 'auswertung'; c.stand.gewinner = []; c.ohneErgebnis = true; }
    return { aktuell: alle.find((c) => c.stand.phase !== 'beendet'), letzte: alle.find((c) => c.stand.phase === 'beendet') };
  }
  function wann(iso, heute) {
    if (iso === heute) return 'heute'; if (iso === L.plusIso(heute, 1)) return 'morgen';
    const d = L.ausIso(iso); return `am ${WT[d.getDay()]}, ${d.getDate()}.\u00a0${MONATE[d.getMonth()]}`;
  }
  const siegText = (s) => {
    if (!s.reihe.length) return 'Niemand hat mitgemacht.';
    const g = s.gewinner; return `${undListe(g.map((r) => name(r.id)))} ${g.length === 1 ? 'hat' : 'haben'} gewonnen`;
  };
  const chTabelle = (s) => (!s.reihe.length ? '' : `<table class="vgl-tabelle rangliste ch-tabelle"><thead><tr><th>Platz</th><th>Rauch&shy;frei</th><th>Fehlt noch</th></tr></thead><tbody>${s.reihe.map((r) =>
    `<tr class="${r.id === ich() ? 'ich' : ''}"><td><span class="platz">${r.platz}</span>${esc(name(r.id))}</td><td>${r.frei}</td><td>${r.fehlt}</td></tr>`).join('')}</tbody></table>`);
  /** Snoop mit einem Satz: der eigene Stand oder das Ergebnis. */
  const chStand = (haltung, haupt, text) => `<div class="ch-stand"><div class="snoop-figur" data-h="${haltung}" aria-hidden="true">${F.snoopSvg(haltung, zubehoerVon(ich()))}</div><p>${haupt ? `<b>${esc(haupt)}</b>` : ''}<span class="leise">${esc(text)}</span></p></div>`;

  function zeichneChallenge() {
    const el = $('#challenge'); if (el.querySelector('[aria-busy="true"]')) { neuesBild = true; return; }   // ein Knopf darin wartet noch
    if (!Z.challenges) { el.hidden = aktArt() !== 'gras'; el.innerHTML = `<h2>Challenge</h2><p class="hinweis">${Z.challengeFehlt ? 'Noch nicht eingerichtet. Dafür fehlt supabase/umbau-challenge.sql.' : 'Gerade nicht geladen.'}</p>`; return; }
    const { aktuell, letzte } = challengeStand(), dabei = (c) => !!c && c.stand.reihe.some((x) => x.id === ich());
    el.hidden = meineArten().includes('gras') ? aktArt() !== 'gras' : !aktuell && !dabei(letzte);   // zählt nur Gras. Ist Gras ausgeschaltet, bleibt eine laufende sichtbar
    el.innerHTML = (aktuell ? chAktuell(aktuell) : '') + (letzte && (!aktuell || aktuell.stand.phase === 'geplant') ? chErgebnis(letzte, !!aktuell) : '')
      + (aktuell || (letzte && letzte.kommt) ? '' : `${letzte ? '' : '<h2>Challenge</h2><p class="hinweis">Wer schafft die meisten rauchfreien Tage? Alle können mitmachen.</p>'}<div class="knopfreihe"><button class="knopf" data-ch="neu">Challenge starten</button></div>`);
  }
  function chAktuell(c) {
    const s = c.stand, ichR = s.reihe.find((r) => r.id === ich()), geplant = s.phase === 'geplant', auswertung = s.phase === 'auswertung';
    const kopf = geplant ? tageWort(s.dauer) : auswertung ? (c.ohneErgebnis ? 'Ergebnis gibt es mit Netz' : 'Auswertung ab 12:00') : `Tag ${s.tagNr} von ${s.dauer}`;
    let stand = '';
    if (geplant) stand = chStand('offen', `Startet ${wann(c.beginn, s.heute)}`, s.reihe.length ? `Dabei: ${undListe(s.reihe.map((r) => name(r.id)))}` : 'Noch macht niemand mit.');
    else if (ichR) stand = chStand(ichR.heuteOffen ? 'offen' : 'frei', `Platz ${ichR.platz}${s.reihe.filter((r) => r.platz === ichR.platz).length > 1 ? ', geteilt' : ''}`,
      `${ichR.frei} von ${s.tagNr} ${s.tagNr === 1 ? 'Tag' : 'Tagen'} rauchfrei${ichR.fehlt ? `, ${ichR.fehlt === 1 ? '1 Eintrag fehlt' : ichR.fehlt + ' Einträge fehlen'} noch` : ichR.heuteOffen ? ', heute ist noch offen' : ''}`);
    else if (!s.reihe.length) stand = chStand('offen', '', 'Gerade macht niemand mit.');
    const knopf = [!ichR && s.mitmachen && '<button class="knopf" data-ch="mit">Mitmachen</button>', ichR && '<button class="knopf" data-ch="raus">Verlassen</button>',
      c.ersteller === ich() && '<button class="knopf gefahr" data-ch="weg">Löschen</button>'].filter(Boolean).join('');
    return `<div class="box-kopf"><h2>Challenge</h2><span class="leise">${kopf}</span></div>${stand}${geplant ? '' : chTabelle(s)}
      ${!ichR && s.mitmachen && !geplant ? '<p class="hinweis">Mitmachen geht nur noch heute.</p>' : ''}${auswertung && !c.ohneErgebnis ? '<p class="hinweis">Fehlende Tage lassen sich noch bis 12:00 nachtragen.</p>' : ''}
      ${!geplant && s.reihe.length > 1 ? '<p class="hinweis">Bei Gleichstand zählen weniger fehlende Einträge, dann weniger geraucht.</p>' : ''}
      ${knopf ? `<div class="knopfreihe">${knopf}</div>` : ''}`;
  }
  function chErgebnis(c, darunter) {
    if (c.kommt) return `<div class="box-kopf${darunter ? ' ch-letzte' : ''}"><h2>${darunter ? 'Letzte Challenge' : 'Challenge'}</h2></div><p class="hinweis">Das Ergebnis kommt gleich.</p>`;
    const s = c.stand, von = L.ausIso(c.beginn), bis = L.ausIso(s.ende), t = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
    return `<div class="box-kopf${darunter ? ' ch-letzte' : ''}"><h2>${darunter ? 'Letzte Challenge' : 'Challenge'}</h2><span class="leise">${c.dauer === 1 ? t(von) : `${t(von)} bis ${t(bis)}`}</span></div>
      ${chStand(s.gewinner.some((r) => r.id === ich()) ? 'feiert' : 'frei', siegText(s), s.gewinner.length ? `${s.gewinner[0].frei} von ${s.dauer} ${s.dauer === 1 ? 'Tag' : 'Tagen'} rauchfrei` : 'Die Challenge ist vorbei.')}${chTabelle(s)}`;
  }
  /** Ergebnis einmal je Gerät feiern, nur wer mitgemacht hat und erst mit Einträgen, die nach der Auswertung geladen sind. */
  function feiereChallenge() {
    if (Z.ansicht !== 'smoke' || Z.getrennt || Z.ohne || Z.laedt || !Z.challenges || A.je('gras').anzahl()) return;   // wartende Einträge könnten das Ergebnis noch ändern
    const c = challengeStand().letzte, key = 'hasezaehler.challenge.' + ich();
    if (!c || !c.stand.reihe.some((r) => r.id === ich()) || L.challenge(c, [], new Date(Z.geladen)).phase !== 'beendet') return;
    try { if (localStorage.getItem(key) === c.id) return; localStorage.setItem(key, c.id); } catch (e) { return; }   // ohne Merken lieber keine als jedes Mal
    meldung(siegText(c.stand), 4000); window.Snoop.feiern($('#smoke-bild'), $('#ansicht-smoke'));
    window.Snoop.hopp($('#challenge .snoop-figur'));
  }
  // Bleibt die App offen, gelten Tageswechsel und 12:00 trotzdem (Berliner Zeit)
  const chZeit = () => { const b = L.berlin(); return b.tag + (b.stunde < 12) + L.iso(L.heute()) + L.nochGestern(new Date()); };   // dazu Mitternacht und 5 Uhr auf diesem Gerät
  let chZuletzt = chZeit();
  setInterval(() => { const z = chZeit(); if (document.hidden || !A) return; if (z !== chZuletzt) { chZuletzt = z; neuesBild = true; nachladen(); } else if (navigator.onLine && (Z.ohne || Z.getrennt || A.wartend().length)) nachholenVomNetz(); }, 20000);

  function challengeFormular() {
    const heute = L.berlin().tag;
    blatt('Challenge starten', `<form id="ch-form">
      <label class="beschr" for="ch-beginn">Start</label><input class="eingabe" id="ch-beginn" type="date" required value="${L.plusIso(heute, 1)}" min="${heute}" max="${L.plusIso(heute, 30)}">
      <label class="beschr" id="ch-dauer-t">Dauer in Tagen</label>
      <wa-radio-group id="ch-dauer" aria-labelledby="ch-dauer-t" orientation="horizontal" value="7">${[['7', '7'], ['14', '14'], ['30', '30'], ['eigene', 'Eigene']].map(([w, t]) => `<wa-radio appearance="button" value="${w}">${t}</wa-radio>`).join('')}</wa-radio-group>
      <input class="eingabe" id="ch-eigene" type="number" inputmode="numeric" min="1" max="100" step="1" placeholder="1 bis 100" aria-label="Eigene Dauer in Tagen" hidden disabled>
      <p class="fehler" id="ch-fehler" role="alert"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">Starten</button></div>
      <p class="hinweis" style="margin-top:16px">Alle sehen die Challenge und können bis zum Ende des Starttags mitmachen. Du bist automatisch dabei.</p></form>`);
    const eigene = $('#ch-eigene');
    $('#ch-dauer').addEventListener('change', (e) => { const an = e.currentTarget.value === 'eigene'; eigene.hidden = eigene.disabled = !an; eigene.required = an; if (an) eigene.focus(); });
    $('#ch-form').onsubmit = async (e) => {
      e.preventDefault();
      const w = $('#ch-dauer').value, k = e.target.querySelector('[type="submit"]'), fehler = $('#ch-fehler'); fehler.textContent = '';
      const r = await warteAuf(k, 'Wird angelegt …', async () => { const x = await sb.rpc('challenge_starten', { p_beginn: $('#ch-beginn').value, p_dauer: +(w === 'eigene' ? eigene.value : w) }); if (!x.error || x.error.code === '23P01') await laden(); return x; });
      if (!r) return; const { error } = r;
      if (error && error.code !== '23P01') { fehler.textContent = chFehler(error); return; }
      if (k.isConnected) blattZu(); zeichne();
      meldung(error ? 'Jemand war schneller: Es gibt schon eine Challenge. Hier siehst du sie.' : 'Challenge angelegt', error ? 6000 : undefined);
    };
  }
  const chFehler = (f) => (!navigator.onLine || netzFehler(f) ? 'Keine Verbindung. Versuch es gleich noch einmal.'
    : f.code === '22023' ? f.message : f.code === '23503' ? 'Diese Challenge gibt es nicht mehr.' : 'Das hat nicht geklappt: ' + f.message);
  $('#challenge').addEventListener('click', async (e) => {
    let b = e.target.closest('[data-ch]'); if (!b || nurMitNetz()) return;
    if (b.dataset.ch === 'neu') { challengeFormular(); return; }
    const c = challengeStand().aktuell; if (!c) { zeichne(); return; }
    const nurJetzt = !c.stand.mitmachen;
    if (b.dataset.ch === 'raus' && !(await frage('Challenge verlassen?', nurJetzt ? 'Du kannst danach nicht wieder einsteigen.' : 'Bis zum Ende des Starttags kannst du wieder einsteigen.', 'Verlassen'))) return;
    if (b.dataset.ch === 'weg' && !(await frage('Challenge löschen?', 'Sie verschwindet für alle, die mitmachen. Das lässt sich nicht rückgängig machen.'))) return;
    if (!b.isConnected) { const n = $(`#challenge [data-ch="${b.dataset.ch}"]`); if (n) b = n; }   // während der Rückfrage neu gezeichnet
    const T = sb.from('challenge_teilnahme');
    const r = await warteAuf(b, b.dataset.ch === 'mit' ? 'Wird eingetragen …' : b.dataset.ch === 'raus' ? 'Wird verlassen …' : 'Wird gelöscht …', async () => {
      const x = await (b.dataset.ch === 'mit' ? T.insert({ challenge_id: c.id, user_id: ich() })
        : b.dataset.ch === 'raus' ? T.delete().eq('challenge_id', c.id).eq('user_id', ich()).select('user_id') : sb.from('challenges').delete().eq('id', c.id).select('id'));
      await laden(); return x;
    });
    if (!r) return; const { data, error } = r;
    // Verboten heißt beim Löschen: keine Zeile getroffen, kein Fehler
    const text = error ? (error.code === '23505' ? 'Du bist schon dabei' : error.code === '42501' ? 'Mitmachen geht nur bis zum Ende des Starttags.' : chFehler(error))
      : b.dataset.ch === 'mit' ? 'Du bist dabei' : !data.length ? 'Das geht nicht mehr, der Stand hat sich geändert.' : b.dataset.ch === 'raus' ? 'Challenge verlassen' : 'Challenge gelöscht';
    zeichne(); klaere(); meldung(text, error || (data && !data.length) ? 5000 : undefined);
  });

  const renner = new Map();   // Person → Snoop in der Serie (bleibt erhalten, damit er weiterläuft statt neu zu starten)
  function zeichneVergleich() {
    const art = aktArt(), ps = personen().filter((p) => verfolgt(p, art)), el = $('#vergleich');   // nur wer diese Art auch zählt
    if (ps.length < 2) {
      el.hidden = true; return;
    }
    el.hidden = false;
    const n = Z.vglTage;
    const v = L.vergleich(ps.map((p) => ({ id: p, name: name(p), tage: tageVon(p, art) })), n, L.heute());
    // Rangliste: Personen als Zeilen – funktioniert für beliebig viele Personen und jede Displaybreite
    const SP = [
      { k: 'serie', t: 'Serie', w: v.serien, hoch: true, f: (x) => x },
      { k: 'frei', t: nurGras() ? 'Rauch&shy;frei' : 'Frei', w: v.rauchfrei, hoch: true, f: (x) => x },
      { k: 'geraucht', t: art === 'bier' ? 'Ge&shy;trunken' : 'Ge&shy;raucht', w: v.summen, hoch: false, f: (x) => x + '×' },
    ];
    const best = (s) => { const z = s.hoch ? Math.max(...s.w) : Math.min(...s.w); const anz = s.w.filter((x) => x === z).length; return s.w.map((x) => x === z && anz < s.w.length); };
    const bester = SP.map(best);
    const sp = SP.find((s) => s.k === Z.vglSort) || SP[0];
    const reihe = ps.map((p, i) => i).sort((a, b) => (sp.hoch ? sp.w[b] - sp.w[a] : sp.w[a] - sp.w[b]) || v.serien[b] - v.serien[a] || name(ps[a]).localeCompare(name(ps[b]), 'de'));
    // Diagramme: ich + eine gewählte Person
    const andere = ps.filter((p) => p !== ich());
    if (!andere.includes(Z.vglMit)) Z.vglMit = andere[0];
    const zwei = [ich(), Z.vglMit], idx = zwei.map((p) => ps.indexOf(p));
    // Serie: jede Person ein Snoop auf ihrer Bahn, Abstand = aktuelle Serie (nur der eigene hat die rote Nase)
    const maxSerie = Math.max(1, ...v.serien);
    const rennReihe = ps.map((p, i) => i).sort((a, b) => v.serien[b] - v.serien[a] || name(ps[a]).localeCompare(name(ps[b]), 'de'));
    const rennen = `<h2>Serie</h2><div class="rennen" role="img" aria-label="${esc(rennReihe.map((i) => `${name(ps[i])} ${v.serien[i]} Tage`).join(', '))}">${rennReihe.map((i) =>
      `<div class="bahn${ps[i] === ich() ? ' ich' : ''}"><span class="bahn-name">${esc(name(ps[i]))}</span><div class="bahn-spur" data-renner="${esc(ps[i])}" data-anteil="${v.serien[i] / maxSerie}"></div><span class="bahn-wert">${v.serien[i]}</span></div>`).join('')}</div>`;
    el.innerHTML = rennen + `<div class="box-kopf"><h2>Vergleich</h2><wa-radio-group id="vgl-n" label="Zeitraum" orientation="horizontal" value="${n}">${[7, 30, 90].map((x) => `<wa-radio appearance="button" value="${x}">${x} Tage</wa-radio>`).join('')}</wa-radio-group></div>
      <table class="vgl-tabelle rangliste"><thead><tr><th></th>${SP.map((s) => `<th><button data-vs="${s.k}" aria-pressed="${s === sp}" class="${s === sp ? 'aktiv' : ''}">${s.t}</button></th>`).join('')}</tr></thead><tbody>
      ${reihe.map((i, platz) => `<tr class="${ps[i] === ich() ? 'ich' : ''}"><td><span class="platz">${platz + 1}</span>${esc(name(ps[i]))}<small>${v.eingetragen[i]} / ${n} eingetragen</small></td>${SP.map((s, k) => `<td class="${bester[k][i] ? 'besser' : ''}">${s.f(s.w[i])}</td>`).join('')}</tr>`).join('')}
      </tbody></table>
      <div class="vgl-mit"><span class="beschr-inline">Du und</span><div class="chips" id="vgl-mit">${andere.map((p) => `<button data-p="${esc(p)}" aria-pressed="${p === Z.vglMit}" class="${p === Z.vglMit ? 'aktiv' : ''}">${esc(name(p))}</button>`).join('')}</div></div>
      <div class="raster">
        <div><div class="box-kopf"><h2>Pro Tag</h2><span class="leise">${zwei.map((p, i) => `<span class="punkt${i ? ' zweit' : ''}"></span>${esc(name(p))}`).join(' &nbsp; ')}</span></div><div id="vgl-tag"></div></div>
        <div><h2>Nach Wochentag</h2><div id="vgl-woche"></div></div>
      </div>`;
    const wert = (t) => (t === null ? '–' : t === 0 ? freiWort(art) : t + '×');
    const tg = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#vgl-tag'), v.tage.map(tg), idx.map((j) => ({ daten: v.tage.map((t) => (t.werte[j] > 0 ? t.werte[j] : 0)) })),
      (i) => `${tg(v.tage[i])}: ` + zwei.map((p, k) => `${name(p)} ${wert(v.tage[i].werte[idx[k]])}`).join(', '), { labels: 6 });
    saeulen($('#vgl-woche'), WT_KURZ, idx.map((j) => ({ daten: v.wochentage[j] })),
      (i) => `${WT[(i + 1) % 7]}: ` + zwei.map((p, k) => `${name(p)} ${v.wochentage[idx[k]][i]}×`).join(', '));
    el.querySelectorAll('[data-renner]').forEach((spur) => {
      const p = spur.dataset.renner, r = v.serien[ps.indexOf(p)], t = tageVon(p, art), heute = t[L.iso(L.heute())];
      let w = renner.get(p);
      if (!w) {
        w = document.createElement('div'); w.className = 'bahn-snoop'; w.style.left = '0px';
        const sv = window.Snoop.erzeuge({ fremd: p !== ich() });
        w.appendChild(sv); renner.set(p, w);
      }
      spur.appendChild(w);
      const sv = w.firstChild;
      window.Snoop.haltung(sv, heute === undefined ? 'offen' : heute === 0 ? 'frei' : art === 'gras' ? 'geraucht' : 'offen');
      window.Snoop.zubehoer(sv, zubehoerVon(p));
      const lauf = () => { w.style.left = `calc((100% - ${w.offsetWidth}px) * ${spur.dataset.anteil})`; };
      if (vorab) lauf(); else requestAnimationFrame(() => requestAnimationFrame(lauf));
    });
    $('#vgl-n').addEventListener('change', (e) => { Z.vglTage = +e.target.closest('wa-radio-group').value; zeichneVergleich(); });
    el.querySelector('thead').onclick = (e) => { const b = e.target.closest('[data-vs]'); if (!b) return; Z.vglSort = b.dataset.vs; mitFokus(zeichneVergleich); };
    $('#vgl-mit').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; Z.vglMit = b.dataset.p; mitFokus(zeichneVergleich); };
  }

  // ------------------------------------------------------------------ Einstellungen
  // Dein Snoop: Zubehör wählen – gilt sofort auf Startseite, Serie, Anmeldung und Ladebildschirm
  const snoopVorschau = window.Snoop.erzeuge({ haltung: 'frei' });
  $('#snoop-vorschau').append(snoopVorschau);
  const snoopTeile = [['', 'Ohne'], ...Object.entries(window.Snoop.ZUBEHOER).map(([k, z]) => [k, z.name])];
  $('#snoop-teile').innerHTML = snoopTeile.map(([k, n]) => `<button type="button" class="snoop-teil" data-zub="${k}" aria-pressed="false">${F.snoopSvg('frei', k)}${esc(n)}</button>`).join('');
  function zeigeSnoopWahl() {
    const k = zubehoerVon(ich());
    window.Snoop.zubehoer(snoopVorschau, k);
    $$('#snoop-teile .snoop-teil').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zub === k)));
  }
  $('#snoop-teile').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-zub]'); if (!b || nurMitNetz()) return;
    const k = b.dataset.zub;
    const zeige = () => { const z = zubehoerVon(ich()); window.Snoop.merkeZubehoer(z); frisch.clear(); bereiteVor(); zeigeSnoopWahl(); window.Snoop.zubehoer(snoopLogin, z); };
    (Z.zubehoer = Z.zubehoer || {})[ich()] = k; if (Z.snoopSpalte) H.setz('snoop', k, { lege: (d, w) => { d.zubehoer[ich()] = w; }, gut: () => nachladen(),
      schicke: (w) => sb.from('profile').upsert({ user_id: ich(), name: name(ich()), snoop: w || null, geaendert: new Date().toISOString() }, { onConflict: 'user_id' }),
      schlecht: (w, f) => { belege(); zeige(); neuesBild = true; leise(); meldung('Snoop nicht gespeichert: ' + f.message, 5000); } });
    zeige(); window.Snoop.hopp(snoopVorschau);
    if (!Z.snoopSpalte) { meldung('Nur auf diesem Gerät gespeichert – für alle sichtbar nach supabase/umbau-snoop.sql.', 5000); return; }
  });
  // Was du zählst: einschalten, Ziel und Preis je Art. Gilt sofort, gespeichert wird dahinter
  $('#gw-liste').innerHTML = ALLE.map((a) => `<div class="gw" data-gw="${a}"><wa-switch>${ARTEN[a].name}</wa-switch><div class="gw-ziel" hidden><span></span><button class="verlinkt" aria-label="Ziel und Preis für ${ARTEN[a].name} ändern">Ändern</button></div><p class="hinweis" hidden></p></div>`).join('');
  const zielHeute = (art) => { const g = L.grenzeAm(meineZiele(art), L.iso(L.heute())); return { g, ziel: g === null ? 'keins' : g ? 'hoechstens' : 'aufhoeren', preis: ((Z.gewohnheiten[ich()] || {})[art] || {}).preis ?? null }; };
  function zeichneGewohnheiten() {
    $('#gw-liste').hidden = !Z.mehr;
    $('#gw-text').textContent = Z.mehr ? 'Alle Konten sehen, was du hier einschaltest: Einträge, Ziel und Preis. Ausschalten blendet nur aus und löscht nichts.'
      : Z.mehrFehlt ? 'Zigaretten und Bier sind noch nicht eingerichtet. Dafür fehlt supabase/umbau-gewohnheiten.sql.' : 'Gerade nicht geladen.';
    for (const el of $$('.gw')) {
      const art = el.dataset.gw, an = meineArten().includes(art), { g, preis } = zielHeute(art), [s, z, rat] = el.children;
      s.checked = an; z.hidden = !an; rat.hidden = !(an && g === 0 && ARTEN[art].hinweis); rat.textContent = ARTEN[art].hinweis || '';
      z.firstChild.textContent = [g === null ? 'Kein Ziel' : g ? `Höchstens ${g} am Tag` : 'Ganz aufhören', preis !== null && `${zahl(preis, 2)}\u00a0€`].filter(Boolean).join(' · ');
    }
  }
  /** Eine Zeile in gewohnheiten oder ziele. feld = nur was sich ändert, damit zwei Geräte sich nicht das andere Feld überschreiben. */
  function speichereWahl(key, tabelle, zeile, lege) {
    H.setz(key, zeile, { lege, gut: () => nachladen(),
      schicke: (w) => sb.from(tabelle).upsert({ user_id: ich(), ...w }, { onConflict: tabelle === 'ziele' ? 'user_id,art,ab' : 'user_id,art' }),
      schlecht: (w, f) => { belege(); neuesBild = true; leise(); meldung(`${ARTEN[w.art].name} nicht gespeichert${netzFehler(f) ? ', keine Verbindung' : ': ' + f.message}`, 5000); nachladen(); } });
    belege(); zeichne();
  }
  const legeWahl = (d, { art, ...w }) => { const m = (d.gewohnheiten[ich()] ||= {}); m[art] = { verfolgt: art === 'gras', preis: null, ...m[art], ...w }; };
  const legeZiel = (d, { art, ...w }) => { const m = (d.ziele[ich()] ||= {}); m[art] = [...(m[art] || []).filter((x) => x.ab !== w.ab), w]; };
  $('#gw-liste').addEventListener('change', async (e) => {
    const el = e.target.closest('.gw'); if (!el || !e.target.matches('wa-switch')) return;
    const art = el.dataset.gw, an = e.target.checked, n = ARTEN[art].name, zurueck = () => zeichneGewohnheiten();
    if (nurMitNetz()) { zurueck(); return; }
    if (!an && meineArten().length < 2) { zurueck(); meldung('Eine Art bleibt immer an'); return; }
    if (!an && art === 'gras') {
      const c = Z.challenges && challengeStand().aktuell;
      if (c && c.stand.reihe.some((x) => x.id === ich()) && !(await frage('Gras ausschalten?', 'Du machst bei der Challenge mit. Tage ohne Eintrag zählen dort als fehlend. Die Challenge bleibt im Reiter Smoke sichtbar.', 'Ausschalten'))) { zurueck(); return; }
    }
    speichereWahl('an.' + art, 'gewohnheiten', { art, verfolgt: an }, legeWahl);
    meldung(an ? `${n} eingeschaltet, alle Konten sehen es` : `${n} ausgeblendet, deine Einträge bleiben`, 4000);
    if (!an && art === 'gras' && Erinnerung.stand.an && (await frage('Erinnerung auch ausschalten?', 'Sie fragt auf diesem Gerät weiter nach Gras.', 'Ausschalten', false, 'Anlassen'))) Erinnerung.schalten(ich(), 'an', false);
  });
  $('#gw-liste').addEventListener('click', (e) => { const b = e.target.closest('.gw-ziel button'); if (b && !nurMitNetz()) zielFormular(b.closest('.gw').dataset.gw); });
  function zielFormular(art) {
    const { g, ziel, preis } = zielHeute(art), T = ARTEN[art];
    blatt(T.name, `<form id="ziel-form" novalidate>
      <wa-radio-group id="ziel-art" label="Ziel" orientation="horizontal" value="${ziel}">${[['keins', 'Keins'], ['hoechstens', 'Höchstens'], ['aufhoeren', 'Aufhören']].map(([w, t]) => `<wa-radio appearance="button" value="${w}"${w === 'aufhoeren' ? ' aria-label="Ganz aufhören"' : ''}>${t}</wa-radio>`).join('')}</wa-radio-group>
      <div id="ziel-mit-grenze"><label class="beschr" for="ziel-grenze">Höchstens am Tag</label><input class="eingabe" id="ziel-grenze" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${g || ''}"></div>
      <p class="hinweis" id="ziel-rat" role="status"></p>
      <label class="beschr" for="ziel-preis">${T.stueck} in € (freiwillig)</label><input class="eingabe" id="ziel-preis" type="text" inputmode="decimal" maxlength="7" autocomplete="off" value="${preis === null ? '' : zahl(preis, 2)}">
      <p class="fehler" id="ziel-fehler" role="alert"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">Speichern</button></div>
      <p class="hinweis" style="margin-top:16px">Ein neues Ziel gilt ab heute. Die Tage davor zählen weiter nach dem alten. Alle Konten sehen Ziel und Preis.</p></form>`);
    const wahl = $('#ziel-art'), zeige = () => { $('#ziel-mit-grenze').hidden = wahl.value !== 'hoechstens'; $('#ziel-rat').textContent = wahl.value === 'aufhoeren' ? T.hinweis || '' : ''; };
    wahl.addEventListener('change', zeige); zeige();
    $('#ziel-form').onsubmit = (e) => {
      e.preventDefault(); if (nurMitNetz()) return;
      const fehler = (t, f) => { $('#ziel-fehler').textContent = t; f.focus(); }, neu = wahl.value, gT = $('#ziel-grenze').value.trim(), pT = $('#ziel-preis').value.trim().replace(',', '.');
      if (neu === 'hoechstens' && !(/^\d+$/.test(gT) && +gT >= 1 && +gT <= 200)) { fehler('Bitte eine ganze Zahl von 1 bis 200 eingeben.', $('#ziel-grenze')); return; }
      if (pT && !(/^\d+(\.\d{1,2})?$/.test(pT) && +pT <= 1000)) { fehler('Bitte einen Preis bis 1000 € eingeben, zum Beispiel 0,40.', $('#ziel-preis')); return; }
      const grenze = neu === 'hoechstens' ? +gT : null, p = pT ? +pT : null, anders = neu !== ziel || grenze !== (g || null);
      if (anders) speichereWahl('ziel.' + art, 'ziele', { art, ab: L.iso(L.heute()), ziel: neu, grenze }, legeZiel);
      if (p !== preis) speichereWahl('preis.' + art, 'gewohnheiten', { art, preis: p }, legeWahl);
      blattZu(); meldung(anders ? 'Gilt ab heute' : p !== preis ? 'Preis gespeichert' : 'Nichts geändert');
    };
  }
  function zeichneEinstellungen() {
    zeichneGewohnheiten();
    bild('#profil-bild', 'profil', {});
    zeigeSnoopWahl();
    const feld = $('#profil-name'), E = entwuerfe(window, ich()); let alt = H.laeuft('name') ? null : E.lies('name');
    if (alt === name(ich())) { E.weg('name'); alt = null; }
    if (document.activeElement !== feld && !feld.dataset.getippt) feld.value = alt ?? name(ich());
    $('#name-entwurf').hidden = !alt;
    $('#profil-mail').textContent = 'Angemeldet als ' + (Z.user.email || '');
    try { $('#opt-3d').checked = JSON.parse(localStorage.getItem('hasedb.karte.3d') ?? 'true'); } catch (e) { /* Standard */ }
  }
  $('#profil-name').addEventListener('input', (e) => { e.target.dataset.getippt = '1'; });   // angefangen: Nachladen überschreibt es nicht
  $('#name-verwerfen').addEventListener('click', () => { entwuerfe(window, ich()).weg('name'); delete $('#profil-name').dataset.getippt; zeichneEinstellungen(); });
  function nameSpeichern(n) {
    n = String(n || '').trim();
    if (!n) { meldung('Bitte einen Namen eingeben'); return false; }
    if (nurMitNetz()) return false;
    n = n.slice(0, 40); delete $('#profil-name').dataset.getippt;
    speichereDahinter('name', n, n, { was: 'Name', gut: () => meldung('Name gespeichert'), lege: (d, w) => { d.profile[ich()] = w; },
      schicke: (w) => sb.from('profile').upsert({ user_id: ich(), name: w, geaendert: new Date().toISOString() }, { onConflict: 'user_id' }) });
    return true;
  }
  $('#profil-speichern').addEventListener('click', () => nameSpeichern($('#profil-name').value));
  $('#abmelden').addEventListener('click', async (e) => {
    const knopf = e.currentTarget, text = 'Wird abgemeldet …', hoechstens = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), warte(ms)]), offen = () => A.anzahl() + H.anzahl();
    if (wartet(knopf)) return;
    // Jeder Schritt hat höchstens eine Sekunde, zusammen also etwa drei
    if (offen() && navigator.onLine) await warteAuf(knopf, text, () => hoechstens(Promise.all([A.senden(), H.ruhe()]), 1000));
    const n = offen();
    if (n && !(await frage('Trotzdem abmelden?', `${n === 1 ? '1 Eintrag ist' : n + ' Einträge sind'} noch nicht gespeichert und ${n === 1 ? 'geht' : 'gehen'} beim Abmelden verloren.`, 'Verwerfen und abmelden', true))) return;
    geht = true; A.vergessen();
    await warteAuf(knopf, text, async () => {
      await hoechstens(Erinnerung.abmelden(900), 1000);           // zuerst, solange die Zeile noch gelöscht werden darf
      await abmeldenHier(1000);
      vergissStaende(window); location.reload(); await warte(5000);                 // der Knopf wartet, bis die Seite neu da ist
    });
  });

  // ------------------------------------------------------------------ Mitteilungen (Push auf diesem Gerät): Erinnerung und Challenges
  const zeitWahl = ZEITEN.map((z) => `<option>${z}</option>`).join('');
  $('#er-woche').innerHTML = $('#er-ende').innerHTML = zeitWahl;
  function zeigeErinnerung(s) {
    $('#er-an').checked = s.an; $('#er-an').disabled = !s.bereit;
    $('#er-challenges').checked = s.challenges; $('#er-challenges').disabled = !(s.bereit && s.mitChallenges);
    $('#er-woche').value = s.woche; $('#er-ende').value = s.ende;
    $('#er-woche').disabled = $('#er-ende').disabled = !s.bereit; $('#er-probe').disabled = !((s.an || s.challenges) && s.bereit);
    const satz = s.satz || (s.bereit && !s.mitChallenges ? SATZ.challenges : '');
    $('#er-satz').textContent = satz; $('#er-satz').hidden = !satz;
  }
  const Erinnerung = erinnerung({ sb, schluessel: C.pushSchluessel || '', fenster: window, wechsel: zeigeErinnerung });
  zeigeErinnerung(Erinnerung.stand);
  for (const [id, art] of [['#er-an', 'an'], ['#er-challenges', 'challenges']]) $(id).addEventListener('change', (e) => { const wert = e.target.checked; $('#er-an').disabled = $('#er-challenges').disabled = true; Erinnerung.schalten(ich(), art, wert); });
  for (const art of ['woche', 'ende']) $('#er-' + art).addEventListener('change', async (e) => { const f = await Erinnerung.zeitSetzen(art, e.target.value); meldung(f || 'Uhrzeit gespeichert', f ? 5000 : undefined); });
  $('#er-probe').addEventListener('click', async (e) => { const t = await warteAuf(e.currentTarget, 'Wird geschickt …', () => Erinnerung.probe(ich())); if (t) meldung(t, 5000); zeigeErinnerung(Erinnerung.stand); });

  $('#opt-3d').addEventListener('change', (e) => { if (!window.Karte.gestartet()) try { localStorage.setItem('hasedb.karte.3d', JSON.stringify(e.target.checked)); } catch (err) { /* egal */ } });
  $('#knopf-daten').addEventListener('click', () => { if (!window.Karte.gestartet()) meldung('Öffne zuerst einmal die Karte'); });

  $('#gefuehl').hidden = !Gefuehl.kann; $('#opt-vibration').checked = Gefuehl.an;
  $('#opt-vibration').addEventListener('change', (e) => { Gefuehl.setze(e.target.checked); Gefuehl.tipp(12); });

  function fragNachName() {
    blatt('Wie heißt du?', `<form id="name-form">
      <p class="hinweis">Erscheint bei Reviews, im Vergleich und bei deinen Orten.</p>
      <label class="beschr" for="name-neu">Name</label><input class="eingabe" id="name-neu" name="n" maxlength="40" value="${esc(name(ich()))}" autocomplete="off">
      <div class="knopfreihe"><button class="knopf voll" type="submit">Speichern</button></div></form>`);
    $('#name-form').onsubmit = (e) => { e.preventDefault(); if (nameSpeichern(e.target.n.value)) blattZu(); };
  }

  // ------------------------------------------------------------------ Anmeldung & Start
  // Anmeldung: Snoop sitzt auf dem E-Mail-Feld und hält sich beim Passwort die Augen zu
  const snoopLogin = window.Snoop.erzeuge({ zeug: window.Snoop.eigenesZubehoer() });
  $('#login-snoop').append(snoopLogin); bild('#login-bild', 'login', {});
  $('#login-pw').addEventListener('focus', () => window.Snoop.haltung(snoopLogin, 'augen-zu'));
  $('#login-pw').addEventListener('blur', () => window.Snoop.haltung(snoopLogin, 'offen'));
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#login-fehler').textContent = '';
    await warteAuf(e.target.querySelector('[type="submit"]'), 'Wird angemeldet …', anmelden);
  });
  async function anmelden() {
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#login-mail').value.trim(), password: $('#login-pw').value });
    if (error) { $('#login-fehler').textContent = !navigator.onLine || netzFehler(error) ? 'Zum Anmelden brauchst du Netz.' : 'Anmeldung fehlgeschlagen: ' + error.message; window.Snoop.haltung(snoopLogin, 'geraucht'); setTimeout(() => window.Snoop.haltung(snoopLogin, 'offen'), 1600); return; }
    window.Snoop.haltung(snoopLogin, 'frei'); window.Snoop.hopp(snoopLogin);
    await starten(data.user);
  }
  /** Laden fehlgeschlagen (meist offline) und kein gemerkter Stand: Snoop schläft im Bau, ein Knopf versucht es erneut. */
  function keineVerbindung() { const n = A.anzahl(); Z.getrennt = true; $('#getrennt-t').textContent = n ? wartetText(n) : navigator.onLine ? 'Laden fehlgeschlagen' : 'Keine Verbindung'; zeigeAnsicht('start'); }
  async function erneut(b) { const ok = await warteAuf(b, 'Wird geladen …', laden, 'graebt'); if (ok === undefined) return; if (ok) { zeichne(); klaere(); if (Z.ansicht === 'start') window.Snoop.hopp($('#welt')); } else { zeichneHinweis(); meldung('Immer noch keine Verbindung.'); } }
  function ruheBlock() { const d = document.createElement('div'); d.className = 'ruhe'; d.append(window.Snoop.erzeuge({ haltung: 'schlaf' })); d.insertAdjacentHTML('beforeend', '<p>Keine Verbindung</p><button class="knopf voll">Erneut versuchen</button>'); d.querySelector('button').onclick = (e) => erneut(e.currentTarget); return d; }
  $('#erneut').addEventListener('click', (e) => erneut(e.currentTarget));
  /** Wieder Netz, zurück in der App oder von Zeit zu Zeit: erst schicken, was wartet, und neu laden. */
  function nachholenVomNetz() { A.senden(); return nachladen(); }
  window.addEventListener('offline', () => { if (A && !Z.getrennt) { neuesBild = true; leise(); } });
  window.addEventListener('online', () => { if (A) nachholenVomNetz(); });
  window.addEventListener('storage', (e) => { if (A) A.andererTab(e.key); });
  // Mitteilung angetippt: sw.js schickt der offenen App eine Nachricht oder öffnet sie mit „#smoke“ (Challenge) oder „#tag=JJJJ-MM-TT“ (Erinnerung)
  let ziel = '', bereit = false;   // erst nach dem Laden wechseln, bis dahin bleibt das Ziel gemerkt
  const istTag = (t) => typeof t === 'string' && /^\d{4}-\d\d-\d\d$/.test(t) && L.iso(L.ausIso(t)) === t;
  function zumZiel() {
    if (!ziel || !bereit) return;
    if (ziel === 'smoke') { ziel = ''; Z.art = 'gras'; frisch.delete('smoke'); blattZu(); if (Z.ansicht === 'smoke') zeichne(); stellen.delete('smoke'); if (Z.ansicht !== 'smoke') zeigeAnsicht('smoke'); return; }
    // Die Frage nach dem Tag braucht einen Stand und wartet, solange ein anderes Fenster zugeht oder jemand darin schreibt
    if (Z.getrennt || $$('wa-drawer[open], wa-dialog[open]').some((d) => d.id !== 'blatt' || d.querySelector('input, textarea') || d.shadowRoot?.querySelector('.hide'))) return;
    const k = ziel; ziel = ''; customElements.whenDefined('wa-drawer').then(() => zeigeErinnert(k));
  }
  document.addEventListener('wa-after-hide', () => setTimeout(zumZiel));
  function setzeZiel(d) { const z = d.ansicht === 'smoke' ? 'smoke' : istTag(d.tag) ? d.tag : ''; if (z) { ziel = z; zumZiel(); } }
  function ausAdresse() { const t = location.hash.match(/^#(smoke|tag=(.+))$/); if (!t) return; history.replaceState(null, '', location.pathname + location.search); setzeZiel({ ansicht: t[1], tag: t[2] }); }
  ausAdresse(); window.addEventListener('hashchange', ausAdresse);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data) setzeZiel(e.data); });
  async function starten(user) {
    Z.user = user;
    // Einträge eines anderen Kontos: nie anzeigen, nie unter diesem speichern. Nur die Anzahl nennen
    const fremd = fremdeEintraege(window, user.id);
    if (fremd) {
      window.Snoop.ladeEnde(); await customElements.whenDefined('wa-dialog');
      if (!(await frage('Anderes Konto', `Auf diesem Gerät ${fremd === 1 ? 'wartet noch 1 Eintrag' : `warten noch ${fremd} Einträge`} eines anderen Kontos. Wenn du weitermachst, ${fremd === 1 ? 'geht er' : 'gehen sie'} verloren.`, 'Verwerfen und weiter', true))) { geht = true; await abmeldenHier(3000); location.reload(); return; }
      verwirfFremde(window, user.id);
    }
    vergissStaende(window, user.id); vergissEntwuerfe(window, user.id); neueAblage();
    // Der gemerkte Stand steht sofort da, der frische kommt leise nach. Ohne gemerkten bleibt der Ladebildschirm oder die Anmeldung stehen, bis etwas zu zeigen ist
    const auf = () => { $('#login').hidden = true; $('#app').hidden = false; }, gemerkt = A.gemerkt();
    if (gemerkt) { Z.laedt = navigator.onLine; Z.ohne = !Z.laedt; uebernimm(gemerkt.daten, gemerkt.zeit); auf(); zeigeAnsicht('start'); }
    const l = laden();
    if (!gemerkt) { const da = await l; auf(); if (da) zeigeAnsicht('start'); else keineVerbindung(); }
    bereit = true; zumZiel(); window.Snoop.ladeEnde();
    A.senden(); Erinnerung.pruefe(user.id);
    l.then((da) => { if (da && !Z.profile[ich()] && !H.laeuft('name')) namenFragen = true; leise(); if (da) karteVoraus(); });
  }
  /** Karte in Ruhe vorausladen: zwei Sekunden nach dem letzten Tipp, einmal je Start. Den Standort fragt das nie ab. */
  function karteVoraus() {
    const darf = () => !geht && !karteDa && navigator.onLine && L.darfVoraus(navigator.connection, ladeMs);
    if (!darf()) return;
    const ruhe = () => { if (document.hidden || finger || Date.now() - beruehrt < 2000 || $('[aria-busy="true"]') || H.anzahl()) { setTimeout(ruhe, 1000); return; } if (darf()) (window.requestIdleCallback || setTimeout)(() => window.Karte.voraus({ sb, user: Z.user, darf })); };
    setTimeout(ruhe, 2000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A) { if (chZeit() !== chZuletzt) { chZuletzt = chZeit(); neuesBild = true; } nachholenVomNetz(); Erinnerung.pruefe(ich()); } });

  let geht = false;   // Abmelden läuft, die Seite lädt gleich neu
  const SITZUNG = /^sb-.+-auth-token$/;
  /** Ohne Netz lässt supabase-js die Anmeldung stehen: dann hier vergessen, abgemeldet heißt abgemeldet */
  async function abmeldenHier(ms) {
    const { error } = await Promise.race([sb.auth.signOut().catch((x) => ({ error: x })), warte(ms).then(() => ({ error: true }))]);
    if (error) try { for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k); } catch (x) { /* egal */ }
  }
  /** Anmeldung aus dem Gerät, auch wenn sie abgelaufen ist und sich ohne Netz nicht erneuern lässt. Zeigt nur den gemerkten Stand. */
  function alteAnmeldung() { try { const k = Object.keys(localStorage).find((x) => SITZUNG.test(x)), s = k && JSON.parse(localStorage.getItem(k)); return s && s.refresh_token && s.user && s.user.id ? s : null; } catch (e) { return null; } }
  // Abgemeldet oder anderes Konto (auch in einem anderen Tab): neu beginnen, nie mit den Daten des alten Kontos weiter
  sb.auth.onAuthStateChange((art, s) => { if (geht || !Z.user) return; if (art === 'SIGNED_OUT' || (s && s.user && s.user.id !== ich())) { geht = true; location.reload(); } });
  (async () => {
    const alt = alteAnmeldung(), abgelaufen = alt && alt.expires_at <= Date.now() / 1000 + 10;
    // Mit gemerktem Stand sofort los. Lehnt der Server die Anmeldung ab, meldet supabase-js SIGNED_OUT und die Seite beginnt neu
    if (alt && (hatStand(window, alt.user.id) || (abgelaufen && !navigator.onLine))) { starten(alt.user); return; }
    const { data, error } = (await Promise.race([sb.auth.getSession(), ...(alt ? [warte(4000)] : [])])) || { data: {}, error: true };
    if (data.session) { starten(data.session.user); return; }
    const noch = error && alteAnmeldung(); if (noch) { starten(noch.user); return; }
    if (!error) vergissStaende(window);                                       // abgemeldet: Der Stand geht, wartende Einträge bleiben bis zur Anmeldung
    $('#login').hidden = false; window.Snoop.ladeEnde(); if (!error) Erinnerung.ohneKonto();
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hase = { Z, zeigeAnsicht, laden, zeichne, ablage: () => A };
})();

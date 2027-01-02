/* Purrpose (früher HaseBau, Hasenbau, Hasezähler, HaseDB) – Web-App für Mac und iPhone, mehrere Personen in Gruppen.
 * Sorten je Gruppe (Lucas + patong teilen eine Liste) mit Reviews je Person, Statistik,
 * Zählen je Person mit Vergleich aller, Karte (Orte für alle oder für die eigene Gruppe).
 * Gezählt werden Gras (rauchtage), Zigaretten, Bier … (zaehltage), siehe arten.js.
 * Daten: Supabase (Tabellen hases, reviews, rauchtage, zaehltage, gewohnheiten, ziele, profile, orte, challenges, challenge_teilnahme). Logik ohne Oberfläche: logik.js */
import * as F from './welt/formen.js?v=41';
import * as W from './welt/haeuser.js?v=41';
import { katerSvg, einmal, FREMD } from './welt/figur.js?v=41';
import { Seiten } from './seiten.js?v=41';
import { rege } from './symbole.js?v=41';
import { griff } from './griff.js?v=41';
import { gefuehl } from './gefuehl.js?v=41';
import { erinnerung, SATZ } from './erinnerung.js?v=41';
import { ablagen, verbindung, netzFehler, fremdeEintraege, verwirfFremde, vergissStaende, hatStand, entwuerfe, vergissEntwuerfe } from './ablage.js?v=41';
import { ARTEN, ALLE, zaehlt, verfolgte } from './arten.js?v=41';
import { ausTabellen, ausStand, kennt, ortSichtbar } from './laden.js?v=41';
import { MOTIVE, motivName, motivSvg, zeigeCode, codeLink, codeAus, STATUS, SPRUECHE } from './bande.js?v=41';
import * as V from './vergleich.js?v=41';
import { GESEHEN, wasZeigen, gesehenAus } from './neues.js?v=41';
import { Buehne, rundgang, hilfe } from './rundgang.js?v=41';
import { hintergrund } from './speichern.js?v=41';
import { warteAuf, katerWartet, wartet, pause } from './warten.js?v=41';
import { bildAlsPng, teile, teileText, texte, BREITE, HOEHE } from './rueckblick.js?v=41';

const VERSION = new URL(import.meta.url).searchParams.get('v') || '';   // steht in „Ich“ ganz unten, damit man sieht, ob ein Gerät schon neu ist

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
    art: 'gras', nacht: '', alle: true, mehr: null, mehrFehlt: false, gewohnheiten: {}, ziele: {},   // art = gewählt in Kalender und Vergleich, alle = der Kalender zeigt alle Arten. nacht = gestern, solange nachts dafür gezählt wird. mehr = Tage je weiterer Art und Person, null = gibt es nicht
    monat: null, vglTage: 30, vglAlle: false, vor: {}, praegt: {}, stups: null,   // stups = Anstupser: { tag, heute = von mir heute, neu = für mich, id → { von, spruch } }, null = gibt es nicht. vor, praegt = was vor den geladenen 90 Tagen der anderen lag (laden.js)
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
  /** Zeichnung einsetzen, aber nur, wenn sie sich geändert hat. true = neu gezeichnet */
  function setz(el, html) { if (el.bild === html) return false; el.bild = html; el.innerHTML = einmal(html); return true; }
  /** Für jeden freien Tag aller gezählten Arten brennt in der Ferne ein Licht. */
  const lichter = () => meineArten().flatMap((a) => Object.values(tageVon(ich(), a)).filter((n) => n === 0).map(() => a));
  const breit = () => $('#app').clientWidth > 820;
  /** Platz für die Szene oben auf einer Seite: Der Boden darunter schaut immer ein Stück hervor. */
  const szenenHoehe = () => $('#app').clientHeight - $('#reiter').offsetHeight - ($('#app').clientHeight - $('#reiter').offsetTop - $('#reiter').offsetHeight) - 40;

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  if (window.Chart) {
    const D = Chart.defaults;
    D.font.family = css('--schrift'); D.font.size = 13; D.color = css('--text-2'); D.borderColor = css('--rand');
    D.plugins.legend.display = false;
    Object.assign(D.plugins.tooltip, { backgroundColor: css('--text'), cornerRadius: 14, titleColor: css('--grund'), bodyColor: css('--grund'), bodyFont: { size: 14, weight: 600 }, padding: 12, displayColors: false, caretSize: 0 });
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
    const farben = opts.farbe ? [opts.farbe] : [css('--gelb'), css('--daten')];
    // Eine Reihe: gedeckt, nur der höchste Wert trägt den Akzent. Zwei Reihen: du im Akzent, Vergleich gedeckt.
    const spitze = (d) => { const i = d.indexOf(Math.max(...d)); return d.map((x, j) => (x > 0 && j === i ? css('--gelb') : css('--daten'))); };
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
  /** Umschalter für die Art, als Zeichen. alle = mit „Alle“ davor. Bleibt beim Neuzeichnen stehen, damit schnelle Tipps und der Fokus nichts verlieren. */
  function zeichneWahl(el, alle) {
    const arten = meineArten(), key = arten.join();
    el.hidden = arten.length < 2;
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.innerHTML = `<div role="group" aria-label="Was gezeigt wird">${alle ? '<button data-art="">Alle</button>' : ''}${arten.map((a) => `<button data-art="${a}" aria-label="${ARTEN[a].name}"></button>`).join('')}</div>`;
    }
    for (const b of el.querySelectorAll('button')) {
      const an = b.dataset.art ? !(alle && Z.alle) && b.dataset.art === aktArt() : Z.alle;
      b.setAttribute('aria-pressed', String(an)); if (b.dataset.art) setz(b, F.zeichenSvg(b.dataset.art, an));
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#kal-wahl [data-art], #vgl-wahl [data-art], #bilanz [data-art], .haus-wahl [data-nacht]'); if (!b) return;
    Gefuehl.tipp(8);
    if (b.dataset.nacht !== undefined) Z.nacht = b.dataset.nacht && L.nochGestern(new Date());
    else if (!b.dataset.art) Z.alle = true;
    else { Z.art = b.dataset.art; if (!b.closest('#vgl-wahl')) Z.alle = false; }
    mitFokus(zeichne);
  });

  // ------------------------------------------------------------------ Laden
  let A = null, H = null, ladeNr = 0;   // A = Ablage je Art: gemerkter Stand und wartende Einträge des angemeldeten Kontos (ablage.js). H = was gerade dahinter gespeichert wird (speichern.js)
  const ortIstDa = (o) => ortSichtbar(o, ich(), Z.orteVon);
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
      H.geladen(hier); uebernimm(d, Date.now()); Z.ohne = Z.laedt = false; ladeMs = performance.now() - t0; holeStups();
    }
    if (vor !== bildVon()) neuesBild = true;
    if (lud && !Z.laedt) { neuesBild = true; spaeteFeier(); }   // „Tage offen“ und Ergebnisse warten auf den frischen Stand
    if (d) setTimeout(() => { erinnertNeu(); zumZiel(); });
    return !!d;
  }
  let ladeMs = Infinity;
  /** Alles, was die Anzeige bestimmt. Kommt dasselbe noch einmal, wird nichts neu gezeichnet. */
  const bildVon = () => JSON.stringify([Z.hases, Z.profile, Z.gruppe, Z.zubehoer, Z.challenges, Z.challengeFehlt, Z.alleArten, Z.snoopSpalte, Z.bande, Z.vor, Z.praegt, Z.tage, Z.mehr, Z.mehrFehlt, Z.gewohnheiten, Z.ziele, Z.ohne, Z.dauert, Z.getrennt]);
  async function holeStand() {
    // Ohne gültige Anmeldung käme eine leere Liste statt eines Fehlers. Die darf den gemerkten Stand nicht ersetzen.
    if (!navigator.onLine || (await Promise.race([A.sitzung(), warte(15000)])) !== ich()) return null;
    // Ein Ruf für alles (supabase/umbau-banden.sql). Kennt die Datenbank ihn noch nicht, kommen die Tabellen einzeln, gefragt wird nach fünf Minuten wieder
    for (let da = stapel.uid === ich() ? stapel.basis : null, mal = 0; Date.now() >= stapel.ohneBis && mal < 2; da = null, mal++) {
      const { data, error } = await sb.rpc('stand_laden', { p_kennt: kennt(da), p_heute: L.iso(L.heute()), p_arten: ALLE });
      if (error && error.code === 'PGRST202') { stapel.ohneBis = Date.now() + 300000; break; }
      if (error) { if (navigator.onLine && !netzFehler(error)) meldung('Laden fehlgeschlagen: ' + error.message, 8000); return null; }
      if ((await A.sitzung()) !== ich()) return null;
      const e = ausStand(data, da); if (!e) continue;                          // passt nicht zu dem, was hier liegt: noch einmal ganz
      stapel.uid = ich(); stapel.basis = e.basis; return e.stand;
    }
    return Date.now() < stapel.ohneBis ? ausEinzelnen() : null;
  }
  const stapel = { uid: '', basis: null, ohneBis: 0 };   // basis = was der Server beim nächsten Mal weglassen darf. Liegt nur im Arbeitsspeicher, der erste Ruf nach dem Start holt alles
  /** Der Weg bis v37, solange umbau-banden.sql nicht gelaufen ist */
  async function ausEinzelnen() {
    const [h, r, t, p, zb, ch, chArt, ...mehr] = await Promise.all([
      L.alleZeilen((von, bis) => sb.from('hases').select('id,name,thc,terpene,bestrahlt', { count: 'exact' }).order('id').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('reviews').select('hase_id,user_id,text,geaendert', { count: 'exact' }).order('hase_id').order('user_id').range(von, bis)),
      L.alleZeilen((von, bis) => sb.from('rauchtage').select('user_id,datum,anzahl', { count: 'exact' }).order('user_id').order('datum').range(von, bis)),
      sb.from('profile').select('user_id,name,gruppe'),
      sb.from('profile').select('user_id,snoop'),           // Zubehör des Katers, die Spalte heißt weiter snoop – gibt es erst mit umbau-snoop.sql
      // Die zwei neuesten genügen: höchstens eine geplante oder laufende und das letzte Ergebnis. Gibt es erst mit umbau-challenge.sql
      // Alle Spalten: art kommt erst mit umbau-alle-arten.sql dazu und darf davor nicht fehlen. Die zweite Frage klärt nur, ob es sie gibt
      sb.from('challenges').select('*,challenge_teilnahme(user_id)').order('erstellt', { ascending: false }).limit(2),
      sb.from('challenges').select('art').limit(1),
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
    const [zaehltage, gewohnheiten, ziele] = mehr.map((x) => x.data);
    return ausTabellen({ hases: h.data, reviews: r.data, rauchtage: t.data, profile: p.data, zubehoer: zb.error ? null : zb.data, mehr: mehrFehlt ? null : { zaehltage, gewohnheiten, ziele },
      challenges: ch.error ? null : ch.data, challengeFehlt: !!ch.error && /^(42P01|42501|PGRST200|PGRST205)$/.test(ch.error.code || ''),
      alleArten: !mehrFehlt && (chArt.error && !/^(42703|42P01|42501|PGRST205)$/.test(chArt.error.code || '') ? !!Z.alleArten : !chArt.error) });   // umbau-alle-arten.sql ist gelaufen. Bei einem anderen Fehler gilt, was zuletzt galt
  }
  /** Stand vom Server oder aus dem Gerät anzeigen. Wartende Einträge liegen darüber, sonst spränge die Zahl zurück. */
  function uebernimm(d, zeit) {
    for (const k of ['gruppe', 'snoopSpalte', 'challenges', 'challengeFehlt', 'alleArten', 'bande', 'orteVon']) Z[k] = d[k];
    Z.vor = d.vor || {}; Z.praegt = d.praegt || {};                            // ein gemerkter Stand von v37 kennt beides nicht
    if (d.bande !== undefined) vergissZiel();
    Z.roh = d; belege(); Z.mehrFehlt = !!d.mehrFehlt;
    Z.tage = { ...d.tage, [ich()]: A.je('gras').tage() };
    Z.mehr = d.mehr ? { ...d.mehr.tage, ...Object.fromEntries(Object.entries(A.mehrTage()).map(([art, t]) => [art, { ...d.mehr.tage[art], [ich()]: t }])) } : null; Z.geladen = zeit; Z.getrennt = false;
    if (Z.snoopSpalte && Z.zubehoer[ich()] !== undefined) window.Kater.merkeZubehoer(Z.zubehoer[ich()]);
    if (Z.orteVon) window.Karte.nurSichtbare(ich(), ortIstDa);                 // nach einem Austritt verschwinden auch die gemerkten Orte der anderen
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
    return finger || Date.now() - beruehrt < 350 || wisch.aktiv || wisch.finger || Fuehrung.offen || $('wa-drawer[open], wa-dialog[open]') || $('#app [aria-busy="true"]')
      || (f && f.matches('input, textarea, select') && $('#app').contains(f));
  }
  /** Jetzt oder, solange die Person etwas tut, gleich danach. */
  function leise() {
    clearTimeout(leiseT);
    if (geht || !bereit || Z.getrennt) return;
    if (beschaeftigt()) { leiseT = setTimeout(leise, 250); return; }
    if (neuesBild) zieheNach(); else { halte(zeichneHinweis); bereiteVor(); }
    klaere();
    if (namenFragen && !$('wa-drawer[open], wa-dialog[open]')) { namenFragen = false; fragNachName(); }
    entscheide();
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
    halte(() => { stumm = true; zeichne(); stumm = false; });
    if (fokus && document.activeElement !== f) { const x = $(fokus); if (x) x.focus({ preventScroll: true }); }
  }
  /** Ändert etwas an der offenen Seite: Was oben im Bild steht, bleibt dort stehen, auch wenn darüber etwas dazukommt oder wegfällt */
  function halte(tu) {
    const s = $('#ansicht-' + Z.ansicht), o = s.getBoundingClientRect().top, halt = !s.classList.contains('werk') ? [] : [...s.querySelectorAll('.platte [id], .szene [id], .platte [data-hase], .gasse [data-tag]')].filter((x) => !x.closest('.stand, .offene, svg') && !x.matches('.himmel, .szene'))
      .map((x) => [merkmal(x), x.getBoundingClientRect()]).filter(([m, r]) => m && r.height && r.top >= o).slice(0, 40).map(([m, r]) => [m, r.top]);
    s.style.overflowAnchor = 'none'; tu();
    for (const [m, y] of halt) { const x = $(m), r = x && x.getBoundingClientRect(); if (r && r.height) { if (Math.abs(r.top - y) > 0.5) s.scrollTop += r.top - y; break; } }
    s.style.overflowAnchor = '';
  }

  // ------------------------------------------------------------------ Hinweis auf Stand und wartende Einträge, Rückfrage bei Widerspruch
  const uhrzeit = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  function standText(ms) { const d = new Date(ms), t = L.iso(d), h = L.iso(L.heute()); return `${t === h ? 'heute' : t === L.plusIso(h, -1) ? 'gestern' : `${d.getDate()}.${d.getMonth() + 1}.`}, ${uhrzeit(d)}`; }
  const wartetText = (n) => `${n} ${n === 1 ? 'Eintrag wartet' : 'Einträge warten'}`;
  /** Im Voraus gezeichnet wird nur der Nachbar. Die offene Seite zieht danach selbst nach (leise), sonst spränge sie */
  const ruht = (el) => vorab && $('#ansicht-' + Z.ansicht).contains(el);
  function zeichneHinweis() {
    const w = A.wartend().length, q = A.konflikte().length;
    const text = [(ohneNetz() || Z.dauert) && Z.geladen && 'Stand: ' + standText(Z.geladen), w && wartetText(w), q && (q === 1 ? '1 Tag klären' : q + ' Tage klären')].filter(Boolean).join(' · ');
    for (const b of $$('.stand')) { if (ruht(b)) continue; b.hidden = !text || Z.getrennt; if (b.textContent !== text) b.textContent = text; b.classList.toggle('klaeren', !!q); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.stand'); if (!b) return; if (A.konflikte().length) zeigeKlaerung(); else { A.senden(); erneut(b); } });
  const gefragt = new Set(), wertText = (n, art) => (n === null ? 'kein Eintrag' : n === 0 ? freiWort(art) : n + '×');
  /** Von selbst höchstens einmal je Widerspruch, und nie über ein offenes Fenster. Danach erinnert der Hinweis. */
  function klaere() {
    const q = A.konflikte().map((x) => JSON.stringify(x)); if (!bereit || Z.laedt || Fuehrung.offen || $('wa-drawer[open], wa-dialog[open]') || q.every((x) => gefragt.has(x))) return;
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
  /** Die Ansicht wechselt sofort. fokus = auf die neue Seite (Dachboden und „Zurück“), damit Tastatur und VoiceOver dort weitergehen. */
  const wartetAuf = {};                                                       // Rundgang und „Neu“ warten auf Start, statt dauernd nachzusehen
  function zeigeAnsicht(a, fokus) {
    merkeStelle();
    if (wisch.aktiv) { const r = wisch.r; wisch.weg(); if (r !== nummer(Z.ansicht)) Z.ansicht = reihe()[r]; aufraeumen(); }   // Tipp mitten im Einrasten
    const alt = $('#ansicht-' + Z.ansicht), neu = $('#ansicht-' + a), wechsel = alt !== neu;
    setzeAnsicht(a);
    neu.hidden = false; zeichneAnsicht(a);
    roll(a, wechsel ? stelle(a) : 0); rollt(); if (a === 'start' && wartetAuf.start) { setTimeout(wartetAuf.start); delete wartetAuf.start; }
    nurDiese(neu); if (a === 'karte') karteAuf();
    if (fokus && wechsel) (typeof fokus === 'string' && $(fokus) || neu).focus({ preventScroll: true });
  }
  $$('#reiter button').forEach((b) => b.addEventListener('click', (e) => {
    const a = b.dataset.ansicht, vor = Z.ansicht;
    if (a === Z.ansicht && !wisch.aktiv) nachOben(); else zeigeAnsicht(a);
    if (a !== vor) Gefuehl.tipp(8);
    if (e.detail) rege(b);                                                     // detail 0 = Tastatur
  }));
  // Jeder Reiter öffnet dort, wo man war. Nach 10 Minuten oder an einem neuen Tag wieder oben (stelle in logik.js). Statistik beginnt immer oben.
  // Auf Start ist es der Abstand zu heute, der Reihe nach links
  const stellen = new Map(); let obenBis = 0;
  const jetztStand = (y) => ({ y, zeit: Date.now(), tag: L.iso(L.heute()) });
  const roll = (a, y) => { if (a === 'start') rolleReihe(y); else $('#ansicht-' + a).scrollTop = y; };
  function merkeStelle() { const s = $('#ansicht-' + Z.ansicht); if (Z.ansicht === 'start' && !s.hidden) { stellen.set('start', jetztStand(Date.now() < obenBis ? 0 : reihenWeg)); obenBis = 0; return; } if (s.classList.contains('werk') && !s.hidden) stellen.set(Z.ansicht, jetztStand(Date.now() < obenBis ? 0 : s.scrollTop)); obenBis = 0; }
  const stelle = (a) => (a === 'statistik' ? 0 : L.stelle(stellen.get(a), Date.now(), L.iso(L.heute())));
  /** Noch einmal auf den aktiven Reiter: nach oben. */
  function nachOben() {
    const s = $('#ansicht-' + Z.ansicht);
    if (frisch.get(Z.ansicht) !== stand()) zeichneAnsicht(Z.ansicht);
    if (Z.ansicht === 'karte') karteAuf();
    obenBis = Date.now() + 500; if (Z.ansicht === 'start') rolleReihe(0, true); else s.scrollTo({ top: 0, behavior: ruhig() ? 'auto' : 'smooth' });
  }
  let wegSeit = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wegSeit = jetztStand(1); return; }
    const lang = wegSeit && !L.stelle(wegSeit, Date.now(), L.iso(L.heute())), f = document.activeElement; wegSeit = null; if (!lang) return;
    stellen.clear(); if (!wisch.aktiv && !$('wa-drawer[open], wa-dialog[open]') && !(f && f.matches('input, textarea, select'))) roll(Z.ansicht, 0);
  });
  function setzeAnsicht(a) {
    if (a !== 'karte' && karteEnde) { karteEnde(); karteEnde = null; }
    Z.ansicht = a; document.body.dataset.ansicht = a; markiere(REITER.indexOf(wurzel(a)));
    $$('#reiter button').forEach((b) => { if (b.dataset.ansicht === wurzel(a)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  /** Markierung der Tab-Leiste: lage = Nummer des Reiters, beim Wischen auch dazwischen. */
  function markiere(lage) {
    $('#marke').style.transform = `translateX(${(Math.max(0, Math.min(REITER.length - 1, lage)) * 100 / 2.1).toFixed(2)}%)`;   // die Markierung ist 2,1 Plätze breit
    $$('#reiter button').forEach((b, i) => b.classList.toggle('aktiv', i === Math.round(lage)));
  }
  const nurDiese = (s) => $$('.ansicht').forEach((x) => { x.hidden = x !== s; });
  let karteDa = false, karteEnde = null;
  function karteAuf() {
    if (!karteDa) {
      if (karteEnde) karteEnde();
      const ende = karteEnde = katerWartet('Karte wird geladen …');
      window.Karte.start({ sb, user: Z.user, name, gruppeVon, meldung, frage, nurMitNetz, ohneNetz, warteAuf, sichtbar: ortIstDa, fuerWen: () => jeBande('alle', 'die Bande', 'die Bande') }).then((da) => { karteDa = da; ende(); });
    }
    window.Karte.zeigen();
  }
  /** Gescrollter Inhalt läuft unter Uhrzeit (iPhone) und Navigation (Mac) weich aus. */
  const rollt = () => document.body.classList.toggle('gerollt', $('#ansicht-' + Z.ansicht).scrollTop > 60);
  $$('.werk').forEach((s) => s.addEventListener('scroll', () => { if (!wisch.aktiv) rollt(); }, { passive: true }));

  /** Neue Daten: die offene Ansicht zeichnen, die übrigen gelten als veraltet. Während eines Wischs erst danach. */
  function zeichne() { if (wisch.aktiv) { nachholen = true; return; } neuesBild = false; frisch.clear(); zeichneAnsicht(Z.ansicht); zeichneTag(); }
  /** still = im Voraus für den Wisch: ohne Feier, ohne Einblenden der Diagramme. */
  function zeichneAnsicht(a, still) {
    vorab = !!still; frisch.set(a, stand()); zeichneHinweis(); for (const h of $$('.hilfe')) h.hidden = Z.getrennt;
    const werk = $('#ansicht-' + a).querySelector('.platte'), leer = Z.getrennt && ['sorten', 'statistik', 'kalender', 'vergleich'].includes(a);
    if (werk) { werk.classList.toggle('getrennt', leer); if (leer && !werk.querySelector('.ruhe')) werk.append(ruheBlock()); }
    ({ start: zeichneStart, kalender: zeichneKalender, vergleich: zeichneVergleich, ich: zeichneIch, sorten: zeichneSorten, statistik: zeichneStatistik })[a]?.();
    vorab = false; if (!still) { bereiteVor(); feiere(); gruesse(); }
  }

  // ------------------------------------------------------------------ Wischen zwischen den Reitern (Rechnung: wischen.js, Finger und Trackpad: seiten.js)
  // Seite und Nachbar liegen nebeneinander. Damit der Nachbar beim ersten Bild schon fertig ist, wird er in Ruhe im Voraus gezeichnet.
  const REITER = $$('#reiter button').map((b) => b.dataset.ansicht), KARTE_RAND = 28;
  // Seiten hinter „Ich“ mit der Seite, zu der „Zurück“ und Wischen nach rechts führen. reihe = was gerade nebeneinanderliegt
  const HINTER = { sorten: 'ich', statistik: 'sorten', karte: 'ich' }, wurzel = (a) => (HINTER[a] ? wurzel(HINTER[a]) : a);
  const reihe = () => (HINTER[Z.ansicht] ? [HINTER[Z.ansicht], Z.ansicht] : REITER), nummer = (a) => reihe().indexOf(a), seite = (i) => $('#ansicht-' + reihe()[i]);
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
      if (wisch.aktiv || wisch.finger) { bereiteVor(); return; }
      const i = nummer(Z.ansicht), a = [reihe()[i + 1], reihe()[i - 1]].find((n) => n && n !== 'karte' && frisch.get(n) !== stand());
      if (a) { zeichneVorab(a); bereiteVor(); }
    }, 250);
  }
  /** Seiten so hinlegen, dass „lage“ in der Mitte ist (1,3 = Kalender, zu 30 % schon Vergleich). */
  function lege(lage) {
    const R = reihe(), b = $('#app').clientWidth, l = Math.max(0, Math.floor(lage)), r = Math.min(R.length - 1, Math.ceil(lage)), x = (i) => ((i - lage) * b).toFixed(1);
    for (const i of [l, r]) {
      const s = seite(i); if (!s.hidden) continue;
      if (s.id === 'ansicht-karte') window.Karte.vorschau(); else zeichneVorab(R[i]);
      s.hidden = false; roll(R[i], stelle(R[i]));
    }
    R.forEach((_, i) => { const s = seite(i); if (!s.hidden) s.style.transform = `translate3d(${x(i)}px,0,0)`; });
    // Die weichen Kanten oben und unten gehören zur Seite: Sie wandern mit, wenn der Nachbar keine hat
    const voll = [l, r].filter((i) => R[i] !== 'start' && R[i] !== 'karte');
    $('#untergrund').style.transform = `translate3d(${voll.length ? (l !== r && voll.length > 1 ? 0 : x(voll[0])) : b}px,0,0)`;
    $('#oberkante').style.transform = `translate3d(${x(nummer(Z.ansicht))}px,0,0)`;
    markiere(R === REITER ? lage : REITER.indexOf('ich'));
  }
  function aufraeumen() {
    document.body.classList.remove('wischt'); for (const s of [...$$('.ansicht'), $('#untergrund'), $('#oberkante')]) s.style.transform = '';
    if (nachholen) { nachholen = false; frisch.clear(); }
  }
  const wisch = new Seiten($('#app'), {
    get letzter() { return reihe().length - 1; }, ruhig, lege, reiter: () => nummer(Z.ansicht),
    darf(ziel, x) {
      if (!Z.user || $('wa-drawer[open], wa-dialog[open]') || ziel.closest('input, textarea, select, [contenteditable], wa-switch, wa-slider')) return '';
      if (wisch.aktiv) return ziel.closest('#ansicht-karte') ? 'rand' : 'ja';
      if (ziel.closest('.zeile')) return '';                                   // auf den Häusern geht es nur durch die Tage, auch am Ende der Reihe
      const t = ziel.closest('.tuerme'); if (t && t.scrollWidth > t.clientWidth + 1) return '';   // mehr Türme, als nebeneinanderpassen
      return Z.ansicht !== 'karte' ? 'ja' : x < KARTE_RAND || x >= $('#app').clientWidth - KARTE_RAND ? 'rand' : '';   // sonst verschiebt der Finger die Karte
    },
    beginn() { if (!ruhig()) document.body.classList.add('wischt'); },
    fertig(r) {
      const ziel = reihe()[r], alt = seite(nummer(Z.ansicht)), neu = seite(r), fokus = alt.contains(document.activeElement), kante = $('#oberkante');
      if (alt !== neu) merkeStelle();
      aufraeumen();
      if (alt !== neu) { setzeAnsicht(ziel); if (neu.hidden) { neu.hidden = false; roll(ziel, stelle(ziel)); } } else markiere(REITER.indexOf(wurzel(ziel)));
      nurDiese(neu);
      kante.style.transition = 'none'; rollt(); void kante.offsetWidth; kante.style.transition = '';   // nicht über der neuen Seite ausblenden
      if (frisch.get(Z.ansicht) !== stand()) zeichneAnsicht(Z.ansicht); else { bereiteVor(); feiere(); gruesse(); }
      if (alt === neu) return;
      Gefuehl.tipp(8); rege($(`#reiter [data-ansicht="${wurzel(ziel)}"]`));                          // erst jetzt, nach dem Einrasten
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

  // ------------------------------------------------------------------ Start: die Häuserreihe (Zeichnung: welt/haeuser.js)
  /** Zubehör einer Person (eigenes notfalls aus dem Gerät, falls die Spalte noch fehlt). */
  const zubehoerVon = (p) => (Z.zubehoer && Z.zubehoer[p] !== undefined ? Z.zubehoer[p] : p === ich() ? window.Kater.eigenesZubehoer() : '');
  const tagText = (t, art = 'gras') => `${WT[t.datum.getDay()].slice(0, 2)}, ${t.datum.getDate()}. ${MONATE[t.datum.getMonth()]} · ${t.anzahl === null ? 'kein Eintrag' : t.anzahl === 0 ? freiWort(art) : t.anzahl + '×'}`;
  const TAGE_START = 30;
  let freude = false, feierBis = 0;
  /** Haltung des Katers, aus allen gezählten Arten (Regel: haltung in logik.js). Ohne jeden Stand schläft er. */
  function katerHaltung() {
    if (Z.getrennt) return 'schlaf';
    const k = zaehltag(), arten = meineArten().map((a) => ({ tage: tageVon(ich(), a), ziele: meineZiele(a) }));
    return L.haltung(arten, k, new Date(), feierBis > Date.now() || (meineArten().some(feierHeute) && arten.every((a) => a.tage[k] === 0)));
  }
  /** Aussehen des Katers einer Person nach ihren letzten 30 Tagen (Regel: aussehen in logik.js). Gezählt wird nur, was sie verfolgt */
  const artenVon = (p) => (p === ich() ? meineArten() : Z.mehr ? verfolgte(Z.gewohnheiten[p]) : ['gras']);
  const aussehenVon = (p) => (Z.getrennt ? {} : L.aussehen(artenVon(p).map((art) => ({ art, tage: tageVon(p, art), ziele: (Z.ziele[p] || {})[art] || [] })), L.heute(), Z.praegt[p]));
  /** Einen der eigenen Kater auf den neuesten Stand bringen */
  const meinKater = (el) => window.Kater.zeige(el, { haltung: katerHaltung(), zeug: zubehoerVon(ich()), aussehen: aussehenVon(ich()) });
  const zustand = (art, k) => W.zustand(tageVon(ich(), art)[k], L.grenzeAm(meineZiele(art), k));
  const fensterAm = (k, arten) => arten.map((art) => ({ art, z: zustand(art, k) }));
  /** Feste Nummer eines Tages: Danach richten sich Dach und Farbe, darum sieht ein Haus immer gleich aus. */
  const tagNr = (k) => W.tagNummer(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8));
  /** Ein Tag mit allen Arten in Worten, für VoiceOver. */
  function sageTag(k, arten) {
    const d = L.ausIso(k), h = L.iso(L.heute());
    return `${k === h ? 'Heute' : `${WT[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`}: ${arten.map((a) => `${nurGras() ? '' : ARTEN[a].name + ' '}${sageWert(a, k)}`).join(', ')}`;
  }
  const sageWert = (a, k) => { const n = tageVon(ich(), a)[k], z = zielText(tageVon(ich(), a), meineZiele(a), k); return [n === undefined ? 'offen' : n === 0 ? (nurGras() ? 'rauchfrei' : 'frei') : n + '×', n > 0 && z].filter(Boolean).join(', '); };
  const tagWartet = (k, arten) => arten.some((a) => A.je(a).wartend().includes(k) || A.je(a).konflikte().some((x) => x.tag === k));
  /** Unter einem Fenster: [groß, Zeile, Zeile]. weit = Platz für ganze Sätze (nur eine Art) */
  function worte(art, k, weit) {
    const tage = tageVon(ich(), art), ziele = meineZiele(art), n = tage[k], g = L.grenzeAm(ziele, k), r = L.rauch(tage, L.heute()).serie;
    if (g) {
      const s = L.zielSerie(tage, ziele).serie, serie = !s ? '' : weit ? `${tageWort(s)} geschafft` : `Serie ${s}`, rest = zielText(tage, ziele, k);
      return [n === undefined ? '?' : n > g ? String(n) : `${n} von ${g}`, n === undefined ? 'offen' : n === 0 ? freiWort(art).split(' ')[0].replace('ohne', 'frei') : weit || n >= g ? rest : `noch ${g - n}`, serie];
    }
    const tag = r === 1 ? 'Tag' : 'Tage';
    if (n === undefined) return ['?', 'offen', !r ? '' : weit ? `${r} ${tag} ${nurGras() ? 'rauchfrei' : 'frei'}` : `Serie ${r}`];
    return n === 0 ? [String(r), `${tag} ${nurGras() && weit ? 'rauchfrei' : 'frei'}`, ''] : [String(n), k === L.iso(L.heute()) ? 'heute' : 'gestern', ''];
  }

  // Die Reihe: 30 frühere Tage, das große Haus, dahinter dunkle Häuser. Gemessen wird der Abstand zu heute, weil links Tage dazukommen können
  let reihenWeg = 0, rolltSelbst = 0;
  const strasse = $('#strasse'), ende = () => strasse.scrollWidth - strasse.clientWidth;
  function rolleReihe(weg, sanft) { reihenWeg = weg; rolltSelbst = sanft ? Date.now() + 600 : 0; if (strasse.clientWidth) fahre(ende() - weg, sanft); }
  /** Gleiten. Weite Wege (viele Tage auf einmal) beginnen kurz vor dem Ziel, sonst dauert es zu lange. */
  function fahre(x, sanft) {
    const ziel = Math.max(0, Math.min(ende(), x)), d = ziel - strasse.scrollLeft, nah = strasse.clientWidth * 1.5;
    if (sanft && !ruhig() && Math.abs(d) > nah) strasse.scrollTo({ left: ziel - Math.sign(d) * nah, behavior: 'instant' });
    strasse.scrollTo({ left: ziel, behavior: sanft && !ruhig() ? 'smooth' : 'instant' });
  }
  strasse.addEventListener('scroll', () => { if (strasse.clientWidth && Z.ansicht === 'start' && rolltSelbst < Date.now()) reihenWeg = Math.max(0, ende() - strasse.scrollLeft); }, { passive: true });
  /** Kinder von el auf den Stand der Liste bringen. Was gleich bleibt, bleibt stehen, mit Fokus und Bewegung. */
  function gleicheAb(el, liste, vor) {
    liste.forEach((html, i) => {
      const alt = el.children[i]; if (alt && alt !== vor && alt.bild === html) return;
      const t = document.createElement('template'); t.innerHTML = einmal(html); const neu = t.content.firstElementChild; neu.bild = html;
      if (alt && alt !== vor) alt.replaceWith(neu); else el.insertBefore(neu, vor);
    });
    while (el.children[liste.length] !== vor) el.children[liste.length].remove();
  }
  // Das große Haus bleibt als Element stehen, nur was sich darin ändert, wird neu gezeichnet
  const haus = document.createElement('div'), katerStart = window.Kater.erzeuge({ draussen: true }), morgen = document.createElement('div');
  haus.className = 'haus gross'; haus.innerHTML = '<div class="fassade"></div><button class="kater-knopf" id="kater"></button><div class="wahl haus-wahl" hidden></div><div class="reihe" id="fenster" role="group"></div>';
  haus.querySelector('#kater').append(katerStart); morgen.className = 'morgen'; morgen.setAttribute('aria-hidden', 'true'); $('#zeile').append(haus, morgen);
  function zeichneKater() {
    meinKater(katerStart); $('#kater').setAttribute('aria-label', window.Kater.beschreibe(katerHaltung(), aussehenVon(ich()), 'Boris', zaehltag() !== L.iso(L.heute())));
  }
  // Angetippt: Er antwortet, und wenn er sich verändert hat, steht kurz da, woher. Eine Meldung, die noch zu lesen ist (mit „Rückgängig“), bleibt stehen
  $('#kater').addEventListener('click', () => { Gefuehl.tipp(8); window.Kater.antworte(katerStart); const t = window.Kater.woher(aussehenVon(ich())); if (t && ($('#meldung').hidden || $('#meldung-text').textContent === t)) meldung(t, 4000); });

  function zeichneStart() {
    const B = $('#app').clientWidth, H = $('#app').clientHeight; if (!B) return;
    if (Z.nacht && Z.nacht !== L.nochGestern(new Date())) Z.nacht = '';        // ab 5 Uhr wieder heute
    const k = zaehltag(), arten = meineArten(), gestern = L.nochGestern(new Date()), dock = H - $('#reiter').offsetTop, M = W.heuteMasse(B, H, arten.length, breit(), !!gestern);
    $('#getrennt').hidden = !Z.getrennt; strasse.hidden = Z.getrennt && !Z.roh;
    setz($('#start-himmel'), W.himmel(B, H, Z.getrennt ? [] : lichter(), { mond: [B / 2 - 4, Math.max(120, H - M.h - 84), breit() ? 128 : 112], unten: 330, frei: 60 }));
    zeichneOffene();
    // Frühere Tage
    const tage = Z.getrennt ? [] : Array.from({ length: TAGE_START }, (_, i) => L.plusIso(k, i - TAGE_START));
    gleicheAb($('#zeile'), tage.map((t) => {
      const h = W.altesHaus(fensterAm(t, arten), tagNr(t)), d = L.ausIso(t);
      return `<button class="haus" data-tag="${t}" aria-label="${esc(sageTag(t, arten))}${tagWartet(t, arten) ? ', wartet' : ''}" style="width:${W.ALT}px;height:${h.h}px">${h.svg}<span class="schild${tagWartet(t, arten) ? ' wartet-punkt' : ''}">${WT[d.getDay()].slice(0, 2)} ${d.getDate()}</span></button>`;
    }), haus);
    // Heute, nachts auf Wunsch gestern
    haus.style.width = M.B + 'px'; haus.style.height = M.h + 'px'; setz(haus.querySelector('.fassade'), W.heuteHaus(M));
    const kn = $('#kater'); kn.hidden = M.kater < 44; kn.style.cssText = `width:${M.kater * 0.86}px;height:${M.kater}px;left:${M.B / 2 - M.kater * 0.5}px;bottom:${M.h - 27}px`; zeichneKater();
    const nw = haus.querySelector('.haus-wahl'); nw.hidden = !gestern; nw.style.top = M.dh + 4 + 'px';
    if (gestern) setz(nw, `<div role="group" aria-label="Für welchen Tag zählen"><button data-nacht="${gestern}">Gestern</button><button data-nacht="">Heute</button></div>`);
    for (const b of nw.querySelectorAll('button')) b.setAttribute('aria-pressed', String((b.dataset.nacht || L.iso(L.heute())) === k));
    const fe = $('#fenster'); fe.style.gap = M.lu + 'px'; fe.style.top = M.dh + M.oben + 'px'; fe.setAttribute('aria-label', k === L.iso(L.heute()) ? 'Heute' : 'Gestern');
    if (fe.dataset.k !== arten.join()) { fe.dataset.k = arten.join(); fe.innerHTML = arten.map((a) => `<button class="fenster" data-fenster="${a}"><svg aria-hidden="true"></svg><span class="brett"></span><b></b><small></small><small></small></button>`).join(''); }
    for (const b of fe.children) {
      const art = b.dataset.fenster, z = Z.getrennt ? 'offen' : zustand(art, k), n = tageVon(ich(), art)[k], g = L.grenzeAm(meineZiele(art), k), t = worte(art, k, arten.length === 1), [svg, , gross, kl1, kl2] = b.children, vor = b.dataset.z;
      b.style.width = M.fb + 'px'; svg.setAttribute('width', M.fb); svg.setAttribute('height', M.fh); svg.setAttribute('viewBox', `0 0 ${M.fb} ${M.fh}`);
      setz(svg, W.grossesFenster(art, z, M.fb, M.fh, n - g)); gross.textContent = t[0]; gross.classList.toggle('lang', t[0].length > 3 && arten.length > 2); kl1.textContent = t[1]; kl2.textContent = t[2];
      b.setAttribute('aria-label', `${ARTEN[art].name}, ${k === L.iso(L.heute()) ? 'heute' : 'gestern'}: ${sageWert(art, k)}${t[2] ? ', ' + t[2] : n === 0 ? `, ${t[0]} ${t[1]}` : ''}${tagWartet(k, [art]) ? ', wartet auf Netz' : ''}`);
      b.dataset.z = z; if (z === 'frei' && vor && vor !== 'frei' && b.dataset.tag === k && !vorab) { b.classList.add('neu'); setTimeout(() => b.classList.remove('neu'), 750); } b.dataset.tag = k;
    }
    const rest = Math.max(0, (B - M.B) / 2), zahlM = Math.ceil(rest / W.ALT); morgen.style.width = rest + 'px'; setz(morgen, `<div>${Array.from({ length: zahlM }, (_, i) => W.morgenHaus(i)).join('')}</div>`);
    if (Math.abs(ende() - reihenWeg - strasse.scrollLeft) > 1 && !finger && rolltSelbst < Date.now()) strasse.scrollTo({ left: ende() - reihenWeg, behavior: 'instant' });
    $('#ansicht-start').style.setProperty('--dock-hoehe', dock + 'px');
    if (vorab) return;
    if (feiern.length) { freude = false; if (zeigeFeier()) window.Kater.feiern(katerStart, $('#ansicht-start')); }
    if (freude) { freude = false; window.Kater.hopp(katerStart); }
  }
  let groesse = '';
  new ResizeObserver(() => { const g = `${$('#app').clientWidth}x${$('#app').clientHeight}`; if (g === groesse || !Z.user || $('#app').hidden) return; groesse = g; if (!wisch.aktiv) { frisch.clear(); zeichneAnsicht(Z.ansicht); } }).observe($('#app'));

  // Pfeiltasten: Haus für Haus. Steht der Fokus auf einem Haus, wandert er mit
  document.addEventListener('keydown', (e) => {
    if (Z.ansicht !== 'start' || e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || e.target.closest?.('input, textarea, select, wa-drawer, wa-dialog, #reiter, .reihe, .wahl') || Fuehrung.offen || $('wa-drawer[open], wa-dialog[open]') || $('#app').hidden) return;
    e.preventDefault();
    const alle = [...$$('#zeile > button.haus'), haus], fokus = document.activeElement.closest('#zeile > .haus'), mitte = strasse.getBoundingClientRect().left + strasse.clientWidth / 2;
    const lage = (x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2 - mitte; }, jetzt = fokus ? alle.indexOf(fokus) : tastenZiel >= 0 && Date.now() - tastenZeit < 700 ? tastenZiel : alle.reduce((b, x, i) => (Math.abs(lage(x)) < Math.abs(lage(alle[b])) ? i : b), 0);
    const i = e.key === 'Home' ? 0 : e.key === 'End' ? alle.length - 1 : Math.max(0, Math.min(alle.length - 1, jetzt + (e.key === 'ArrowLeft' ? -1 : 1)));
    tastenZiel = i; tastenZeit = Date.now(); rolltSelbst = 0;
    fahre(strasse.scrollLeft + lage(alle[i]), true);
    if (fokus) (alle[i] === haus ? $('#kater') : alle[i]).focus({ preventScroll: true });
  });
  let tastenZiel = -1, tastenZeit = 0;

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-geh]'); if (g) { const von = Z.ansicht; zeigeAnsicht(g.dataset.geh, HINTER[von] === g.dataset.geh ? { karte: '#zu-karte', sorten: '#zu-sorten', statistik: '[data-geh="statistik"]' }[von] : true); return; }
    const h = e.target.closest('[data-hase]'); if (h) { details(Z.hases.find((x) => x.id === +h.dataset.hase)); return; }
    const f = e.target.closest('[data-fenster]'); if (f) { Gefuehl.tipp(8); if (!Z.getrennt) zeigeTag(zaehltag(), f.dataset.fenster); return; }
    const t = e.target.closest('#zeile [data-tag], #kalender [data-tag]'); if (!t || t.disabled) return;
    const arten = t.closest('#kalender') ? gezeigt() : meineArten(), k = t.dataset.tag;
    Gefuehl.tipp(8); zeigeTag(k, arten.find((a) => tageVon(ich(), a)[k] === undefined) || arten[0], arten);
  });

  // ------------------------------------------------------------------ Blatt zum Eintragen: ein Fenster groß, dazu zählen oder „Frei“
  let imBlatt = null;   // { k, art, rueck, text } solange es offen ist
  /** arten = Auswahl oben im Blatt (Haus angetippt). Ohne sie geht es nur um eine Art (Fenster angetippt). */
  function zeigeTag(k, art, arten = []) {
    const h = L.iso(L.heute()), nachts = L.nochGestern(new Date()), d = L.ausIso(k);
    imBlatt = { k, art, rueck: null };
    blatt(nachts && (k === h || k === nachts) ? tagWort(k) : k === h ? 'Heute' : k === L.plusIso(h, -1) ? 'Gestern' : `${WT[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`, `<div id="tag-editor" data-tag="${k}">
      ${arten.length > 1 ? `<div class="wahl" role="group" aria-label="Art">${arten.map((a) => `<button data-blatt-art="${a}" aria-label="${ARTEN[a].name}"></button>`).join('')}</div>` : ''}
      <div class="zaehler" role="group"><button data-ed="minus" aria-label="Eins weniger">−1</button><div class="grosses-fenster"><svg viewBox="-8 -12 156 184" width="172" height="200" aria-hidden="true"></svg><output></output></div><button data-ed="plus">+1</button></div>
      <p class="tag-stand" role="status"><span></span><small></small></p>
      <button class="knopf voll" data-ed="frei"></button>
      <div class="tag-fuss"><button class="textlink" data-ed="zurueck" hidden>Rückgängig</button><button class="textlink" data-ed="weg">Entfernen</button></div></div>`);
    $('#blatt-inhalt').onclick = (e) => {
      const a = e.target.closest('[data-blatt-art]'); if (a) { Gefuehl.tipp(8); Object.assign(imBlatt, { art: a.dataset.blattArt, rueck: null }); zeichneTag(); return; }
      const b = e.target.closest('[data-ed]'); if (!b || b.disabled || !imBlatt) return;
      const taste = b.dataset.ed, { k: tag, art: dieArt } = imBlatt; if (taste !== 'weg' && taste !== 'zurueck') Gefuehl.tipp(12);
      if (taste === 'zurueck') { const f = imBlatt.rueck; imBlatt.rueck = null; if (f) f(); mitFokus(zeichneTag); return; }
      if (taste === 'frei') { const war = tageVon(ich(), dieArt)[tag] === 0; imBlatt = null; if (!war) { freude = tag === zaehltag(); speichereTag(dieArt, tag, { wert: 0 }); } if ($('#tag-editor')) blattZu(); return; }
      const f = speichereTag(dieArt, tag, { plus: { schritt: 1 }, minus: { schritt: -1 }, weg: { wert: null } }[taste], true);
      if (!$('#tag-editor')) { imBlatt = null; return; }                          // stattdessen steht dort jetzt die Rückfrage
      if (f) Object.assign(imBlatt, { rueck: f, zeit: Date.now() }); mitFokus(zeichneTag);
    };
    zeichneTag();
  }
  /** Das offene Blatt auf den Stand bringen. Nur nach eigenen Tipps, von selbst Geladenes wartet, bis es zu ist (leise). */
  function zeichneTag() {
    const ed = $('#tag-editor'); if (!ed || !imBlatt) return;
    const { k, art } = imBlatt, tage = tageVon(ich(), art), n = tage[k], g = L.grenzeAm(meineZiele(art), k), z = zustand(art, k), fe = ed.querySelector('.grosses-fenster'), q = (x) => ed.querySelector(`[data-ed="${x}"]`);
    ed.dataset.art = art; fe.dataset.z = z; setz(fe.firstChild, W.grossesFenster(art, z, 140, 160, n - g)); ed.querySelector('output').textContent = n === undefined ? '?' : n; ed.querySelector('output').setAttribute('aria-label', n === undefined ? 'noch offen' : n === 0 ? freiWort(art) : n + '×');
    ed.querySelector('.zaehler').setAttribute('aria-label', ARTEN[art].name); q('plus').setAttribute('aria-label', ARTEN[art].mehr); q('minus').disabled = !(n > 0); q('weg').hidden = n === undefined; q('zurueck').hidden = !imBlatt.rueck;
    for (const b of ed.querySelectorAll('[data-blatt-art]')) { const an = b.dataset.blattArt === art; b.setAttribute('aria-pressed', String(an)); setz(b, F.zeichenSvg(b.dataset.blattArt, an)); }
    const [satz, klein] = ed.querySelector('.tag-stand').children;
    satz.textContent = n === 0 ? gross(freiWort(art)) : mitArt(art, [n === undefined ? 'noch offen' : g ? `${n} von ${g}` : n + '×', g && zielText(tage, meineZiele(art), k)].filter(Boolean).join(', '));
    klein.textContent = A.je(art).konflikte().some((x) => x.tag === k) ? 'zu klären' : tagWartet(k, [art]) ? 'wartet auf Netz' : '';
    q('frei').textContent = n === 0 ? 'Bleibt frei' : gross(`${k === L.iso(L.heute()) ? 'heute ' : k === L.plusIso(L.iso(L.heute()), -1) ? 'gestern ' : ''}${freiWort(art)}`);
  }
  // Im offenen Blatt wäre eine Meldung nicht antippbar: Sie kommt, wenn es zu ist, mit „Rückgängig“ für den letzten Tipp
  $('#blatt').addEventListener('wa-hide', (e) => {
    if (e.target.id !== 'blatt' || !imBlatt) return;
    const { k, art, rueck, zeit } = imBlatt; imBlatt = null; if (!rueck || Date.now() - zeit > 30000) return;
    const n = tageVon(ich(), art)[k]; meldeTag(art, k, n, rueck);
  });

  // ------------------------------------------------------------------ Sorten (Datenbank + Filter & Suche)
  function filterLesen() {
    const f = Z.filter, num = (id) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : null; };
    f.name = $('#such-name').value; f.thcMin = num('#f-thc-min'); f.thcMax = num('#f-thc-max');
  }
  const katerSuche = window.Kater.erzeuge({ haltung: 'wartet' }), katerSorten = window.Kater.erzeuge(), katerStatistik = window.Kater.erzeuge(); $('#sorten-kater').append(katerSorten); $('#statistik-kater').append(katerStatistik);
  /** Regal hinter dem Kater: so viele Gläser, wie nebeneinanderpassen. */
  function zeichneRegal(el, kater) { const b = $('#app').clientWidth; setz(el, W.regalbild(b, el.parentNode.offsetHeight, Z.hases.map((h) => ({ f: h.thc / 35, ton: h.id })))); meinKater(kater); }
  /** Glas einer Sorte: Füllstand = THC (35 % und mehr = voll). */
  const glas = (h) => `<svg viewBox="0 0 30 48" aria-hidden="true">${F.glas(h.thc / 35, h.id)}</svg>`;
  function zeichneSorten() {
    filterLesen();
    const f = Z.filter, s = L.statistik(Z.hases);
    zeichneRegal($('#sorten-bild'), katerSorten);
    $('#f-terpene').innerHTML = s.terpene.map((t) => `<button type="button" data-t="${esc(t.name)}" aria-pressed="${f.terpene.includes(t.name)}" class="${f.terpene.includes(t.name) ? 'aktiv' : ''}">${esc(t.name)} <small>${t.wert}</small></button>`).join('') || '<span class="leise">Noch keine Terpene.</span>';
    const aktivFilter = f.thcMin != null || f.thcMax != null || f.terpene.length || f.bestrahlt != null || f.mitReview != null;
    $('#filter-auf').classList.toggle('aktiv', !!aktivFilter); $('#filter-auf').setAttribute('aria-label', aktivFilter ? 'Filter und Sortierung, Filter aktiv' : 'Filter und Sortierung');
    const k = Z.sort.k, um = Z.sort.um ? -1 : 1, nachName = (a, b) => a.name.localeCompare(b.name, 'de');
    const liste = Z.hases.filter((h) => L.passt(h, f)).sort((a, b) => um * (k === 'thc' ? b.thc - a.thc || nachName(a, b) : k === 'bestrahlt' ? (b.bestrahlt - a.bestrahlt) || nachName(a, b) : nachName(a, b)));
    $('#treffer').textContent = liste.length === Z.hases.length ? '' : `${liste.length} von ${Z.hases.length}`;
    $('#sorten-liste').innerHTML = liste.length ? liste.map((h) => `<li><button data-hase="${h.id}">${glas(h)}<span><b>${esc(h.name)}</b><small>${esc([L.terpenListe(h.terpene).join(', '), h.bestrahlt ? 'bestrahlt' : ''].filter(Boolean).join(' · '))}</small></span><span class="wert">${zahl(h.thc, 2).replace(/0$/, '')} %<small>${reviewKuerzel(h)}</small></span></button></li>`).join('')
      : `<li class="leer"><div class="leer-kater"></div>${Z.hases.length ? 'Nichts gefunden' : 'Noch keine Sorten'}${Z.hases.length ? '<button class="knopf" id="filter-weg">Filter zurücksetzen</button>' : '<button class="knopf" id="erste-sorte">Neue Sorte</button>'}</li>`;
    const leer = $('#sorten-liste .leer-kater'); if (leer) leer.append(katerSuche);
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
  function blatt(titel, html) { const d = $('#blatt'), i = $('#blatt-inhalt'); d.label = titel; d.querySelector('.blatt-hilfe')?.remove(); delete i.dataset.sorte; delete i.dataset.erinnert; i.onclick = i.oninput = i.onchange = null; i.innerHTML = html; d.open = true; }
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
    zeichneRegal($('#statistik-bild'), katerStatistik);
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

  // ------------------------------------------------------------------ Zählen
  // Die Zahl springt sofort um, gespeichert wird dahinter (ablage.js). Ohne Netz wartet der Eintrag auf dem Gerät.
  const vorher = new Map();   // Art und Tag → Serie und Rekord vor dem Tipp, für die Feier
  /** tat: { schritt: ±1 } oder { wert: 0 | null } (null = Eintrag entfernen) */
  /** Liefert die Funktion zum Zurücknehmen, sonst undefined (nichts geändert). still = ohne Meldung (im Blatt nicht antippbar). */
  function speichereTag(art, k, tat, still) {
    const a = A.je(art), alt = a.tage()[k], r = L.rauch(tageVon(ich(), art), L.heute()), vk = art + '|' + k;
    if (!vorher.has(vk)) vorher.set(vk, { serie: r.serie, rekord: r.rekord, alt, vorlaeufig: Z.laedt });
    if (imTipp(() => a.eintragen(k, tat)) === 'frage') { vorher.delete(vk); freude = false; zeigeKlaerung(); return; }
    freude = false;
    const neu = a.tage()[k];
    if (neu === alt) return;
    if (neu === 0 && k === zaehltag()) { feierBis = Date.now() + 2600; setTimeout(() => { if (Z.ansicht === 'start') zeichneKater(); }, 2650); zeichneKater(); }   // ein neuer freier Tag, in jeder Art
    const zuruecknehmen = () => {
      ruecknahmen.delete(art); gefeiert.liste = gefeiert.liste.filter((f) => f.zu !== art);
      const gegen = L.gegenTat(tat, alt, neu, a.tage()[k]);
      if (!gegen) { meldung('Inzwischen geändert, nichts zurückgenommen', 4000); return; }
      vorher.delete(vk);
      if (imTipp(() => a.eintragen(k, gegen)) === 'frage') zeigeKlaerung(); else if (!still) meldung(mitArt(art, 'Zurückgenommen'));
    };
    if (!still) meldeTag(art, k, neu, zuruecknehmen);
    return zuruecknehmen;
  }
  /** Was jetzt für den Tag gilt, mit „Rückgängig“. */
  function meldeTag(art, k, n, rueck) {
    ruecknahmen.set(art, { bis: Date.now() + ZURUECK_MS, f: rueck });
    const was = n === undefined ? 'entfernt' : wertText(n, art);
    meldung(`${tagWort(k)}: ${nurGras() || n === 0 ? was : `${ARTEN[art].name} ${was}`}`, ZURUECK_MS, rueck);
  }
  const ZURUECK_MS = 5000;
  const ruecknahmen = new Map();   // Art → letzte Rücknahme: Eine Feier-Meldung darf „Rückgängig“ nicht verdrängen
  /** Sicher auf dem Server oder auf dem Gerät: Jetzt darf der Kater feiern, je Tipp nur einmal. */
  function tagErledigt(k, wert, art) {
    const vk = art + '|' + k, v = vorher.get(vk); vorher.delete(vk);
    if (v && wert === 0) {
      // Beim Tipp galt noch der gemerkte Stand: Seine Serie kann überholt sein, gerechnet wird mit dem frischen
      if (v.vorlaeufig) { spaeter.set(vk, v.alt); if (Z.laedt) return; spaeteFeier(); } else pruefeFeier(art, v);
      if (feiern.length && Z.ansicht === 'start') zeichne();
    }
  }
  const spaeter = new Map();   // Art und Tag → Wert vor dem Tipp
  /** Der frische Stand ist da: Feiern nachholen, die auf ihn gewartet haben. */
  function spaeteFeier() {
    for (const [vk, alt] of spaeter) {
      const [art, k] = vk.split('|'), t = { ...tageVon(ich(), art) }; if (t[k] !== 0) continue;
      if (alt === undefined) delete t[k]; else t[k] = alt;
      pruefeFeier(art, L.rauch(t, L.heute()), true); if (feiern.length) neuesBild = true;
    }
    spaeter.clear(); if (Z.ansicht !== 'start') zeigeFeier();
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
  // Meilenstein oder neuer Rekord: Der Kater feiert – je Art einmal pro Tag und Person (gemerkt im Browser). Gras behält seinen Schlüssel
  const FEIER_KEY = (art) => 'hasezaehler.feier.' + ich() + (art === 'gras' ? '' : '.' + art);
  function feierHeute(art) {
    try { const f = JSON.parse(localStorage.getItem(FEIER_KEY(art)) || 'null'); return f && f.datum === L.iso(L.heute()) ? f : null; } catch (e) { return null; }
  }
  const feiern = [];                         // was noch zu zeigen ist, je Art höchstens eins: { zu: Art, art: 'rekord' | 'meilenstein', tage }
  let gefeiert = { bis: 0, liste: [] };      // was gerade dasteht
  /** sammeln = noch nicht zeigen, es kommt vielleicht gleich noch eine Art dazu */
  function pruefeFeier(art, vorher, sammeln) {
    const nachher = L.rauch(tageVon(ich(), art), L.heute());
    const f = L.feier(vorher.serie, nachher.serie, vorher.rekord);
    const schon = feierHeute(art);
    if (!f || (schon && schon.tage >= f.tage)) return;
    try { localStorage.setItem(FEIER_KEY(art), JSON.stringify({ ...f, datum: L.iso(L.heute()) })); } catch (e) { /* egal */ }
    feiern.push({ ...f, zu: art }); frisch.clear();
    if (!sammeln && Z.ansicht !== 'start') zeigeFeier();
  }
  /** Alles Neue in einer Meldung. Steht noch eine da, kommt es dazu: eine gemeinsame Feier statt zweier. true = der Kater soll feiern */
  function zeigeFeier() {
    const neu = feiern.splice(0), dazu = gefeiert.bis > Date.now(); if (!neu.length) return false;
    const liste = [...(dazu ? gefeiert.liste : []), ...neu].filter((f, i, l) => !l.slice(i + 1).some((g) => g.zu === f.zu)).sort((a, b) => ALLE.indexOf(a.zu) - ALLE.indexOf(b.zu));
    gefeiert = { bis: Date.now() + ZURUECK_MS, liste };
    const rueck = liste.map((f) => ruecknahmen.get(f.zu)).filter((x) => x && (dazu || x.bis > Date.now()));   // gilt für alles, was in der Meldung steht. Fragt das Blatt gerade nach der nächsten Art, steht es dort
    meldung(feierText(liste), ZURUECK_MS, rueck.length && !$('#blatt-inhalt').dataset.erinnert ? () => { gefeiert.bis = 0; for (const x of rueck) x.f(); } : null);
    return !dazu;
  }
  function feierText(liste) {
    const satz = (art) => liste.filter((f) => f.art === art).map((f) => `${tageWort(f.tage)} ${freiWort(f.zu)}`), m = satz('meilenstein'), r = satz('rekord'), rekord = r.length && `${r.length > 1 ? 'neue Rekorde' : 'neuer Rekord'}: ${undListe(r)}`;
    return !r.length ? undListe(m) : m.length ? `${undListe(m)}, dazu ${rekord}` : gross(rekord);
  }
  $('#kal-zurueck').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() - 1, 1); zeichneKalender(); });
  $('#kal-vor').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() + 1, 1); zeichneKalender(); });

  // Rückblick: Das Bild entsteht beim Öffnen, damit „Teilen“ direkt auf den Tipp folgt (sonst lehnt iOS das Teilen ab)
  let rueckblickUrl = '';
  const rueckblickVon = (art) => L.rueckblick(tageVon(ich(), art), Z.monat.getFullYear(), Z.monat.getMonth(), L.heute());
  /** Immer nur eine Art: Das Bild wird geteilt, darum steht nichts von den anderen darauf. Zeigt der Kalender mehrere, wählt man hier. */
  async function zeigeRueckblick(gewaehlt) {
    const arten = gezeigt().filter((a) => !rueckblickVon(a).leer), art = arten.includes(gewaehlt) ? gewaehlt : arten[0]; if (!art) return;
    const d = rueckblickVon(art), o = { art, allein: nurGras() }, t = texte(d, o);
    blatt('Rückblick', `${arten.length > 1 ? `<div class="wahl rueckblick-wahl" role="group" aria-label="Art">${arten.map((a) => `<button data-rb-art="${a}" aria-label="${ARTEN[a].name}" aria-pressed="${a === art}">${einmal(F.zeichenSvg(a, a === art))}</button>`).join('')}</div>` : ''}<img class="rueckblick-bild" id="rueckblick-bild" width="${BREITE}" height="${HOEHE}" alt="${esc(t.alt)}">
      <p class="fehler" id="rueckblick-fehler" role="alert"></p><div class="knopfreihe"><button class="knopf voll" id="rueckblick-teilen" disabled>Teilen</button></div>`);
    $('#blatt-inhalt').onclick = (e) => { const b = e.target.closest('[data-rb-art]'); if (!b || b.dataset.rbArt === art) return; Gefuehl.tipp(8); mitFokus(() => zeigeRueckblick(b.dataset.rbArt)); };
    const img = $('#rueckblick-bild'), knopf = $('#rueckblick-teilen');
    try {
      const blob = await bildAlsPng(d, zubehoerVon(ich()), o);
      if (!img.isConnected) return;                                            // inzwischen zu, ein anderer Monat oder eine andere Art
      URL.revokeObjectURL(rueckblickUrl); img.src = rueckblickUrl = URL.createObjectURL(blob);
      knopf.disabled = false; knopf.onclick = () => teile(blob, t.datei, meldung);
    } catch (e) { if (img.isConnected) $('#rueckblick-fehler').textContent = 'Das Bild ließ sich nicht zeichnen. Schließ das Fenster und versuch es noch einmal.'; }
  }
  $('#kal-rueckblick').addEventListener('click', () => zeigeRueckblick());

  // ------------------------------------------------------------------ Kalender
  /** Arten, die der Kalender gerade zeigt. */
  const gezeigt = () => (Z.alle ? meineArten() : [aktArt()]);
  const LEGENDE = [['frei', 'frei'], ['drin', 'in der Grenze'], ['drueber', 'darüber'], ['zu', 'ohne Ziel'], ['offen', 'offen']];
  function zeichneKalender() {
    const heute = L.heute(), hIso = L.iso(heute), arten = gezeigt(), B = $('#app').clientWidth, sz = szenenHoehe(); if (!B) return;
    if (!Z.monat || (Z.tagHeute && Z.tagHeute !== hIso && L.iso(Z.monat).slice(0, 7) === Z.tagHeute.slice(0, 7))) Z.monat = new Date(heute.getFullYear(), heute.getMonth(), 1);   // nach Mitternacht mitgehen
    Z.tagHeute = hIso;
    zeichneWahl($('#kal-wahl'), true); zeichneOffene();
    const j = Z.monat.getFullYear(), mo = Z.monat.getMonth(), versatz = (new Date(j, mo, 1).getDay() + 6) % 7, tageImMonat = new Date(j, mo + 1, 0).getDate(), zeilen = Math.ceil((versatz + tageImMonat) / 7);
    $('#kal-titel').textContent = j === heute.getFullYear() ? MONATE[mo] : `${MONATE[mo]} ${j}`; $('#kal-vor').disabled = new Date(j, mo + 1, 1) > heute;
    // Häuser so groß, wie es der Platz bis zum Boden erlaubt. Es zählen immer sechs Wochen, damit beim Blättern nichts springt
    const szene = $('#kalender-szene'), rest = [...szene.children].filter((x) => !x.matches('#kalender, .meldungen')).reduce((a, x) => a + x.offsetHeight, 0) + parseFloat(getComputedStyle(szene).paddingTop) + 76;   // 52 davon für „Tage offen“: Kommt die Zeile später, bleiben die Häuser gleich groß
    // Auf dem kleinen iPhone nehmen sie den Vorrat für „Tage offen“ mit, bis 74 px: Sonst bliebe über den Fenstern kein Platz für Dächer und Boris
    const wochen = Math.max(5, zeilen), zh = Math.round(Math.max(64, Math.min(74, (sz - rest + 90) / wochen), Math.min(breit() ? 118 : 108, (sz - rest) / wochen))), zb = Math.min(breit() ? 92 : 60, Math.max(44, (B - 16) / 7));
    let k = `<div class="wochentage" aria-hidden="true">${WT_KURZ.map((w) => `<span style="width:${zb}px">${w}</span>`).join('')}</div>`, ziele = false, zu = false;
    for (let z = 0; z < zeilen; z++) {
      k += '<div class="gasse">';
      for (let i = 0; i < 7; i++) {
        const d = z * 7 + i - versatz + 1; if (d < 1 || d > tageImMonat) { k += `<i style="width:${zb}px"></i>`; continue; }
        const dat = new Date(j, mo, d), iso = L.iso(dat), zuk = dat > heute, fe = fensterAm(iso, arten), w = tagWartet(iso, arten), n = tageVon(ich(), arten[0])[iso];
        if (arten.some((a) => L.grenzeAm(meineZiele(a), iso) > 0)) ziele = true; if (fe.some((x) => x.z === 'zu')) zu = true;
        k += `<button class="tag${iso === hIso ? ' heute' : ''}${w ? ' wartet' : ''}" data-tag="${iso}" aria-label="${esc(zuk ? `${WT[dat.getDay()]}, ${d}. ${MONATE[mo]}` : sageTag(iso, arten))}${w ? ', wartet' : ''}" style="width:${zb}px;height:${zh}px" ${zuk ? 'disabled' : ''}>${W.kalenderHaus(fe, tagNr(iso), zb, zh - 22, { zu: zuk, heute: iso === hIso, zahl: arten.length === 1 && n > 0 ? n : 0 }).replaceAll('§', `§t${d}-`)}<span>${d}</span></button>`;   // der ganze Monat ist ein Stück: ohne die Tagesnummer hätten alle Häuser dieselben Kennungen
      }
      k += '</div>';
    }
    const kal = $('#kalender'), fokus = kal.contains(document.activeElement) ? document.activeElement.dataset.tag : '';
    if (setz(kal, k) && fokus) kal.querySelector(`[data-tag="${fokus}"]`)?.focus({ preventScroll: true });
    szene.style.minHeight = sz + 'px'; const h = Math.max(sz, szene.offsetHeight) + 40;
    setz($('#kalender-himmel'), W.himmel(B, h, lichter().slice(0, 60), { unten: h - 250, mond: [B * 0.13, 40, 24], frei: 20 }));
    const a0 = fensterAm(hIso, arten)[0].art; setz($('#kal-legende'), LEGENDE.filter(([z]) => z === 'frei' || z === 'offen' || (z === 'zu' ? zu : ziele)).map(([z, t], i) => `<span><svg width="20" height="26" viewBox="0 0 20 26" aria-hidden="true">${W.fenster(a0, z, 20, 26, { k: i })}</svg>${z === 'frei' && nurGras() ? 'rauchfrei' : z === 'zu' && !ziele ? 'gezählt' : t}</span>`).join(''));
    $('#kal-rueckblick').hidden = arten.every((a) => rueckblickVon(a).leer);
    zeichneBilanz(arten, heute);
  }
  /** Je Art: Ziel, Serie, Rekord, freie Tage, Schnitt, Ausgaben. Verläufe nur für eine einzelne Art. */
  function zeichneBilanz(arten, heute) {
    const hIso = L.iso(heute), monat = MONATE[heute.getMonth()];
    setz($('#bilanz'), arten.map((art) => {
      const T = ARTEN[art], tage = tageVon(ich(), art), ziele = meineZiele(art), r = L.rauch(tage, heute), m = r.monat(heute.getFullYear(), heute.getMonth()), g = L.grenzeAm(ziele, hIso), zs = L.zielSerie(tage, ziele, heute), preis = ((Z.gewohnheiten[ich()] || {})[art] || {}).preis;
      return `<section class="kammer" data-bilanz="${art}">${nurGras() ? '' : `<div class="box-kopf"><h2>${F.zeichenSvg(art, false, 26)}${T.name}</h2>${arten.length > 1 ? `<button class="textlink" data-art="${art}" aria-label="Verlauf für ${T.name}">Verlauf</button>` : ''}</div>`}
        ${g === null ? '' : `<div class="ziel"><div><b>${g ? `Höchstens ${g} am Tag` : 'Ganz aufhören'}</b><span>${esc(zielText(tage, ziele, hIso))}</span></div><div><b>${tageWort(zs.serie)} im Ziel</b><span>Rekord ${zs.rekord}</span></div></div>`}
        <div class="zahlen">${kz('Serie', tageWort(r.serie), true) + kz('Rekord', tageWort(r.rekord)) + kz(`frei im ${monat}`, tageWort(m.rauchfrei)) + kz(T.je, r.schnittProRauchtag ? zahl(r.schnittProRauchtag) + '×' : '–')}</div>
        ${preis == null ? '' : `<p class="hinweis ausgaben">Ausgaben im ${monat}: ${zahl(m.einheiten * preis, 2)} €</p>`}${g === 0 && T.hinweis ? `<p class="hinweis ziel-rat">${esc(T.hinweis)}</p>` : ''}</section>`;
    }).join(''));
    $('#verlauf').hidden = arten.length > 1; if (arten.length > 1) return;
    const art = arten[0], T = ARTEN[art], r = L.rauch(tageVon(ich(), art), heute), t30 = r.letzteTage(30), tag = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#tage-30'), t30.map(tag), [{ daten: t30.map((t) => (t.anzahl > 0 ? t.anzahl : 0)) }],
      (i) => { const t = t30[i]; return `${WT[t.datum.getDay()].slice(0, 2)} ${tag(t)}: ${t.anzahl === null ? 'nicht eingetragen' : t.anzahl === 0 ? freiWort(art) : `${t.anzahl}× ${T.getan}`}`; }, { labels: 6 });
    const pw = r.proWochentag();
    saeulen($('#tage-woche'), WT_KURZ, [{ daten: pw }], (i) => `${WT[(i + 1) % 7]}: ${pw[i]}× ${T.getan}`);
  }

  // ------------------------------------------------------------------ Vergessene Tage (Rechnung: logik.js). Trägt nie von selbst etwas ein
  const AUS_KEY = (art) => 'hasezaehler.offene.' + ich() + (art === 'gras' ? '' : '.' + art);
  const ausgeblendet = new Map();   // Schlüssel → Tage, im Kopf, falls der Speicher gesperrt ist
  function ausgeblendeteTage(art) {
    if (ausgeblendet.has(AUS_KEY(art))) return ausgeblendet.get(AUS_KEY(art));
    try { return JSON.parse(localStorage.getItem(AUS_KEY(art))) || []; } catch (e) { return []; }
  }
  /** Ein Tag mit Widerspruch zwischen zwei Geräten ist nicht offen, sondern zu klären. */
  function offeneTage(art) {
    const klaeren = new Set(A.je(art).konflikte().map((x) => x.tag));
    return L.offeneTage(tageVon(ich(), art), L.heute()).filter((k) => !klaeren.has(k));
  }
  /** Alles Offene dieser Arten, ältester Tag zuerst. */
  const offeneListe = (arten) => arten.flatMap((art) => offeneTage(art).map((tag) => ({ art, tag }))).sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  /** Die Zeile steht am Himmel über den Häusern (alle Arten) und im Kalender (was er gerade zeigt). Gezählt werden Tage. */
  function zeichneOffene() {
    for (const [id, arten] of [['#offene-start', meineArten()], ['#offene', gezeigt()]]) {
      if (ruht($(id))) continue; const liste = offeneListe(arten), n = new Set(liste.map((x) => x.tag)).size, aus = new Map(arten.map((a) => [a, new Set(ausgeblendeteTage(a))]));
      $(id).hidden = Z.laedt || Z.getrennt || liste.every((x) => aus.get(x.art).has(x.tag)); $(id + ' .offene-los').textContent = `${n} ${n === 1 ? 'Tag' : 'Tage'} offen`;
    }
  }
  function blendeAus(arten) {
    for (const art of arten) { const t = offeneTage(art); ausgeblendet.set(AUS_KEY(art), t); try { localStorage.setItem(AUS_KEY(art), JSON.stringify(t)); } catch (e) { /* dann bis zum Schließen der App */ } }
    zeichneOffene();
  }
  const durchWahl = (n, art) => `<div class="durch-wahl"><button class="knopf voll" data-nach="frei">${gross(freiWort(art))}</button>
        <div class="heute"><div class="zaehler" role="group" aria-label="Anzahl"><button data-nach="minus" aria-label="Eins weniger" ${n > 1 ? '' : 'disabled'}>−1</button><output>${n}</output><button data-nach="plus" aria-label="Eins mehr">+1</button></div><button class="knopf" data-nach="zahl">${n}× eintragen</button></div></div>`;
  /** Nacheinander durch die offenen Tage: rauchfrei, eine Zahl oder überspringen. */
  function nachtragen(arten) {
    const liste = offeneListe(arten), tage = [...new Set(liste.map((x) => x.tag))]; if (!liste.length) return;
    let i = 0, anzahl = 1, letzter = null;
    const tagName = (k) => langesDatum(L.ausIso(k)).replace(/ \d{4}$/, '');
    function zeige() {
      while (i < liste.length && !offeneTage(liste[i].art).includes(liste[i].tag)) i++;
      const { art = 'gras', tag: k } = liste[i] || {};
      const vor = letzter ? `<div class="entwurf"><span>${esc(letzter.text)}</span><button class="verlinkt" data-nach="zurueck">Rückgängig</button></div>` : '';
      blatt(k ? mitArt(art, tagName(k)) : 'Fertig', k ? `${vor}<p class="hinweis">Tag ${tage.indexOf(k) + 1} von ${tage.length}</p>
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
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.offene-los, .offene-aus'); if (!b) return;
    const arten = b.closest('#offene-start') ? meineArten() : gezeigt(); if (b.matches('.offene-los')) nachtragen(arten); else blendeAus(arten);
  });

  // ------------------------------------------------------------------ Erinnerung angetippt: genau diesen Tag beantworten. Trägt nie von selbst etwas ein
  /** Die erste offene Art des Tages. Fehlen mehrere, geht es im selben Blatt weiter. letzter = { f, text } zum Zurücknehmen, folgt = gerade weitergegangen */
  function zeigeErinnert(k, letzter = null, folgt = false) {
    const h = L.iso(L.heute()), i = $('#blatt-inhalt'), seit = Date.now(); if (k > h) k = h;      // Gerät in einer anderen Zeitzone
    const arten = meineArten(), strittig = (a) => A.je(a).konflikte().some((x) => x.tag === k), offen = arten.filter((a) => A.je(a).tage()[k] === undefined && !strittig(a)), art = offen[0];
    if (!art && arten.some(strittig)) { zeigeKlaerung(); return; }
    const d = L.ausIso(k), datum = `${k === h ? 'Heute' : k === L.plusIso(h, -1) ? 'Gestern' : WT[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`; let anzahl = 1;
    const schon = (a) => `<div><b>${wertText(A.je(a).tage()[k], a)}</b>${arten.length > 1 ? ARTEN[a].name + ', ' : ''}schon eingetragen</div>`;
    blatt(art ? mitArt(art, datum) : datum, (letzter ? `<div class="entwurf"><span>${esc(letzter.text)}</span><button class="verlinkt" data-nach="zurueck">Rückgängig</button></div>` : '')
      + (art ? durchWahl(1, art) : `<div class="zahlen erinnert">${arten.map(schon).join('')}</div><div class="knopfreihe"><button class="knopf" data-nach="zu">Schließen</button></div>`));
    if (art) { i.dataset.erinnert = k; i.dataset.erinnertArt = art; }
    i.onclick = (e) => {
      const b = e.target.closest('[data-nach]'); if (!b || b.disabled) return;
      const taste = b.dataset.nach; if (taste === 'zu') { blattZu(); return; }
      if (folgt && Date.now() - seit < 350) return;                            // Doppeltipp: Der zweite galt noch der Art davor
      Gefuehl.tipp(12);
      if (taste === 'zurueck') { letzter.f(); mitFokus(() => zeigeErinnert(k)); return; }
      if (taste === 'plus' || taste === 'minus') {
        anzahl = Math.max(1, Math.min(200, anzahl + (taste === 'plus' ? 1 : -1)));
        i.querySelector('output').textContent = anzahl; i.querySelector('[data-nach="minus"]').disabled = anzahl < 2; i.querySelector('[data-nach="zahl"]').textContent = `${anzahl}× eintragen`;
        return;
      }
      if (i.dataset.erinnert !== k) return;                                    // zweiter Tipp, während das Blatt zugeht
      delete i.dataset.erinnert; freude = k === h;
      const n = taste === 'frei' ? 0 : anzahl, weiter = offen.length > 1, f = speichereTag(art, k, { wert: n }, weiter);
      if (!i.querySelector('[data-nach]')) return;                             // stattdessen steht dort jetzt die Rückfrage
      if (weiter && f) ruecknahmen.set(art, { bis: Date.now() + ZURUECK_MS, f });
      if (weiter) mitFokus(() => zeigeErinnert(k, f ? { f, text: n ? mitArt(art, wertText(n, art)) : gross(freiWort(art)) } : null, true)); else blattZu();
    };
  }
  /** Frischer Stand: Hat ein anderes Gerät den Tag schon eingetragen, zeigt das offene Blatt nur noch den Stand. Nie unter dem Finger. */
  function erinnertNeu() {
    const { erinnert: k, erinnertArt: art } = $('#blatt-inhalt').dataset; if (!k || !$('#blatt').open || (A.je(art).tage()[k] === undefined && !A.je(art).konflikte().some((x) => x.tag === k))) return;
    if (finger) setTimeout(erinnertNeu, 250); else zeigeErinnert(k, null, true);
  }

  // ------------------------------------------------------------------ Meine Daten sichern: nur Eigenes und die eigene Sortenliste
  async function datenSichern() {
    if (nurMitNetz()) return;
    blatt('Meine Daten sichern', `<p class="hinweis" id="sichern-text" role="status">Wird zusammengestellt …</p><div class="knopfreihe"><button class="knopf voll" id="sichern-json" disabled>Alles (JSON)</button><button class="knopf" id="sichern-csv" disabled>${Z.mehr ? 'Einträge' : 'Rauchtage'} (CSV)</button></div>`);
    const text = $('#sichern-text'), ende = katerWartet('Wird zusammengestellt …');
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
    knopf('#sichern-json', JSON.stringify(d, null, 2), `purrpose-${stand}.json`, 'application/json');
    if (mehr) knopf('#sichern-csv', L.eintraegeCsv([['gras', tage], ...andere].map(([art, t]) => ({ name: artName(art), tage: t }))), `purrpose-eintraege-${stand}.csv`, 'text/csv');
    else knopf('#sichern-csv', L.rauchtageCsv(tage), `purrpose-rauchtage-${stand}.csv`, 'text/csv');
  }
  $('#daten-sichern').addEventListener('click', datenSichern);

  // ------------------------------------------------------------------ Challenge (Rechnung: logik.js, Rechte: supabase/umbau-challenge.sql und umbau-alle-arten.sql)
  const undListe = (n) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]);
  const tageWort = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
  /** Mit Stand versehen: aktuell = geplant, laufend oder in Auswertung, letzte = jüngstes Ergebnis. */
  function challengeStand() {
    const alle = (Z.challenges || []).map((x) => ({ ...x, art: ARTEN[x.art] ? x.art : 'gras' })).map((c) => ({ ...c, stand: L.challenge(c, c.challenge_teilnahme.map((t) => ({ id: t.user_id, name: name(t.user_id), tage: { ...(c.tage || {})[t.user_id], ...tageVon(t.user_id, c.art) } })), new Date()) }));
    // Aus einem Stand von vor dem Ende lässt sich kein Ergebnis ablesen: Einträge der anderen fehlen vielleicht
    for (const c of alle) if (c.stand.phase === 'beendet' && Z.laedt) c.kommt = true; else if (c.stand.phase === 'beendet' && L.challenge(c, [], new Date(Z.geladen)).phase !== 'beendet') { c.stand.phase = 'auswertung'; c.stand.gewinner = []; c.ohneErgebnis = true; }
    return { aktuell: alle.find((c) => c.stand.phase !== 'beendet'), letzte: alle.find((c) => c.stand.phase === 'beendet') };
  }
  // Ohne umbau-alle-arten.sql geht es nur um Gras und alles liest sich wie bis v34
  const chName = (art) => (Z.alleArten ? `${ARTEN[art].name}-Challenge` : 'Challenge');
  const chTitel = (art, davor = '') => `<h2>${Z.alleArten ? einmal(F.zeichenSvg(art, false, 26)) : ''}<span>${davor}${chName(art)}</span></h2>`;
  const chFrei = (art) => (Z.alleArten ? freiWort(art) : 'rauchfrei');
  function wann(iso, heute) {
    if (iso === heute) return 'heute'; if (iso === L.plusIso(heute, 1)) return 'morgen';
    const d = L.ausIso(iso); return `am ${WT[d.getDay()]}, ${d.getDate()}.\u00a0${MONATE[d.getMonth()]}`;
  }
  const siegText = (s) => {
    if (!s.reihe.length) return 'Niemand hat mitgemacht.';
    const g = s.gewinner; return `${undListe(g.map((r) => name(r.id)))} ${g.length === 1 ? 'hat' : 'haben'} gewonnen`;
  };
  const chTabelle = (s, art) => (!s.reihe.length ? '' : `<table class="vgl-tabelle rangliste ch-tabelle"><thead><tr><th>Platz</th><th>${chFrei(art) === 'rauchfrei' ? 'Rauch&shy;frei' : 'Frei'}</th><th>Fehlt noch</th></tr></thead><tbody>${s.reihe.map((r) =>
    `<tr class="${r.id === ich() ? 'ich' : ''}"><td><span class="platz">${r.platz <= 3 || r.id === ich() ? r.platz : ''}${s.reihe.filter((x) => x.platz === r.platz).length > 1 && (r.platz <= 3 || r.id === ich()) ? '<span class="nur-vorlesen">, geteilt</span>' : ''}</span>${r.platz === 1 && r.frei ? F.SYMBOL.fahne : ''}${esc(name(r.id))}</td><td>${r.frei}</td><td>${r.fehlt}</td></tr>`).join('')}</tbody></table>`);
  /** Der Kater mit einem Satz: der eigene Stand oder das Ergebnis. */
  const chStand = (haltung, haupt, text) => `<div class="ch-stand"><div class="kater-figur" data-h="${haltung}" aria-hidden="true">${einmal(katerSvg(haltung, { zeug: zubehoerVon(ich()) }))}</div><p>${haupt ? `<b>${esc(haupt)}</b>` : ''}<span class="leise">${esc(text)}</span></p></div>`;

  /** Im Vergleich steht eine Karte. Antippen öffnet das Blatt mit allem, was man dort tun kann */
  function zeichneChallenge() {
    const el = $('#challenge'), offen = $('#ch-blatt'); if ([el, offen].some((x) => x && x.querySelector('[aria-busy="true"]'))) { neuesBild = true; return; }   // ein Knopf darin wartet noch
    if (!Z.challenges) { el.hidden = !Z.alleArten && aktArt() !== 'gras'; setz(el, `<div class="v-karte"><span><b>Challenge</b><small>${Z.challengeFehlt ? 'Noch nicht eingerichtet. Dafür fehlt supabase/umbau-challenge.sql.' : 'Gerade nicht geladen.'}</small></span></div>`); return; }
    const { aktuell, letzte } = challengeStand(), dabei = (c) => !!c && c.stand.reihe.some((x) => x.id === ich());
    el.hidden = !Z.alleArten && (meineArten().includes('gras') ? aktArt() !== 'gras' : !aktuell && !dabei(letzte));   // Es gibt nur eine zur gleichen Zeit und mitmachen kann jeder, darum steht sie bei jeder Art
    setz(el, aktuell ? chKarte(aktuell) : letzte ? V.challengeKarte({ art: letzte.art, titel: chName(letzte.art), fahne: !letzte.kommt && letzte.stand.gewinner.length, text: letzte.kommt ? 'Das Ergebnis kommt gleich' : siegText(letzte.stand) })
      : `<button type="button" class="v-karte" data-ch="neu">${F.zeichenSvg(aktArt(), false, 34)}<span><b>Challenge starten</b><small>Wer schafft die meisten ${Z.alleArten ? 'freien' : 'rauchfreien'} Tage?</small></span>${F.SYMBOL.rechts}</button>`);
    if (!offen) return; if (!aktuell && !letzte) { blattZu(); return; }
    const m = offen.contains(document.activeElement) ? merkmal(document.activeElement) : ''; offen.innerHTML = chInnen(aktuell, letzte); if (m && document.activeElement === document.body) ($(m) || offen.querySelector('button'))?.focus({ preventScroll: true });
  }
  function chKarte(c) {
    const s = c.stand, r = s.reihe.find((x) => x.id === ich()), geplant = s.phase === 'geplant', teilt = r && s.reihe.filter((x) => x.platz === r.platz).length > 1;
    const text = geplant ? `Startet ${wann(c.beginn, s.heute)}, ${r ? 'du bist dabei' : 'mach mit'}` : s.phase === 'auswertung' ? (c.ohneErgebnis ? 'Ergebnis gibt es mit Netz' : 'Auswertung ab 12:00') : r ? `Platz ${r.platz}, ${r.frei} von ${s.tagNr} ${s.tagNr === 1 ? 'Tag' : 'Tagen'} frei`
      : s.mitmachen ? 'Mitmachen geht nur noch heute' : s.reihe.length ? `${V.mz(s.reihe.length, 'Person ist', 'Personen sind')} dabei` : 'Gerade macht niemand mit';
    return V.challengeKarte({ art: c.art, titel: chName(c.art), text, leise: s.phase === 'laeuft' && teilt ? ', Platz geteilt' : '', fahne: s.phase === 'laeuft' && r && r.platz === 1, tagNr: geplant ? 0 : s.tagNr, dauer: s.dauer });
  }
  const chInnen = (aktuell, letzte) => (aktuell ? chAktuell(aktuell) : '') + (letzte && (!aktuell || aktuell.stand.phase === 'geplant') ? chErgebnis(letzte, !!aktuell) : '')
      + (aktuell || (letzte && letzte.kommt) ? '' : '<div class="knopfreihe"><button class="knopf" data-ch="neu">Challenge starten</button></div>');
  function zeigeChallenge() { const { aktuell, letzte } = challengeStand(); if (aktuell || letzte) blatt('Challenge', `<div id="ch-blatt">${chInnen(aktuell, letzte)}</div>`); }
  function chAktuell(c) {
    const s = c.stand, ichR = s.reihe.find((r) => r.id === ich()), geplant = s.phase === 'geplant', auswertung = s.phase === 'auswertung';
    const kopf = geplant ? tageWort(s.dauer) : auswertung ? (c.ohneErgebnis ? 'Ergebnis gibt es mit Netz' : 'Auswertung ab 12:00') : `Tag ${s.tagNr} von ${s.dauer}`;
    let stand = '';
    if (geplant) stand = chStand('fragt', `Startet ${wann(c.beginn, s.heute)}`, s.reihe.length ? `Dabei: ${undListe(s.reihe.map((r) => name(r.id)))}` : 'Noch macht niemand mit.');
    else if (ichR) stand = chStand(ichR.heuteOffen ? 'fragt' : 'fit', `Platz ${ichR.platz}`,
      `${ichR.frei} von ${s.tagNr} ${s.tagNr === 1 ? 'Tag' : 'Tagen'} ${chFrei(c.art)}${ichR.fehlt ? `, ${ichR.fehlt === 1 ? '1 Eintrag fehlt' : ichR.fehlt + ' Einträge fehlen'} noch` : ichR.heuteOffen ? ', heute ist noch offen' : ''}`);
    else if (!s.reihe.length) stand = chStand('fragt', '', 'Gerade macht niemand mit.');
    const knopf = [!ichR && s.mitmachen && '<button class="knopf" data-ch="mit">Mitmachen</button>', ichR && '<button class="knopf" data-ch="raus">Verlassen</button>',
      c.ersteller === ich() && '<button class="knopf gefahr" data-ch="weg">Löschen</button>'].filter(Boolean).join('');
    return `<div class="box-kopf">${chTitel(c.art)}<span class="leise">${kopf}</span></div>${stand}${geplant ? '' : chTabelle(s, c.art)}
      ${!ichR && s.mitmachen && !geplant ? '<p class="hinweis">Mitmachen geht nur noch heute.</p>' : ''}${auswertung && !c.ohneErgebnis ? '<p class="hinweis">Fehlende Tage lassen sich noch bis 12:00 nachtragen.</p>' : ''}
      ${!geplant && s.reihe.some((r, i) => i && r.frei === s.reihe[i - 1].frei) ? '<p class="hinweis">Bei Gleichstand zählen weniger fehlende Einträge, dann weniger ' + ARTEN[c.art].getan + '.</p>' : ''}
      ${knopf ? `<div class="knopfreihe">${knopf}</div>` : ''}`;
  }
  function chErgebnis(c, darunter) {
    if (c.kommt) return `<div class="box-kopf${darunter ? ' ch-letzte' : ''}">${chTitel(c.art, darunter ? 'Letzte ' : '')}</div><p class="hinweis">Das Ergebnis kommt gleich.</p>`;
    const s = c.stand, von = L.ausIso(c.beginn), bis = L.ausIso(s.ende), t = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
    return `<div class="box-kopf${darunter ? ' ch-letzte' : ''}">${chTitel(c.art, darunter ? 'Letzte ' : '')}<span class="leise">${c.dauer === 1 ? t(von) : `${t(von)} bis ${t(bis)}`}</span></div>
      ${chStand(s.gewinner.some((r) => r.id === ich()) ? 'feiert' : 'fit', siegText(s), s.gewinner.length ? `${s.gewinner[0].frei} von ${s.dauer} ${s.dauer === 1 ? 'Tag' : 'Tagen'} ${chFrei(c.art)}` : 'Die Challenge ist vorbei.')}${chTabelle(s, c.art)}`;
  }
  /** Ergebnis einmal je Gerät feiern, nur wer mitgemacht hat und erst mit Einträgen, die nach der Auswertung geladen sind. */
  function feiereChallenge() {
    if (Z.ansicht !== 'vergleich' || Z.getrennt || Z.ohne || Z.laedt || !Z.challenges) return;
    const c = challengeStand().letzte, key = 'hasezaehler.challenge.' + ich();
    if (!c || A.je(c.art).anzahl() || !c.stand.reihe.some((r) => r.id === ich()) || L.challenge(c, [], new Date(Z.geladen)).phase !== 'beendet') return;
    try { if (localStorage.getItem(key) === c.id) return; localStorage.setItem(key, c.id); } catch (e) { return; }   // ohne Merken lieber keine als jedes Mal
    meldung(Z.alleArten ? `${chName(c.art)}: ${siegText(c.stand)}` : siegText(c.stand), 4000); window.Kater.feiern(figurVon('#ansicht-vergleich', ich()), $('#ansicht-vergleich')); return true;
  }
  // Bleibt die App offen, gelten Tageswechsel und 12:00 trotzdem (Berliner Zeit)
  const chZeit = () => { const b = L.berlin(); return b.tag + (b.stunde < 12) + L.iso(L.heute()) + L.nochGestern(new Date()); };   // dazu Mitternacht und 5 Uhr auf diesem Gerät
  let chZuletzt = chZeit();
  setInterval(() => { const z = chZeit(); if (document.hidden || !A) return; if (z !== chZuletzt) { chZuletzt = z; neuesBild = true; nachladen(); } else if (navigator.onLine && (Z.ohne || Z.getrennt || A.wartend().length)) nachholenVomNetz(); }, 20000);

  /** Eine Art einschalten und abwarten. Liefert den Fehler oder null. Noch einmal schadet nicht, es bleibt eine Zeile. */
  async function schalteEin(art) {
    let fehler = null;
    H.setz('an.' + art, { art, verfolgt: true }, { lege: legeWahl, schicke: schickeWahl('gewohnheiten'), schlecht: (w, f) => { fehler = f; } });
    belege(); await H.ruhe(); belege(); neuesBild = true;
    return fehler || (meineArten().includes(art) ? null : { message: 'Inzwischen wieder ausgeschaltet.' });
  }
  const chEinschalten = (art) => `${ARTEN[art].name} zählst du noch nicht. Für die Challenge wird es eingeschaltet, ${jeBande('alle Konten sehen es', 'deine Bande sieht es', 'nur du siehst es')}.`;
  function challengeFormular() {
    const heute = L.berlin().tag, wahl = (id, l, wert) => `<wa-radio-group id="${id}" aria-labelledby="${id}-t" orientation="horizontal" value="${wert}">${l.map(([w, t]) => `<wa-radio appearance="button" value="${w}">${t}</wa-radio>`).join('')}</wa-radio-group>`;
    blatt('Challenge starten', `<form id="ch-form">
      ${Z.alleArten ? `<label class="beschr" id="ch-art-t">Ohne was?</label>${wahl('ch-art', ALLE.map((a) => [a, ARTEN[a].name]), aktArt())}<p class="hinweis" id="ch-rat" role="status"></p>` : ''}
      <label class="beschr" for="ch-beginn">Start</label><input class="eingabe" id="ch-beginn" type="date" required value="${L.plusIso(heute, 1)}" min="${heute}" max="${L.plusIso(heute, 30)}">
      <label class="beschr" id="ch-dauer-t">Dauer in Tagen</label>
      ${wahl('ch-dauer', [['7', '7'], ['14', '14'], ['30', '30'], ['eigene', 'Eigene']], '7')}
      <input class="eingabe" id="ch-eigene" type="number" inputmode="numeric" min="1" max="100" step="1" placeholder="1 bis 100" aria-label="Eigene Dauer in Tagen" hidden disabled>
      <p class="fehler" id="ch-fehler" role="alert"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">Starten</button></div>
      <p class="hinweis" style="margin-top:16px">${jeBande('Alle sehen sie und können bis zum Ende des Starttags mitmachen.', 'Deine Bande sieht sie und kann bis zum Ende des Starttags mitmachen.', 'Ohne Bande machst du sie allein.')}</p></form>`);
    const eigene = $('#ch-eigene'), artWahl = $('#ch-art');
    if (artWahl) { const rat = () => { $('#ch-rat').textContent = (ARTEN[artWahl.value] || {}).hinweis || ''; }; artWahl.addEventListener('change', rat); rat(); }
    $('#ch-dauer').addEventListener('change', (e) => { const an = e.currentTarget.value === 'eigene'; eigene.hidden = eigene.disabled = !an; eigene.required = an; if (an) eigene.focus(); });
    $('#ch-form').onsubmit = async (e) => {
      e.preventDefault();
      const w = $('#ch-dauer').value, k = e.target.querySelector('[type="submit"]'), fehler = $('#ch-fehler'); fehler.textContent = '';
      const art = artWahl ? artWahl.value : 'gras', beginn = $('#ch-beginn').value, dauer = +(w === 'eigene' ? eigene.value : w), n = ARTEN[art].name;
      if (artWahl && !meineArten().includes(art) && !(await frage(`${n} einschalten?`, chEinschalten(art), 'Einschalten, starten'))) return;
      // Zwei Schritte: erst einschalten, dann starten. Was geklappt hat, bleibt, ein zweiter Versuch macht dort weiter
      let neuAn = false;
      const r = await warteAuf(k, 'Wird angelegt …', async () => {
        if (artWahl && !meineArten().includes(art)) { const f = await schalteEin(art); if (f) return { error: f, aus: true }; neuAn = true; }
        const x = await sb.rpc('challenge_starten', { p_beginn: beginn, p_dauer: dauer, ...(artWahl && { p_art: art }) });
        if (!x.error || x.error.code === '23P01' || netzFehler(x.error)) await laden();
        // Ging nur die Antwort verloren, steht die eigene Challenge schon da
        const da = x.error && challengeStand().aktuell; return da && da.ersteller === ich() && da.art === art && da.beginn === beginn && da.dauer === dauer ? { error: null } : x;
      });
      if (!r) return; const { error } = r, bleibt = neuAn ? `${n} ist eingeschaltet. ` : '';
      if (error && error.code !== '23P01') { fehler.textContent = r.aus ? `${n} ließ sich nicht einschalten, die Challenge ist nicht gestartet. ${chFehler(error)}` : neuAn ? `${n} ist eingeschaltet, aber die Challenge ist noch nicht gestartet. ${chFehler(error)}` : chFehler(error); return; }
      if (k.isConnected) blattZu(); zeichne();
      meldung(error ? bleibt + 'Jemand war schneller: Es gibt schon eine Challenge. Hier siehst du sie.' : 'Challenge angelegt', error ? 6000 : undefined);
    };
  }
  const chFehler = (f) => (!navigator.onLine || netzFehler(f) ? 'Keine Verbindung. Versuch es gleich noch einmal.'
    : f.code === '22023' ? f.message : f.code === '23503' ? 'Diese Challenge gibt es nicht mehr.' : 'Das hat nicht geklappt: ' + f.message);
  document.addEventListener('click', async (e) => {
    let b = e.target.closest('#challenge [data-ch], #ch-blatt [data-ch]'); if (!b) return; if (b.dataset.ch === 'auf') { Gefuehl.tipp(8); zeigeChallenge(); return; } if (nurMitNetz()) return;
    if (b.dataset.ch === 'neu') { challengeFormular(); return; }
    const c = challengeStand().aktuell; if (!c) { zeichne(); return; }
    const nurJetzt = !c.stand.mitmachen;
    if (b.dataset.ch === 'raus' && !(await frage('Challenge verlassen?', nurJetzt ? 'Du kannst danach nicht wieder einsteigen.' : 'Bis zum Ende des Starttags kannst du wieder einsteigen.', 'Verlassen'))) return;
    if (b.dataset.ch === 'weg' && !(await frage('Challenge löschen?', 'Sie verschwindet für alle, die mitmachen. Das lässt sich nicht rückgängig machen.'))) return;
    // Mitmachen: erst die Art einschalten, falls nötig, dann eintragen. Was geklappt hat, bleibt, ein zweiter Versuch macht dort weiter
    const mit = b.dataset.ch === 'mit', T = ARTEN[c.art], fehlt = Z.alleArten && !meineArten().includes(c.art); let neuAn = false;
    if (mit && Z.alleArten && (fehlt || T.hinweis) && !(await frage(`Bei der ${chName(c.art)} mitmachen?`, [T.hinweis, fehlt && chEinschalten(c.art)].filter(Boolean).join('\n\n'), fehlt ? 'Einschalten, mitmachen' : 'Mitmachen'))) return;
    if (!b.isConnected) { const n = $(`#ch-blatt [data-ch="${b.dataset.ch}"]`); if (n) b = n; }   // während der Rückfrage neu gezeichnet
    const tn = sb.from('challenge_teilnahme');
    const r = await warteAuf(b, mit ? 'Wird eingetragen …' : b.dataset.ch === 'raus' ? 'Wird verlassen …' : 'Wird gelöscht …', async () => {
      if (mit && fehlt && !meineArten().includes(c.art)) { const f = await schalteEin(c.art); if (f) return { error: f, aus: true }; neuAn = true; }
      const x = await (mit ? tn.insert({ challenge_id: c.id, user_id: ich() })
        : b.dataset.ch === 'raus' ? tn.delete().eq('challenge_id', c.id).eq('user_id', ich()).select('user_id') : sb.from('challenges').delete().eq('id', c.id).select('id'));
      await laden(); return x;
    });
    if (!r) return; const { data, error } = r;
    // Verboten heißt beim Löschen: keine Zeile getroffen, kein Fehler
    const dabei = mit && error && (challengeStand().aktuell || { stand: { reihe: [] } }).stand.reihe.some((x) => x.id === ich());   // nur die Antwort ging verloren
    const grund = error && (error.code === '42501' && !r.aus ? 'Mitmachen geht nur bis zum Ende des Starttags.' : chFehler(error));
    const text = dabei ? (error.code === '23505' ? 'Du bist schon dabei' : 'Du bist dabei') : r.aus ? `${T.name} ließ sich nicht einschalten, du machst noch nicht mit. ${grund}` : error && neuAn && error.code !== '23505' ? `${T.name} ist eingeschaltet, aber du machst noch nicht mit. ${grund}`
      : error ? (error.code === '23505' ? 'Du bist schon dabei' : grund)
      : mit ? 'Du bist dabei' : !data.length ? 'Das geht nicht mehr, der Stand hat sich geändert.' : b.dataset.ch === 'raus' ? 'Challenge verlassen' : 'Challenge gelöscht';
    zeichne(); klaere(); meldung(text, (error && !dabei) || (data && !data.length) ? (r.aus || neuAn ? 8000 : 5000) : undefined);
  });

  // ------------------------------------------------------------------ Vergleich: oben die Siegertreppe unter dem Mond, darunter Zeilen (Rechnung und Zeichnung: vergleich.js)
  const fellVon = (p) => { const i = [...new Set([...Object.keys(Z.profile), ...Object.keys(Z.tage)])].filter((x) => x !== ich()).sort().indexOf(p); return p === ich() ? undefined : FREMD[Math.max(0, i) % FREMD.length]; };
  /** Alle, die man sieht, mit ihrem Stand in einer Art */
  function leuteFuer(art) {
    const nr = new Map([...new Set([...Object.keys(Z.profile), ...Object.keys(Z.tage), ich()])].sort().map((p, i) => [p, i]));   // feste Farbe je Person
    return personen().map((p) => ({ id: p, name: name(p), du: p === ich(), zaehlt: verfolgt(p, art), tage: tageVon(p, art), vor: (Z.vor[p] || {})[art], ziele: (Z.ziele[p] || {})[art] || [], nr: nr.get(p), pfote: p === ich() ? stupsText() : '' }));
  }
  // Je Person bleibt die Figur stehen, so fließen auch hier die Wechsel
  const vglKater = new Map(), figurVon = (wo, p) => $(`${wo} [data-kater="${CSS.escape(p)}"] .kater-figur`);
  function vergleichKater(x) {
    const fell = fellVon(x.id), key = x.id + (fell ? fell.fell : ''); let k = vglKater.get(key); if (!k) vglKater.set(key, k = window.Kater.erzeuge({ fell }));
    window.Kater.zeige(k, { haltung: L.vergleichHaltung(x.frei, x.n, x.da), zeug: zubehoerVon(x.id), aussehen: aussehenVon(x.id) }); return k;
  }
  const jetztMonat = () => L.iso(L.heute()).slice(0, 7);
  /** Gemeinsam geht erst zu zweit */
  const zielVon = (art, leute = leuteFuer(art), m = jetztMonat()) => (Z.bande && Z.bande.mitglieder.length > 1 ? V.gemeinsam(leute, Z.bande.ziele, art, m, L.iso(L.heute())) : null);

  function zeichneVergleich() {
    const art = aktArt(), W0 = $('#app').clientWidth, n = Z.vglTage; if (!W0) return;
    const seite = $('#ansicht-vergleich'), f = document.activeElement, war = seite.contains(f) ? merkmal(f) : '', wen = f && f.dataset && f.dataset.person;
    zeichneWahl($('#vgl-wahl')); for (const b of $$('#vgl-n [data-n]')) b.setAttribute('aria-pressed', String(+b.dataset.n === n));
    const leute = leuteFuer(art), b = Z.bande, r0 = V.rangfolge(L, leute, n, L.heute()), g = zielVon(art, leute);
    // Hat noch niemand etwas eingetragen, steht man selbst auf einem leeren Turm
    const r = r0.mit.length ? r0 : { ...r0, mit: [r0.ich], leer: r0.leer.filter((p) => !p.du) }, oben = V.aufTuermen(r.mit), drin = r.mit.slice(0, oben).some((p) => p.du), rest = r.mit.length > oben || r.leer.length > 0 || r.fern.length > 0, zwei = breit() && rest, allein = leute.length === 1;
    const knapp = !breit() && (W0 < 374 || $('#app').clientHeight < 720); seite.classList.toggle('zwei', zwei); seite.classList.toggle('knapp', knapp);
    setz($('#v-kopf'), b ? `<span class="bande-zeichen">${motivSvg(b.zeichen)}</span><span><b>${esc(b.name)}</b><small>${V.mz(b.mitglieder.length, 'Mitglied', 'Mitglieder')}</small></span>${F.SYMBOL.rechts}` : ''); $('#v-kopf').hidden = !b;
    setz($('#v-mond'), g ? W.zielMond(g.summe / g.ziel, zwei ? 116 : breit() ? 150 : knapp ? 56 : 104) : ''); $('#v-mond').classList.toggle('voll', !!g && g.geschafft);
    // Der eigene Platz, solange man nicht auf einem Turm steht: am Mac fest unter den Türmen, am iPhone als Leiste, sobald die eigene Zeile nicht zu sehen ist
    const platz = !drin && !!r.ich, fest = platz && zwei; for (const [el, da] of [[$('#v-mein-fest'), fest], [$('#v-mein'), platz && !breit()]]) { setz(el, da ? V.meinPlatz(r.ich, katerSvg('fit', { zeug: zubehoerVon(ich()), fell: fellVon(ich()) })) : ''); el.setAttribute('aria-label', platz ? `${V.ansage(r.ich, false)} Zu deiner Zeile` : ''); }
    $('#v-mein-fest').hidden = !fest; mein = { an: platz && !breit(), hoch: 0 }; if (mein.an) { $('#v-mein').hidden = false; mein.hoch = $('#v-mein').offsetHeight; }
    const szene = $('#vergleich-szene'), B = zwei ? Math.round(W0 / 2) : W0, sz = zwei ? $('#app').clientHeight : szenenHoehe() - (mein.an ? mein.hoch + 8 : breit() ? 70 : 0), zahl = allein ? 3 : Math.max(oben, 1);
    const tb = Math.round(Math.min(breit() ? 128 : allein ? 88 : 96, (B - 20 - zahl * 14) / zahl)), frueher = [...szene.children].filter((x) => x.id !== 'tuerme' && x.id !== 'v-mond').reduce((a, x) => a + x.offsetHeight, 0) + parseFloat(getComputedStyle(szene).paddingTop);
    const frei = sz - frueher - (zwei ? 182 : 160), kb = Math.round(Math.max(56, Math.min(breit() ? 108 : 100, tb * 0.9, frei * 0.4))), max = Math.max(knapp ? 62 : 90, frei - kb * 1.16), t = V.tuerme(r, art, { b: tb, max, kb });
    const el = $('#tuerme'); el.setAttribute('aria-label', `${ARTEN[art].name}: vorn in ${n} Tagen`); el.classList.toggle('eng', tb < 74); setz(el, allein ? V.freierTurm(tb, 128) + t + V.freierTurm(tb, 96) : t);
    szene.style.minHeight = sz + 'px'; const hh = Math.max(sz, szene.offsetHeight) + 40;
    setz($('#vergleich-himmel'), W.himmel(B, hh, lichter().slice(0, 60), { unten: 200, mond: g ? undefined : knapp ? [B - 92, 38, 23] : [B * 0.84, breit() ? 92 : 122, 46], frei: 40 }));
    const ohne = $('#v-ohne'); ohne.hidden = b === undefined || (!!b && b.mitglieder.length > 1); setz(ohne, ohne.hidden ? '' : b ? einladen(b) : OHNE_BANDE);
    setz($('#v-ziel'), g ? V.zielKarte(g, leitung()) : ''); $('#v-ziel').hidden = !g; zeichneChallenge(); setz($('#vergleich'), rest ? V.liste(r, art, Z.vglAlle) : ''); $('#vergleich').hidden = !rest;
    const da = new Map([...r.mit, ...r.leer].map((p) => [p.id, p])); for (const x of seite.querySelectorAll('[data-kater]')) { const k = vergleichKater(da.get(x.dataset.kater)); if (x.firstChild !== k) x.append(k); }
    const ids = new Set(leute.map((p) => p.id)); for (const k of vglKater.keys()) if (![...ids].some((p) => k.startsWith(p))) vglKater.delete(k);
    if (war && !f.isConnected) { const x = $(war) || (wen && seite.querySelector(`[data-person="${CSS.escape(wen)}"]`)); if (x) x.focus({ preventScroll: true }); }
    pruefeMein();
  }
  // Die Leiste mit dem eigenen Platz liegt nie über etwas: Solange sie da ist, endet die Seite über ihr (--voll = Platz dafür, --weg = was davon gerade fehlt). Der Scrollweg bleibt dabei gleich lang
  let mein = { an: false, hoch: 0 };
  function pruefeMein() {
    const s = $('#ansicht-vergleich'), el = $('#v-mein'), H = $('#app').clientHeight; if (Z.ansicht !== 'vergleich' && !s.classList.contains('wartet') && s.hidden) return;
    if (!mein.an) { el.hidden = true; s.style.setProperty('--voll', '0px'); s.style.setProperty('--weg', '0px'); return; }
    const voll = mein.hoch + H - $('#reiter').offsetTop + 16, z = s.querySelector('#vergleich .v-zeile.du'), q = z && z.getBoundingClientRect(), o = $('#app').getBoundingClientRect().top, zuSehen = !!q && q.top < o + H - voll - q.height * 0.6 && q.bottom > o + q.height * 0.6;
    el.hidden = zuSehen; s.style.setProperty('--voll', voll + 'px'); s.style.setProperty('--weg', zuSehen ? '0px' : voll + 'px');
  }
  $('#ansicht-vergleich').addEventListener('scroll', () => { if (mein.an && !wisch.aktiv) pruefeMein(); }, { passive: true });
  new ResizeObserver(() => { const h = $('#v-mein').offsetHeight; if (mein.an && h && Math.abs(h - mein.hoch) > 1) { mein.hoch = h; pruefeMein(); } }).observe($('#v-mein'));   // große Schrift, langer Text
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#ansicht-vergleich [data-person], [data-vgl]'); if (!t) return; Gefuehl.tipp(8);
    if (t.dataset.person === ich()) { window.Kater.antworte(figurVon('#ansicht-vergleich', ich())); if (stupsText()) meldung(stupsText(), 4000); return; }   // kein Vergleich mit sich selbst
    if (t.dataset.person) { zeigeDuell(t.dataset.person); return; }
    if (t.dataset.vgl === 'alle') { const i = $$('#vergleich .v-zeile').length; Z.vglAlle = true; zeichneVergleich(); ($$('#vergleich .v-zeile')[Math.min(5, i - 1)] || $('#vergleich')).focus({ preventScroll: true }); }
    if (t.dataset.vgl === 'zu-mir') { const z = $('#vergleich .v-zeile.du'); if (z) { z.scrollIntoView({ block: 'center', behavior: ruhig() ? 'instant' : 'smooth' }); z.focus({ preventScroll: true }); } }
  });
  $('#vgl-n').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b) return; Gefuehl.tipp(8); Z.vglTage = +b.dataset.n; zeichneVergleich(); });
  /** Zweiervergleich: Häuser, Namen, Zeilen, Verlauf. Die Kater antworten hier, über das Aussehen der anderen steht kein Text */
  function zeigeDuell(p) {
    const art = aktArt(), r = V.rangfolge(L, leuteFuer(art), Z.vglTage, L.heute()), x = [...r.mit, ...r.leer].find((q) => q.id === p); if (!x || !r.ich) return;
    blatt(`${ARTEN[art].name}, ${Z.vglTage} Tage`, `<div class="duell" id="duell">${einmal(V.duell(r.ich, x, art, '<div id="stups"></div>'))}</div>`); zeichneStups(p);
    const d = $('#duell'), h = document.createElement('button'); h.type = 'button'; h.slot = 'header-actions'; h.className = 'blatt-hilfe'; h.setAttribute('aria-label', 'Hilfe zum Zweiervergleich'); h.innerHTML = F.SYMBOL.frage; $('#blatt').append(h);
    h.onclick = (e) => { Gefuehl.tipp(8); const k = $('#blatt').shadowRoot.querySelector('[part="body"]'), y = k.scrollTop; Fuehrung.zeige(hilfe.duell({ fenster: [...r.ich.tag, ...x.tag].map((t) => t.z), fehlt: r.ich.luecke || x.luecke }).filter((s) => Fuehrung.stelle(s)), { aus: 'Schließen', taste: !e.detail, fertig: () => { k.scrollTop = y; h.focus({ preventScroll: true }); } }); };
    for (const q of [r.ich, x]) {
      const k = window.Kater.erzeuge({ fell: fellVon(q.id), haltung: L.vergleichHaltung(q.frei, q.n, q.da), zeug: zubehoerVon(q.id), aussehen: aussehenVon(q.id) }), b = d.querySelector(`[data-kater="${CSS.escape(q.id)}"]`);
      b.append(k); b.setAttribute('aria-label', window.Kater.beschreibe(k.dataset.h, aussehenVon(q.id), q.du ? 'Boris' : `Der Kater von ${q.name}`)); b.onclick = () => { Gefuehl.tipp(8); window.Kater.antworte(k); };
    }
    V.ablesen(d, r.ich, x);
    const el = $('#vgl-tag'); let alt = 0; new ResizeObserver(() => { const w = el.clientWidth; if (w && w !== alt) { alt = w; V.verlauf(el, r.ich, x); } }).observe(el);   // erst aufgeklappt hat es eine Breite
  }

  // ------------------------------------------------------------------ Anstupsen (supabase/umbau-anstupsen.sql). Die App schickt nur die Nummer des Spruchs
  const berlin = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()), inBande = (p) => !!Z.bande && Z.bande.mitglieder.includes(p);
  let stupsOhneBis = 0;
  /** Nach jedem Laden: wen habe ich heute schon angestupst, was ist für mich da. Kennt die Datenbank es noch nicht, fragt die App erst nach fünf Minuten wieder */
  async function holeStups() {
    if (!Z.bande || Z.bande.mitglieder.length < 2) { if (Z.stups) { Z.stups = null; frisch.delete('vergleich'); } return; }
    if (Date.now() < stupsOhneBis) return; const wer = ich(), { data, error } = await sb.rpc('anstupser_laden');
    if (error) { if (error.code === 'PGRST202') { stupsOhneBis = Date.now() + 300000; Z.stups = null; } return; } if (!data || wer !== ich()) return;
    // Was einmal da war, bleibt bis zum nächsten Öffnen stehen, auch wenn es jetzt als gesehen gilt. Wer die Bande verlassen hat, fällt sofort weg
    const war = stupsText(); Z.stups = { tag: data.tag, heute: new Set([...data.heute, ...(Z.stups && Z.stups.tag === data.tag ? Z.stups.heute : [])]), neu: new Map([...(Z.stups ? Z.stups.neu : []), ...data.neu.map((x) => [x.id, x])]) };
    if (war !== stupsText()) { frisch.delete('vergleich'); if (Z.ansicht === 'vergleich') { neuesBild = true; leise(); } } if ($('#stups')) zeichneStups($('#stups').dataset.wer); gruesse();
  }
  /** „Mira: Du schaffst das!“ oder „Mira und 2 weitere feuern dich an“. Leer = nichts da */
  function stupsText() {
    const l = Z.stups ? [...Z.stups.neu.values()].filter((x) => inBande(x.von)) : [], wer = [...new Set(l.map((x) => x.von))]; if (!l.length) return '';
    return wer.length === 1 ? `${name(wer[0])}: ${SPRUECHE[l[0].spruch - 1]}` : `${name(wer[0])} und ${wer.length === 2 ? name(wer[1]) : `${wer.length - 1} weitere`} feuern dich an`;
  }
  const GRUSS_KEY = () => 'hasezaehler.anstupser.' + ich(); let grussT = 0;
  /** Boris freut sich einmal je Anstupser und Gerät, auf Start oder im Vergleich. Gesehen ist es erst, wenn der Pfotenabdruck im Vergleich zu sehen war */
  function gruesse() {
    clearTimeout(grussT); if (!Z.stups || document.hidden || geht || !['start', 'vergleich'].includes(Z.ansicht) || !stupsText()) return;
    if (!$('#meldung').hidden || ziel || beschaeftigt()) { grussT = setTimeout(gruesse, 500); return; }
    const ids = [...Z.stups.neu.keys()]; let alt = []; try { alt = JSON.parse(localStorage.getItem(GRUSS_KEY())) || []; } catch (e) { /* dann noch einmal */ }
    if (Z.ansicht === 'vergleich' && $('#ansicht-vergleich .v-pfote') && ids.some((i) => !Z.stups.neu.get(i).gesehen)) { for (const i of ids) Z.stups.neu.get(i).gesehen = true; sb.rpc('anstupser_gesehen', { p_ids: ids }).then(() => {}, () => {}); }
    if (ids.every((i) => alt.includes(i))) return; try { localStorage.setItem(GRUSS_KEY(), JSON.stringify(ids)); } catch (e) { return; }
    const bild = $('#ansicht-' + Z.ansicht); meldung(stupsText(), 4500); window.Kater.feiern(Z.ansicht === 'start' ? katerStart : figurVon('#ansicht-vergleich', ich()), bild);
  }
  /** Der Knopf im Zweiervergleich: Anstupsen, dann vier Sprüche, dann ruhig „für heute erledigt“. Ohne Netz gesperrt, gemerkt wird nichts */
  function zeichneStups(p, wahl, fokus) {
    const el = $('#stups'); if (!el || el.querySelector('[aria-busy="true"]')) return; el.dataset.wer = p; if (wahl === undefined) wahl = !!el.querySelector('.stups-wahl') && !ohneNetz();
    const fertig = !!Z.stups && Z.stups.tag === berlin() && Z.stups.heute.has(p), pfote = motivSvg('pfote');
    setz(el, !Z.stups || !inBande(p) ? '' : fertig ? `<p class="knopf stups fertig" tabindex="-1" role="status">${pfote}Heute angestupst</p>` : ohneNetz() ? `<button type="button" class="knopf stups" disabled>${pfote}Anstupsen geht nur mit Netz</button>`
      : wahl ? `<div class="stups-wahl" role="group" aria-label="${esc(name(p))} anfeuern">${SPRUECHE.map((t, i) => `<button type="button" class="knopf voll" data-stups="${i + 1}">${t}</button>`).join('')}</div>` : `<button type="button" class="knopf voll stups" data-stups="auf">${pfote}Anstupsen</button>`);
    if (fokus) el.querySelector('button:not(:disabled), [tabindex]')?.focus({ preventScroll: true });
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#stups [data-stups]'); if (!b) return; const p = $('#stups').dataset.wer; Gefuehl.tipp(8); if (b.dataset.stups === 'auf') { zeichneStups(p, true, true); return; }
    if (ohneNetz()) { zeichneStups(p, false, true); return; } if ($('#stups [aria-busy="true"]')) return;
    const r = await warteAuf(b, 'Wird geschickt …', () => sb.rpc('anstupsen', { p_an: p, p_spruch: +b.dataset.stups }).then((x) => x, (x) => ({ error: x }))); if (!r) return; const da = $('#stups') && $('#stups').dataset.wer === p;
    if (r.error) { const weg = r.error.code === 'P0002'; meldung(weg ? 'Diese Person ist nicht mehr in deiner Bande.' : 'Nicht verschickt. Versuch es noch einmal.', 5000); if (da) zeichneStups(p, false, true); if (weg) { blattZu(); neuZeichnen(); } return; }
    if (Z.stups) { const t = berlin(); if (Z.stups.tag !== t) { Z.stups.tag = t; Z.stups.heute = new Set(); } Z.stups.heute.add(p); } if (da) zeichneStups(p, false, true);
  });
  for (const n of ['online', 'offline']) window.addEventListener(n, () => { if ($('#stups')) setTimeout(() => zeichneStups($('#stups').dataset.wer)); });

  /** Nie zwei Feiern zugleich */
  const feiere = () => { if (feiereChallenge()) setTimeout(feiereZiel, 4200); else feiereZiel(); };
  // Gemeinsames Ziel geschafft: alle feiern einmal, jede Person auf ihrem Gerät. Wann genau, entscheidet feierPruefen in vergleich.js
  const ZIEL_KEY = () => 'hasezaehler.ziel.' + ich(), liesZiel = () => { try { return JSON.parse(localStorage.getItem(ZIEL_KEY())); } catch (e) { return null; } };
  function feiereZiel() {
    if (Z.ansicht !== 'vergleich' || Z.getrennt || Z.ohne || Z.laedt || !Z.bande || Z.bande.mitglieder.length < 2) return;
    const alt = liesZiel(), gilt = alt && alt.bande === Z.bande.id ? alt : null, neu = { bande: Z.bande.id, leute: Z.bande.mitglieder, g: {} }, los = [], m = jetztMonat(), monate = L.heute().getDate() <= 7 ? [V.monatDavor(m), m] : [m];   // in der ersten Woche auch noch der Vormonat
    for (const art of meineArten()) for (const mo of monate) {
      const key = `${art}|${mo}`; if (A.je(art).anzahl()) { if (gilt && gilt.g[key]) neu.g[key] = gilt.g[key]; else if (gilt) return; continue; }   // erst wenn die eigenen Einträge angekommen sind
      const g = zielVon(art, undefined, mo), f = V.feierPruefen(g, gilt && gilt.g[key], gilt && gilt.leute); neu.g[key] = f.merke; if (f.los) los.push(g);
    }
    try { if (JSON.stringify(neu) !== JSON.stringify(alt)) localStorage.setItem(ZIEL_KEY(), JSON.stringify(neu)); } catch (e) { return; }   // ohne Merken lieber keine Feier als jedes Mal
    if (!los.length) return;
    meldung(`Zusammen geschafft: ${los.map((g) => `${g.ziel} Tage ${ARTEN[g.art].ohne} im ${V.monatName(g.monat)}`).join(', ')}`, 5000); window.Kater.feiern(figurVon('#ansicht-vergleich', ich()), $('#ansicht-vergleich'));
  }
  /** Wer nicht mehr dabei ist, steht auch hier nicht mehr */
  function vergissZiel() {
    const alt = liesZiel(); if (!alt) return;
    try { if (!Z.bande || Z.bande.id !== alt.bande) { localStorage.removeItem(ZIEL_KEY()); return; } const mit = new Set(Z.bande.mitglieder); if (alt.leute.every((p) => mit.has(p))) return;
      localStorage.setItem(ZIEL_KEY(), JSON.stringify({ ...alt, leute: alt.leute.filter((p) => mit.has(p)), g: Object.fromEntries(Object.entries(alt.g).map(([k, x]) => [k, { ...x, je: Object.fromEntries(Object.entries(x.je).filter(([p]) => mit.has(p))) }])) })); } catch (e) { /* egal */ }
  }

  // ------------------------------------------------------------------ Ich: der Dachboden
  // Der Kater antippen = Zubehör. Gilt sofort überall, auch auf Anmeldung und Ladebild
  const katerIch = window.Kater.erzeuge(); $('#ich-kater').append(katerIch);
  $('#ich-kater').addEventListener('click', () => {
    Gefuehl.tipp(8);
    blatt('Zubehör', `<div class="kater-teile" role="group" aria-label="Zubehör für Boris">${[['', 'Ohne'], ...Object.entries(window.Kater.ZUBEHOER).map(([k, z]) => [k, z.name])].map(([k, t]) => `<button type="button" class="kater-teil" data-zub="${k}" aria-pressed="${k === zubehoerVon(ich())}">${einmal(katerSvg('fit', { zeug: k }))}${esc(t)}</button>`).join('')}</div>`);
    $('#blatt-inhalt').onclick = (e) => {
      const b = e.target.closest('[data-zub]'); if (!b || nurMitNetz()) return;
      const k = b.dataset.zub;
      const zeige = () => { const z = zubehoerVon(ich()); window.Kater.merkeZubehoer(z); zeichne(); window.Kater.zubehoer(katerLogin, z); for (const x of $$('.kater-teil')) x.setAttribute('aria-pressed', String(x.dataset.zub === z)); };
      (Z.zubehoer = Z.zubehoer || {})[ich()] = k; if (Z.snoopSpalte) H.setz('snoop', k, { lege: (d, w) => { d.zubehoer[ich()] = w; }, gut: () => nachladen(),
        schicke: (w) => sb.from('profile').upsert({ user_id: ich(), name: name(ich()), snoop: w || null, geaendert: new Date().toISOString() }, { onConflict: 'user_id' }),
        schlecht: (w, f) => { belege(); zeige(); neuesBild = true; leise(); meldung('Zubehör nicht gespeichert: ' + f.message, 5000); } });
      zeige(); window.Kater.hopp(b); window.Kater.hopp(katerIch);
      if (!Z.snoopSpalte) meldung('Nur auf diesem Gerät gespeichert – für alle sichtbar nach supabase/umbau-snoop.sql.', 5000);
    };
  });
  // Was du zählst: auf dem Dachboden einschalten, Ziel und Preis je Art darunter. Gilt sofort, gespeichert wird dahinter
  const zielHeute = (art) => { const g = L.grenzeAm(meineZiele(art), L.iso(L.heute())); return { g, ziel: g === null ? 'keins' : g ? 'hoechstens' : 'aufhoeren', preis: ((Z.gewohnheiten[ich()] || {})[art] || {}).preis ?? null }; };
  function zeichneGewohnheiten() {
    const el = $('#gw-liste'); el.hidden = !Z.mehr;
    $('#gw-text').textContent = Z.mehr ? jeBande('Alle Konten sehen Einträge, Ziel und Preis.', 'Deine Bande sieht Einträge und Ziel.', 'Nur du siehst das.')
      : Z.mehrFehlt ? 'Zigaretten und Bier sind noch nicht eingerichtet. Dafür fehlt supabase/umbau-gewohnheiten.sql.' : 'Gerade nicht geladen.';
    if (!el.firstChild) el.innerHTML = ALLE.map((a) => `<button data-gw="${a}"><span class="art-bild"></span><span>${ARTEN[a].name}</span></button>`).join('');
    for (const b of el.children) { const an = meineArten().includes(b.dataset.gw); b.setAttribute('aria-pressed', String(an)); setz(b.firstChild, F.zeichenSvg(b.dataset.gw, an, 34)); }
    setz($('#gw-ziele'), !Z.mehr ? '' : meineArten().map((art) => { const { g, preis } = zielHeute(art); return `<div class="gw" data-gw="${art}"><div><b>${ARTEN[art].name}</b><span>${[g === null ? 'Kein Ziel' : g ? `Höchstens ${g} am Tag` : 'Ganz aufhören', preis !== null && `${zahl(preis, 2)}\u00a0€`].filter(Boolean).join(' · ')}</span></div><button class="verlinkt" aria-label="Ziel und Preis für ${ARTEN[art].name} ändern">Ändern</button>${g === 0 && ARTEN[art].hinweis ? `<p class="hinweis">${ARTEN[art].hinweis}</p>` : ''}</div>`; }).join(''));
  }
  /** Eine Zeile in gewohnheiten oder ziele. feld = nur was sich ändert, damit zwei Geräte sich nicht das andere Feld überschreiben. */
  const schickeWahl = (tabelle) => async (w) => {
    // Der Preis geht über eine eigene Funktion, damit ihn nur die Person selbst lesen muss. Vor umbau-banden.sql gibt es sie nicht
    if ('preis' in w) { const r = await sb.rpc('preis_setzen', { p_art: w.art, p_preis: w.preis }); if (!r.error || r.error.code !== 'PGRST202') return r; }
    return sb.from(tabelle).upsert({ user_id: ich(), ...w }, { onConflict: tabelle === 'ziele' ? 'user_id,art,ab' : 'user_id,art' });
  };
  function speichereWahl(key, tabelle, zeile, lege) {
    H.setz(key, zeile, { lege, gut: () => nachladen(),
      schicke: schickeWahl(tabelle),
      schlecht: (w, f) => { belege(); neuesBild = true; leise(); meldung(`${ARTEN[w.art].name} nicht gespeichert${netzFehler(f) ? ', keine Verbindung' : ': ' + f.message}`, 5000); nachladen(); } });
    belege(); zeichne();
  }
  const legeWahl = (d, { art, ...w }) => { const m = (d.gewohnheiten[ich()] ||= {}); m[art] = { verfolgt: art === 'gras', preis: null, ...m[art], ...w }; };
  const legeZiel = (d, { art, ...w }) => { const m = (d.ziele[ich()] ||= {}); m[art] = [...(m[art] || []).filter((x) => x.ab !== w.ab), w]; };
  $('#gw-liste').addEventListener('click', async (e) => {
    const el = e.target.closest('[data-gw]'); if (!el || nurMitNetz()) return;
    const art = el.dataset.gw, an = !meineArten().includes(art), n = ARTEN[art].name; Gefuehl.tipp(8);
    if (!an && meineArten().length < 2) { meldung('Eine Art bleibt immer an'); return; }
    if (!an) {
      const c = Z.challenges && challengeStand().aktuell;
      if (c && c.art === art && c.stand.reihe.some((x) => x.id === ich()) && !(await frage(`${n} ausschalten?`, 'Du machst bei der Challenge mit. Tage ohne Eintrag zählen dort als fehlend. Die Challenge bleibt im Vergleich sichtbar.', 'Ausschalten'))) return;
    }
    speichereWahl('an.' + art, 'gewohnheiten', { art, verfolgt: an }, legeWahl);
    meldung(an ? `${n} eingeschaltet, ${jeBande('alle Konten sehen es', 'deine Bande sieht es', 'nur du siehst es')}` : `${n} ausgeblendet, deine Einträge bleiben`, 4000);
    if (!an && art === 'gras' && !Z.alleArten && Erinnerung.stand.an && (await frage('Erinnerung auch ausschalten?', 'Sie fragt auf diesem Gerät weiter nach Gras.', 'Ausschalten', false, 'Anlassen'))) Erinnerung.schalten(ich(), 'an', false);   // Mit umbau-alle-arten.sql folgt die Erinnerung den Arten von selbst
  });
  $('#gw-ziele').addEventListener('click', (e) => { const b = e.target.closest('.gw button'); if (b && !nurMitNetz()) zielFormular(b.closest('.gw').dataset.gw); });
  function zielFormular(art) {
    const { g, ziel, preis } = zielHeute(art), T = ARTEN[art];
    blatt(T.name, `<form id="ziel-form" novalidate>
      <wa-radio-group id="ziel-art" label="Ziel" orientation="horizontal" value="${ziel}">${[['keins', 'Keins'], ['hoechstens', 'Höchstens'], ['aufhoeren', 'Aufhören']].map(([w, t]) => `<wa-radio appearance="button" value="${w}"${w === 'aufhoeren' ? ' aria-label="Ganz aufhören"' : ''}>${t}</wa-radio>`).join('')}</wa-radio-group>
      <div id="ziel-mit-grenze"><label class="beschr" for="ziel-grenze">Höchstens am Tag</label><input class="eingabe" id="ziel-grenze" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${g || ''}"></div>
      <p class="hinweis" id="ziel-rat" role="status"></p>
      <label class="beschr" for="ziel-preis">${T.stueck} in €, ${jeBande('freiwillig', 'nur für dich', 'nur für dich')}</label><input class="eingabe" id="ziel-preis" type="text" inputmode="decimal" maxlength="7" autocomplete="off" value="${preis === null ? '' : zahl(preis, 2)}">
      <p class="fehler" id="ziel-fehler" role="alert"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">Speichern</button></div>
      <p class="hinweis" style="margin-top:16px">Gilt ab heute.${jeBande(' Alle Konten sehen Ziel und Preis.', ' Deine Bande sieht das Ziel.', '')}</p></form>`);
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
  // ------------------------------------------------------------------ Bande, alles im Vergleich (Zeichen und Code: bande.js, Regeln und Rechte: supabase/umbau-banden.sql)
  /** Text je nachdem, ob es Banden schon gibt (sonst sehen alle Konten alles), ob die Person in einer ist oder in keiner */
  function jeBande(vorher, drin, allein) { return Z.bande === undefined ? vorher : Z.bande ? drin : allein; }
  const leute = (n) => (n === 1 ? '1 Person' : n + ' Personen'), leitung = () => !!Z.bande && Z.bande.leitung === ich();
  const bandeFehler = (f) => (!navigator.onLine || netzFehler(f) ? 'Keine Verbindung. Versuch es gleich noch einmal.' : /^(22023|23505|42501|P0002)$/.test(f.code || '') ? f.message : 'Das hat nicht geklappt: ' + f.message);
  const OHNE_BANDE = `<div class="kammer"><h2>Noch keine Bande</h2><p class="hinweis">Vergleicht euch und startet Challenges.</p>
        <div class="knopfreihe"><button class="knopf voll" data-bande="gruenden">Bande gründen</button><button class="knopf" data-bande="code">Mit Code beitreten</button></div></div>`;
  const codeTeil = (b) => `<p class="beschr" id="bande-code-text">Code zum Beitreten</p><div class="bande-code"><output aria-labelledby="bande-code-text">${esc(zeigeCode(b.code || ''))}</output>`;
  const einladen = (b) => `<div class="kammer"><h2>Hol jemanden dazu</h2>${codeTeil(b)}</div><div class="knopfreihe"><button class="knopf voll" data-bande="teilen">Link teilen</button></div></div>`;
  let bandeZiel = null;   // im Blatt eingestellt, noch nicht gespeichert: { art, tage }
  /** Gemeinsames Ziel im Blatt: je Art, nur die Leitung stellt es ein */
  function zielTeil() {
    const art = bandeZiel.art, g = zielVon(art); if (!g) return ''; const arten = meineArten(), T = ARTEN[art], n = bandeZiel.tage ?? g.ziel, h = `<h3 id="bande-ziel">Ziel im ${V.monatName(g.monat)}</h3>${arten.length > 1 ? `<div class="wahl" role="group" aria-label="Ziel für">${arten.map((a) => `<button data-bande="ziel-art" data-art="${a}" aria-pressed="${a === art}" aria-label="${ARTEN[a].name}">${F.zeichenSvg(a, a === art)}</button>`).join('')}</div>` : ''}`;
    if (!leitung()) return `${h}<p>${g.ziel} Tage ${T.ohne}, alle zusammen. ${V.mz(g.summe, 'ist', 'sind')} geschafft.</p><p class="hinweis">Die Leitung legt es fest.</p>`;
    return `${h}<div class="v-steller"><button data-bande="ziel-weniger" aria-label="Weniger">${F.SYMBOL.minus}</button><span role="status"><b>${n}</b><small>Tage ${T.ohne}, zusammen</small></span><button data-bande="ziel-mehr" aria-label="Mehr">${F.SYMBOL.plus}</button></div>
      <p class="hinweis">${V.mz(g.summe, 'ist', 'sind')} geschafft. ${V.mz(g.mit, 'Person zählt', 'Personen zählen')} mit.</p>
      <div class="knopfreihe"><button class="knopf voll" data-bande="ziel-setzen" ${!g.vorschlag && n === g.ziel ? 'disabled' : ''}>${g.vorschlag && n === g.ziel ? 'Vorschlag übernehmen' : 'Ziel festlegen'}</button>${g.vorschlag ? '' : '<button class="knopf" data-bande="ziel-weg">Ziel entfernen</button>'}</div>`;
  }
  /** Das Blatt der Bande. Ist es offen, zeigt es nach einer eigenen Tat den neuen Stand */
  function zeichneBande() {
    const el = $('#bande'), b = Z.bande; if (!el) return; if (!b) { blattZu(); return; }
    const fokus = el.contains(document.activeElement) ? merkmal(document.activeElement) : '';
    const neu = setz(el, `<div class="bande-karte"><span class="bande-zeichen">${motivSvg(b.zeichen)}</span><div><b>${esc(b.name)}</b><span>${leute(b.mitglieder.length)}</span></div>${leitung() ? '<button class="verlinkt" data-bande="aendern">Ändern</button>' : ''}</div>
        ${codeTeil(b)}${leitung() ? '<button class="verlinkt" data-bande="neu">Neuer Code</button>' : ''}</div><div class="knopfreihe"><button class="knopf voll" data-bande="teilen">Link teilen</button></div>
        ${zielTeil()}<h3>Mitglieder</h3>
        <ul class="bande-leute">${b.mitglieder.map((p) => `<li class="gw"><span class="v-kater">${katerSvg('fit', { zeug: zubehoerVon(p), fell: fellVon(p) })}</span><div><b>${esc(name(p))}</b>${p === b.leitung || p === ich() ? `<span>${[p === b.leitung && 'Leitung', p === ich() && 'du'].filter(Boolean).join(' · ')}</span>` : ''}</div>${leitung() && p !== ich() ? `<button class="verlinkt" data-bande="person" data-person="${esc(p)}" aria-label="${esc(name(p))} verwalten">Verwalten</button>` : ''}</li>`).join('')}</ul>
        <div class="knopfreihe"><button class="knopf" data-bande="verlassen">Bande verlassen</button></div>`);
    if (neu && fokus && document.activeElement === document.body) ($(fokus) || $('#bande-ziel'))?.focus({ preventScroll: true });
  }
  function zeigeBande(wo) { bandeZiel = { art: aktArt() }; blatt('Bande', '<div id="bande"></div>'); zeichneBande(); if (wo) requestAnimationFrame(() => $('#bande-ziel')?.scrollIntoView({ block: 'start' })); }
  /** Führt eine Änderung aus und lädt danach neu. Ging nur die Antwort verloren, zeigt das Laden, ob es geklappt hat: geschafft() prüft das. Liefert '' oder den Fehlertext, undefined = läuft schon */
  const bandeTu = (knopf, text, funktion, angaben, geschafft) => warteAuf(knopf, text, async () => {
    const { data, error } = await sb.rpc(funktion, angaben); if (error && !netzFehler(error) && error.code !== 'P0002') return bandeFehler(error);
    if (data && data.status && !/^(ok|dabei)$/.test(data.status)) return STATUS[data.status] || STATUS.falsch;
    const da = await laden(); return error && !(da && geschafft()) ? bandeFehler(error) : '';
  });
  /** zurueck = danach wieder das Blatt der Bande, sonst geht das Blatt zu */
  const fertig = (t, zurueck) => { if (zurueck && Z.bande) { zeichne(); if ($('#bande')) zeichneBande(); else zeigeBande(); } else { blattZu(); zeichne(); } meldung(t, 4000); };
  async function mitFrage(knopf, titel, text, ja, warten, funktion, angaben, geschafft, danach, zurueck) {
    if (!(await frage(titel, text, ja, true))) return;
    const f = await bandeTu(knopf, warten, funktion, angaben, geschafft); if (f === undefined) return;
    if (f) { zeichne(); zeichneBande(); meldung(f, 5000); } else fertig(danach, zurueck);
  }
  async function zielSetzen(knopf, tage) {
    const { art } = bandeZiel, m = jetztMonat(), hier = () => ((Z.bande || {}).ziele || []).find((z) => z.art === art && z.monat.slice(0, 7) === m);
    const f = await bandeTu(knopf, 'Wird gespeichert …', 'bande_ziel_setzen', { p_art: art, p_monat: m + '-01', p_tage: tage }, () => (tage === null ? !hier() : (hier() || {}).tage === tage)); if (f === undefined) return;
    if (!f) bandeZiel = { art }; zeichne(); zeichneBande(); meldung(f || (tage === null ? 'Ziel entfernt' : 'Ziel festgelegt'), f ? 5000 : undefined);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#ansicht-vergleich [data-bande], #bande [data-bande]'); if (!b) return; const was = b.dataset.bande, B = Z.bande; Gefuehl.tipp(8);
    if (was === 'auf' || was === 'ziel') { if (B) zeigeBande(was === 'ziel'); return; }                     // ansehen geht auch ohne Netz
    if (was === 'ziel-art') { bandeZiel = { art: b.dataset.art }; zeichneBande(); return; }
    if (nurMitNetz() || wartet(b)) return;
    if (was === 'gruenden' || was === 'aendern') { bandeFormular(was === 'aendern'); return; }
    if (was === 'code') { beitreten(''); return; }
    if (!B) return;
    if (was === 'ziel-weniger' || was === 'ziel-mehr') { const g = zielVon(bandeZiel.art), n = bandeZiel.tage ?? g.ziel, s = g.mit > 3 ? 10 : 5, plus = was === 'ziel-mehr'; bandeZiel.tage = Math.max(1, Math.min(V.zielGrenze(g.mit, g.monat), plus ? (Math.floor(n / s) + 1) * s : (Math.ceil(n / s) - 1) * s)); zeichneBande(); return; }
    if (was === 'ziel-setzen') { zielSetzen(b, bandeZiel.tage ?? zielVon(bandeZiel.art).ziel); return; }
    if (was === 'ziel-weg') { zielSetzen(b, null); return; }
    if (was === 'teilen') { teileText({ title: B.name, text: `Komm in unsere Bande „${B.name}“ in Purrpose. Code: ${zeigeCode(B.code)}`, url: codeLink(B.code, location.href) }, meldung); return; }
    if (was === 'neu') { const alt = B.code; mitFrage(b, 'Neuer Code?', 'Der alte Code und alle geteilten Links gelten dann nicht mehr. Wer schon dabei ist, bleibt.', 'Erneuern', 'Wird erneuert …', 'bande_code_neu', {}, () => Z.bande && Z.bande.code !== alt, 'Der neue Code gilt ab jetzt', true); return; }
    if (was === 'person') { person(b.dataset.person); return; }
    const andere = B.mitglieder.filter((p) => p !== ich());
    mitFrage(b, 'Bande verlassen?', (!andere.length ? 'Du bist die letzte Person. Die Bande wird aufgelöst, ihre Challenges werden gelöscht.'
      : `Ihr seht eure Einträge dann gegenseitig nicht mehr. An einer laufenden Challenge nimmst du nicht weiter teil.${leitung() ? ` Die Leitung geht an ${name(andere[0])}.` : ''}`) + ' Deine Einträge bleiben.', 'Verlassen', 'Wird verlassen …', 'bande_verlassen', {}, () => Z.bande === null, 'Du hast die Bande verlassen');
  });
  function person(p) {
    blatt(name(p), `<p class="hinweis">Entfernst du ${esc(name(p))}, seht ihr eure Einträge gegenseitig nicht mehr. Der Code wird dabei erneuert.</p>
      <div class="knopfreihe"><button class="knopf" data-tu="leitung">Leitung abgeben</button><button class="knopf loeschen" data-tu="weg">Entfernen</button></div>`);
    $('#blatt-inhalt').onclick = (e) => {
      const b = e.target.closest('[data-tu]'); if (!b || nurMitNetz() || wartet(b)) return;
      if (b.dataset.tu === 'weg') mitFrage(b, `${name(p)} entfernen?`, 'Die Person sieht ab sofort nichts mehr von der Bande. Ihre Einträge bleiben bei ihr.', 'Entfernen', 'Wird entfernt …', 'bande_entfernen', { p_mitglied: p }, () => Z.bande && !Z.bande.mitglieder.includes(p), 'Entfernt, der Code ist neu', true);
      else mitFrage(b, 'Leitung abgeben?', `${name(p)} kann dann Mitglieder entfernen, den Code erneuern und die Bande umbenennen. Du kannst das nicht mehr.`, 'Abgeben', 'Wird abgegeben …', 'bande_leitung_abgeben', { p_mitglied: p }, () => Z.bande && Z.bande.leitung === p, `${name(p)} leitet jetzt die Bande`, true);
    };
  }
  function bandeFormular(alt) {
    const b = alt ? Z.bande : { name: '', zeichen: 'pfote' }; let zeichen = MOTIVE[b.zeichen] ? b.zeichen : 'pfote';
    blatt(alt ? 'Bande ändern' : 'Bande gründen', `<form id="bande-form" novalidate><label class="beschr" for="bande-name">Name</label><input class="eingabe" id="bande-name" maxlength="40" autocomplete="off" value="${esc(b.name)}">
      <p class="beschr" id="bande-motiv">Zeichen</p><div class="motive" role="group" aria-labelledby="bande-motiv">${Object.keys(MOTIVE).map((k) => `<button type="button" data-motiv="${k}" aria-label="${motivName(k)}" aria-pressed="${k === zeichen}">${motivSvg(k)}</button>`).join('')}</div>
      <p class="fehler" id="bande-fehler" role="alert"></p><div class="knopfreihe"><button class="knopf voll" type="submit">${alt ? 'Speichern' : 'Gründen'}</button></div></form>`);
    $('#blatt-inhalt').onclick = (e) => { const m = e.target.closest('[data-motiv]'); if (!m) return; zeichen = m.dataset.motiv; for (const x of $$('[data-motiv]')) x.setAttribute('aria-pressed', String(x === m)); };
    $('#bande-form').onsubmit = async (e) => {
      e.preventDefault(); if (nurMitNetz()) return; const n = $('#bande-name').value.trim(), F = $('#bande-fehler'); F.textContent = '';
      if (!n) { F.textContent = 'Bitte einen Namen eingeben.'; $('#bande-name').focus(); return; }
      const f = await bandeTu(e.target.querySelector('[type="submit"]'), alt ? 'Wird gespeichert …' : 'Wird gegründet …', alt ? 'bande_aendern' : 'bande_gruenden', { p_name: n, p_zeichen: zeichen }, () => Z.bande && Z.bande.name === n && Z.bande.zeichen === zeichen);
      if (f === undefined) return; if (f) F.textContent = f; else fertig(alt ? 'Gespeichert' : 'Bande gegründet. Teile jetzt den Link.', alt);
    };
  }
  function ausLink(code) {
    if (Z.bande === undefined) { meldung('Banden sind noch nicht eingerichtet.', 5000); return; }
    if (!code) { meldung('Der Link ist unvollständig. Lass ihn dir noch einmal schicken.', 5000); return; }
    beitreten(code, true);
  }
  /** Zwei Schritte: erst der Code, dann Name der Bande und was sie zu sehen bekommt. Beigetreten wird erst im zweiten */
  function beitreten(code, gleich) {
    blatt('Bande beitreten', `<form id="code-form" novalidate><label class="beschr" for="bande-eingabe">Code</label><input class="eingabe" id="bande-eingabe" maxlength="200" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE-FGHJK" value="${code ? esc(zeigeCode(code)) : ''}">
      <p class="fehler" id="bande-fehler" role="alert"></p><div class="knopfreihe"><button class="knopf voll" type="submit">Weiter</button></div><p class="hinweis" style="margin-top:16px">Bevor du beitrittst, siehst du, was die Bande von dir sieht.</p></form>`);
    const form = $('#code-form');
    form.onsubmit = async (e) => {
      e.preventDefault(); if (nurMitNetz()) return; const c = codeAus($('#bande-eingabe').value), F = $('#bande-fehler'); F.textContent = '';
      if (!c) { F.textContent = 'Der Code hat 10 Zeichen, zum Beispiel ABCDE-FGHJK.'; $('#bande-eingabe').focus(); return; }
      const r = await warteAuf(form.querySelector('[type="submit"]'), 'Wird geprüft …', () => sb.rpc('bande_ansehen', { p_code: c })); if (!r || !form.isConnected) return;
      const s = r.error ? bandeFehler(r.error) : r.data.status === 'ok' ? '' : STATUS[r.data.status] || STATUS.falsch; if (s) { F.textContent = s; return; }
      vorschau(c, r.data);
    };
    if (gleich) form.requestSubmit();
  }
  function vorschau(code, b) {
    const solo = Z.challenges && challengeStand().aktuell;
    blatt('Bande beitreten', `<div class="bande-karte"><span class="bande-zeichen">${motivSvg(b.zeichen)}</span><div><b>${esc(b.name)}</b><span>${leute(b.mitglieder)}</span></div></div>
      <h3>Das sieht die Bande von dir</h3><ul class="bande-sieht"><li>deinen Namen und deinen Boris</li><li>alle deine Einträge, auch die alten</li><li>was du zählst und deine Ziele</li><li>ob du bei Challenges mitmachst</li><li>Orte, die du für die Bande freigibst oder schon für alle freigegeben hast</li></ul>
      <h3>Das sieht sie nicht</h3><ul class="bande-sieht"><li>deine Preise und deine E-Mail-Adresse</li><li>deine privaten Orte und deine Reviews. Die bleiben bei den Leuten, mit denen du die Sortenliste teilst</li></ul>
      <p class="hinweis">Umgekehrt siehst du dasselbe von den anderen. Verlässt du die Bande, gilt das sofort nicht mehr.${solo ? ' Deine eigene Challenge ruht, solange du in der Bande bist.' : ''}</p>
      <p class="fehler" id="bande-fehler" role="alert"></p><div class="knopfreihe"><button class="knopf voll" id="bande-rein">Beitreten</button></div>`);
    $('#bande-rein').onclick = async (e) => {
      if (nurMitNetz()) return; const F = $('#bande-fehler'); F.textContent = '';
      const f = await bandeTu(e.currentTarget, 'Du trittst bei …', 'bande_beitreten', { p_code: code }, () => Z.bande && Z.bande.name === b.name); if (f === undefined) return;
      if (f) F.textContent = f; else fertig(`Du bist jetzt in „${b.name}“`);
    };
  }

  function zeichneIch() {
    const B = $('#app').clientWidth, h = szenenHoehe(), unten = $('#gw-liste').hidden ? 60 : 150;
    zeichneGewohnheiten(); $('#version').textContent = 'Version ' + VERSION;
    $('#ich-szene').style.minHeight = h + 'px';
    setz($('#ich-himmel'), W.dachboden(B, Math.max(h, $('#ich-szene').offsetHeight) + 40, { boden: unten + 60, fenster: h > 430 ? [B / 2, Math.round(Math.max(118, (h - unten - 170) / 2 + 26))] : null }));
    setz($('#ich-regal'), W.regal(Z.hases.length ? Z.hases.slice(0, 3).map((x) => x.thc / 35) : []));
    setz($('#ich-fernrohr'), W.fernrohr);
    meinKater(katerIch); $('#ich-kater').setAttribute('aria-label', `${window.Kater.beschreibe(katerHaltung(), aussehenVon(ich()), 'Boris', zaehltag() !== L.iso(L.heute()))} Zubehör wählen`);
    const feld = $('#profil-name'), E = entwuerfe(window, ich()); let alt = H.laeuft('name') ? null : E.lies('name');
    if (alt === name(ich())) { E.weg('name'); alt = null; }
    if (document.activeElement !== feld && !feld.dataset.getippt) feld.value = alt ?? name(ich());
    $('#name-entwurf').hidden = !alt;
    $('#profil-mail').textContent = Z.user.email || '';
    try { $('#opt-3d').checked = JSON.parse(localStorage.getItem('hasedb.karte.3d') ?? 'true'); } catch (e) { /* Standard */ }
  }
  $('#profil-name').addEventListener('input', (e) => { e.target.dataset.getippt = '1'; });   // angefangen: Nachladen überschreibt es nicht
  $('#name-verwerfen').addEventListener('click', () => { entwuerfe(window, ich()).weg('name'); delete $('#profil-name').dataset.getippt; zeichneIch(); });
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

  // ------------------------------------------------------------------ Mitteilungen (Push auf diesem Gerät): Erinnerung, Challenges und Anstupser
  function zeigeErinnerung(s) {
    $('#er-an').checked = s.an; $('#er-an').disabled = !s.bereit;
    $('#er-challenges').checked = s.challenges; $('#er-challenges').disabled = !(s.bereit && s.mitChallenges);
    $('#er-anstupser').checked = s.anstupser; $('#er-anstupser').disabled = !s.bereit; $('#er-anstupser').hidden = !s.mitAnstupser;
    $('#er-probe').hidden = !(s.an || s.challenges || s.anstupser); $('#er-probe').disabled = !s.bereit;
    const satz = s.satz || (s.bereit && !s.mitChallenges ? SATZ.challenges : '');
    $('#er-satz').textContent = satz; $('#er-satz').hidden = !satz;
  }
  const Erinnerung = erinnerung({ sb, schluessel: C.pushSchluessel || '', fenster: window, wechsel: zeigeErinnerung });
  zeigeErinnerung(Erinnerung.stand);
  for (const [id, art] of [['#er-an', 'an'], ['#er-challenges', 'challenges'], ['#er-anstupser', 'anstupser']]) $(id).addEventListener('change', (e) => { const wert = e.target.checked; $('#er-an').disabled = $('#er-challenges').disabled = $('#er-anstupser').disabled = true; Erinnerung.schalten(ich(), art, wert); });
  $('#er-probe').addEventListener('click', async (e) => { const t = await warteAuf(e.currentTarget, 'Wird geschickt …', () => Erinnerung.probe(ich())); if (t) meldung(t, 5000); zeigeErinnerung(Erinnerung.stand); });

  $('#opt-3d').addEventListener('change', (e) => { if (!window.Karte.gestartet()) try { localStorage.setItem('hasedb.karte.3d', JSON.stringify(e.target.checked)); } catch (err) { /* egal */ } });
  $('#knopf-daten').addEventListener('click', () => { if (!window.Karte.gestartet()) meldung('Öffne zuerst einmal die Karte'); });

  $('#gefuehl').hidden = !Gefuehl.kann; $('#opt-vibration').checked = Gefuehl.an;
  $('#opt-vibration').addEventListener('change', (e) => { Gefuehl.setze(e.target.checked); Gefuehl.tipp(12); });

  function fragNachName() {
    blatt('Wie heißt du?', `<form id="name-form">
      <p class="hinweis">So sehen dich die anderen.</p>
      <label class="beschr" for="name-neu">Name</label><input class="eingabe" id="name-neu" name="n" maxlength="40" value="${esc(name(ich()))}" autocomplete="off">
      <div class="knopfreihe"><button class="knopf voll" type="submit">Speichern</button></div></form>`);
    $('#name-form').onsubmit = (e) => { e.preventDefault(); if (nameSpeichern(e.target.n.value)) blattZu(); };
  }

  // ------------------------------------------------------------------ Rundgang, „Neu“ und Fragezeichen (Texte: neues.js und rundgang.js)
  const Fuehrung = new Buehne($('#rundgang'), { ruhig, gehe: (a) => { if (Z.ansicht !== a) zeigeAnsicht(a); }, boden: () => ($('#blatt').open ? innerHeight : $('#reiter').getBoundingClientRect().top), figur: () => window.Kater.erzeuge({ haltung: 'fit', zeug: zubehoerVon(ich()), aussehen: aussehenVon(ich()) }) });
  /** Was die Sätze wissen müssen: Bande, Fenster von heute, woher das Aussehen kommt, welche Zeichen im Vergleich stehen */
  const lage = () => ({ bande: Z.bande === undefined ? 'fehlt' : !Z.bande ? 'keine' : Z.bande.mitglieder.length > 1 ? 'da' : 'allein', woher: window.Kater.woher(aussehenVon(ich())),
    fenster: [...$('#fenster').children].map((b) => b.dataset.z), serie: !!$('#ansicht-vergleich .v-serie'), fehlt: !!$('#ansicht-vergleich .v-fehlt') });
  // vorhaben = was beim Öffnen noch zu zeigen ist: undefined = noch nicht entschieden, 'rundgang', Liste für „Neu“ oder null
  let vorhaben, momentT = 0, gemerktWar = null;
  const liesGesehen = () => { try { return gesehenAus(localStorage.getItem(GESEHEN(ich()))); } catch (e) { return null; } };
  /** true = steht wirklich auf dem Gerät. Ohne Merken lieber nichts zeigen als jedes Mal */
  const merkeGesehen = (v) => { try { const k = GESEHEN(ich()); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); return liesGesehen() === v; } catch (e) { return false; } };
  /** Ob ein Konto neu ist, zeigt erst der frische Stand vom Server. Ohne Netz oder nach einem Fehler bleibt es offen bis zum nächsten Laden, das klappt */
  function entscheide() {
    if (vorhaben === undefined) {
      if (!Z.geladen || Z.laedt || Z.ohne || Z.getrennt) return;
      const gesehen = liesGesehen(), eintraege = A.anzahl() > 0 || ALLE.some((a) => Object.keys(tageVon(ich(), a) || {}).length > 0);
      vorhaben = wasZeigen({ gesehen, version: +VERSION, eintraege });
      if (vorhaben === 'rundgang' ? !merkeGesehen(0) : !vorhaben && (gesehen ?? 0) < +VERSION) { vorhaben = null; merkeGesehen(+VERSION); }
    }
    if (vorhaben) ruhigerMoment();
  }
  /** Mitteilung, Einladung, Rückfragen und der Name kommen zuerst. Danach, auf Start und wenn niemand gerade tippt */
  function ruhigerMoment() {
    clearTimeout(momentT); if (!vorhaben || document.hidden || geht) return;
    if (Z.ansicht !== 'start') { wartetAuf.start = ruhigerMoment; return; }
    if (ziel || namenFragen || Date.now() - beruehrt < 600 || beschaeftigt() || !$('#meldung').hidden || $$('wa-drawer, wa-dialog').some((d) => d.open)) { momentT = setTimeout(ruhigerMoment, 400); return; }
    if (!jetztGesehen()) { vorhaben = null; return; }
    if (vorhaben === 'rundgang') ganzerRundgang(); else zeigeNeu(vorhaben);
  }
  /** Ab jetzt gesehen, auch wenn jemand abbricht oder die App schließt */
  const jetztGesehen = () => { const war = liesGesehen(); if (war !== +VERSION) gemerktWar = war; return merkeGesehen(+VERSION); };
  /** Kommt eine Mitteilung oder Einladung dazwischen, geht sie vor. Rundgang oder „Neu“ warten dann auf den nächsten ruhigen Moment */
  function machPlatz() {
    const neu = $('#blatt').open && $('#blatt-inhalt .neu-liste'); if (!Fuehrung.offen && !neu) return;
    const war = vorhaben; if (Fuehrung.offen) Fuehrung.ende('weg'); if (neu) { neuOffen = false; blattZu(); }
    if (war && merkeGesehen(gemerktWar)) { vorhaben = war; ruhigerMoment(); }
  }
  function ganzerRundgang() {
    jetztGesehen(); blattZu(); zeigeAnsicht('start'); roll('start', 0);
    Fuehrung.zeige(rundgang(lage()), { aus: 'Überspringen', fertig: (wie) => { if (wie !== 'weg') vorhaben = null; zeigeAnsicht('start'); roll('start', 0); $('#ansicht-start .hilfe').focus({ preventScroll: true }); if (wie === 'durch') meldung('Das Fragezeichen oben erklärt jeden Reiter', 4000); } });
  }
  let neuOffen = false; $('#blatt').addEventListener('wa-after-hide', (e) => { if (e.target.id === 'blatt' && neuOffen && !e.target.open) { neuOffen = false; vorhaben = null; } });
  function zeigeNeu(punkte) {
    blatt('Neu', `<ul class="neu-liste">${punkte.map((p, i) => `<li><span>${esc(p.text)}</span><button class="knopf" data-neu="${i}" aria-label="Zeigen: ${esc(p.text)}">Zeigen</button></li>`).join('')}</ul><div class="knopfreihe"><button class="knopf voll" data-neu="zu">Alles klar</button></div>`);
    neuOffen = true;
    $('#blatt-inhalt').onclick = (e) => {
      const b = e.target.closest('[data-neu]'); if (!b) return; const p = punkte[+b.dataset.neu]; if (p) neuOffen = false; blattZu(); if (!p) return;
      Fuehrung.zeige([{ ...p, text: p.dort, boris: undefined }], { aus: punkte.length > 1 ? 'Zur Liste' : '', letzter: 'Alles klar', fertig: (wie) => { if (wie === 'aus') zeigeNeu(punkte); else if (wie !== 'weg') vorhaben = null; } });
    };
  }
  for (const h of $$('.hilfe')) h.addEventListener('click', (e) => {
    Gefuehl.tipp(8); const a = Z.ansicht, s = $('#ansicht-' + a), y = a === 'start' ? reihenWeg : s.scrollTop;
    Fuehrung.zeige(hilfe[a](lage()).filter((x) => Fuehrung.stelle(x)), { aus: 'Schließen', ganz: true, taste: !e.detail, fertig: (wie) => { if (wie === 'weg') return; if (wie === 'ganz') { ganzerRundgang(); return; } roll(a, y); h.focus({ preventScroll: true }); } });
  });

  // ------------------------------------------------------------------ Anmeldung & Start
  // Anmeldung: Der Kater sitzt auf dem Dach und macht beim Passwort die Augen zu
  const katerLogin = window.Kater.erzeuge({ zeug: window.Kater.eigenesZubehoer() });
  $('#login-kater').append(katerLogin);
  const zeichneLogin = () => { if (!$('#login').hidden) { const b = innerWidth, k = $('#login .kopf').offsetHeight; setz($('#login-himmel'), W.himmel(b, k, [], { mond: [b / 2, k - 190, Math.min(108, k / 3)], unten: 40, frei: 20 })); } };
  new ResizeObserver(zeichneLogin).observe($('#login'));
  $('#login-pw').addEventListener('focus', () => window.Kater.haltung(katerLogin, 'augen-zu'));
  $('#login-pw').addEventListener('blur', () => window.Kater.haltung(katerLogin, 'fit'));
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#login-fehler').textContent = '';
    await warteAuf(e.target.querySelector('[type="submit"]'), 'Wird angemeldet …', anmelden);
  });
  async function anmelden() {
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#login-mail').value.trim(), password: $('#login-pw').value });
    if (error) { $('#login-fehler').textContent = !navigator.onLine || netzFehler(error) ? 'Zum Anmelden brauchst du Netz.' : 'Anmeldung fehlgeschlagen: ' + error.message; window.Kater.haltung(katerLogin, 'fragt'); setTimeout(() => window.Kater.haltung(katerLogin, 'fit'), 1600); return; }
    window.Kater.haltung(katerLogin, 'feiert'); window.Kater.hopp(katerLogin);
    await starten(data.user);
  }
  /** Laden fehlgeschlagen (meist offline) und kein gemerkter Stand: Der Kater schläft, ein Knopf versucht es erneut. */
  function keineVerbindung() { const n = A.anzahl(); Z.getrennt = true; $('#getrennt-t').textContent = n ? wartetText(n) : navigator.onLine ? 'Laden fehlgeschlagen' : 'Keine Verbindung'; zeigeAnsicht('start'); }
  async function erneut(b) { const ok = await warteAuf(b, 'Wird geladen …', laden); if (ok === undefined) return; if (ok) { zeichne(); klaere(); if (Z.ansicht === 'start') window.Kater.hopp($('#kater')); } else { zeichneHinweis(); meldung('Immer noch keine Verbindung.'); } }
  function ruheBlock() { const d = document.createElement('div'); d.className = 'ruhe'; d.append(window.Kater.erzeuge({ haltung: 'schlaf' })); d.insertAdjacentHTML('beforeend', '<p>Keine Verbindung</p><button class="knopf voll">Erneut versuchen</button>'); d.querySelector('button').onclick = (e) => erneut(e.currentTarget); return d; }
  $('#erneut').addEventListener('click', (e) => erneut(e.currentTarget));
  /** Wieder Netz, zurück in der App oder von Zeit zu Zeit: erst schicken, was wartet, und neu laden. */
  function nachholenVomNetz() { A.senden(); return nachladen(); }
  window.addEventListener('offline', () => { if (A && !Z.getrennt) { neuesBild = true; leise(); } });
  window.addEventListener('online', () => { if (A) nachholenVomNetz(); });
  window.addEventListener('storage', (e) => { if (A) A.andererTab(e.key); });
  // Mitteilung angetippt: sw.js schickt der offenen App eine Nachricht oder öffnet sie mit „#smoke“ (Challenge, steht jetzt im Vergleich), „#vergleich“ (Anstupser) oder „#tag=JJJJ-MM-TT“ (Erinnerung). „#bande=CODE“ ist der Link, mit dem eine Bande einlädt
  let ziel = '', bereit = false;   // erst nach dem Laden wechseln, bis dahin bleibt das Ziel gemerkt
  const istTag = (t) => typeof t === 'string' && /^\d{4}-\d\d-\d\d$/.test(t) && L.iso(L.ausIso(t)) === t;
  function zumZiel() {
    if (!ziel || !bereit) return;
    if (ziel === 'vergleich') { ziel = ''; blattZu(); if (Z.ansicht !== 'vergleich') zeigeAnsicht('vergleich'); else gruesse(); return; }   // Anstupser
    if (ziel === 'smoke') { ziel = ''; const c = challengeStand(); Z.art = (c.aktuell || c.letzte || { art: 'gras' }).art; frisch.delete('vergleich'); blattZu(); if (Z.ansicht === 'vergleich') zeichne(); stellen.delete('vergleich'); if (Z.ansicht !== 'vergleich') zeigeAnsicht('vergleich'); $('#challenge').scrollIntoView({ block: 'nearest' }); if (c.aktuell) customElements.whenDefined('wa-drawer').then(zeigeChallenge); return; }
    // Die Frage nach dem Tag braucht einen Stand und wartet, solange ein anderes Fenster zugeht oder jemand darin schreibt
    if (Z.getrennt || $$('wa-drawer[open], wa-dialog[open]').some((d) => d.id !== 'blatt' || d.querySelector('input, textarea') || d.shadowRoot?.querySelector('.hide'))) return;
    if (ziel.startsWith('bande=')) { if (Z.laedt || Z.ohne) return; const c = ziel.slice(6); ziel = ''; zeigeAnsicht('vergleich'); customElements.whenDefined('wa-drawer').then(() => ausLink(c)); return; }
    const k = ziel; ziel = ''; customElements.whenDefined('wa-drawer').then(() => zeigeErinnert(k));
  }
  document.addEventListener('wa-after-hide', () => setTimeout(zumZiel));
  function setzeZiel(d) { const z = ['smoke', 'vergleich'].includes(d.ansicht) ? d.ansicht : istTag(d.tag) ? d.tag : ''; if (z) { ziel = z; machPlatz(); zumZiel(); } }
  function ausAdresse() { const t = location.hash.match(/^#(smoke|vergleich|tag=(.+)|bande=(.+))$/); if (!t) return; history.replaceState(null, '', location.pathname + location.search); if (t[3]) { ziel = 'bande=' + codeAus(t[3]); machPlatz(); zumZiel(); } else setzeZiel({ ansicht: t[1], tag: t[2] }); }
  ausAdresse(); window.addEventListener('hashchange', ausAdresse);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data) setzeZiel(e.data); });
  async function starten(user) {
    Z.user = user;
    // Einträge eines anderen Kontos: nie anzeigen, nie unter diesem speichern. Nur die Anzahl nennen
    const fremd = fremdeEintraege(window, user.id);
    if (fremd) {
      window.Kater.ladeEnde(); await customElements.whenDefined('wa-dialog');
      if (!(await frage('Anderes Konto', `Auf diesem Gerät ${fremd === 1 ? 'wartet noch 1 Eintrag' : `warten noch ${fremd} Einträge`} eines anderen Kontos. Wenn du weitermachst, ${fremd === 1 ? 'geht er' : 'gehen sie'} verloren.`, 'Verwerfen und weiter', true))) { geht = true; await abmeldenHier(3000); location.reload(); return; }
      verwirfFremde(window, user.id);
    }
    vergissStaende(window, user.id); vergissEntwuerfe(window, user.id); neueAblage();
    // Der gemerkte Stand steht sofort da, der frische kommt leise nach. Ohne gemerkten bleibt der Ladebildschirm oder die Anmeldung stehen, bis etwas zu zeigen ist
    const auf = () => { $('#login').hidden = true; $('#app').hidden = false; }, gemerkt = A.gemerkt();
    if (gemerkt) { Z.laedt = navigator.onLine; Z.ohne = !Z.laedt; uebernimm(gemerkt.daten, gemerkt.zeit); auf(); zeigeAnsicht('start'); }
    const l = laden();
    if (!gemerkt) { const da = await l; auf(); if (da) zeigeAnsicht('start'); else keineVerbindung(); }
    bereit = true; zumZiel(); window.Kater.ladeEnde();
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
    $('#login').hidden = false; window.Kater.ladeEnde(); if (!error) Erinnerung.ohneKonto();
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hase = { Z, zeigeAnsicht, laden, zeichne, ablage: () => A };   // für die Tests
})();

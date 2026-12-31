/* HaseBau (früher Hasenbau, Hasezähler, HaseDB) – Web-App für Mac und iPhone, mehrere Personen in Gruppen.
 * Sorten je Gruppe (Lucas + patong teilen eine Liste) mit Reviews je Person, Statistik,
 * Smoke-Counter je Person mit Vergleich aller, Karte (Orte für alle oder für die eigene Gruppe).
 * Daten: Supabase (Tabellen hases, reviews, rauchtage, profile, orte, challenges, challenge_teilnahme). Logik ohne Oberfläche: logik.js */
import * as F from './welt/formen.js?v=28';
import { kopfbild } from './welt/szene.js?v=28';
import { Welt } from './welt/welt.js?v=28';
import { Seiten } from './seiten.js?v=28';
import { erinnerung, ZEITEN, SATZ } from './erinnerung.js?v=28';
import { bildAlsPng, teile, texte, BREITE, HOEHE } from './rueckblick.js?v=28';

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

  const sb = window.supabase.createClient(C.supabaseUrl.replace(/\/rest\/v1\/?$/, ''), C.supabaseKey);

  const Z = {
    user: null, profile: {}, gruppe: {}, hases: [], tage: {}, ansicht: 'start',
    sort: { k: 'name', um: false }, getrennt: false,
    filter: { name: '', thcMin: null, thcMax: null, terpene: [], bestrahlt: null, mitReview: null },
    monat: null, tag: null, vglTage: 30, vglSort: 'serie', vglMit: null,
  };

  let meldungT = 0;
  /** Kurze Meldung unten/oben – als Popover im Top-Layer, damit sie auch über offenen Dialogen steht. */
  function meldung(t, ms) {
    const el = $('#meldung'); el.textContent = t; el.hidden = false;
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
        responsive: true, maintainAspectRatio: false, ...(vorab && { animation: false }),
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: opts.labels || 15 } },
          y: { display: !opts.schlicht, beginAtZero: true, border: { display: false }, grid: { color: css('--rand') }, ticks: { precision: 0, maxTicksLimit: 4 } },
        },
        plugins: { tooltip: { filter: (c) => c.datasetIndex === 0, callbacks: { title: () => '', label: (c) => tips(c.dataIndex) } } },
      },
    }));
  }

  /** Rückfrage vor dem Löschen (Dialog statt confirm()). Liefert true bei „Löschen“. ja = anderer Knopftext für etwas, das nichts löscht. */
  function frage(titel, text, ja) {
    const d = $('#bestaetigen'), k = $('#bestaetigen-ja');
    k.textContent = ja || 'Löschen'; k.classList.toggle('loeschen', !ja); k.classList.toggle('voll', !!ja);
    d.label = titel; $('#bestaetigen-text').textContent = text || '';
    return new Promise((fertig) => {
      let antwort = false;
      const ja = () => { antwort = true; d.open = false; };
      const nein = () => { d.open = false; };
      $('#bestaetigen-ja').onclick = ja; $('#bestaetigen-nein').onclick = nein;
      d.addEventListener('wa-after-hide', function zu(e) { if (e.target !== d) return; d.removeEventListener('wa-after-hide', zu); fertig(antwort); });
      d.open = true;
    });
  }

  // Drawer: auf dem iPhone von unten, auf dem Mac von rechts
  const schmal = matchMedia('(max-width: 820px)');
  function drawerSeite() { for (const d of $$('wa-drawer')) d.placement = schmal.matches ? 'bottom' : 'end'; }
  drawerSeite(); schmal.addEventListener('change', drawerSeite);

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

  // ------------------------------------------------------------------ Laden
  async function laden() {
    const beginn = Date.now(), [h, r, t, p, zb, ch] = await Promise.all([
      sb.from('hases').select('id,name,thc,terpene,bestrahlt').order('id'),
      sb.from('reviews').select('hase_id,user_id,text,geaendert'),
      L.alleZeilen((von, bis) => sb.from('rauchtage').select('user_id,datum,anzahl', { count: 'exact' }).order('user_id').order('datum').range(von, bis)),
      sb.from('profile').select('user_id,name,gruppe'),
      sb.from('profile').select('user_id,snoop'),           // Snoop-Zubehör – Spalte gibt es erst mit umbau-snoop.sql
      // Die zwei neuesten genügen: höchstens eine geplante oder laufende und das letzte Ergebnis. Gibt es erst mit umbau-challenge.sql
      sb.from('challenges').select('id,ersteller,beginn,dauer,challenge_teilnahme(user_id)').order('erstellt', { ascending: false }).limit(2),
    ]);
    const fehler = h.error || r.error || t.error || p.error;
    if (fehler) {
      const umbau = /reviews|profile|user_id|gruppe|does not exist|schema cache/i.test(fehler.message);
      const netz = !navigator.onLine || /fetch|network|load failed|timeout/i.test(fehler.message);   // dann erklärt Snoop es selbst
      if (!netz) meldung(umbau ? 'Datenbank noch nicht umgebaut – bitte supabase/umbau-gruppen.sql ausführen.' : 'Laden fehlgeschlagen: ' + fehler.message, 8000);
      return false;
    }
    const rev = new Map();
    for (const x of r.data) { if (!rev.has(x.hase_id)) rev.set(x.hase_id, []); rev.get(x.hase_id).push(x); }
    Z.hases = h.data.map((x) => ({ ...x, reviews: (rev.get(x.id) || []).filter((y) => y.text && y.text.trim()) }));
    Z.tage = {};
    for (const x of t.data) { (Z.tage[x.user_id] = Z.tage[x.user_id] || {})[x.datum] = x.anzahl; }
    if (Object.keys(wunsch).length) Z.tage[ich()] = Object.assign(Z.tage[ich()] || {}, wunsch);   // was gerade gespeichert wird, gilt schon
    Z.profile = {}; Z.gruppe = {}; Z.getrennt = false;
    for (const x of p.data) { Z.profile[x.user_id] = x.name; Z.gruppe[x.user_id] = x.gruppe; }
    Z.snoopSpalte = !zb.error;
    Z.zubehoer = {};
    if (!zb.error) for (const x of zb.data) Z.zubehoer[x.user_id] = x.snoop || '';
    if (Z.snoopSpalte && Z.zubehoer[ich()] !== undefined) window.Snoop.merkeZubehoer(Z.zubehoer[ich()]);
    Z.challenges = ch.error ? null : ch.data; Z.geladen = beginn;
    Z.challengeFehlt = !!ch.error && /^(42P01|42501|PGRST200|PGRST205)$/.test(ch.error.code || '');
    return true;
  }
  async function neuZeichnen() { if (await laden()) zeichne(); }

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
    if (wisch.aktiv) { const r = wisch.r; wisch.weg(); if (r !== nummer(Z.ansicht)) Z.ansicht = REITER[r]; aufraeumen(); }   // Tipp mitten im Einrasten
    const alt = $('#ansicht-' + Z.ansicht), neu = $('#ansicht-' + a), wechsel = alt !== neu;
    setzeAnsicht(a);
    neu.hidden = false; neu.scrollTop = 0; rollt();
    zeichneAnsicht(a);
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
  $$('#reiter button').forEach((b) => b.addEventListener('click', () => zeigeAnsicht(b.dataset.ansicht)));
  function setzeAnsicht(a) {
    Z.ansicht = a; fahne(-1); document.body.dataset.ansicht = a; markiere(nummer(a));
    $$('#reiter button').forEach((b, i) => { if (i === nummer(a)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  /** Markierung der Tab-Leiste: lage = Nummer des Reiters, beim Wischen auch dazwischen. */
  function markiere(lage) {
    $('#marke').style.transform = `translateX(${(Math.max(0, Math.min(REITER.length - 1, lage)) * 100).toFixed(2)}%)`;
    $$('#reiter button').forEach((b, i) => b.classList.toggle('aktiv', i === Math.round(lage)));
  }
  const nurDiese = (s) => $$('.ansicht').forEach((x) => { x.hidden = x !== s; });
  function karteAuf() {
    if (!window.Karte.gestartet()) window.Karte.start({ sb, user: Z.user, name, gruppeVon, meldung, frage });
    window.Karte.zeigen();
  }
  /** Gescrollter Inhalt läuft unter Uhrzeit (iPhone) und Navigation (Mac) weich aus. */
  const rollt = () => document.body.classList.toggle('gerollt', $('#ansicht-' + Z.ansicht).scrollTop > 60);
  $$('.werk').forEach((s) => s.addEventListener('scroll', () => { if (!wisch.aktiv) rollt(); }, { passive: true }));

  /** Neue Daten: die offene Ansicht zeichnen, die übrigen gelten als veraltet. Während eines Wischs erst danach. */
  function zeichne() { if (wisch.aktiv) { nachholen = true; return; } frisch.clear(); zeichneAnsicht(Z.ansicht); }
  /** still = im Voraus für den Wisch: ohne Feier, ohne Einblenden der Diagramme. */
  function zeichneAnsicht(a, still) {
    vorab = !!still; frisch.set(a, stand());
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
  const frisch = new Map(), stand = () => `${L.iso(L.heute())} ${$('#app').clientWidth}x${$('#app').clientHeight}`;
  let vorab = false, nachholen = false, vorT = 0;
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
      s.hidden = false; s.scrollTop = 0;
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
      aufraeumen();
      if (alt !== neu) { setzeAnsicht(REITER[r]); if (neu.hidden) { neu.hidden = false; neu.scrollTop = 0; } } else markiere(r);
      nurDiese(neu);
      kante.style.transition = 'none'; rollt(); void kante.offsetWidth; kante.style.transition = '';   // nicht über der neuen Seite ausblenden
      if (frisch.get(Z.ansicht) !== stand()) zeichneAnsicht(Z.ansicht); else { bereiteVor(); feiereChallenge(); }
      if (alt === neu) return;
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
  const tagText = (t) => `${WT[t.datum.getDay()].slice(0, 2)}, ${t.datum.getDate()}. ${MONATE[t.datum.getMonth()]} · ${t.anzahl === null ? 'kein Eintrag' : t.anzahl === 0 ? 'rauchfrei' : t.anzahl + '×'}`;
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
    const r = L.rauch(Z.tage[ich()] || {}, L.heute()), h = r.heute, offline = !navigator.onLine || Z.getrennt;
    // Zahlen zuerst, die Welt danach
    $('#kapsel').hidden = Z.getrennt; $('#getrennt').hidden = !Z.getrennt;
    $('#serie').textContent = r.serie; $('#serie-t').textContent = `${r.serie === 1 ? 'Tag' : 'Tage'} rauchfrei`;
    zaehlerSetzen($('#start-heute'), h); $('[data-smoke="minus"]').disabled = !(h > 0);
    schnitt = schnittTage(r);
    const kapsel = Z.getrennt ? $('#getrennt') : $('#kapsel');
    const neu = welt.zeige(schnitt, { oben: Math.max(0, kapsel.offsetTop - 6), titel: (i) => tagText(schnitt[i]), tageAktiv: !Z.getrennt, zuhause: offline, zeug: zubehoerVon(ich()), sorten: Z.hases.length, haltung: offline ? 'schlaf' : feierHeute() && h === 0 ? 'feiert' : '' });
    if (neu && offenerTag >= 0) { const i = offenerTag; offenerTag = -1; fahne(i); }
    const s = $('#start-frei'); s.hidden = !welt.kopf;
    if (welt.kopf) { const b = s.offsetWidth, x = Math.min(welt.el.clientWidth - b - 14, welt.kopf.x - b / 2); s.style.left = x + 'px'; s.style.top = welt.kopf.y - 50 + 'px'; s.style.setProperty('--spitze', welt.kopf.x - x - b / 2 + 'px'); }
    if (vorab) return;
    if (feierJetzt) { const f = feierJetzt; feierJetzt = null; freude = false; meldung(feierText(f), 4000); window.Snoop.feiern($('#welt'), $('#buehne')); }
    if (freude) { freude = false; window.Snoop.hopp($('#welt')); }
  }
  /** Zahl im Zähler: „–“ heißt offen, 0 heißt rauchfrei. */
  function zaehlerSetzen(o, n) { const t = n === undefined ? '–' : String(n); if (o.textContent !== t) o.innerHTML = `<i>${t}</i>`; o.setAttribute('aria-label', n === undefined ? 'noch offen' : n === 0 ? 'rauchfrei' : n + '×'); }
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
    if (sm) { const k = L.iso(L.heute()), jetzt = (Z.tage[ich()] || {})[k] || 0; freude = true; speichereTag(k, sm.dataset.smoke === 'plus' ? jetzt + 1 : Math.max(0, jetzt - 1)); }
  });
  $('#start-frei').addEventListener('click', () => { freude = true; speichereTag(L.iso(L.heute()), 0); });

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
    zeichneSorten();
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
  function blatt(titel, html) { const d = $('#blatt'); d.label = titel; $('#blatt-inhalt').innerHTML = html; d.open = true; }
  function blattZu() { $('#blatt').open = false; }
  $('#blatt').addEventListener('wa-after-hide', (e) => { if (e.target.id === 'blatt') $('#blatt-inhalt').innerHTML = ''; });

  function details(h) {
    if (!h) return;
    const reviews = gruppe().map((p) => {
      const r = h.reviews.find((x) => x.user_id === p), meins = p === ich();
      return `<div class="review${meins ? ' ich' : ''}" data-person="${p}">
        <div class="review-wer"><span>${esc(name(p))}</span>${meins ? `<button class="verlinkt" data-aktion="review">${r ? 'Bearbeiten' : 'Schreiben'}</button>` : ''}</div>
        <div class="review-text${r ? '' : ' leer'}">${r ? esc(r.text) : 'Noch kein Review.'}</div></div>`;
    }).join('');
    blatt(h.name, `<div class="detail-kopf">${glas(h)}<div class="detail-werte"><div><span>THC</span><b>${zahl(h.thc, 2)} %</b></div><div><span>Bestrahlt</span><b>${h.bestrahlt ? 'Ja' : 'Nein'}</b></div></div></div>
      <label class="beschr">Terpene</label>
      <div class="detail-terp">${L.terpenListe(h.terpene).map((t) => `<span class="etikett">${esc(t)}</span>`).join('') || '<span class="leise">–</span>'}</div>
      <label class="beschr">Reviews</label>${reviews}
      <div class="knopfreihe"><button class="knopf" data-aktion="bearbeiten">Bearbeiten</button><button class="knopf gefahr" data-aktion="loeschen">Löschen</button></div>`);
    const inhalt = $('#blatt-inhalt');
    inhalt.onclick = async (e) => {
      const a = e.target.closest('[data-aktion]'); if (!a) return;
      const art = a.dataset.aktion;
      if (art === 'bearbeiten') formular(h);
      if (art === 'loeschen') {
        if (!(await frage(`„${h.name}“ löschen?`, 'Auch alle Reviews dazu werden gelöscht. Das lässt sich nicht rückgängig machen.'))) return;
        const { error } = await sb.from('hases').delete().eq('id', h.id);
        if (error) { meldung('Löschen fehlgeschlagen: ' + error.message, 5000); return; }
        blattZu(); meldung('Gelöscht'); neuZeichnen();
      }
      if (art === 'review') {
        const box = inhalt.querySelector(`.review[data-person="${ich()}"]`), alt = (h.reviews.find((x) => x.user_id === ich()) || {}).text || '';
        box.querySelector('.review-text').outerHTML = `<textarea class="eingabe" rows="5" placeholder="Geschmack, Wirkung, Preis-Leistung …">${esc(alt)}</textarea>
          <div class="knopfreihe"><button class="knopf voll" data-aktion="review-speichern">Review speichern</button></div>`;
        a.hidden = true; box.querySelector('textarea').focus();
      }
      if (art === 'review-speichern') {
        const text = inhalt.querySelector('.review.ich textarea').value.trim();
        const q = text ? sb.from('reviews').upsert({ hase_id: h.id, user_id: ich(), text, geaendert: new Date().toISOString() }, { onConflict: 'hase_id,user_id' })
          : sb.from('reviews').delete().eq('hase_id', h.id).eq('user_id', ich());
        const { error } = await q;
        if (error) { meldung('Review nicht gespeichert: ' + error.message, 5000); return; }
        await laden(); zeichne(); details(Z.hases.find((x) => x.id === h.id));
      }
    };
  }

  function formular(h) {
    const neu = !h, meinReview = '';
    blatt(neu ? 'Neuer Eintrag' : 'Eintrag bearbeiten', `<form id="hase-form">
      <label class="beschr">Name</label><input class="eingabe" name="name" placeholder="z. B. Lava Cake" value="${neu ? '' : esc(h.name)}" autocomplete="off">
      <div class="zwei-felder"><div><label class="beschr">THC (%)</label><input class="eingabe" name="thc" inputmode="decimal" placeholder="z. B. 24,5" value="${neu ? '' : zahl(h.thc, 2).replace(/,?0+$/, '')}"></div>
      <div><wa-radio-group id="form-bestrahlt" label="Bestrahlt" orientation="horizontal" value="${!neu && h.bestrahlt ? 'ja' : 'nein'}"><wa-radio appearance="button" value="nein">Nein</wa-radio><wa-radio appearance="button" value="ja">Ja</wa-radio></wa-radio-group></div></div>
      <label class="beschr">Terpene</label><input class="eingabe" name="terpene" placeholder="durch Komma getrennt, z. B. Myrcen, Limonen" value="${neu ? '' : esc(h.terpene)}" autocomplete="off">
      ${neu ? `<label class="beschr">Dein Review (optional)</label><textarea class="eingabe" name="review" rows="3" placeholder="Wie war's?">${meinReview}</textarea>` : ''}
      <p class="fehler" id="form-fehler"></p>
      <div class="knopfreihe"><button class="knopf voll" type="submit">${neu ? 'Hinzufügen' : 'Speichern'}</button>${neu ? '' : '<button class="knopf" type="button" id="form-abbrechen">Abbrechen</button>'}</div></form>`);
    const form = $('#hase-form');
    if (!neu) $('#form-abbrechen').onclick = () => details(h);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const nameT = form.name.value.trim(), thcT = form.thc.value.trim().replace(',', '.'), terp = form.terpene.value.trim();
      if (!nameT || !thcT || !terp) { $('#form-fehler').textContent = 'Bitte fülle Name, THC und Terpene aus.'; return; }
      const thc = Number(thcT);
      if (!Number.isFinite(thc) || thc < 0 || thc > 100) { $('#form-fehler').textContent = 'Bitte gib einen THC-Wert zwischen 0 und 100 ein.'; form.thc.focus(); return; }
      const zeileH = { name: nameT, thc, terpene: terp, bestrahlt: $('#form-bestrahlt').value === 'ja' };
      if (neu) {
        const { data, error } = await sb.from('hases').insert(zeileH).select('id').single();
        if (error) { $('#form-fehler').textContent = 'Die Datenbank meldet: ' + error.message; return; }
        const rv = form.review.value.trim();
        if (rv) await sb.from('reviews').insert({ hase_id: data.id, user_id: ich(), text: rv });
        blattZu(); meldung('„' + nameT + '“ hinzugefügt'); neuZeichnen();
      } else {
        const { error } = await sb.from('hases').update(zeileH).eq('id', h.id);
        if (error) { $('#form-fehler').textContent = 'Die Datenbank meldet: ' + error.message; return; }
        await laden(); zeichne(); details(Z.hases.find((x) => x.id === h.id));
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
  // Die Zahl springt sofort um, gespeichert wird dahinter der Reihe nach. Klappt es nicht, gilt wieder der letzte gesicherte Stand.
  const wunsch = {}, sicher = {};
  let kette = Promise.resolve();
  const lokalSetzen = (k, n) => { const t = Z.tage[ich()] = Z.tage[ich()] || {}; if (n === null) delete t[k]; else t[k] = n; };
  /** n = Anzahl, null = Eintrag entfernen */
  function speichereTag(k, n) {
    const t = Z.tage[ich()] || {}, r = L.rauch(t, L.heute()), vorher = { serie: r.serie, rekord: r.rekord };
    if (!(k in sicher)) sicher[k] = k in t ? t[k] : null;
    lokalSetzen(k, n); if (n === null) delete wunsch[k]; else wunsch[k] = n;
    zeichne();
    kette = kette.then(async () => {
      if (!(k in sicher)) return;                                           // schon vom vorigen Schritt mitgesichert
      const jetzt = (Z.tage[ich()] || {})[k] ?? null; let error = null;
      if (jetzt !== sicher[k]) ({ error } = await (jetzt === null ? sb.from('rauchtage').delete().eq('user_id', ich()).eq('datum', k) : sb.from('rauchtage').upsert({ user_id: ich(), datum: k, anzahl: jetzt }, { onConflict: 'user_id,datum' })));
      if (error) { lokalSetzen(k, sicher[k]); delete sicher[k]; delete wunsch[k]; zeichne(); meldung(navigator.onLine ? 'Nicht gespeichert: ' + error.message : 'Keine Verbindung – nicht gespeichert.', 5000); return; }
      sicher[k] = jetzt;
      if (((Z.tage[ich()] || {})[k] ?? null) === jetzt) { delete sicher[k]; delete wunsch[k]; }   // inzwischen nicht weiter geändert
      if (jetzt === 0) { pruefeFeier(vorher); if (feierJetzt && Z.ansicht === 'start') zeichne(); }
    }).catch((e) => { meldung('Nicht gespeichert: ' + e.message, 5000); });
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
    if (Z.ansicht !== 'start') { feierJetzt = null; meldung(feierText(f), 4000); }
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
    const heute = L.heute(), hIso = L.iso(heute), tage = Z.tage[ich()] || {}, r = L.rauch(tage, heute);
    if (!Z.monat) Z.monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
    if (!Z.tag) Z.tag = hIso;
    const m = r.monat(heute.getFullYear(), heute.getMonth());
    bild('#smoke-bild', 'smoke', { zeug: zubehoerVon(ich()), haltung: r.heute === undefined ? 'offen' : r.heute ? 'geraucht' : feierHeute() ? 'feiert' : 'frei' });
    $('#smoke-kennzahlen').innerHTML =
      kz('Serie', `${r.serie} ${r.serie === 1 ? 'Tag' : 'Tage'}`, true) +
      kz('Rekord', `${r.rekord} ${r.rekord === 1 ? 'Tag' : 'Tage'}`) +
      kz(`frei im ${MONATE[heute.getMonth()]}`, `${m.rauchfrei} ${m.rauchfrei === 1 ? 'Tag' : 'Tage'}`) +
      kz('je Rauchtag', r.schnittProRauchtag ? zahl(r.schnittProRauchtag) + '×' : '–');
    // Kalender
    const j = Z.monat.getFullYear(), mo = Z.monat.getMonth();
    $('#kal-titel').textContent = `${MONATE[mo]} ${j}`;
    $('#kal-vor').disabled = new Date(j, mo + 1, 1) > heute;
    const versatz = (new Date(j, mo, 1).getDay() + 6) % 7, tageImMonat = new Date(j, mo + 1, 0).getDate();
    let k = WT_KURZ.map((w) => `<span>${w}</span>`).join('');
    for (let d = 1; d <= tageImMonat; d++) {
      const dat = new Date(j, mo, d), iso = L.iso(dat), a = tage[iso], zuk = dat > heute;
      k += `<button class="${a === undefined ? '' : a === 0 ? 'frei' : 'rauch'}${iso === hIso ? ' heute' : ''}" ${d === 1 ? `style="grid-column:${versatz + 1}"` : ''} data-tag="${iso}" aria-pressed="${iso === Z.tag}" aria-label="${tagText({ datum: dat, anzahl: a ?? null })}" ${zuk ? 'disabled' : ''}>${d}${a > 0 ? `<em>${a}</em>` : ''}</button>`;
    }
    $('#kal-rueckblick').hidden = L.rueckblick(tage, j, mo, heute).leer;
    const kal = $('#kalender'), fokus = kal.contains(document.activeElement) ? document.activeElement.dataset.tag : ''; kal.innerHTML = k;
    if (fokus) kal.querySelector(`[data-tag="${fokus}"]`)?.focus({ preventScroll: true });
    // Editor: der gewählte Tag, sonst heute
    const a = tage[Z.tag], istHeute = Z.tag === hIso, ed = $('#tag-editor');
    if (!ed.firstChild) ed.innerHTML = `<div class="tag-zeile"><span></span><button class="textlink" data-ed="weg">Entfernen</button></div>
      <div class="heute"><div class="zaehler" role="group" aria-label="Anzahl"><button data-ed="minus" aria-label="Eins weniger">−1</button><output></output><button data-ed="plus" aria-label="Einmal geraucht">+1</button></div><button class="knopf voll" data-ed="frei"></button></div>`;
    ed.querySelector('.tag-zeile span').textContent = istHeute ? 'Heute' : langesDatum(L.ausIso(Z.tag)).replace(/ \d{4}$/, '');
    ed.querySelector('[data-ed="weg"]').hidden = a === undefined; ed.querySelector('[data-ed="minus"]').disabled = !(a > 0);
    zaehlerSetzen(ed.querySelector('output'), a);
    const frei = ed.querySelector('[data-ed="frei"]'); frei.hidden = a === 0; frei.textContent = istHeute ? 'Heute rauchfrei' : 'Rauchfrei';
    // Diagramme
    const t30 = r.letzteTage(30), tag = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#smoke-30'), t30.map(tag), [{ daten: t30.map((t) => (t.anzahl > 0 ? t.anzahl : 0)) }],
      (i) => { const t = t30[i]; return `${WT[t.datum.getDay()].slice(0, 2)} ${tag(t)}: ${t.anzahl === null ? 'nicht eingetragen' : t.anzahl === 0 ? 'rauchfrei' : t.anzahl + '× geraucht'}`; }, { labels: 6 });
    const pw = r.proWochentag();
    saeulen($('#smoke-woche'), WT_KURZ, [{ daten: pw }], (i) => `${WT[(i + 1) % 7]}: ${pw[i]}× geraucht`);
    zeichneChallenge();
    zeichneVergleich();
  }
  $('#kalender').addEventListener('click', (e) => { const b = e.target.closest('[data-tag]'); if (!b || b.disabled) return; Z.tag = b.dataset.tag; zeichneSmoke(); });
  $('#tag-editor').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ed]'); if (!b || b.disabled) return;
    const a = (Z.tage[ich()] || {})[Z.tag];
    speichereTag(Z.tag, { plus: (a || 0) + 1, minus: Math.max(0, (a || 0) - 1), frei: 0, weg: null }[b.dataset.ed]);
  });

  // ------------------------------------------------------------------ Challenge (Rechnung: logik.js, Rechte: supabase/umbau-challenge.sql)
  const undListe = (n) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]);
  const tageWort = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
  /** Mit Stand versehen: aktuell = geplant, laufend oder in Auswertung, letzte = jüngstes Ergebnis. */
  function challengeStand() {
    const alle = (Z.challenges || []).map((c) => ({ ...c, stand: L.challenge(c, c.challenge_teilnahme.map((t) => ({ id: t.user_id, name: name(t.user_id), tage: Z.tage[t.user_id] || {} })), new Date()) }));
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
    const el = $('#challenge');
    if (!Z.challenges) { el.innerHTML = `<h2>Challenge</h2><p class="hinweis">${Z.challengeFehlt ? 'Noch nicht eingerichtet. Dafür fehlt supabase/umbau-challenge.sql.' : 'Gerade nicht geladen.'}</p>`; return; }
    const { aktuell, letzte } = challengeStand();
    el.innerHTML = (aktuell ? chAktuell(aktuell) : '') + (letzte && (!aktuell || aktuell.stand.phase === 'geplant') ? chErgebnis(letzte, !!aktuell) : '')
      + (aktuell ? '' : `${letzte ? '' : '<h2>Challenge</h2><p class="hinweis">Wer schafft die meisten rauchfreien Tage? Alle können mitmachen.</p>'}<div class="knopfreihe"><button class="knopf" data-ch="neu">Challenge starten</button></div>`);
  }
  function chAktuell(c) {
    const s = c.stand, ichR = s.reihe.find((r) => r.id === ich()), geplant = s.phase === 'geplant', auswertung = s.phase === 'auswertung';
    const kopf = geplant ? tageWort(s.dauer) : auswertung ? 'Auswertung ab 12:00' : `Tag ${s.tagNr} von ${s.dauer}`;
    let stand = '';
    if (geplant) stand = chStand('offen', `Startet ${wann(c.beginn, s.heute)}`, s.reihe.length ? `Dabei: ${undListe(s.reihe.map((r) => name(r.id)))}` : 'Noch macht niemand mit.');
    else if (ichR) stand = chStand(ichR.heuteOffen ? 'offen' : 'frei', `Platz ${ichR.platz}${s.reihe.filter((r) => r.platz === ichR.platz).length > 1 ? ', geteilt' : ''}`,
      `${ichR.frei} von ${s.tagNr} ${s.tagNr === 1 ? 'Tag' : 'Tagen'} rauchfrei${ichR.fehlt ? `, ${ichR.fehlt === 1 ? '1 Eintrag fehlt' : ichR.fehlt + ' Einträge fehlen'} noch` : ichR.heuteOffen ? ', heute ist noch offen' : ''}`);
    else if (!s.reihe.length) stand = chStand('offen', '', 'Gerade macht niemand mit.');
    const knopf = [!ichR && s.mitmachen && '<button class="knopf" data-ch="mit">Mitmachen</button>', ichR && '<button class="knopf" data-ch="raus">Verlassen</button>',
      c.ersteller === ich() && '<button class="knopf gefahr" data-ch="weg">Löschen</button>'].filter(Boolean).join('');
    return `<div class="box-kopf"><h2>Challenge</h2><span class="leise">${kopf}</span></div>${stand}${geplant ? '' : chTabelle(s)}
      ${!ichR && s.mitmachen && !geplant ? '<p class="hinweis">Mitmachen geht nur noch heute.</p>' : ''}${auswertung ? '<p class="hinweis">Fehlende Tage lassen sich noch bis 12:00 nachtragen.</p>' : ''}
      ${!geplant && s.reihe.length > 1 ? '<p class="hinweis">Bei Gleichstand zählen weniger fehlende Einträge, dann weniger geraucht.</p>' : ''}
      ${knopf ? `<div class="knopfreihe">${knopf}</div>` : ''}`;
  }
  function chErgebnis(c, darunter) {
    const s = c.stand, von = L.ausIso(c.beginn), bis = L.ausIso(s.ende), t = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
    return `<div class="box-kopf${darunter ? ' ch-letzte' : ''}"><h2>${darunter ? 'Letzte Challenge' : 'Challenge'}</h2><span class="leise">${c.dauer === 1 ? t(von) : `${t(von)} bis ${t(bis)}`}</span></div>
      ${chStand(s.gewinner.some((r) => r.id === ich()) ? 'feiert' : 'frei', siegText(s), s.gewinner.length ? `${s.gewinner[0].frei} von ${s.dauer} ${s.dauer === 1 ? 'Tag' : 'Tagen'} rauchfrei` : 'Die Challenge ist vorbei.')}${chTabelle(s)}`;
  }
  /** Ergebnis einmal je Gerät feiern, nur wer mitgemacht hat und erst mit Einträgen, die nach der Auswertung geladen sind. */
  function feiereChallenge() {
    if (Z.ansicht !== 'smoke' || Z.getrennt || !Z.challenges) return;
    const c = challengeStand().letzte, key = 'hasezaehler.challenge.' + ich();
    if (!c || !c.stand.reihe.some((r) => r.id === ich()) || L.challenge(c, [], new Date(Z.geladen)).phase !== 'beendet') return;
    try { if (localStorage.getItem(key) === c.id) return; localStorage.setItem(key, c.id); } catch (e) { return; }   // ohne Merken lieber keine als jedes Mal
    meldung(siegText(c.stand), 4000); window.Snoop.feiern($('#smoke-bild'), $('#ansicht-smoke'));
    window.Snoop.hopp($('#challenge .snoop-figur'));
  }
  // Bleibt die App offen, gelten Tageswechsel und 12:00 trotzdem (Berliner Zeit)
  const chZeit = () => { const b = L.berlin(); return b.tag + (b.stunde < 12); };
  let chZuletzt = chZeit();
  setInterval(() => { const z = chZeit(); if (z === chZuletzt || document.hidden || !Z.user) return; chZuletzt = z; neuZeichnen(); }, 20000);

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
      const w = $('#ch-dauer').value, k = e.target.querySelector('[type="submit"]'), fehler = $('#ch-fehler'); fehler.textContent = ''; k.disabled = true;
      const { error } = await sb.rpc('challenge_starten', { p_beginn: $('#ch-beginn').value, p_dauer: +(w === 'eigene' ? eigene.value : w) });
      k.disabled = false;
      if (error && error.code !== '23P01') { fehler.textContent = chFehler(error); return; }
      blattZu(); await neuZeichnen();
      meldung(error ? 'Jemand war schneller: Es gibt schon eine Challenge. Hier siehst du sie.' : 'Challenge angelegt', error ? 6000 : undefined);
    };
  }
  const chFehler = (f) => (!navigator.onLine || /fetch|network|load failed|timeout/i.test(f.message) ? 'Keine Verbindung. Versuch es gleich noch einmal.'
    : f.code === '22023' ? f.message : f.code === '23503' ? 'Diese Challenge gibt es nicht mehr.' : 'Das hat nicht geklappt: ' + f.message);
  $('#challenge').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ch]'); if (!b || b.disabled) return;
    if (b.dataset.ch === 'neu') { challengeFormular(); return; }
    const c = challengeStand().aktuell; if (!c) { zeichne(); return; }
    const nurJetzt = !c.stand.mitmachen;
    if (b.dataset.ch === 'raus' && !(await frage('Challenge verlassen?', nurJetzt ? 'Du kannst danach nicht wieder einsteigen.' : 'Bis zum Ende des Starttags kannst du wieder einsteigen.', 'Verlassen'))) return;
    if (b.dataset.ch === 'weg' && !(await frage('Challenge löschen?', 'Sie verschwindet für alle, die mitmachen. Das lässt sich nicht rückgängig machen.'))) return;
    b.disabled = true;
    const T = sb.from('challenge_teilnahme');
    const { data, error } = await (b.dataset.ch === 'mit' ? T.insert({ challenge_id: c.id, user_id: ich() })
      : b.dataset.ch === 'raus' ? T.delete().eq('challenge_id', c.id).eq('user_id', ich()).select('user_id') : sb.from('challenges').delete().eq('id', c.id).select('id'));
    b.disabled = false;
    // Verboten heißt beim Löschen: keine Zeile getroffen, kein Fehler
    const text = error ? (error.code === '23505' ? 'Du bist schon dabei' : error.code === '42501' ? 'Mitmachen geht nur bis zum Ende des Starttags.' : chFehler(error))
      : b.dataset.ch === 'mit' ? 'Du bist dabei' : !data.length ? 'Das geht nicht mehr, der Stand hat sich geändert.' : b.dataset.ch === 'raus' ? 'Challenge verlassen' : 'Challenge gelöscht';
    await neuZeichnen(); meldung(text, error || (data && !data.length) ? 5000 : undefined);
  });

  const renner = new Map();   // Person → Snoop in der Serie (bleibt erhalten, damit er weiterläuft statt neu zu starten)
  function zeichneVergleich() {
    const ps = personen(), el = $('#vergleich');
    if (ps.length < 2) {
      el.hidden = true; return;
    }
    el.hidden = false;
    const n = Z.vglTage;
    const v = L.vergleich(ps.map((p) => ({ id: p, name: name(p), tage: Z.tage[p] || {} })), n, L.heute());
    // Rangliste: Personen als Zeilen – funktioniert für beliebig viele Personen und jede Displaybreite
    const SP = [
      { k: 'serie', t: 'Serie', w: v.serien, hoch: true, f: (x) => x },
      { k: 'frei', t: 'Rauch&shy;frei', w: v.rauchfrei, hoch: true, f: (x) => x },
      { k: 'geraucht', t: 'Ge&shy;raucht', w: v.summen, hoch: false, f: (x) => x + '×' },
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
      <table class="vgl-tabelle rangliste"><thead><tr><th></th>${SP.map((s) => `<th><button data-vs="${s.k}" class="${s === sp ? 'aktiv' : ''}">${s.t}</button></th>`).join('')}</tr></thead><tbody>
      ${reihe.map((i, platz) => `<tr class="${ps[i] === ich() ? 'ich' : ''}"><td><span class="platz">${platz + 1}</span>${esc(name(ps[i]))}<small>${v.eingetragen[i]} / ${n} eingetragen</small></td>${SP.map((s, k) => `<td class="${bester[k][i] ? 'besser' : ''}">${s.f(s.w[i])}</td>`).join('')}</tr>`).join('')}
      </tbody></table>
      <div class="vgl-mit"><span class="beschr-inline">Du und</span><div class="chips" id="vgl-mit">${andere.map((p) => `<button data-p="${esc(p)}" class="${p === Z.vglMit ? 'aktiv' : ''}">${esc(name(p))}</button>`).join('')}</div></div>
      <div class="raster">
        <div><div class="box-kopf"><h2>Pro Tag</h2><span class="leise">${zwei.map((p, i) => `<span class="punkt${i ? ' zweit' : ''}"></span>${esc(name(p))}`).join(' &nbsp; ')}</span></div><div id="vgl-tag"></div></div>
        <div><h2>Nach Wochentag</h2><div id="vgl-woche"></div></div>
      </div>`;
    const wert = (t) => (t === null ? '–' : t === 0 ? 'rauchfrei' : t + '×');
    const tg = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#vgl-tag'), v.tage.map(tg), idx.map((j) => ({ daten: v.tage.map((t) => (t.werte[j] > 0 ? t.werte[j] : 0)) })),
      (i) => `${tg(v.tage[i])}: ` + zwei.map((p, k) => `${name(p)} ${wert(v.tage[i].werte[idx[k]])}`).join(', '), { labels: 6 });
    saeulen($('#vgl-woche'), WT_KURZ, idx.map((j) => ({ daten: v.wochentage[j] })),
      (i) => `${WT[(i + 1) % 7]}: ` + zwei.map((p, k) => `${name(p)} ${v.wochentage[idx[k]][i]}×`).join(', '));
    el.querySelectorAll('[data-renner]').forEach((spur) => {
      const p = spur.dataset.renner, r = v.serien[ps.indexOf(p)], t = Z.tage[p] || {}, heute = t[L.iso(L.heute())];
      let w = renner.get(p);
      if (!w) {
        w = document.createElement('div'); w.className = 'bahn-snoop'; w.style.left = '0px';
        const sv = window.Snoop.erzeuge({ fremd: p !== ich() });
        w.appendChild(sv); renner.set(p, w);
      }
      spur.appendChild(w);
      const sv = w.firstChild;
      window.Snoop.haltung(sv, heute === undefined ? 'offen' : heute === 0 ? 'frei' : 'geraucht');
      window.Snoop.zubehoer(sv, zubehoerVon(p));
      const lauf = () => { w.style.left = `calc((100% - ${w.offsetWidth}px) * ${spur.dataset.anteil})`; };
      if (vorab) lauf(); else requestAnimationFrame(() => requestAnimationFrame(lauf));
    });
    $('#vgl-n').addEventListener('change', (e) => { Z.vglTage = +e.target.closest('wa-radio-group').value; zeichneVergleich(); });
    el.querySelector('thead').onclick = (e) => { const b = e.target.closest('[data-vs]'); if (!b) return; Z.vglSort = b.dataset.vs; zeichneVergleich(); };
    $('#vgl-mit').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; Z.vglMit = b.dataset.p; zeichneVergleich(); };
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
    const b = e.target.closest('[data-zub]'); if (!b) return;
    const k = b.dataset.zub;
    window.Snoop.merkeZubehoer(k);
    (Z.zubehoer = Z.zubehoer || {})[ich()] = k; frisch.clear(); bereiteVor();
    zeigeSnoopWahl(); window.Snoop.hopp(snoopVorschau); window.Snoop.zubehoer(snoopLogin, k);
    if (!Z.snoopSpalte) { meldung('Nur auf diesem Gerät gespeichert – für alle sichtbar nach supabase/umbau-snoop.sql.', 5000); return; }
    const { error } = await sb.from('profile').upsert({ user_id: ich(), name: name(ich()), snoop: k || null, geaendert: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) meldung('Snoop nicht gespeichert: ' + error.message, 5000);
  });
  function zeichneEinstellungen() {
    bild('#profil-bild', 'profil', {});
    zeigeSnoopWahl();
    $('#profil-name').value = name(ich());
    $('#profil-mail').textContent = 'Angemeldet als ' + (Z.user.email || '');
    try { $('#opt-3d').checked = JSON.parse(localStorage.getItem('hasedb.karte.3d') ?? 'true'); } catch (e) { /* Standard */ }
  }
  async function nameSpeichern(n) {
    n = String(n || '').trim();
    if (!n) { meldung('Bitte einen Namen eingeben'); return false; }
    const { error } = await sb.from('profile').upsert({ user_id: ich(), name: n.slice(0, 40), geaendert: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) { meldung('Name nicht gespeichert: ' + error.message, 5000); return false; }
    Z.profile[ich()] = n.slice(0, 40); meldung('Name gespeichert'); return true;
  }
  $('#profil-speichern').addEventListener('click', async () => { if (await nameSpeichern($('#profil-name').value)) zeichne(); });
  $('#abmelden').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await Erinnerung.abmelden().catch(() => {});                 // zuerst, solange die Zeile noch gelöscht werden darf
    const { error } = await sb.auth.signOut().catch((x) => ({ error: x }));
    // Ohne Netz lässt supabase-js die Anmeldung stehen: dann hier vergessen, abgemeldet heißt abgemeldet
    if (error) try { for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k); } catch (x) { /* egal */ }
    location.reload();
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
  $('#er-probe').addEventListener('click', async (e) => { const k = e.currentTarget; k.disabled = true; meldung(await Erinnerung.probe(ich()), 5000); zeigeErinnerung(Erinnerung.stand); });

  $('#opt-3d').addEventListener('change', (e) => { if (!window.Karte.gestartet()) try { localStorage.setItem('hasedb.karte.3d', JSON.stringify(e.target.checked)); } catch (err) { /* egal */ } });
  $('#knopf-daten').addEventListener('click', () => { if (!window.Karte.gestartet()) meldung('Öffne zuerst einmal die Karte'); });

  function fragNachName() {
    blatt('Wie heißt du?', `<form id="name-form">
      <p class="hinweis">Erscheint bei Reviews, im Vergleich und bei deinen Orten.</p>
      <label class="beschr">Name</label><input class="eingabe" name="n" maxlength="40" value="${esc(name(ich()))}" autocomplete="off">
      <div class="knopfreihe"><button class="knopf voll" type="submit">Speichern</button></div></form>`);
    $('#name-form').onsubmit = async (e) => { e.preventDefault(); if (await nameSpeichern(e.target.n.value)) { blattZu(); zeichne(); } };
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
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#login-mail').value.trim(), password: $('#login-pw').value });
    if (error) { $('#login-fehler').textContent = 'Anmeldung fehlgeschlagen: ' + error.message; window.Snoop.haltung(snoopLogin, 'geraucht'); setTimeout(() => window.Snoop.haltung(snoopLogin, 'offen'), 1600); return; }
    window.Snoop.haltung(snoopLogin, 'frei'); window.Snoop.hopp(snoopLogin);
    starten(data.user);
  });
  /** Laden fehlgeschlagen (meist offline): Snoop schläft im Bau, ein Knopf versucht es erneut. */
  function keineVerbindung() { Z.getrennt = true; $('#getrennt-t').textContent = navigator.onLine ? 'Laden fehlgeschlagen' : 'Keine Verbindung'; zeigeAnsicht('start'); }
  async function erneut(b) { b.disabled = true; const ok = await laden(); b.disabled = false; if (ok) { zeichne(); if (Z.ansicht === 'start') window.Snoop.hopp($('#welt')); } else meldung('Immer noch keine Verbindung.'); }
  function ruheBlock() { const d = document.createElement('div'); d.className = 'ruhe'; d.append(window.Snoop.erzeuge({ haltung: 'schlaf' })); d.insertAdjacentHTML('beforeend', '<p>Keine Verbindung</p><button class="knopf voll">Erneut versuchen</button>'); d.querySelector('button').onclick = (e) => erneut(e.currentTarget); return d; }
  $('#erneut').addEventListener('click', (e) => erneut(e.currentTarget));
  window.addEventListener('offline', () => { meldung('Offline', 4000); if (Z.user) zeichne(); });
  window.addEventListener('online', () => { if (Z.user) neuZeichnen(); });
  // Mitteilung zur Challenge angetippt: sw.js schickt der offenen App eine Nachricht oder öffnet sie mit „#smoke“
  let ziel = '', bereit = false;   // erst nach dem Laden wechseln, bis dahin bleibt das Ziel gemerkt
  function zumZiel() { if (!ziel || !bereit) return; const a = ziel; ziel = ''; blattZu(); if (Z.ansicht !== a) zeigeAnsicht(a); }
  function ausAdresse() { if (location.hash !== '#smoke') return; ziel = 'smoke'; history.replaceState(null, '', location.pathname + location.search); zumZiel(); }
  ausAdresse(); window.addEventListener('hashchange', ausAdresse);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.ansicht === 'smoke') { ziel = 'smoke'; zumZiel(); } });
  async function starten(user) {
    Z.user = user;
    $('#login').hidden = true; $('#app').hidden = false;
    const ok = await laden();
    if (ok) zeigeAnsicht('start'); else keineVerbindung();
    bereit = true; zumZiel();
    window.Snoop.ladeEnde();
    Erinnerung.pruefe(user.id);
    if (ok && !Z.profile[ich()]) fragNachName();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Z.user) { neuZeichnen(); Erinnerung.pruefe(ich()); } });
  (async () => {
    const { data, error } = await sb.auth.getSession();
    if (data.session) starten(data.session.user); else { $('#login').hidden = false; window.Snoop.ladeEnde(); if (!error) Erinnerung.ohneKonto(); }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hase = { Z, zeigeAnsicht, laden, zeichne };
})();

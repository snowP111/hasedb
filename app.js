/* Hasenbau (früher Hasezähler, davor HaseDB) – Web-App für Mac und iPhone, mehrere Personen in Gruppen.
 * Sorten je Gruppe (Lucas + patong teilen eine Liste) mit Reviews je Person, Statistik,
 * Smoke-Counter je Person mit Vergleich aller, Karte (Orte für alle oder für die eigene Gruppe).
 * Daten: Supabase (Tabellen hases, reviews, rauchtage, profile, orte). Logik ohne Oberfläche: logik.js */
(function () {
  'use strict';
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
    sort: { k: 'name', auf: true },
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

  // ------------------------------------------------------------------ Bibliotheken: Icons, Diagramme, Rückfrage
  const IKON = { 'stroke-width': 1.5, width: 22, height: 22 };
  const ikonen = (wurzel) => { if (window.lucide) window.lucide.createIcons({ attrs: IKON, root: wurzel }); };
  ikonen();

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  if (window.Chart) {
    const D = Chart.defaults;
    D.font.family = css('--schrift'); D.font.size = 12; D.color = css('--text-2'); D.borderColor = css('--rand');
    D.plugins.legend.display = false;
    Object.assign(D.plugins.tooltip, { backgroundColor: css('--erde'), borderColor: css('--rand'), borderWidth: 1, cornerRadius: 10, titleColor: css('--text'), bodyColor: css('--text'), padding: 10, displayColors: false, caretSize: 0 });
    D.elements.bar.borderRadius = { topLeft: 4, topRight: 4 };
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
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, border: { color: css('--rand') }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: opts.labels || 15 } },
          y: { display: !opts.schlicht, beginAtZero: true, border: { display: false }, grid: { color: css('--rand') }, ticks: { precision: 0, maxTicksLimit: 4 } },
        },
        plugins: { tooltip: { filter: (c) => c.datasetIndex === 0, callbacks: { title: () => '', label: (c) => tips(c.dataIndex) } } },
      },
    }));
  }

  /** Rückfrage vor dem Löschen (Dialog statt confirm()). Liefert true bei „Löschen“. */
  function frage(titel, text) {
    const d = $('#bestaetigen');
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
    const [h, r, t, p, zb] = await Promise.all([
      sb.from('hases').select('id,name,thc,terpene,bestrahlt').order('id'),
      sb.from('reviews').select('hase_id,user_id,text,geaendert'),
      sb.from('rauchtage').select('user_id,datum,anzahl'),
      sb.from('profile').select('user_id,name,gruppe'),
      sb.from('profile').select('user_id,snoop'),           // Snoop-Zubehör – Spalte gibt es erst mit umbau-snoop.sql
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
    Z.profile = {}; Z.gruppe = {};
    for (const x of p.data) { Z.profile[x.user_id] = x.name; Z.gruppe[x.user_id] = x.gruppe; }
    Z.snoopSpalte = !zb.error;
    Z.zubehoer = {};
    if (!zb.error) for (const x of zb.data) Z.zubehoer[x.user_id] = x.snoop || '';
    if (Z.snoopSpalte && Z.zubehoer[ich()] !== undefined) window.Snoop.merkeZubehoer(Z.zubehoer[ich()]);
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
      const main = document.querySelector('main'), pos = main ? main.scrollTop : 0;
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
  function zeigeAnsicht(a) {
    Z.ansicht = a;
    const reiter = a === 'statistik' ? 'start' : a;   // Statistik gehört zum Start
    $$('#reiter button').forEach((b) => b.classList.toggle('aktiv', b.dataset.ansicht === reiter));
    $$('.ansicht').forEach((s) => { s.hidden = s.id !== 'ansicht-' + a; });
    $('main').scrollTop = 0;
    if (a === 'karte') {
      if (!window.Karte.gestartet()) window.Karte.start({ sb, user: Z.user, name, gruppeVon, meldung, frage });
      window.Karte.zeigen();
    }
    zeichne();
  }
  $$('#reiter button').forEach((b) => b.addEventListener('click', () => zeigeAnsicht(b.dataset.ansicht)));
  function zeichne() {
    if (Z.user) $('#profil-kuerzel').textContent = kuerzel(ich());
    ({ start: zeichneStart, sorten: zeichneSorten, statistik: zeichneStatistik, smoke: zeichneSmoke, einstellungen: zeichneEinstellungen })[Z.ansicht]?.();
  }

  // ------------------------------------------------------------------ Bausteine
  const kz = (titel, wert, haupt) => `<div class="kennzahl${haupt ? ' haupt-wert' : ''}"><div class="k-titel">${esc(titel)}</div><div class="k-wert">${esc(wert)}</div></div>`;
  function reviewKuerzel(h) {
    return h.reviews.map((r) => `<span class="kuerzel${r.user_id === ich() ? ' ich' : ''}" title="${esc(name(r.user_id))}">${esc(kuerzel(r.user_id))}</span>`).join('') || '<span class="leise">–</span>';
  }
  function balken(werte, fmt) {
    const max = Math.max(1e-9, ...werte.map((x) => x.wert)), erster = werte.findIndex((x) => x.wert === max);
    if (!werte.length) return '<p class="leise">Noch keine Daten.</p>';
    return '<div class="balken">' + werte.map((x, j) => `<div class="balken-zeile" title="${esc(x.tip || '')}"><span class="bn">${esc(x.name)}</span><span class="bb"><i class="${j === erster ? 'spitze' : ''}" style="width:${(100 * x.wert / max).toFixed(1)}%"></i></span><span class="bw">${esc(fmt ? fmt(x.wert) : x.wert)}</span></div>`).join('') + '</div>';
  }

  // ------------------------------------------------------------------ Start
  // Schnitt durch die Erde: rauchfreie Tage graben den Gang tiefer, Rauchtage liegen als Hügel über der Grasnarbe.
  // Snoop sitzt heute am Ende des Gangs (rauchfrei) oder oben (offen, geraucht). Darunter die Sorten als Kammern.
  /** Zubehör einer Person (eigenes notfalls aus dem Gerät, falls die Spalte noch fehlt). */
  const zubehoerVon = (p) => (Z.zubehoer && Z.zubehoer[p] !== undefined ? Z.zubehoer[p] : p === ich() ? window.Snoop.eigenesZubehoer() : '');
  // Ein einziger Snoop, der bei jedem Neuzeichnen umzieht (Animationen laufen weiter)
  const snoopSitz = document.createElement('button');
  snoopSitz.className = 'snoop-sitz'; snoopSitz.type = 'button'; snoopSitz.setAttribute('aria-label', 'Snoop');
  const snoop = window.Snoop.erzeuge();
  snoopSitz.appendChild(snoop);
  snoopSitz.addEventListener('click', () => window.Snoop.hopp(snoop));
  let snoopFreude = false;

  /** 14 Tage mit Lauf (= wievielter rauchfreier Tag in Folge, auch von vor dem Fenster gezählt). */
  function schnittTage(r) {
    let lauf = 0;
    return r.letzteTage(400).map((t) => { lauf = t.anzahl === 0 ? lauf + 1 : 0; return { ...t, lauf }; }).slice(-14);
  }
  let schnitt = null, snoopOben = null;
  /** Gang als Linie zeichnen und Snoop setzen – hängt an der Breite, darum auch bei Größenänderung. */
  function zeichneGang() {
    const el = $('#schnitt'); if (!el || !schnitt || !el.clientWidth) return;
    const stil = getComputedStyle(el), px = (n) => parseFloat(stil.getPropertyValue(n));
    const luft = px('--luft'), tiefe = px('--tiefe'), kammer = px('--hoehle'), r = kammer / 2, b = el.clientWidth;
    const x = [...el.querySelectorAll('.s-tag')].map((t) => t.offsetLeft + t.offsetWidth / 2);
    const max = Math.max(7, ...schnitt.map((t) => t.lauf));
    const grund = tiefe - r - 40;   // tiefster Punkt, darunter stehen die Wochentage
    const y = schnitt.map((t, k) => luft + Math.max(k === 13 ? r + 12 : 0, 30 + (grund - 30) * (t.lauf / max)));
    let wege = '', i = 0;
    while (i < 14) {
      if (!schnitt[i].lauf) { i++; continue; }
      let j = i; while (j < 13 && schnitt[j + 1].lauf) j++;
      // Einstieg: vom Rand (Lauf begann früher) oder von der Grasnarbe
      let d = schnitt[i].lauf > 1 ? `M-20 ${y[i]}L${x[i]} ${y[i]}` : `M${x[i] - 20} ${luft + 7}C${x[i] - 18} ${y[i] - 6} ${x[i] - 12} ${y[i]} ${x[i]} ${y[i]}`;
      const steig = (k) => (k <= i || k >= j ? 0 : (y[k + 1] - y[k - 1]) / (x[k + 1] - x[k - 1]));   // weiche Kurve durch alle Tage
      for (let k = i + 1; k <= j; k++) { const w = (x[k] - x[k - 1]) / 3; d += `C${x[k - 1] + w} ${y[k - 1] + w * steig(k - 1)} ${x[k] - w} ${y[k] - w * steig(k)} ${x[k]} ${y[k]}`; }
      const aktuell = j === 13 || (j === 12 && schnitt[13].anzahl === null);
      if (aktuell && j === 12) d += `C${x[12] + 20} ${y[12]} ${x[13]} ${y[12]} ${x[13]} ${luft}`;   // heute offen: Snoop ist am Eingang
      wege += `<path class="gang${aktuell ? ' aktuell' : ''}" d="${d}"/>`;
      i = j + 1;
    }
    const drin = schnitt[13].lauf > 0;
    if (drin) wege += `<circle class="hoehle-rand" cx="${x[13]}" cy="${y[13]}" r="${r}"/>`;
    const svg = el.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${b} ${luft + tiefe}`); svg.innerHTML = wege;
    // Snoop zieht von seinem letzten Platz zum neuen: zurück in den Bau oder hinaus
    const huegel = schnitt[13].anzahl > 0 ? el.querySelector('.s-tag.heute i').offsetHeight : 0;
    const oben = Math.round((drin ? y[13] + r * 0.72 : luft - huegel) - snoopSitz.offsetHeight);
    if (snoopOben !== null && snoopOben !== oben) { snoopSitz.style.transition = 'none'; snoopSitz.style.top = snoopOben + 'px'; void snoopSitz.offsetHeight; snoopSitz.style.transition = ''; }
    snoopSitz.style.top = oben + 'px'; snoopSitz.style.left = Math.round(x[13] - snoopSitz.offsetWidth / 2) + 'px';
    snoopOben = oben;
  }
  new ResizeObserver(() => { snoopOben = null; zeichneGang(); }).observe($('#start-smoke'));

  function zeichneStart() {
    const heute = L.heute(), r = L.rauch(Z.tage[ich()] || {}, heute);
    const status = r.heute === undefined ? 'Heute noch offen' : r.heute === 0 ? 'Heute rauchfrei' : `Heute ${r.heute}× geraucht`;
    // Platz im Vergleich (nach Serie)
    const ps = personen(), serien = ps.map((p) => L.rauch(Z.tage[p] || {}, heute).serie);
    const platz = 1 + serien.filter((x) => x > r.serie).length;
    schnitt = schnittTage(r);
    const max = Math.max(1, ...schnitt.map((t) => t.anzahl || 0));
    const tage = schnitt.map((t, i) => {
      const art = t.anzahl === null ? 'offen' : t.anzahl === 0 ? 'frei' : 'geraucht';
      const text = `${t.datum.getDate()}.${t.datum.getMonth() + 1}.: ${art === 'offen' ? 'nicht eingetragen' : art === 'frei' ? 'rauchfrei' : t.anzahl + '× geraucht'}`;
      return `<div class="s-tag ${art}${i === 13 ? ' heute' : ''}" title="${text}"><div class="s-luft">${art === 'geraucht' ? `<i style="height:${Math.round(30 + 70 * t.anzahl / max)}%"></i>` : ''}</div><span>${i === 13 ? 'Heute' : WT_KURZ[(t.datum.getDay() + 6) % 7]}</span></div>`;
    }).join('');
    const fh = feierHeute();
    $('#start-smoke').innerHTML = `<div class="himmel start-kopf">
        <div><p class="datum${fh ? ' feier' : ''}">${esc(fh ? feierText(fh) : langesDatum(heute))}</p>
        <h1 class="held"><b>${r.serie}</b> ${r.serie === 1 ? 'Tag' : 'Tage'} rauchfrei</h1>
        <p class="held-unter">${status} · Rekord ${r.rekord} ${r.rekord === 1 ? 'Tag' : 'Tage'}</p></div>
      </div>
      <div class="schnitt" id="schnitt" role="group" aria-label="Die letzten 14 Tage"><svg aria-hidden="true"></svg>${tage}</div>
      <div class="erde start-aktion">
        <button class="knopf voll" data-smoke="frei" ${r.heute === 0 ? 'disabled' : ''}>Heute rauchfrei</button>
        <button class="knopf" data-smoke="minus" aria-label="Eins weniger" ${r.heute > 0 ? '' : 'disabled'}>−1</button>
        <button class="knopf" data-smoke="plus" aria-label="Einmal geraucht">+1</button>
        <span class="start-links"><button class="textlink" data-geh="smoke">Kalender</button>
        ${ps.length > 1 ? `<button class="textlink" data-geh="smoke" data-ziel="vergleich">Platz ${platz} von ${ps.length}</button>` : ''}</span>
      </div>`;

    $('#schnitt').appendChild(snoopSitz);
    zeichneGang();
    window.Snoop.haltung(snoop, r.heute === undefined ? 'offen' : r.heute === 0 ? 'frei' : 'geraucht');
    window.Snoop.zubehoer(snoop, zubehoerVon(ich()));
    if (!navigator.onLine) window.Snoop.haltung(snoop, 'schlaf');
    if (feierJetzt && Z.ansicht === 'start') { feierJetzt = null; snoopFreude = false; setTimeout(() => window.Snoop.feiern(snoop, $('#start-smoke')), 260); }
    if (snoopFreude) { snoopFreude = false; setTimeout(() => window.Snoop.hopp(snoop), 220); }

    // Sorten
    const s = L.statistik(Z.hases), neu = Z.hases.slice().sort((a, b) => b.id - a.id).slice(0, 3);
    $('#start-sorten').hidden = false;
    $('#start-sorten').innerHTML = `<div class="kammer">
        <div class="box-kopf"><span>Sorten</span><button class="textlink" data-geh="statistik">Statistik</button></div>
        <div class="sorten-zahl"><b>${s.anzahl}</b><span>${s.leer ? 'Noch keine Einträge' : `Ø ${zahl(s.schnitt)} % THC<br>${s.mitReview} mit Review`}</span></div>
        <div id="start-thc" class="start-grafik"></div></div>
      ${neu.length ? `<div class="kammer"><div class="box-kopf"><span>Neu dabei</span></div>
        <div class="liste-zeilen">${neu.map((h) => `<button class="zeile" data-hase="${h.id}"><b>${esc(h.name)}</b><small>${zahl(h.thc, 2)} % THC</small></button>`).join('')}</div></div>` : ''}`;
    const v = L.thcVerteilung(Z.hases, 2);
    if (v.length) saeulen($('#start-thc'), v.map((x) => x.name), [{ daten: v.map((x) => x.wert) }], (i) => `${v[i].name} % THC: ${v[i].wert} ${v[i].wert === 1 ? 'Sorte' : 'Sorten'}`, { labels: 6, schlicht: true, farbe: css('--daten') });
    else $('#start-thc').hidden = true;
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-geh]'); if (g) { zeigeAnsicht(g.dataset.geh); if (g.dataset.ziel) { const z = document.getElementById(g.dataset.ziel); if (z) z.scrollIntoView(); } return; }
    const h = e.target.closest('[data-hase]'); if (h) { details(Z.hases.find((x) => x.id === +h.dataset.hase)); return; }
    const sm = e.target.closest('[data-smoke]');
    if (sm) {
      const k = L.iso(L.heute()), jetzt = (Z.tage[ich()] || {})[k];
      if (sm.dataset.smoke === 'frei') { snoopFreude = true; setzeTag(k, 0); }
      if (sm.dataset.smoke === 'plus') { window.Snoop.ohr(snoop); setzeTag(k, (jetzt || 0) + 1); }
      if (sm.dataset.smoke === 'minus' && jetzt > 0) setzeTag(k, jetzt - 1);
    }
  });

  // ------------------------------------------------------------------ Sorten (Datenbank + Filter & Suche)
  function filterLesen() {
    const f = Z.filter, num = (id) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : null; };
    f.name = $('#such-name').value; f.thcMin = num('#f-thc-min'); f.thcMax = num('#f-thc-max');
  }
  const snoopSuche = window.Snoop.erzeuge({ ruhig: true });
  function zeichneSorten() {
    filterLesen();
    const f = Z.filter, s = L.statistik(Z.hases);
    $('#f-terpene').innerHTML = s.terpene.map((t) => `<button type="button" data-t="${esc(t.name)}" class="${f.terpene.includes(t.name) ? 'aktiv' : ''}">${esc(t.name)} <small>${t.wert}</small></button>`).join('') || '<span class="leise">Noch keine Terpene.</span>';
    const aktivFilter = f.thcMin != null || f.thcMax != null || f.terpene.length || f.bestrahlt != null || f.mitReview != null;
    $('#filter-auf').classList.toggle('aktiv', !!aktivFilter);
    const k = Z.sort.k, auf = Z.sort.auf ? 1 : -1;
    const liste = Z.hases.filter((h) => L.passt(h, f)).sort((a, b) => auf * (k === 'thc' ? a.thc - b.thc : k === 'bestrahlt' ? (a.bestrahlt - b.bestrahlt) || a.name.localeCompare(b.name, 'de') : a.name.localeCompare(b.name, 'de')));
    $$('#tabelle th[data-sort]').forEach((th) => th.classList.toggle('sortiert', th.dataset.sort === k));
    $('#treffer').textContent = liste.length === Z.hases.length ? `${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'}` : `${liste.length} von ${Z.hases.length} Einträgen`;
    $('#tabelle tbody').innerHTML = liste.length ? liste.map((h) => `<tr data-hase="${h.id}">
        <td>${esc(h.name)}</td><td class="zahl">${zahl(h.thc, 2)} %</td><td class="terp nur-breit">${esc(L.terpenListe(h.terpene).join(', '))}</td>
        <td><span class="etikett${h.bestrahlt ? ' ja' : ''}">${h.bestrahlt ? 'Ja' : 'Nein'}</span></td><td>${reviewKuerzel(h)}</td></tr>`).join('')
      : `<tr class="leer"><td colspan="5"><div class="leer-snoop"></div>${Z.hases.length ? 'Kein Eintrag passt zu den Filtern.' : 'Noch keine Einträge – „Neue Sorte“.'}</td></tr>`;
    // Nichts gefunden: Snoop schnuppert suchend herum
    const leer = $('#tabelle .leer-snoop');
    if (leer) { leer.appendChild(snoopSuche); window.Snoop.haltung(snoopSuche, 'offen'); window.Snoop.schnuppern(snoopSuche, true); }
  }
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
  $('#filter-reset').addEventListener('click', () => {
    Z.filter = { name: '', thcMin: null, thcMax: null, terpene: [], bestrahlt: null, mitReview: null };
    for (const id of ['#such-name', '#f-thc-min', '#f-thc-max']) $(id).value = '';
    for (const id of ['#f-bestrahlt', '#f-review']) $(id).value = '';
    zeichneSorten();
  });
  $$('#tabelle th[data-sort]').forEach((th) => th.addEventListener('click', () => {
    Z.sort = { k: th.dataset.sort, auf: Z.sort.k === th.dataset.sort ? !Z.sort.auf : th.dataset.sort !== 'thc' };
    zeichneSorten();
  }));
  $('#sorte-neu').addEventListener('click', () => formular(null));

  // ------------------------------------------------------------------ Blatt: Details, Formular
  function blatt(titel, html) { const d = $('#blatt'); d.label = titel; $('#blatt-inhalt').innerHTML = html; ikonen($('#blatt-inhalt')); d.open = true; }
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
    blatt(h.name, `<div class="detail-werte"><div><span>THC</span><b>${zahl(h.thc, 2)} %</b></div><div><span>Bestrahlt</span><b>${h.bestrahlt ? 'Ja' : 'Nein'}</b></div></div>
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
  async function setzeTag(k, n) {
    const vorher = L.rauch(Z.tage[ich()] || {}, L.heute());
    const { error } = await sb.from('rauchtage').upsert({ user_id: ich(), datum: k, anzahl: Math.max(0, n) }, { onConflict: 'user_id,datum' });
    if (error) { meldung(navigator.onLine ? 'Nicht gespeichert: ' + error.message : 'Keine Verbindung – nicht gespeichert.', 5000); return; }
    (Z.tage[ich()] = Z.tage[ich()] || {})[k] = Math.max(0, n);
    pruefeFeier(vorher);
    zeichne();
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
    feierJetzt = f;
    if (Z.ansicht !== 'start') meldung(f.art === 'rekord' ? `Neuer Rekord: ${f.tage} Tage rauchfrei.` : `${f.tage} Tage rauchfrei.`, 4000);
  }
  const feierText = (f) => (f.art === 'rekord' ? 'Neuer Rekord' : `Meilenstein · ${f.tage} Tage`);
  async function entferneTag(k) {
    const { error } = await sb.from('rauchtage').delete().eq('user_id', ich()).eq('datum', k);
    if (error) { meldung('Nicht entfernt: ' + error.message, 5000); return; }
    if (Z.tage[ich()]) delete Z.tage[ich()][k]; zeichne();
  }
  $('#smoke-heute').addEventListener('click', () => setzeTag(L.iso(L.heute()), 0));
  $('#kal-zurueck').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() - 1, 1); zeichneSmoke(); });
  $('#kal-vor').addEventListener('click', () => { Z.monat = new Date(Z.monat.getFullYear(), Z.monat.getMonth() + 1, 1); zeichneSmoke(); });

  function zeichneSmoke() {
    const heute = L.heute(), hIso = L.iso(heute), tage = Z.tage[ich()] || {}, r = L.rauch(tage, heute);
    if (!Z.monat) Z.monat = new Date(heute.getFullYear(), heute.getMonth(), 1);
    if (!Z.tag) Z.tag = hIso;
    const m = r.monat(heute.getFullYear(), heute.getMonth());
    $('#smoke-kennzahlen').innerHTML =
      kz('Serie', `${r.serie} ${r.serie === 1 ? 'Tag' : 'Tage'}`, true) +
      kz('Rekord', `${r.rekord} ${r.rekord === 1 ? 'Tag' : 'Tage'}`) +
      kz(`Rauchfrei im ${MONATE[heute.getMonth()]}`, `${m.rauchfrei} ${m.rauchfrei === 1 ? 'Tag' : 'Tage'}`) +
      kz('Ø pro Rauchtag', r.schnittProRauchtag ? zahl(r.schnittProRauchtag) + '×' : '–');
    $('#smoke-heute').hidden = r.heute === 0;
    // Kalender
    const j = Z.monat.getFullYear(), mo = Z.monat.getMonth();
    $('#kal-titel').textContent = `${MONATE[mo]} ${j}`;
    $('#kal-vor').disabled = new Date(j, mo + 1, 1) > heute;
    const versatz = (new Date(j, mo, 1).getDay() + 6) % 7, tageImMonat = new Date(j, mo + 1, 0).getDate();
    let k = WT_KURZ.map((w) => `<div class="wt">${w}</div>`).join('');
    for (let i = 0; i < versatz; i++) k += '<div class="kal-tag leer"></div>';
    for (let d = 1; d <= tageImMonat; d++) {
      const dat = new Date(j, mo, d), iso = L.iso(dat), a = tage[iso], zuk = dat > heute;
      k += `<button class="kal-tag${a === undefined ? '' : a === 0 ? ' frei' : ' geraucht'}${zuk ? ' zukunft' : ''}${iso === hIso ? ' heute' : ''}${iso === Z.tag ? ' gewaehlt' : ''}" data-tag="${iso}" ${zuk ? 'disabled' : ''}>
        <span>${d}</span><span class="anz">${a > 0 ? a : a === 0 ? '✓' : ''}</span></button>`;
    }
    $('#kalender').innerHTML = k;
    // Editor
    const a = tage[Z.tag], dat = L.ausIso(Z.tag);
    $('#tag-editor').innerHTML = `<div class="editor-datum">${Z.tag === hIso ? 'Heute' : langesDatum(dat)}</div>
      <div class="stepper"><button class="knopf" data-ed="minus" ${a > 0 ? '' : 'disabled'}>−</button><span class="zaehler">${a === undefined ? '–' : a}</span><button class="knopf" data-ed="plus">+</button></div>
      <div class="editor-knoepfe">${Z.tag === hIso ? '' : `<button class="knopf" data-ed="frei" ${a === 0 ? 'disabled' : ''}>Rauchfrei</button>`}<button class="knopf gefahr" data-ed="weg" ${a === undefined ? 'disabled' : ''}>Entfernen</button></div>`;
    // Diagramme
    const t30 = r.letzteTage(30), tag = (t) => `${t.datum.getDate()}.${t.datum.getMonth() + 1}.`;
    saeulen($('#smoke-30'), t30.map(tag), [{ daten: t30.map((t) => (t.anzahl > 0 ? t.anzahl : 0)) }],
      (i) => { const t = t30[i]; return `${WT[t.datum.getDay()].slice(0, 2)} ${tag(t)}: ${t.anzahl === null ? 'nicht eingetragen' : t.anzahl === 0 ? 'rauchfrei' : t.anzahl + '× geraucht'}`; }, { labels: 6 });
    const pw = r.proWochentag();
    saeulen($('#smoke-woche'), WT_KURZ, [{ daten: pw }], (i) => `${WT[(i + 1) % 7]}: ${pw[i]}× geraucht`);
    zeichneVergleich();
  }
  $('#kalender').addEventListener('click', (e) => { const b = e.target.closest('[data-tag]'); if (!b || b.disabled) return; Z.tag = b.dataset.tag; zeichneSmoke(); });
  $('#tag-editor').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ed]'); if (!b || b.disabled) return;
    const a = (Z.tage[ich()] || {})[Z.tag];
    ({ plus: () => setzeTag(Z.tag, (a || 0) + 1), minus: () => setzeTag(Z.tag, Math.max(0, (a || 0) - 1)), frei: () => setzeTag(Z.tag, 0), weg: () => entferneTag(Z.tag) })[b.dataset.ed]();
  });

  const renner = new Map();   // Person → Snoop in der Serie (bleibt erhalten, damit er weiterläuft statt neu zu starten)
  function zeichneVergleich() {
    const ps = personen(), el = $('#vergleich');
    if (ps.length < 2) {
      el.innerHTML = `<div class="box-kopf"><span>Vergleich</span></div><p class="leise">Erscheint, sobald weitere Personen etwas eintragen.</p>`;
      return;
    }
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
    const rennen = `<div class="box-kopf"><span>Serie</span></div><div class="rennen" role="img" aria-label="${esc(rennReihe.map((i) => `${name(ps[i])} ${v.serien[i]} Tage`).join(', '))}">${rennReihe.map((i) =>
      `<div class="bahn${ps[i] === ich() ? ' ich' : ''}"><span class="bahn-name">${esc(name(ps[i]))}</span><div class="bahn-spur" data-renner="${esc(ps[i])}" data-anteil="${v.serien[i] / maxSerie}"></div><span class="bahn-wert">${v.serien[i]}</span></div>`).join('')}</div>`;
    el.innerHTML = rennen + `<div class="box-kopf"><span>Vergleich</span><wa-radio-group id="vgl-n" label="Zeitraum" orientation="horizontal" value="${n}">${[7, 30, 90].map((x) => `<wa-radio appearance="button" value="${x}">${x} Tage</wa-radio>`).join('')}</wa-radio-group></div>
      <table class="vgl-tabelle rangliste"><thead><tr><th></th>${SP.map((s) => `<th><button data-vs="${s.k}" class="${s === sp ? 'aktiv' : ''}">${s.t}</button></th>`).join('')}</tr></thead><tbody>
      ${reihe.map((i, platz) => `<tr class="${ps[i] === ich() ? 'ich' : ''}"><td><span class="platz">${platz + 1}</span>${esc(name(ps[i]))}<small>${v.eingetragen[i]} / ${n} eingetragen</small></td>${SP.map((s, k) => `<td class="${bester[k][i] ? 'besser' : ''}">${s.f(s.w[i])}</td>`).join('')}</tr>`).join('')}
      </tbody></table>
      <div class="vgl-mit"><span class="beschr-inline">Du und</span><div class="chips" id="vgl-mit">${andere.map((p) => `<button data-p="${esc(p)}" class="${p === Z.vglMit ? 'aktiv' : ''}">${esc(name(p))}</button>`).join('')}</div></div>
      <div class="raster zwei">
        <div><div class="box-kopf"><span>Pro Tag</span><span class="leise">${zwei.map((p, i) => `<span class="punkt${i ? ' zweit' : ''}"></span>${esc(name(p))}`).join(' &nbsp; ')}</span></div><div id="vgl-tag"></div></div>
        <div><div class="box-kopf"><span>Nach Wochentag</span></div><div id="vgl-woche"></div></div>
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
        const sv = window.Snoop.erzeuge({ ruhig: true }); if (p !== ich()) sv.classList.add('fremd');
        w.appendChild(sv); renner.set(p, w);
      }
      spur.appendChild(w);
      const sv = w.firstChild, fremd = sv.classList.contains('fremd');
      window.Snoop.haltung(sv, heute === undefined ? 'offen' : heute === 0 ? 'frei' : 'geraucht');
      sv.classList.toggle('fremd', fremd);
      window.Snoop.zubehoer(sv, zubehoerVon(p));
      requestAnimationFrame(() => requestAnimationFrame(() => { w.style.left = `calc((100% - ${w.offsetWidth}px) * ${spur.dataset.anteil})`; }));
    });
    $('#vgl-n').addEventListener('change', (e) => { Z.vglTage = +e.target.closest('wa-radio-group').value; zeichneVergleich(); });
    el.querySelector('thead').onclick = (e) => { const b = e.target.closest('[data-vs]'); if (!b) return; Z.vglSort = b.dataset.vs; zeichneVergleich(); };
    $('#vgl-mit').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; Z.vglMit = b.dataset.p; zeichneVergleich(); };
  }

  // ------------------------------------------------------------------ Einstellungen
  // Dein Snoop: Zubehör wählen – gilt sofort auf Startseite, Serie, Anmeldung und Ladebildschirm
  const snoopVorschau = window.Snoop.erzeuge();
  $('#snoop-vorschau').appendChild(snoopVorschau);
  window.Snoop.haltung(snoopVorschau, 'frei');
  const snoopTeile = [['', 'Ohne'], ...Object.entries(window.Snoop.ZUBEHOER).map(([k, z]) => [k, z.name])];
  $('#snoop-teile').innerHTML = snoopTeile.map(([k, n]) => `<button type="button" class="snoop-teil" data-zub="${k}" aria-pressed="false"><span class="mini"></span>${esc(n)}</button>`).join('');
  $$('#snoop-teile .snoop-teil').forEach((b) => {
    const sv = window.Snoop.erzeuge({ ruhig: true }); window.Snoop.haltung(sv, 'frei'); window.Snoop.zubehoer(sv, b.dataset.zub);
    b.querySelector('.mini').replaceWith(sv);
  });
  function zeigeSnoopWahl() {
    const k = zubehoerVon(ich());
    window.Snoop.zubehoer(snoopVorschau, k);
    $$('#snoop-teile .snoop-teil').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zub === k)));
  }
  $('#snoop-teile').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-zub]'); if (!b) return;
    const k = b.dataset.zub;
    window.Snoop.merkeZubehoer(k);
    (Z.zubehoer = Z.zubehoer || {})[ich()] = k;
    zeigeSnoopWahl(); window.Snoop.hopp(snoopVorschau); window.Snoop.zubehoer(snoopLogin, k);
    if (!Z.snoopSpalte) { meldung('Nur auf diesem Gerät gespeichert – für alle sichtbar nach supabase/umbau-snoop.sql.', 5000); return; }
    const { error } = await sb.from('profile').upsert({ user_id: ich(), name: name(ich()), snoop: k || null, geaendert: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) meldung('Snoop nicht gespeichert: ' + error.message, 5000);
  });
  function zeichneEinstellungen() {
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
  $('#abmelden').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });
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
  const snoopLogin = window.Snoop.erzeuge();
  $('#login-snoop').appendChild(snoopLogin);
  window.Snoop.haltung(snoopLogin, 'offen');
  window.Snoop.zubehoer(snoopLogin, window.Snoop.eigenesZubehoer());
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
  /** Laden fehlgeschlagen (meist offline): Snoop schläft auf der Linie, ein Knopf versucht es erneut. */
  function keineVerbindung() {
    Z.ansicht = 'start';
    $$('.ansicht').forEach((x) => { x.hidden = x.id !== 'ansicht-start'; });
    $('#start-sorten').innerHTML = '';
    $('#start-smoke').innerHTML = `<div class="himmel"><h1>Keine Verbindung</h1></div>
      <div class="erde ruhe"><div class="hoehle"></div>
      <p class="held-unter">${navigator.onLine ? 'Laden fehlgeschlagen' : 'Offline'}</p>
      <button class="knopf voll" id="erneut">Erneut versuchen</button></div>`;
    $('#start-sorten').hidden = true;
    const sv = window.Snoop.erzeuge({ ruhig: true });
    window.Snoop.haltung(sv, 'schlaf');
    $('#start-smoke .hoehle').appendChild(sv);
    $('#erneut').addEventListener('click', async () => { if (await laden()) { zeichne(); window.Snoop.hopp(snoop); } else meldung('Immer noch keine Verbindung.'); });
  }
  window.addEventListener('offline', () => { window.Snoop.haltung(snoop, 'schlaf'); meldung('Offline', 4000); });
  window.addEventListener('online', () => { if (Z.user) neuZeichnen().then(() => window.Snoop.hopp(snoop)); });
  async function starten(user) {
    Z.user = user; $('#profil-kuerzel').textContent = kuerzel(ich());
    $('#login').hidden = true; $('#app').hidden = false;
    const ok = await laden();
    if (ok) zeichne(); else keineVerbindung();
    window.Snoop.ladeEnde();
    if (ok && !Z.profile[ich()]) fragNachName();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Z.user) neuZeichnen(); });
  (async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) starten(data.session.user); else { $('#login').hidden = false; window.Snoop.ladeEnde(); }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hase = { Z, zeigeAnsicht, laden, zeichne };
})();

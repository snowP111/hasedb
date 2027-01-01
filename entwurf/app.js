// Kleine App im Entwurf: Zustand, Bedienung, gemeinsame Teile. Wie alles aussieht, steht in a-daecher.js, b-decke.js und c-aquarium.js
(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[z]));
  const SORTEN = [['Nordlicht', '18 %'], ['Alte Linde', '21 %'], ['Gartenzaun', '14 %'], ['Halber Mond', '24 %']];
  const ORTE = [[62, 70, 'Kiosk'], [180, 120, 'Park'], [256, 54, 'Zuhause']];
  const pfeil = (r) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${r < 0 ? 'M15 5L8 12L15 19' : 'M9 5L16 12L9 19'}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  class App {
    constructor(wirt, id, o = {}) {
      this.wirt = wirt; this.id = id; this.R = E.richtungen[id]; this.o = o;
      this.ansicht = 'start'; this.arten = o.arten || ['zig', 'bier', 'gras']; this.monat = E.HEUTE.slice(0, 7); this.filter = 'alle'; this.spanne = 30; this.blatt = null; this.haltung = null;
      this.tage = JSON.parse(JSON.stringify(E.TAGE)); this.t0 = performance.now(); this.rollen = {};
      wirt.classList.add('app', 'r-' + id); wirt.addEventListener('click', (e) => this.klick(e)); wirt.addEventListener('keydown', (e) => this.taste(e));
      new ResizeObserver(() => { const m = wirt.clientWidth + 'x' + wirt.clientHeight; if (m !== this.mass) { this.mass = m; this.zeichne(); } }).observe(wirt);
      this.zeichne();
    }
    get meine() { return this.tage.du; }
    get breit() { return this.wirt.clientWidth >= 820; }
    wert(a, d = E.HEUTE) { return this.meine[a][d]; }
    /** Haltung des Katers: offen = fragt, alles frei = fit, sonst müde. Nach einem neuen freien Tag feiert er kurz */
    kater() {
      if (this.haltung) return this.haltung;
      const w = this.arten.map((a) => this.wert(a));
      return w.some((x) => x == null) ? 'fragt' : w.every((x) => x === 0) ? 'fit' : 'muede';
    }
    /** Worte zu einem Tag: [groß, klein] */
    worte(a, d = E.HEUTE) { const w = this.wert(a, d); if (w == null) return ['?', 'offen']; if (w > 0) return [String(w), d === E.HEUTE ? 'heute' : 'an dem Tag']; const s = E.serie(this.meine[a]); return d === E.HEUTE ? [String(s), s === 1 ? 'Tag frei' : 'Tage frei'] : ['0', 'frei']; }
    sage(a, d = E.HEUTE) { const w = this.wert(a, d), n = E.ARTEN[a].name; return `${n}, ${E.tagName(d)}: ${w == null ? 'noch offen' : w === 0 ? 'frei' : w}`; }
    setze(a, d, w) {
      const vorher = this.wert(a, d); if (w == null) delete this.meine[a][d]; else this.meine[a][d] = Math.max(0, w);
      this.haltung = null; this.neu = w === 0 && vorher !== 0 ? a : null;
      clearTimeout(this.feierZeit);
      if (this.neu && d === E.HEUTE) { this.haltung = 'feiert'; this.feierZeit = setTimeout(() => { this.haltung = null; this.neu = null; this.zeichne(); }, 2600); }
      this.zeichne();
    }
    klick(e) {
      const k = e.target.closest('[data-tu]'); if (!k || !this.wirt.contains(k)) return;
      const [tu, x, y] = k.dataset.tu.split('|');
      if (tu === 'geh') { this.ansicht = x; this.blatt = null; this.zeichne(); if (this.o.beiWechsel) this.o.beiWechsel(); }
      else if (tu === 'auf') { this.her = k.dataset.k; this.blatt = { art: x, tag: y || E.HEUTE }; this.neu = null; this.zeichne(); this.fokus('.blatt [data-k=frei]'); }
      else if (tu === 'tag') { this.her = k.dataset.k; const a = this.filter !== 'alle' ? this.filter : this.arten[0]; this.blatt = { art: a, tag: x, wahl: true }; this.zeichne(); this.fokus('.blatt [data-k=frei]'); }
      else if (tu === 'art') { this.blatt.art = x; this.zeichne(); }
      else if (tu === 'zu') this.schliesse();
      else if (tu === 'plus') this.setze(this.blatt.art, this.blatt.tag, (this.wert(this.blatt.art, this.blatt.tag) || 0) + 1);
      else if (tu === 'minus') this.setze(this.blatt.art, this.blatt.tag, (this.wert(this.blatt.art, this.blatt.tag) || 0) - 1);
      else if (tu === 'frei') { const b = this.blatt; this.blatt = null; this.setze(b.art, b.tag, 0); this.fokus(`[data-k="${this.her}"]`); }
      else if (tu === 'monat') { this.monat = x; this.zeichne(); }
      else if (tu === 'filter') { this.filter = x; this.zeichne(); }
      else if (tu === 'spanne') { this.spanne = +x; this.zeichne(); }
      else if (tu === 'fach') { this.her = k.dataset.k; this.blatt = { fach: x }; this.zeichne(); this.fokus('.blatt [data-k=zu]'); }
      else if (tu === 'arten') { const n = ['zig', 'bier', 'gras'].filter((a) => (a === x) !== this.arten.includes(a)); if (n.length) { this.arten = n; this.filter = 'alle'; this.zeichne(); if (this.o.beiArten) this.o.beiArten(n); } }
      else if (tu === 'kater') { const w = this.wirt.querySelector('.kater'); if (w) { w.classList.remove('stups'); void w.getBoundingClientRect(); w.classList.add('stups'); } }
    }
    taste(e) {
      if (!this.blatt) return;
      if (e.key === 'Escape') { e.preventDefault(); this.schliesse(); }
      if (e.key === 'Tab') { const k = [...this.wirt.querySelectorAll('.blatt button:not([disabled])')], i = k.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === k.length - 1) { e.preventDefault(); k[e.shiftKey ? k.length - 1 : 0].focus(); } }
    }
    schliesse() { this.blatt = null; this.zeichne(); this.fokus(`[data-k="${this.her}"]`); }
    fokus(w) { const k = this.wirt.querySelector(w); if (k) k.focus({ preventScroll: true }); }
    stelleArten(a) { this.arten = a; this.filter = 'alle'; this.blatt = null; this.zeichne(); }
    zeichne() {
      if (!this.wirt.clientWidth) return;
      const W = this.wirt, alt = W.contains(document.activeElement) && document.activeElement.dataset.k;
      W.querySelectorAll('[data-rolle]').forEach((r) => { this.rollen[r.dataset.rolle] = [r.scrollLeft, r.scrollTop]; });
      W.classList.toggle('breit', this.breit); W.dataset.kater = this.kater();
      const auf = this.blatt ? 'inert' : '', neuesBlatt = this.blatt && !W.querySelector('.blatt');
      W.innerHTML = `<main class="ansicht an-${this.ansicht}" ${auf}>${this.R[this.ansicht](this)}</main>${this.leiste(auf)}${this.blatt ? this.blattHtml(neuesBlatt) : ''}`;
      W.querySelectorAll('[data-rolle]').forEach((r) => { const m = this.rollen[r.dataset.rolle]; if (m) { r.scrollLeft = m[0]; r.scrollTop = m[1]; } else if (r.dataset.ende) r.scrollLeft = r.scrollWidth; });
      if (this.R.danach) this.R.danach(this);
      if (alt) this.fokus(`[data-k="${alt}"]`);
    }
    leiste(auf) {
      const P = [['start', 'Start'], ['kalender', 'Kalender'], ['vergleich', 'Vergleich'], ['mehr', 'Ich']];
      return `<nav class="leiste" aria-label="Ansichten" ${auf}>${P.map(([k, n]) => `<button data-k="nav-${k}" data-tu="geh|${k}" ${this.ansicht === k ? 'aria-current="page"' : ''}>${this.R.symbol(k)}<span>${n}</span></button>`).join('')}</nav>`;
    }
    /** Wahl der Art als Zeichen, nur wenn es mehrere gibt */
    filterHtml(ohneAlle) {
      if (this.arten.length < 2) return '';
      const wahl = ohneAlle ? this.eine() : this.filter, farben = this.R.farbenWahl || this.R.farben;
      return `<div class="filter" role="group" aria-label="Was wird gezeigt">${[...(ohneAlle ? [] : ['alle']), ...this.arten].map((a) => `<button data-k="f-${a}" data-tu="filter|${a}" aria-pressed="${wahl === a}" aria-label="${a === 'alle' ? 'Alles' : E.ARTEN[a].name}">${a === 'alle' ? '<b>Alle</b>' : `<svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true">${E.zeichen(a, (wahl === a ? farben : this.R.farben)[a])}</svg>`}</button>`).join('')}</div>`;
    }
    /** Der Vergleich zeigt immer genau eine Art, sonst wäre „von 30 Tagen“ falsch */
    eine() { return this.filter === 'alle' ? this.arten[0] : this.filter; }
    /** Was ich zähle: mindestens eine Art bleibt an */
    artenHtml() { return `<div class="filter arten" role="group" aria-label="Was ich zähle">${Object.keys(E.ARTEN).map((a) => `<button data-k="w-${a}" data-tu="arten|${a}" aria-pressed="${this.arten.includes(a)}"><svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">${E.zeichen(a, ((this.arten.includes(a) && this.R.farbenWahl) || this.R.farben)[a])}</svg><span>${E.ARTEN[a].name}</span></button>`).join('')}</div>`; }
    monatHtml() {
      const vor = this.monat > E.START.slice(0, 7), nach = this.monat < E.HEUTE.slice(0, 7), M = (n) => E.tag(this.monat + '-15', n * 30).slice(0, 7);
      return `<div class="monat"><button data-k="m-vor" data-tu="monat|${M(-1)}" ${vor ? '' : 'disabled'} aria-label="Monat davor">${pfeil(-1)}</button><h2 aria-live="polite">${E.monat(this.monat)}</h2><button data-k="m-nach" data-tu="monat|${M(1)}" ${nach ? '' : 'disabled'} aria-label="Monat danach">${pfeil(1)}</button></div>`;
    }
    spanneHtml() { return `<div class="spanne" role="group" aria-label="Frei in so vielen Tagen"><span>Frei in</span>${[7, 30].map((n) => `<button data-k="s-${n}" data-tu="spanne|${n}" aria-pressed="${this.spanne === n}">${n}</button>`).join('')}<span>Tagen</span></div>`; }
    gezeigt() { return this.filter === 'alle' ? this.arten : [this.filter]; }
    /** Freie Tage je Person im Zeitraum */
    stand() { const a = this.eine(); return E.LEUTE.map((p) => ({ ...p, art: a, n: E.frei(this.tage[p.id][a], this.spanne), max: this.spanne })); }
    tagKnopf(d, inhalt, klasse = '', stil = '') {
      const zukunft = d > E.HEUTE, sagt = this.gezeigt().map((a) => { const w = this.wert(a, d); return `${E.ARTEN[a].name} ${w == null ? 'offen' : w === 0 ? 'frei' : w}`; }).join(', ');
      return `<button class="tag ${klasse} ${d === E.HEUTE ? 'heute' : ''}" style="${stil}" data-k="t-${d}" data-tu="tag|${d}" ${zukunft ? 'disabled' : ''} aria-label="${E.tagName(d)}${zukunft ? '' : ': ' + sagt}">${inhalt}</button>`;
    }
    blattHtml(neu) {
      const b = this.blatt, kopf = (n) => `<div class="blatt-kopf"><h2>${n}</h2><button class="zu" data-k="zu" data-tu="zu" aria-label="Schließen"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg></button></div>`;
      const huelle = (n, i, k) => `<div class="schleier" data-tu="zu"></div><section class="blatt ${k} ${neu ? 'neu' : ''}" role="dialog" aria-modal="true" aria-label="${esc(n)}">${i}</section>`;
      if (b.fach === 'sorten') return huelle('Sorten', `${kopf('Sorten')}<ul class="sorten">${SORTEN.map(([n, t], i) => `<li>${this.R.sorte(i)}<b>${n}</b><span>${t}</span></li>`).join('')}</ul>`, 'fach');
      if (b.fach === 'karte') return huelle('Karte', `${kopf('Karte')}<svg class="plan" viewBox="0 0 330 200" role="img" aria-label="Gezeichnete Karte mit drei Orten"><rect width="330" height="200" rx="26" class="land"/><path d="M0 150C70 110 120 190 200 150S300 120 330 140V174A26 26 0 0 1 304 200H26A26 26 0 0 1 0 174Z" class="wasser"/><path d="M-4 84C80 60 120 120 190 84S290 90 334 66M104 0C110 60 96 90 120 160M226 0C214 50 232 90 222 152" class="weg"/>${ORTE.map(([x, y, n]) => `<g transform="translate(${x} ${y})"><path d="M0 6C-14 -10 -15 -17 -15 -22A15 15 0 0 1 15 -22C15 -17 14 -10 0 6Z" class="nadel"/><circle cy="-22" r="5.500" fill="#fff"/><text y="24" text-anchor="middle">${n}</text></g>`).join('')}</svg>`, 'fach');
      const w = this.wert(b.art, b.tag), name = E.tagName(b.tag);
      const wahl = b.wahl && this.arten.length > 1 && this.filter === 'alle' ? `<div class="filter" role="group" aria-label="Art">${this.arten.map((a) => `<button data-k="a-${a}" data-tu="art|${a}" aria-pressed="${a === b.art}" aria-label="${E.ARTEN[a].name}"><svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true">${E.zeichen(a, ((a === b.art && this.R.farbenWahl) || this.R.farben)[a])}</svg></button>`).join('')}</div>` : '';
      return huelle(`${E.ARTEN[b.art].name}, ${name}`, `${kopf(name)}${wahl}<div class="zaehler">
        <button data-k="minus" data-tu="minus" ${w ? '' : 'disabled'} aria-label="Eins weniger">−</button>
        <div class="bild ${w === 0 ? 'an' : ''}">${this.R.gross(this, b.art, b.tag)}</div>
        <button data-k="plus" data-tu="plus" aria-label="Eins mehr">+</button></div>
        <p class="nur-vorlesen" aria-live="polite">${esc(this.sage(b.art, b.tag))}</p>
        <button class="haupt" data-k="frei" data-tu="${w === 0 ? 'zu' : 'frei'}">${w === 0 ? 'Bleibt frei' : 'Frei'}</button>`, 'eintrag');
    }
  }
  E.App = App; E.esc = esc;
})();

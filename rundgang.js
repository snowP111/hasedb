/* Purrpose – Rundgang und Fragezeichen: Boris zeigt auf die echten Stellen der App, je Schritt ein kurzer Satz.
 * Alles liegt in einem <dialog> über der App: Darunter lässt sich nichts antippen, es wird nichts eingetragen und nichts geändert. Regeln: DESIGN.md, Tests: tests/rundgang.test.mjs
 * Ein Schritt: { ansicht = Reiter oder leer, ziel = Auswahl (die erste sichtbare Stelle zählt), text, boris: false = er ist selbst die Stelle } */

const liste = (w) => (w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' und ' + w[w.length - 1]);
/** Der ganze Rundgang, fünf Schritte. lage.bande: 'da' | 'allein' (nur ich darin) | 'keine' | 'fehlt' (Datenbank ohne Banden) */
export const rundgang = (lage) => [
  { ansicht: 'start', ziel: '#fenster', text: 'Tippe ein Fenster an und trag ein, wie viel es war.' },
  { ansicht: 'start', ziel: '#zeile > button.haus:last-of-type', text: 'Links stehen die Tage davor, auch die kannst du antippen.' },
  { ansicht: 'kalender', ziel: '.gasse:has(.heute)', text: 'Im Kalender siehst du den ganzen Monat, jedes Haus ist ein Tag.' },
  bande(lage),
  { ansicht: 'ich', ziel: '#ich-kater', text: 'Das bin ich, Boris. Tippe mich an, dann bekomme ich etwas zum Anziehen.', boris: false },
];
const bande = (lage) => (lage.bande === 'keine' ? { ansicht: 'vergleich', ziel: '#v-ohne .knopfreihe', text: 'Gründe eine Bande oder tritt mit einem Code bei, dann vergleicht ihr euch hier.' }
  : lage.bande === 'allein' ? { ansicht: 'vergleich', ziel: '#v-ohne', text: 'Schick den Link weiter, dann vergleicht ihr euch hier.' }
    : { ansicht: 'vergleich', ziel: '#tuerme', text: lage.bande === 'da' ? 'Hier steht deine Bande. Tippe jemanden an, um euch zu vergleichen.' : 'Hier vergleicht ihr euch. Tippe jemanden an.' });

const FENSTER = [['frei', 'Licht an heißt frei'], ['drin', 'Vorhang halb zu heißt in der Grenze'], ['drueber', 'Balken heißt über der Grenze'], ['zu', 'Vorhang zu heißt gezählt'], ['offen', 'Läden zu heißt noch offen']];
/** Das Fragezeichen: nur der offene Reiter, nur was gerade zu sehen ist (die Stellen prüft Buehne). Was in „Ich“ nicht mehr dasteht, steht hier */
export const hilfe = {
  start: (lage) => [
    { ziel: '#fenster', text: 'Tippe ein Fenster an und trag ein, wie viel es war.' },
    { ziel: '#fenster', text: liste(FENSTER.filter(([z]) => lage.fenster.includes(z)).map(([, t]) => t)) + '.' },
    { ziel: '#offene-start', text: 'Hier trägst du Tage nach, an denen noch etwas fehlt.' },
    { ziel: '#zeile > button.haus:last-of-type', text: 'Links stehen die Tage davor, auch die kannst du antippen.' },
    { ziel: '#kater', text: lage.woher || 'Ich verändere mich mit deinen letzten 30 Tagen.', boris: false },
  ],
  kalender: () => [
    { ziel: '.gasse:has(.heute), .gasse:last-of-type', text: 'Jedes Haus ist ein Tag. Tippe es an, um nachzutragen.' },
    { ziel: '#offene', text: 'Hier trägst du Tage nach, an denen noch etwas fehlt.' },
    { ziel: '#kal-wahl', text: 'Wähle eine Art, dann siehst du unten auch ihren Verlauf.' },
    { ziel: '#kal-rueckblick', text: 'Der Rückblick macht aus dem Monat ein Bild zum Teilen.' },
  ],
  vergleich: (lage) => [
    ...(lage.bande === 'keine' || lage.bande === 'allein' ? [bande(lage)] : [{ ziel: '#tuerme', text: 'Jedes Fenster ist ein freier Tag, das Schild ist der Platz. Tippe jemanden an, um euch zu vergleichen.' }]),
    { ziel: '#tuerme .v-meta:has(.v-serie):has(.v-fehlt), #tuerme .v-meta:has(.v-serie), #tuerme .v-meta:has(.v-fehlt), .v-liste .v-meta:has(.v-da)', text: lage.serie && lage.fehlt ? 'Der Blitz zählt freie Tage in Folge, beim Stift fehlen Einträge.' : lage.serie ? 'Der Blitz zählt freie Tage in Folge.' : 'Beim Stift fehlen Einträge.' },
    { ziel: '.v-pfote', text: 'Der Pfotenabdruck heißt: Jemand aus deiner Bande feuert dich an.' },
    { ziel: '#v-mond:not(:empty)', text: 'Der Mond füllt sich mit euren freien Tagen. Gefeiert wird ein Ziel, das die Leitung festlegt.' },
    { ziel: '#challenge', text: 'In einer Challenge gewinnt, wer die meisten freien Tage schafft.' },
  ],
  /** Im Blatt zu zweit. fenster = Zustände, die dort zu sehen sind, ohne Balken: Über andere steht kein Urteil */
  duell: (lage) => [
    { ziel: '.d-fenster', text: `${liste(FENSTER.filter(([z]) => z !== 'drueber' && lage.fenster.some((x) => (x === 'drueber' ? 'zu' : x) === z)).map(([z, t]) => (z === 'offen' ? 'nur ein Rahmen heißt offen' : t)))}. Tippe einen Tag an oder zieh seitwärts.` },
    { ziel: '.d-namen:has(.d-fehlt)', text: 'Beim Stift fehlen Einträge, daneben steht, wie viele Tage da sind.' },
    { ziel: '.d-zeilen', text: 'Hell ist der bessere Wert. Beim Schnitt ist weniger besser, und es zählen nur eingetragene Tage.' },
    { ziel: '#stups:not(:empty)', text: 'Schick einen von vier Sprüchen, je Person einmal am Tag. Nachts wartet er bis zum Morgen.' },
  ],
  ich: (lage) => [
    { ziel: '#ich-kater', text: `${lage.woher || 'Ich verändere mich mit deinen letzten 30 Tagen.'} Tippe mich an für Zubehör${lage.bande === 'da' ? ', deine Bande sieht mich auch so' : ''}.`, boris: false },
    { ziel: '#gw-liste', text: 'Was du ausschaltest, wird nur ausgeblendet. Deine Einträge bleiben.' },
    { ziel: '#erinnerung', text: 'Ich frage um 14:30 und 21:00 Uhr nach, aber nur, wenn noch etwas fehlt.' },
    { ziel: '#mehr', text: 'Unter „Mehr“ sicherst du deine Einträge und Sorten als Datei.' },
  ],
};

const RAND = 12, LUFT = 8;
export class Buehne {
  /** app: { gehe(ansicht), figur() = Boris als Element, boden() = Oberkante der Tab-Leiste, ruhig() } */
  constructor(d, app) {
    this.d = d; this.app = app; this.teil = (n) => d.querySelector('.rg-' + n); this.schritte = [];
    d.addEventListener('cancel', (e) => { e.preventDefault(); this.ende('aus'); });
    d.addEventListener('click', (e) => {
      if (e.target.closest('.rg-aus')) this.ende('aus'); else if (e.target.closest('.rg-ganz')) this.ende('ganz'); else if (e.target.closest('.rg-weiter, .rg-loch')) this.weiter(1);
    });
    d.addEventListener('keydown', (e) => { d.dataset.taste = '1'; const w = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!w || (w < 0 && !this.i) || (w > 0 && this.i === this.schritte.length - 1)) return; e.preventDefault(); this.weiter(w); });
    addEventListener('resize', () => { if (this.offen) this.lege(); });
  }
  get offen() { return this.d.open; }
  /** Die erste Stelle, die es gerade gibt und die zu sehen ist */
  stelle(s) { for (const q of s.ziel.split(/, (?=[#.])/)) for (const el of document.querySelectorAll(q)) if (el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().height > 4) return el; return null; }
  /** o: { aus = Text des linken Knopfs, letzter = Text des rechten am Ende, ganz = Link zum ganzen Rundgang, fertig(wie) } wie: 'durch' | 'aus' | 'ganz' | 'weg' */
  zeige(schritte, o) {
    this.schritte = schritte; this.o = o; this.i = -1;
    this.teil('aus').textContent = o.aus; this.teil('ganz').hidden = !o.ganz; this.teil('kater').replaceChildren(this.app.figur());
    if (!this.d.open) { if (o.taste) this.d.dataset.taste = '1'; else delete this.d.dataset.taste; this.d.showModal(); }   // der Rahmen um „Weiter“ nur, wenn jemand mit der Tastatur kommt
    this.weiter(1); this.teil('weiter').focus({ preventScroll: true });
  }
  weiter(w) {
    // Was es gerade nicht gibt, wird übersprungen
    let el = null, i = this.i;
    while (!el) { i += w; const s = this.schritte[i]; if (i < 0) return; if (!s) { this.ende('durch'); return; } if (s.ansicht) this.app.gehe(s.ansicht); el = this.stelle(s); }
    this.i = i; this.el = el; const s = this.schritte[i], n = this.schritte.length;
    this.teil('kater').hidden = s.boris === false;
    this.teil('text').innerHTML = n > 1 ? `<span class="nur-vorlesen">Schritt ${i + 1} von ${n}: </span>` : ''; this.teil('text').append(s.text);
    this.teil('punkte').innerHTML = n > 1 ? this.schritte.map((_, k) => `<i${k === i ? ' class="an"' : ''}></i>`).join('') : '';
    this.teil('weiter').textContent = i === n - 1 ? this.o.letzter || 'Fertig' : 'Weiter'; this.teil('aus').hidden = !this.o.aus || (i === n - 1 && n > 1);
    this.lege(true);
    if (!this.app.ruhig()) for (const x of ['loch', 'karte']) this.teil(x).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }
  /** Die Stelle bleibt hell, die Karte steht darunter, darüber oder daneben. Reicht der Platz nirgends, gibt die Stelle unten nach */
  lege(rollen) {
    const el = this.el, b = innerWidth, h = this.d.clientHeight, css = getComputedStyle(this.d), oben = parseFloat(css.paddingTop) + RAND, unten = h - parseFloat(css.paddingBottom) - RAND;
    if (!el.isConnected) { this.el = this.stelle(this.schritte[this.i]); if (!this.el) { this.ende('weg'); return; } this.lege(rollen); return; }
    let r = el.getBoundingClientRect();
    if (rollen && (r.left < 0 || r.right > b)) { el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); r = el.getBoundingClientRect(); }
    if (rollen && (r.top < oben || r.bottom > h - 250)) { el.style.scrollMarginTop = oben + LUFT + 4 + 'px'; el.scrollIntoView({ block: 'start', behavior: 'instant' }); el.style.scrollMarginTop = ''; r = el.getBoundingClientRect(); }   // ganz nach oben, darunter ist dann Platz für die Karte
    const karte = this.teil('karte'), kater = this.teil('kater'), kh = kater.hidden ? 0 : 62; karte.style.maxHeight = '';
    const loch = { x: Math.max(4, r.left - LUFT), y: Math.max(oben - RAND + 4, r.top - LUFT), r: Math.min(b - 4, r.right + LUFT), u: Math.min(h - 4, this.app.boden() - 6, r.bottom + LUFT) };   // die Tab-Leiste gehört nie dazu
    const w = karte.offsetWidth, hoch = karte.offsetHeight, mitte = Math.max(RAND, Math.min(b - w - RAND, (loch.x + loch.r) / 2 - w / 2)); let x = mitte, y, seite;
    if (unten - loch.u >= hoch + kh + 14) { y = loch.u + 14 + kh; seite = 'oben'; }
    else if (loch.y - oben >= hoch + kh + 14) { y = loch.y - 14 - hoch; seite = 'unten'; }
    else if (Math.max(b - loch.r, loch.x) >= w + 14 + RAND) { x = b - loch.r >= w + 14 + RAND ? loch.r + 14 : loch.x - 14 - w; y = Math.max(oben + kh, Math.min(unten - hoch, (loch.y + loch.u) / 2 - hoch / 2)); seite = ''; }
    else { y = unten - hoch; loch.u = Math.max(loch.y + 44, y - kh - 14); seite = 'oben'; }
    karte.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; karte.dataset.seite = seite;
    const spitze = Math.max(28, Math.min(w - 28, (loch.x + loch.r) / 2 - x)); karte.style.setProperty('--spitze', spitze + 'px'); kater.classList.toggle('rechts', seite === 'oben' && spitze < w / 2);
    Object.assign(this.teil('loch').style, { transform: `translate(${loch.x}px, ${loch.y}px)`, width: loch.r - loch.x + 'px', height: loch.u - loch.y + 'px', borderRadius: Math.min(28, (loch.u - loch.y) / 2) + 'px' });
  }
  ende(wie) { if (!this.d.open) return; this.d.close(); this.teil('kater').replaceChildren(); this.el = null; this.o.fertig(wie); }
}

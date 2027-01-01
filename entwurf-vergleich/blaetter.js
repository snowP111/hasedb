// Entwurf Vergleich – Blätter: Zweiervergleich mit Diagrammen, Bande (einladen, verwalten), Challenge, Bande gründen
import { esc, kater, boris, wimpel, MOTIVE, MOTIVNAME, gekuerzt, zeichenSvg, chLauf, platzText, haltung, ARTEN, SYMBOL, ZEICHEN, einmal, raster, r1 } from './teile.js?v=1';
import { turm } from '../welt/haeuser.js?v=35';
import { haus } from './b.js?v=1';
import { HEUTE } from './daten.js?v=1';

const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], komma = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const ICHF = '#ffdf8a', DUF = '#9f92f2';
const tagVor = (i) => { const d = new Date(HEUTE); d.setDate(d.getDate() - i); return d; }, dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
const rahmen = (titel, innen, fuss = '') => `<div class="v-blatt"><header><h2 id="lade-titel">${titel}</h2><button class="v-zu" data-tu="zu" aria-label="Schließen">${SYMBOL.zu}</button></header><div class="v-inhalt">${innen}</div>${fuss ? `<footer>${fuss}</footer>` : ''}</div>`;

// ------------------------------------------------------------------ Zweiervergleich
/** Kopfbild je Entwurf: Türme, Häuser oder zwei Stockwerke */
function bild(e, ich, p, art, nr) {
  const zwei = [ich, p];
  if (e === 'a') { const b = 92, sp = p.n > 30 ? 10 : p.n > 7 ? 6 : 4, stufe = p.n > 30 ? 9 : p.n > 7 ? 18 : 30; return `<div class="d-bild tuerme-2">${zwei.map((x, i) => `<div>${kater(x)}${einmal(turm(art, x.frei, i ? nr : 0, { b, sp, stufe }))}</div>`).join('')}</div>`; }
  if (e === 'b') { const m = { b: 128, wand: 112, dh: 32, feld: 92 }; return `<div class="d-bild haeuser-2">${zwei.map((x, i) => `<div>${kater(x)}${haus(x, art, i ? nr : 0, m)}</div>`).join('')}</div>`; }
  const [sp, h] = p.n > 30 ? [30, 36] : p.n > 7 ? [15, 44] : [7, 40];
  return `<div class="d-bild stock-2">${zwei.map((x) => `<div><span class="c-bogen${x.da ? '' : ' dunkel'}">${kater(x)}</span><svg viewBox="0 0 270 ${h}" aria-hidden="true">${raster(x, art, 0, 0, 270, h, sp)}</svg></div>`).join('')}</div>`;
}
export function duell(Z, s, p) {
  const ich = s.ich, zahl = (t, a, b) => `<div><dd>${a}</dd><dt>${t}</dt><dd>${b}</dd></div>`, a = ARTEN[Z.art];
  const kopfzeile = `<div class="d-namen"><b><i style="background:${ICHF}"></i>Du</b><b>${esc(p.name)}<i style="background:${DUF}"></i></b></div>`;
  if (!p.da) return rahmen('Im Vergleich', `${bild(Z.e, ich, p, Z.art, s.alle.indexOf(p))}${kopfzeile}<p class="d-leer">Noch nichts eingetragen.</p>`);
  return rahmen('Im Vergleich', `${bild(Z.e, ich, p, Z.art, s.alle.indexOf(p))}${kopfzeile}
    <dl class="d-zahlen">${zahl('freie Tage', ich.frei, p.frei)}${zahl('Serie', ich.serie, p.serie)}${zahl('eingetragen', `${ich.da}/${Z.tage}`, `${p.da}/${Z.tage}`)}${zahl(a.getan, `${ich.summe}×`, `${p.summe}×`)}</dl>
    <section class="d-teil"><h3>${Z.tage > 30 ? 'Pro Woche' : 'Pro Tag'}</h3><div id="d-tage"></div></section>
    <section class="d-teil"><h3>Schnitt je Wochentag</h3><div id="d-woche"></div></section>`);
}
/** Gespiegelt statt nebeneinander: du nach oben, die andere Person nach unten, beide im selben Maß. Antippen oder Pfeiltasten lesen einen Tag ab */
export function diagramme(Z, s, p) {
  const el = document.querySelector('#d-tage'); if (!el) return;
  const W = el.clientWidth, woche = Z.tage > 30, wort = ARTEN[Z.art], ich = s.ich, laenge = woche ? 7 : 1, n = Math.ceil(Z.tage / laenge);
  const daten = Array.from({ length: n }, (_, k) => { const bis = Z.tage - (n - 1 - k) * laenge, von = Math.max(0, bis - laenge); return [ich, p].map((x) => { const t = x.reihe.slice(von, bis), da = t.filter((w) => w !== null); return { summe: da.reduce((a, w) => a + w, 0), frei: da.filter((w) => w === 0).length, da: da.length }; }).concat({ von: tagVor(Z.tage - 1 - von), bis: tagVor(Z.tage - bis) }); });
  const max = Math.max(1, ...daten.flatMap((d) => [d[0].summe, d[1].summe])), H = 196, L0 = 22, m = 88, hh = 72, sx = (W - L0) / n, b = Math.min(24, Math.max(3, sx - 2));
  const teil = (d, i, k) => { const x = L0 + i * sx + (sx - b) / 2, h = d.summe / max * hh, oben = k === 0, r = Math.min(4, b / 2, h); if (!d.da) return ''; if (!d.summe) return `<circle cx="${r1(x + b / 2)}" cy="${oben ? m - 7 : m + 7}" r="${Math.min(3, b / 2)}" fill="#fff4dc"/>`;
    return oben ? `<path d="M${r1(x)} ${m - 2}V${r1(m - 2 - h + r)}q0 -${r1(r)} ${r1(r)} -${r1(r)}h${r1(b - 2 * r)}q${r1(r)} 0 ${r1(r)} ${r1(r)}V${m - 2}Z" fill="${ICHF}"/>` : `<path d="M${r1(x)} ${m + 2}V${r1(m + 2 + h - r)}q0 ${r1(r)} ${r1(r)} ${r1(r)}h${r1(b - 2 * r)}q${r1(r)} 0 ${r1(r)} -${r1(r)}V${m + 2}Z" fill="${DUF}"/>`; };
  const marken = [0, Math.floor((n - 1) / 2), n - 1], achse = marken.map((i, k) => `<text x="${r1(k === 0 ? L0 : k === 2 ? W : L0 + (i + 0.5) * sx)}" y="${H - 4}" text-anchor="${['start', 'middle', 'end'][k]}">${k === 2 ? 'heute' : dm(daten[i][2].von)}</text>`).join('');
  const linie = (y) => `<path d="M${L0} ${y}H${W}" stroke="#fff4dc" stroke-opacity=".13"/>`;
  el.innerHTML = `<p class="d-lesen" aria-live="polite"></p><svg class="d-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="slider" aria-label="${woche ? 'Woche' : 'Tag'} ablesen" aria-valuemin="1" aria-valuemax="${n}"><rect class="d-wahl" y="6" width="${r1(Math.max(sx, 6))}" height="${H - 26}" rx="4" fill="#fff4dc" opacity=".13"/>${linie(m - 2 - hh)}${linie(m + 2 + hh)}<path d="M${L0} ${m}H${W}" stroke="#fff4dc" stroke-opacity=".45"/><text x="0" y="${m - 2 - hh + 5}">${max}</text><text x="0" y="${m + 5}">0</text><text x="0" y="${m + 2 + hh + 5}">${max}</text>${daten.map((d, i) => teil(d[0], i, 0) + teil(d[1], i, 1)).join('')}${achse}</svg>
    <p class="d-legende"><span><i style="background:${ICHF}"></i>Du</span><span><i style="background:${DUF}"></i>${esc(p.name)}</span><span><i class="punkt"></i>frei</span></p>`;
  const svg = el.querySelector('svg'), lesen = el.querySelector('.d-lesen'), w = (d) => (!d.da ? 'offen' : woche ? `${d.summe}×, ${d.frei} frei` : d.summe ? `${d.summe}×` : 'frei'); let nun = n - 1;
  const zeige = (i) => { nun = Math.max(0, Math.min(n - 1, i)); const d = daten[nun], t = woche ? `${dm(d[2].von)} bis ${dm(d[2].bis)}` : `${WT[d[2].von.getDay()]}, ${dm(d[2].von)}`; lesen.innerHTML = `<b>${t}</b><span>Du ${w(d[0])}</span><span>${esc(p.name)} ${w(d[1])}</span>`; svg.querySelector('.d-wahl').setAttribute('x', r1(L0 + nun * sx - (Math.max(sx, 6) - sx) / 2)); svg.setAttribute('aria-valuenow', nun + 1); svg.setAttribute('aria-valuetext', lesen.textContent); };
  const zu = (e) => zeige(Math.floor((e.clientX - svg.getBoundingClientRect().left - L0) / sx)); zeige(n - 1);
  svg.onpointerdown = zu; svg.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.buttons) zu(e); };
  svg.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 }[e.key]; if (d) { e.preventDefault(); zeige(nun + d); } };

  // Wochentage: Schnitt der eingetragenen Tage, damit fehlende Einträge das Bild nicht verschieben
  const ew = document.querySelector('#d-woche'), schnitt = (x, wt) => { const t = x.reihe.filter((a, i) => a !== null && tagVor(Z.tage - 1 - i).getDay() === wt); return t.length ? t.reduce((a, b2) => a + b2, 0) / t.length : null; };
  const tage = [1, 2, 3, 4, 5, 6, 0].map((wt) => [WT[wt], schnitt(ich, wt), schnitt(p, wt)]), mx = Math.max(0.1, ...tage.flatMap((t) => [t[1] || 0, t[2] || 0]));
  const balken = (v, f) => `<span><i style="width:${v ? Math.max(2, v / mx * 100) : 0}%;background:${f}"></i></span>`, txt = (v) => (v === null ? '–' : komma(v));
  ew.innerHTML = `<ul class="d-woche">${tage.map(([t, a, b2]) => `<li><b>${txt(a)}</b>${balken(a, ICHF)}<em>${t}</em>${balken(b2, DUF)}<b>${txt(b2)}</b></li>`).join('')}</ul>`;
}

// ------------------------------------------------------------------ Bande: einladen und verwalten
export const einladen = (b, gross) => `<div class="v-einladen">${gross ? `<h2>${gross}</h2>` : ''}<button class="v-code" data-tu="kopieren" aria-label="Code ${b.code} kopieren"><small>Code</small><b>${b.code}</b><span>Kopieren</span></button><button class="knopf voll v-breit" data-tu="teilen">Einladen</button></div>`;
export const beitreten = () => `<form class="v-beitritt" id="beitritt" novalidate><h2>Noch keine Bande</h2><p class="leise">Nur deine Bande sieht deine Tage.</p><label for="code">Code</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="7" placeholder="MAUZ-27"><p class="fehler" id="code-fehler" role="alert"></p><button class="knopf voll v-breit">Beitreten</button><button type="button" class="knopf v-breit" data-tu="gruenden">Neue Bande gründen</button></form>`;
export const gruenden = (w) => rahmen('Neue Bande', `<form id="gruendung" novalidate><label for="g-name">Name</label><input id="g-name" maxlength="40" autocomplete="off" value="${esc(w.name)}"><p class="fehler" id="g-fehler" role="alert"></p><fieldset><legend>Zeichen</legend><div class="v-motive">${MOTIVE.map((m) => `<button type="button" data-tu="motiv" data-wert="${m}" aria-pressed="${m === w.zeichen}" aria-label="${MOTIVNAME[m]}">${wimpel(m, 46)}</button>`).join('')}</div></fieldset></form>`, '<button class="knopf voll v-breit" form="gruendung">Gründen</button>');
const NAMEN = { a: 'Mitglieder', b: 'Briefkästen', c: 'Klingelbrett' };
export function bandeBlatt(Z, b, s, offen) {
  const art = ARTEN[Z.art], mitglied = (p) => { const du = p.id === 'ich', auf = offen === p.id; return `<li class="${auf ? 'auf' : ''}${p.name.length > 11 ? ' weit' : ''}"><div class="m-wer">${kater(p, 'fit')}<span><b>${esc(p.name)}</b>${p.leitung ? '<small>Leitung</small>' : ''}</span>${du ? '' : `<button data-tu="mitglied" data-wert="${p.id}" aria-expanded="${auf}" aria-label="${esc(p.name)} verwalten"><i></i><i></i><i></i></button>`}</div>${auf ? `<div class="m-tun"><button class="knopf" data-tu="leitung" data-wert="${p.id}">Leitung übergeben</button><button class="knopf" data-tu="entfernen" data-wert="${p.id}">Entfernen</button></div>` : ''}</li>`; };
  return rahmen(`${wimpel(b.zeichen, 38)}<span>${esc(b.name)}</span>`, `${einladen(b)}<h3>${NAMEN[Z.e]}<span>${b.leute.length}</span></h3><ul class="v-mitglieder m-${Z.e}">${b.leute.map(mitglied).join('')}</ul>
    <h3>Ziel im Januar</h3><div class="v-steller"><button data-tu="ziel" data-wert="-10" aria-label="10 weniger">${SYMBOL.minus}</button><span><b>${s.ziel}</b><small>Tage ${art.ohne}, zusammen</small></span><button data-tu="ziel" data-wert="10" aria-label="10 mehr">${SYMBOL.plus}</button></div>
    <button class="knopf v-breit v-raus" data-tu="verlassen">Bande verlassen</button>`);
}

// ------------------------------------------------------------------ Challenge
export function challengeBlatt(Z, c, alle) {
  const reihe = c.reihe.map((p) => ({ ...p, n: c.tagNr, da: c.tagNr - p.fehlt - (p.heuteOffen ? 1 : 0) })), liste = gekuerzt(reihe, 5, alle);
  const li = (p) => `<li><div class="v-zeile${p.du ? ' du' : ''}">${kater(p, haltung(p))}<span class="v-wer"><b>${esc(p.name)}${p.du ? `<em>${platzText(p)}</em>` : ''}</b><span class="v-meta"><span class="v-da">${ZEICHEN.stift}<i class="nur-vorlesen">eingetragen: </i>${p.da}/${c.tagNr}</span></span></span><strong>${p.frei}</strong></div></li>`;
  return rahmen(`${zeichenSvg(c.art, false, 30)}<span>${ARTEN[c.art].name}-Challenge</span>`, `<div class="ch-kopf">${boris(c.ich && c.ich.platz <= 3 ? 'feiert' : 'fit')}<div><b>${c.ich ? platzText(c.ich) : 'Du bist nicht dabei'}</b><small>Tag ${c.tagNr} von ${c.dauer}</small>${chLauf(c)}</div></div>
    <ul class="v-liste">${liste.map((p) => (p ? li(p) : '<li class="v-luecke" aria-hidden="true"><i></i><i></i><i></i></li>')).join('')}</ul>${liste.length < reihe.length ? `<button class="knopf v-breit" data-tu="ch-alle">Alle ${reihe.length} zeigen</button>` : ''}${c.ich ? '<button class="knopf v-breit v-raus" data-tu="ch-raus">Challenge verlassen</button>' : ''}`);
}
export const frage = (titel, text, tu, wert, knopf) => rahmen(titel, `<p class="v-frage">${text}</p>`, `<button class="knopf" data-tu="zurueck">Abbrechen</button><button class="knopf voll" data-tu="${tu}" data-wert="${wert}">${knopf}</button>`);

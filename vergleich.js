/* Purrpose – Vergleich („Siegertreppe“): Rangfolge, gemeinsames Ziel und alle Zeichnungen dafür. Nur Rechnung und Text, die Oberfläche steht in app.js, Regeln in DESIGN.md.
 * Eine Person hier: { id, name, du, zaehlt, tage: { 'JJJJ-MM-TT': Anzahl }, vor, ziele, nr } für genau eine Art. Tests: tests/vergleich.test.mjs (Browser), tests/rang.test.mjs (Rechnung) */
import { n as r1, licht, zeichenSvg, SYMBOL, DACH, WAND } from './welt/formen.js?v=40';
import { turm, dach, fenster, zustand, zielMond, fahne } from './welt/haeuser.js?v=40';
import { ARTEN } from './arten.js?v=40';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const mz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
export const freiText = (n) => mz(n, 'freier Tag', 'freie Tage');
export const platzText = (p) => (p.platz ? `Platz ${p.platz}${p.geteilt ? ', geteilt' : ''}` : 'Noch ohne Platz');
/** Die Zahl des Platzes steht nur vorn und bei einem selbst: Wer hinten liegt, wird nicht vorgeführt */
const zeigtPlatz = (p) => !!p.platz && (p.du || p.platz <= 3);

// ------------------------------------------------------------------ Rangfolge
/** Platz nur nach freien Tagen: gleiche Zahl, gleicher Platz. Ohne Einträge gibt es keinen, und wer die Art nicht zählt, steht für sich.
 * mit = mit Platz, der Reihe nach · leer = zählt, aber nichts eingetragen · fern = zählt das nicht */
export function rangfolge(L, leute, n, heute) {
  const ps = leute.filter((p) => p.zaehlt), v = L.vergleich(ps, n, heute), nachName = (a, b) => a.name.localeCompare(b.name, 'de');
  const alle = ps.map((p, i) => ({ ...p, n, frei: v.rauchfrei[i], da: v.eingetragen[i], serie: v.serien[i], summe: v.summen[i], tag: v.tage.map((t) => ({ iso: t.iso, wert: t.werte[i], z: zustand(t.werte[i], L.grenzeAm(p.ziele, t.iso)) })) }));
  // Heute läuft noch: Der Tag fehlt erst, wenn er vorbei ist
  for (const p of alle) p.luecke = p.tag.slice(0, -1).some((t) => t.wert === null);
  const mit = alle.filter((p) => p.da).sort((a, b) => b.frei - a.frei || b.da - a.da || b.serie - a.serie || nachName(a, b));
  mit.forEach((p, i) => { p.platz = !i ? 1 : mit[i - 1].platz + (mit[i - 1].frei === p.frei ? 0 : 1); });   // 1, 2, 2, 3
  if (leute.length === 1) mit.forEach((p) => { p.platz = 0; });   // allein gibt es nichts zu gewinnen
  const je = {}; for (const p of mit) je[p.platz] = (je[p.platz] || 0) + 1; for (const p of mit) p.geteilt = je[p.platz] > 1;
  return { mit, leer: alle.filter((p) => !p.da).sort(nachName), fern: leute.filter((p) => !p.zaehlt).sort(nachName), ich: alle.find((p) => p.du) };
}
/** Auf den Türmen stehen die ersten drei. Sind es genau vier, alle vier, sonst bliebe unten eine einzelne Person übrig */
export const aufTuermen = (mit) => (mit.length === 4 ? 4 : Math.min(3, mit.length));
/** Große Listen zeigen zuerst den Anfang und die Nachbarn. null = Lücke */
export function gekuerzt(liste, oben, alle) {
  if (alle || liste.length <= oben + 5) return liste;
  const i = liste.findIndex((p) => p.du), zeigen = new Set([...Array(oben).keys(), ...(i < 0 ? [] : [i - 1, i, i + 1])].filter((k) => k >= 0 && k < liste.length)), aus = []; let davor = -1;
  [...zeigen].sort((a, b) => a - b).forEach((k) => { if (k === davor + 2) aus.push(liste[k - 1]); else if (k > davor + 1) aus.push(null); aus.push(liste[k]); davor = k; });
  return aus;
}

// ------------------------------------------------------------------ Gemeinsames Ziel: freie Tage aller, die die Art zählen, im Monat
/** m = 'JJJJ-MM'. Liefert { Person: freie Tage } */
export const freiImMonat = (leute, m, hIso) => Object.fromEntries(leute.filter((p) => p.zaehlt).map((p) => [p.id, Object.entries(p.tage).filter(([k, x]) => x === 0 && k.startsWith(m) && k <= hIso).length]));
const tageIm = (m) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
export const monatDavor = (m) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const monatName = (m) => MONATE[+m.slice(5) - 1];
/** Höchstens so viele freie Tage gehen überhaupt (die Datenbank nimmt bis 1550) */
export const zielGrenze = (anzahl, m) => Math.max(1, Math.min(1550, anzahl * tageIm(m)));
/** Vorschlag: so viel wie im Vormonat je Person, mal alle, die mitmachen, und ein Zehntel mehr. Ohne Vormonat die Hälfte der Tage */
export function vorschlag(leute, m) {
  const mit = leute.filter((p) => p.zaehlt), davor = monatDavor(m), war = mit.filter((p) => Object.keys(p.tage).some((k) => k.startsWith(davor))), frei = Object.values(freiImMonat(war, davor, davor + '-31')).reduce((a, x) => a + x, 0);
  const quote = war.length ? frei / war.length / tageIm(davor) * 1.1 : 0.5, moeglich = mit.length * tageIm(m), schritt = mit.length > 3 ? 10 : 5;
  return Math.max(1, Math.min(zielGrenze(mit.length, m), Math.max(schritt, Math.round(Math.min(0.95, Math.max(0.15, quote)) * moeglich / schritt) * schritt)));
}
/** ziele = von der Datenbank, [{ art, monat: 'JJJJ-MM-01', tage }]. vorschlag = true: Die Leitung hat noch keines gesetzt */
export function gemeinsam(leute, ziele, art, m, hIso) {
  const je = freiImMonat(leute, m, hIso), fest = (ziele || []).find((z) => z.art === art && z.monat.slice(0, 7) === m), summe = Object.values(je).reduce((a, x) => a + x, 0), ziel = fest ? fest.tage : vorschlag(leute, m);
  return { art, monat: m, je, summe, ziel, vorschlag: !fest, mit: Object.keys(je).length, geschafft: summe >= ziel };
}
/**
 * Soll jetzt gefeiert werden? Gemerkt wird je Gerät, wie viele freie Tage jede Person beim letzten Blick hatte.
 * Gefeiert wird nur, wenn ein neuer freier Tag dazukam. Wächst die Summe, weil jemand dazukommt (oder das Ziel sinkt), wartet die Feier auf den nächsten.
 * alt = { je, aus } oder nichts · bekannt = Personen, die dieses Gerät aus der Bande schon kennt, null = es kennt die Bande noch nicht
 */
export function feierPruefen(g, alt, bekannt) {
  const vor = (p) => (alt && alt.je[p] !== undefined ? alt.je[p] : bekannt && bekannt.includes(p) && !alt ? 0 : null), kenne = Object.keys(g.je).filter((p) => vor(p) !== null);
  const neu = kenne.some((p) => g.je[p] > vor(p)), ohneNeue = kenne.reduce((a, p) => a + g.je[p], 0), aus = !!(alt && alt.aus), los = !aus && !g.vorschlag && g.geschafft && neu && ohneNeue >= g.ziel;
  return { los, merke: { je: g.je, aus: aus || los } };
}

// ------------------------------------------------------------------ Teile
const katerPlatz = (p) => `<span class="v-kater" data-kater="${esc(p.id)}"></span>`;
/** Die ruhige Zeile: Blitz = Serie ab 2, Stift = vergangene Tage fehlen. Die genauen Zahlen stehen im Zweiervergleich und in der Ansage. Auf dem Turm bleibt sie auch leer stehen, damit alle gleich hoch sind */
const meta = (p) => `<span class="v-meta">${p.da ? `${p.serie > 1 ? `<span class="v-da v-serie">${SYMBOL.blitz}${p.serie}</span>` : ''}${p.luecke ? `<span class="v-da v-fehlt">${SYMBOL.stift}</span>` : ''}` : '<span>Noch nichts eingetragen</span>'}</span>`;
const platzSchild = (p) => (zeigtPlatz(p) ? `<em${p.platz === 1 ? ' class="eins"' : ''}>${p.platz}</em>` : '');
export const ansage = (p, tun = true) => `${p.du ? 'Du' : p.name}: ${[zeigtPlatz(p) && platzText(p), p.da ? freiText(p.frei) : 'noch nichts eingetragen', p.serie > 1 && `Serie ${p.serie}`, p.da && p.luecke && `${p.da} von ${p.n} Tagen eingetragen`].filter(Boolean).join(', ')}.${!tun ? '' : p.du ? ' Boris antippen' : ' Mit dir vergleichen'}`;

/** Kleines Fenster in den Zeilen, dieselbe Sprache wie auf Start: frei = helles Fenster mit Kreuz, in der Grenze = Vorhang halb zu, nicht frei = Vorhang zu, offen = nur der Umriss.
 * Alle Fenster eines Zustands sind zusammen eine Form, sonst wären es bei 50 Personen 1500 einzelne */
function fensterchen(tag, art, sp, b, h, lx, ly) {
  const d = { frei: '', kreuz: '', drin: '', zu: '', falte: '', offen: '' }, r = b * 0.34, bogen = (x, y, B, H, R) => `M${r1(x)} ${r1(y + H)}V${r1(y + R)}Q${r1(x)} ${r1(y)} ${r1(x + B / 2)} ${r1(y)}Q${r1(x + B)} ${r1(y)} ${r1(x + B)} ${r1(y + R)}V${r1(y + H)}Z`;
  tag.forEach(({ z }, i) => {
    const x = (i % sp) * (b + lx), y = Math.floor(i / sp) * (h + ly), voll = bogen(x, y, b, h, r);
    if (z === 'frei' || z === 'drin') d.frei += voll;
    if (z === 'frei') d.kreuz += `M${r1(x + b / 2)} ${r1(y)}V${r1(y + h)}M${r1(x)} ${r1(y + h * 0.45)}H${r1(x + b)}`;
    else if (z === 'drin') d.drin += `M${r1(x)} ${r1(y + h)}V${r1(y + r)}Q${r1(x)} ${r1(y + 0.4)} ${r1(x + b * 0.36)} ${r1(y)}V${r1(y + h)}ZM${r1(x + b)} ${r1(y + h)}V${r1(y + r)}Q${r1(x + b)} ${r1(y + 0.4)} ${r1(x + b * 0.64)} ${r1(y)}V${r1(y + h)}Z`;
    else if (z === 'zu' || z === 'drueber') { d.zu += voll; d.falte += `M${r1(x + b / 2)} ${r1(y + h * 0.12)}L${r1(x + b * 0.7)} ${r1(y + h)}H${r1(x + b * 0.3)}Z`; }
    else d.offen += bogen(x + 0.7, y + 0.7, b - 1.4, h - 1.4, r);
  });
  const B = sp * (b + lx) - lx, zeilen = Math.ceil(tag.length / sp), H = zeilen * (h + ly) - ly;
  return [B, H, `<path d="${d.frei}" fill="${licht(art)[1]}"/><path d="${d.kreuz}" stroke="#2a2468" stroke-width="1.2" fill="none"/><path d="${d.drin}" fill="#b87cc6"/><path d="${d.zu}" fill="#b87cc6"/><path d="${d.falte}" fill="#4a2f72"/><path d="${d.offen}" fill="none" stroke="#a79fdc" stroke-width="1.3"/>`];
}
/** 90 Tage: ein Feld je Woche, das sich von unten mit den freien Tagen füllt. Der Vorhang dahinter heißt: eingetragen, aber nicht frei. Ganz ohne Einträge bleibt der Umriss */
function wochenfelder(tag, art, b, h, lx) {
  const wochen = Math.ceil(tag.length / 7), d = { hell: '', zu: '', offen: '' };
  for (let w = 0; w < wochen; w++) {
    const bis = tag.length - (wochen - 1 - w) * 7, t = tag.slice(Math.max(0, bis - 7), bis), frei = t.filter((x) => x.wert === 0).length, da = t.some((x) => x.wert !== null), x = w * (b + lx), f = (h - 2) * frei / t.length;
    d.offen += `M${r1(x + 0.7)} 2.7a2 2 0 0 1 2-2H${r1(x + b - 2.7)}a2 2 0 0 1 2 2V${r1(h - 0.7)}H${r1(x + 0.7)}Z`;
    if (da) d.zu += `M${r1(x + 1.4)} 1.4H${r1(x + b - 1.4)}V${r1(h - 1)}H${r1(x + 1.4)}Z`; if (f) d.hell += `M${r1(x + 1)} ${r1(h - 1 - f)}H${r1(x + b - 1)}V${r1(h - 1)}H${r1(x + 1)}Z`;
  }
  return [wochen * (b + lx) - lx, h, `<path d="${d.zu}" fill="#6a3f86"/><path d="${d.hell}" fill="${licht(art)[1]}"/><path d="${d.offen}" fill="none" stroke="#a79fdc" stroke-width="1.3"/>`];
}
export function streifen(p, art) {
  const [B, H, innen] = p.n > 30 ? wochenfelder(p.tag, art, 13, 26, 3) : p.n > 7 ? fensterchen(p.tag, art, 15, 11, 13, 3, 4) : fensterchen(p.tag, art, 7, 17, 20, 6, 0);
  return `<svg class="v-streifen" width="${B}" height="${r1(H)}" viewBox="0 0 ${B} ${r1(H)}" aria-hidden="true">${innen}</svg>`;
}
const knopf = (p, klasse, innen) => `<button type="button" class="${klasse}${p.du ? ' du' : ''}" data-person="${esc(p.id)}" aria-label="${esc(ansage(p))}">${innen}</button>`;
const wer = (p) => (p.du ? 'Du' : p.name);
export const zeile = (p, art) => `<li>${knopf(p, 'v-zeile', `${katerPlatz(p)}<span class="v-wer"><b><span>${esc(wer(p))}</span>${platzSchild(p)}</b>${p.da ? streifen(p, art) : ''}${meta(p)}</span>${p.da ? `<strong>${p.frei}</strong>` : ''}`)}</li>`;
const LUECKE = '<li class="v-luecke" aria-hidden="true"><i></i><i></i><i></i></li>';

/** Unter den Türmen: erst alle mit Platz, dann wer noch nichts eingetragen hat, am Ende ruhig die anderen */
export function liste(r, art, alle) {
  const rest = r.mit.slice(aufTuermen(r.mit)), z = gekuerzt(rest, 5, alle);
  return `${rest.length ? `<ul class="v-liste" aria-label="Die Nächsten">${z.map((p) => (p ? zeile(p, art) : LUECKE)).join('')}</ul>` : ''}${z.length < rest.length ? `<button type="button" class="knopf v-breit" data-vgl="alle">Alle ${r.mit.length} zeigen</button>` : ''}${r.leer.length ? `<ul class="v-liste" aria-label="Noch nichts eingetragen">${r.leer.map((p) => zeile(p, art)).join('')}</ul>` : ''}${
    r.fern.length ? `<ul class="v-liste v-fern" aria-label="Zählt das nicht">${r.fern.map((p) => `<li><b>${esc(p.name)}</b><span>zählt das nicht</span></li>`).join('')}</ul>` : ''}`;
}

/** Die ersten drei: zweiter, erster, dritter. Bei Gleichstand sind die Türme gleich hoch und tragen dieselbe Zahl. max = Platz für einen Turm */
export function tuerme(r, art, { b, max, kb }) {
  const oben = r.mit.slice(0, aufTuermen(r.mit)), [x, y, z, q] = oben, n = r.ich ? r.ich.n : 30, sp = n > 30 ? Math.floor((b - 12) / 11) : n > 7 ? (b > 84 ? 4 : 3) : 2, stufe = Math.max(4, Math.min(34, (max - 76) / Math.ceil(n / sp)));
  return [y, x, z, q].filter(Boolean).map((p) => `<li style="width:${b + 14}px">${knopf(p, 'v-turm', `<span class="v-bau"><span class="v-oben${p.platz === 1 ? ' vorn' : ''}" style="width:${b}px">${p.platz === 1 ? fahne(Math.round(kb * 1.16) + 34) : ''}<span class="v-kater" data-kater="${esc(p.id)}" style="width:${kb}px"></span></span>${turm(art, p.frei, p.nr, { b, sp, stufe, platz: zeigtPlatz(p) ? p.platz : 0 })}</span><span class="schrift"><strong>${p.frei}</strong><b>${esc(wer(p))}</b>${p.da ? meta(p) : '<span class="v-meta"></span>'}</span>`)}</li>`).join('');
}
/** Noch niemand daneben: zwei dunkle Dächer, auf denen Platz ist */
export const freierTurm = (b, h) => `<li class="v-frei" aria-hidden="true" style="width:${b + 14}px"><svg width="${b + 12}" height="${h}" viewBox="-6 0 ${b + 12} ${h}"><rect y="8" width="${b}" height="${h}" fill="#221f5c"/><rect x="-6" width="${b + 12}" height="18" rx="7" fill="#4a4199"/></svg></li>`;
/** Der eigene Platz in einer Zeile */
export const meinPlatz = (p, bild) => `<span class="v-kater">${bild}</span><b>${!p.da ? 'Noch nichts eingetragen' : p.platz ? `Platz ${p.platz}` : 'Noch ohne Platz'}</b>${p.da ? `<span>${freiText(p.frei)}</span>` : ''}`;
export const zielKarte = (g, leitung) => { const innen = `${zielMond(g.summe / g.ziel, 44, false)}<span><b>${g.summe} von ${g.ziel}</b><small>zusammen ${ARTEN[g.art].ohne} im ${monatName(g.monat)}${g.vorschlag ? ', Vorschlag' : g.geschafft ? ', geschafft' : ''}</small></span>`; return leitung ? `<button type="button" class="v-karte" data-bande="ziel">${innen}${SYMBOL.rechts}</button>` : `<div class="v-karte">${innen}</div>`; };

// ------------------------------------------------------------------ Zweiervergleich: zwei Häuser, darin ein Fenster je Tag
const ICHF = '#ffdf8a', DUF = '#9f92f2', komma = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
/** In der Grenze und darüber sehen hier aus wie auf Start, nur ohne den Balken: Über andere steht kein Urteil */
const ruhig = (z) => (z === 'drueber' ? 'zu' : z);
/** Jedes Fenster gibt es einmal als Vorlage, danach nur noch <use> */
export const vorlagen = (art) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${['frei', 'drin', 'zu', 'offen'].map((z, i) => `<symbol id="vgl-w-${z}" viewBox="-2 -2 34 42">${z === 'offen' ? '<path d="M1.5 36.5V11Q1.5 1.5 15 1.5Q28.5 1.5 28.5 11V36.5Z" fill="none" stroke="#a79fdc" stroke-width="2.6"/>' : fenster(art, z, 30, 38, { k: 'v' + i })}</symbol>`).join('')}</svg>`;
function haus(p, art, nr) {
  const b = 138, B = b + 20, dh = 34, wand = 124, H = dh + wand, sp = p.n > 30 ? 10 : p.n > 7 ? 6 : 4, zeilen = Math.ceil(p.n / sp), sx = (b - 22) / sp, sy = (wand - 20) / zeilen, g = Math.min(sx * 0.9, sy * 0.92 * 0.81), v = g * 42 / 34;
  const f = p.tag.map(({ z }, i) => `<use href="#vgl-w-${ruhig(z)}" x="${r1(21 + (i % sp) * sx + (sx - g) / 2)}" y="${r1(dh + 10 + Math.floor(i / sp) * sy + (sy - v) / 2)}" width="${r1(g)}" height="${r1(v)}"/>`).join('');
  return `<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true"><rect x="${r1(10 + b * 0.74)}" y="4" width="16" height="${dh}" rx="5" fill="${p.du ? '#b8518a' : DACH[(nr + 1) % 5]}"/><rect x="10" y="${dh - 8}" width="${b}" height="${wand + 8}" fill="${p.du ? '#423a96' : WAND[nr % 5]}"/>${dach(p.du ? 1 : [0, 2, 3, 1][nr % 4], 10, b, dh, p.du ? '#e0685f' : DACH[1 + nr % 4], dh - 6)}${f}</svg>`;
}
export function duell(ich, p, art) {
  const T = ARTEN[art], zahl = (t, a, b) => `<div><dd>${a}</dd><dt>${t}</dt><dd>${b}</dd></div>`, zst = new Set([...ich.tag, ...p.tag].map((t) => ruhig(t.z)));
  const kopf = `<div class="d-bild">${[ich, p].map((x) => `<div><button type="button" class="v-kater kater-tipp" data-kater="${esc(x.id)}"></button>${haus(x, art, x.nr)}</div>`).join('')}</div><div class="d-namen"><b><i style="background:${ICHF}"></i>Du</b><b>${esc(p.name)}<i style="background:${DUF}"></i></b></div>
    <p class="d-legende">${[['frei', 'frei'], ['drin', 'in der Grenze'], ['zu', 'nicht frei'], ['offen', 'offen']].filter(([z]) => zst.has(z)).map(([z, t]) => `<span><svg width="17" height="21" aria-hidden="true"><use href="#vgl-w-${z}" width="17" height="21"/></svg>${t}</span>`).join('')}</p>`;
  if (!p.da) return `${vorlagen(art)}${kopf}<p class="d-leer">Noch nichts eingetragen</p>`;
  return `${vorlagen(art)}${kopf}<dl class="d-zahlen">${zahl('freie Tage', ich.frei, p.frei)}${zahl(SYMBOL.blitz + 'Serie', ich.serie, p.serie)}${ich.luecke || p.luecke ? zahl(SYMBOL.stift + 'eingetragen', `${ich.da}/${ich.n}`, `${p.da}/${p.n}`) : ''}${zahl(T.getan, `${ich.summe}×`, `${p.summe}×`)}</dl>
    <h3>Pro Tag</h3><div id="vgl-tag"></div><h3>Schnitt je Wochentag</h3><div id="vgl-woche">${wochentage(ich, p)}</div>`;
}
const datum = (iso) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)), dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
/** Schnitt der eingetragenen Tage im Zeitraum, damit fehlende Einträge das Bild nicht verschieben */
function wochentage(ich, p) {
  const schnitt = (x, wt) => { const t = x.tag.filter((a) => a.wert !== null && datum(a.iso).getDay() === wt); return t.length ? t.reduce((a, y) => a + y.wert, 0) / t.length : null; };
  const t = [1, 2, 3, 4, 5, 6, 0].map((wt) => [WT[wt], schnitt(ich, wt), schnitt(p, wt)]), mx = Math.max(0.1, ...t.flatMap((x) => [x[1] || 0, x[2] || 0])), balken = (v, f) => `<span><i style="width:${v ? Math.max(3, r1(v / mx * 100)) : 0}%;background:${f}"></i></span>`, txt = (v) => (v === null ? '–' : komma(v));
  return `<ul class="d-woche">${t.map(([w, a, b]) => `<li aria-label="${w}: du ${txt(a)}, ${esc(p.name)} ${txt(b)}"><b>${txt(a)}</b>${balken(a, ICHF)}<em>${w}</em>${balken(b, DUF)}<b>${txt(b)}</b></li>`).join('')}</ul>`;
}
/** Gespiegelt: du nach oben, die andere Person nach unten, beide im selben Maß. Antippen, ziehen oder Pfeiltasten lesen einen Tag ab */
export function tagesbild(el, ich, p) {
  const W = el.clientWidth, n = ich.n, zwei = [ich, p], max = Math.max(1, ...zwei.flatMap((x) => x.tag.map((t) => t.wert || 0))), H = 196, L0 = 22, m = 88, hh = 72, sx = (W - L0) / n, b = Math.min(24, Math.max(2, sx - 2)); if (!W) return;
  const teil = (wert, i, k) => { if (wert === null) return ''; const x = L0 + i * sx + (sx - b) / 2, h = wert / max * hh, oben = !k, r = Math.min(4, b / 2, h); if (!wert) return `<circle cx="${r1(x + b / 2)}" cy="${oben ? m - 7 : m + 7}" r="${r1(Math.min(3, Math.max(1.3, b / 2)))}" fill="#fff4dc"/>`;
    return oben ? `<path d="M${r1(x)} ${m - 2}V${r1(m - 2 - h + r)}q0 -${r1(r)} ${r1(r)} -${r1(r)}h${r1(b - 2 * r)}q${r1(r)} 0 ${r1(r)} ${r1(r)}V${m - 2}Z" fill="${ICHF}"/>` : `<path d="M${r1(x)} ${m + 2}V${r1(m + 2 + h - r)}q0 ${r1(r)} ${r1(r)} ${r1(r)}h${r1(b - 2 * r)}q${r1(r)} 0 ${r1(r)} -${r1(r)}V${m + 2}Z" fill="${DUF}"/>`; };
  const achse = [0, Math.floor((n - 1) / 2), n - 1].map((i, k) => `<text x="${r1(k === 0 ? L0 : k === 2 ? W : L0 + (i + 0.5) * sx)}" y="${H - 4}" text-anchor="${['start', 'middle', 'end'][k]}">${k === 2 ? 'heute' : dm(datum(ich.tag[i].iso))}</text>`).join(''), linie = (y) => `<path d="M${L0} ${y}H${W}" stroke="#fff4dc" stroke-opacity=".13"/>`;
  el.innerHTML = `<p class="d-lesen" aria-hidden="true"></p><svg class="d-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="slider" aria-label="Tag ablesen" aria-valuemin="1" aria-valuemax="${n}"><rect class="d-wahl" y="6" width="${r1(Math.max(sx, 6))}" height="${H - 26}" rx="4" fill="#fff4dc" opacity=".13"/>${linie(m - 2 - hh)}${linie(m + 2 + hh)}<path d="M${L0} ${m}H${W}" stroke="#fff4dc" stroke-opacity=".45"/><text x="0" y="${m - 2 - hh + 5}">${max}</text><text x="0" y="${m + 5}">0</text><text x="0" y="${m + 2 + hh + 5}">${max}</text>${ich.tag.map((t, i) => teil(t.wert, i, 0) + teil(p.tag[i].wert, i, 1)).join('')}${achse}</svg><p class="d-legende"><span><i style="background:${ICHF}"></i>Du</span><span><i style="background:${DUF}"></i>${esc(p.name)}</span><span><i class="punkt"></i>frei</span></p>`;
  const svg = el.querySelector('svg'), lesen = el.querySelector('.d-lesen'), w = (x) => (x === null ? 'offen' : x ? `${x}×` : 'frei'); let nun = n - 1;
  const zeige = (i) => { nun = Math.max(0, Math.min(n - 1, i)); const d = datum(ich.tag[nun].iso); lesen.innerHTML = `<b>${WT[d.getDay()]}, ${dm(d)}</b><span>Du ${w(ich.tag[nun].wert)}</span><span>${esc(p.name)} ${w(p.tag[nun].wert)}</span>`; svg.querySelector('.d-wahl').setAttribute('x', r1(L0 + nun * sx - (Math.max(sx, 6) - sx) / 2)); svg.setAttribute('aria-valuenow', nun + 1); svg.setAttribute('aria-valuetext', `${WT[d.getDay()]}, ${dm(d)}: Du ${w(ich.tag[nun].wert)}, ${p.name} ${w(p.tag[nun].wert)}`); };
  const zu = (e) => zeige(Math.floor((e.clientX - svg.getBoundingClientRect().left - L0) / sx)); zeige(n - 1);
  svg.onpointerdown = zu; svg.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.buttons) zu(e); };
  svg.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); zeige(nun + d); } };
}

// ------------------------------------------------------------------ Challenge als Karte: Antippen öffnet das Blatt mit allem
/** Ein Strich je Tag der Challenge, vergangene leuchten */
const lauf = (tagNr, dauer) => `<span class="v-lauf" role="img" aria-label="Tag ${tagNr} von ${dauer}">${Array.from({ length: Math.min(30, dauer) }, (_, i) => `<i class="${i < Math.round(tagNr * Math.min(30, dauer) / dauer) ? 'an' : ''}"></i>`).join('')}</span>`;
export const challengeKarte = ({ art, titel, text, leise = '', fahne: f, tagNr, dauer }) => `<button type="button" class="v-karte" data-ch="auf">${zeichenSvg(art, false, 34)}<span><b>${esc(titel)}</b><small>${f ? SYMBOL.fahne : ''}${esc(text)}${leise ? `<span class="nur-vorlesen">${esc(leise)}</span>` : ''}</small>${tagNr ? lauf(tagNr, dauer) : ''}</span>${SYMBOL.rechts}</button>`;

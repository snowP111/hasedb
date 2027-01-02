/* Purrpose – Vergleich („Siegertreppe“): Rangfolge, gemeinsames Ziel und alle Zeichnungen dafür. Nur Rechnung und Text, die Oberfläche steht in app.js, Regeln in DESIGN.md.
 * Eine Person hier: { id, name, du, zaehlt, tage: { 'JJJJ-MM-TT': Anzahl }, vor, ziele, nr } für genau eine Art. Tests: tests/vergleich.test.mjs (Browser), tests/rang.test.mjs (Rechnung) */
import { n as r1, licht, zeichenSvg, SYMBOL, DACH, WAND } from './welt/formen.js?v=41';
import { turm, dach, fenster, zustand, zielMond, fahne } from './welt/haeuser.js?v=41';
import { ARTEN } from './arten.js?v=41';
import { motivSvg } from './bande.js?v=41';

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
/** Jemand hat dich angestupst */
const abdruck = `<span class="v-pfote">${motivSvg('pfote')}</span>`;
const katerPlatz = (p) => `<span class="v-kater" data-kater="${esc(p.id)}"></span>`;
/** Die ruhige Zeile: Blitz = Serie ab 2, Stift = vergangene Tage fehlen. Die genauen Zahlen stehen im Zweiervergleich und in der Ansage. Auf dem Turm bleibt sie auch leer stehen, damit alle gleich hoch sind */
const meta = (p) => `<span class="v-meta">${p.da ? `${p.serie > 1 ? `<span class="v-da v-serie">${SYMBOL.blitz}${p.serie}</span>` : ''}${p.luecke ? `<span class="v-da v-fehlt">${SYMBOL.stift}</span>` : ''}` : '<span>Noch nichts eingetragen</span>'}</span>`;
const platzSchild = (p) => (zeigtPlatz(p) ? `<em${p.platz === 1 ? ' class="eins"' : ''}>${p.platz}</em>` : '');
export const ansage = (p, tun = true) => `${p.du ? 'Du' : p.name}: ${[zeigtPlatz(p) && platzText(p), p.da ? freiText(p.frei) : 'noch nichts eingetragen', p.serie > 1 && `Serie ${p.serie}`, p.da && p.luecke && `${p.da} von ${p.n} Tagen eingetragen`].filter(Boolean).join(', ')}.${p.pfote ? ` ${p.pfote}.` : ''}${!tun ? '' : p.du ? ' Boris antippen' : ' Mit dir vergleichen'}`;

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
export const zeile = (p, art) => `<li>${knopf(p, 'v-zeile', `${katerPlatz(p)}<span class="v-wer"><b><span>${esc(wer(p))}</span>${platzSchild(p)}${p.pfote ? abdruck : ''}</b>${p.da ? streifen(p, art) : ''}${meta(p)}</span>${p.da ? `<strong>${p.frei}</strong>` : ''}`)}</li>`;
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
  return [y, x, z, q].filter(Boolean).map((p) => `<li style="width:${b + 14}px">${knopf(p, 'v-turm', `<span class="v-bau"><span class="v-oben${p.platz === 1 ? ' vorn' : ''}" style="width:${b}px">${p.platz === 1 ? fahne(Math.round(kb * 1.16) + 34) : ''}<span class="v-kater" data-kater="${esc(p.id)}" style="width:${kb}px"></span></span>${turm(art, p.frei, p.nr, { b, sp, stufe, platz: zeigtPlatz(p) ? p.platz : 0, pfote: !!p.pfote })}</span><span class="schrift"><strong>${p.frei}</strong><b>${esc(wer(p))}</b>${p.da ? meta(p) : '<span class="v-meta"></span>'}</span>`)}</li>`).join('');
}
/** Noch niemand daneben: zwei dunkle Dächer, auf denen Platz ist */
export const freierTurm = (b, h) => `<li class="v-frei" aria-hidden="true" style="width:${b + 14}px"><svg width="${b + 12}" height="${h}" viewBox="-6 0 ${b + 12} ${h}"><rect y="8" width="${b}" height="${h}" fill="#221f5c"/><rect x="-6" width="${b + 12}" height="18" rx="7" fill="#4a4199"/></svg></li>`;
/** Der eigene Platz in einer Zeile */
export const meinPlatz = (p, bild) => `<span class="v-kater">${bild}</span><b>${!p.da ? 'Noch nichts eingetragen' : p.platz ? `Platz ${p.platz}` : 'Noch ohne Platz'}${p.pfote ? abdruck : ''}</b>${p.da ? `<span>${freiText(p.frei)}</span>` : ''}`;
export const zielKarte = (g, leitung) => { const innen = `${zielMond(g.summe / g.ziel, 44, false)}<span><b>${g.summe} von ${g.ziel}</b><small>zusammen ${ARTEN[g.art].ohne} im ${monatName(g.monat)}${g.vorschlag ? ', Vorschlag' : g.geschafft ? ', geschafft' : ''}</small></span>`; return leitung ? `<button type="button" class="v-karte" data-bande="ziel">${innen}${SYMBOL.rechts}</button>` : `<div class="v-karte">${innen}</div>`; };

// ------------------------------------------------------------------ Zweiervergleich: zwei Häuser, darin ein Fenster je Tag
const ICHF = '#ffdf8a', DUF = '#b3a4ff', LEISE = ['#a8997f', '#8b80d6'], komma = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
/** In der Grenze und darüber sehen hier aus wie auf Start, nur ohne den Balken: Über andere steht kein Urteil */
const ruhig = (z) => (z === 'drueber' ? 'zu' : z);
/** Jedes Fenster gibt es einmal als Vorlage, danach nur noch <use> */
export const vorlagen = (art) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${['frei', 'drin', 'zu', 'offen'].map((z, i) => `<symbol id="vgl-w-${z}" viewBox="-2 -2 34 42">${z === 'offen' ? '<path d="M1.5 36.5V11Q1.5 1.5 15 1.5Q28.5 1.5 28.5 11V36.5Z" fill="none" stroke="#a79fdc" stroke-width="2.6"/>' : fenster(art, z, 30, 38, { k: 'v' + i })}</symbol>`).join('')}</svg>`;
/** Lage der Fenster in einem Haus, auch zum Ablesen mit dem Finger */
const HAUS = { b: 138, B: 158, dh: 34, H: 158 };
const raster = (n) => { const sp = n > 30 ? 10 : n > 7 ? 6 : 4, zeilen = Math.ceil(n / sp); return { sp, zeilen, sx: (HAUS.b - 22) / sp, sy: (HAUS.H - HAUS.dh - 20) / zeilen }; };
/** Welcher Tag liegt an dieser Stelle im Haus? x und y in Einheiten der Zeichnung, daneben gilt das nächste Fenster */
export function tagBei(x, y, n) { const r = raster(n), zw = (w, m) => Math.max(0, Math.min(m, Math.floor(w))); return Math.min(n - 1, zw((y - HAUS.dh - 10) / r.sy, r.zeilen - 1) * r.sp + zw((x - 21) / r.sx, r.sp - 1)); }
function haus(p, art, nr) {
  const { b, B, dh, H } = HAUS, { sp, sx, sy } = raster(p.n), g = Math.min(sx * 0.9, sy * 0.92 * 0.81), v = g * 42 / 34;
  const f = p.tag.map(({ z }, i) => `<use href="#vgl-w-${ruhig(z)}" x="${r1(21 + (i % sp) * sx + (sx - g) / 2)}" y="${r1(dh + 10 + Math.floor(i / sp) * sy + (sy - v) / 2)}" width="${r1(g)}" height="${r1(v)}"/>`).join('');
  return `<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true"><rect x="${r1(10 + b * 0.74)}" y="4" width="16" height="${dh}" rx="5" fill="${p.du ? '#b8518a' : DACH[(nr + 1) % 5]}"/><rect x="10" y="${dh - 8}" width="${b}" height="${H - dh + 8}" fill="${p.du ? '#423a96' : WAND[nr % 5]}"/>${dach(p.du ? 1 : [0, 2, 3, 1][nr % 4], 10, b, dh, p.du ? '#e0685f' : DACH[1 + nr % 4], dh - 6)}${f}<rect class="d-wahl" width="${r1(g + 2)}" height="${r1(v + 2)}" rx="${r1(g * 0.3)}" fill="none" stroke="#fff4dc" stroke-width="2.4" hidden/></svg>`;
}
/** Schnitt der eingetragenen Tage, damit fehlende Einträge das Bild nicht verschieben. null = nichts eingetragen */
const schnitt = (tag) => { const t = tag.filter((x) => x.wert !== null); return t.length ? t.reduce((a, x) => a + x.wert, 0) / t.length : null; };
const rund = (x) => (x === null ? null : Math.round(x * 10) / 10), zahlen = (x) => (x === null ? '–' : komma(x));
/** Die Zeilen: freie Tage, Serie (fehlt, wenn beide 0 haben), Schnitt. hell = wer den besseren Wert hat, bei Gleichstand beide. Ist ein Schnitt unbekannt, leuchtet keiner.
 * Verglichen wird, was dasteht: gerundet auf eine Stelle */
export function zeilenZwei(ich, p) {
  const z = (k, name, a, b, weniger) => ({ k, name, werte: [a, b], hell: a === null || b === null ? [false, false] : [weniger ? a <= b : a >= b, weniger ? b <= a : b >= a] });
  return [z('frei', 'freie Tage', ich.frei, p.frei), ...(ich.serie || p.serie ? [z('serie', 'Serie', ich.serie, p.serie)] : []), z('schnitt', 'Schnitt pro Tag', rund(schnitt(ich.tag)), rund(schnitt(p.tag)), true)];
}
/** Zwei Balken von der Mitte nach außen, im selben Maß */
function zweiZeile({ k, name, werte, hell }, p) {
  const m = Math.max(...werte.map((x) => x || 0)), balken = (i) => `<u><i style="width:${werte[i] ? Math.max(2, r1(werte[i] / m * 100)) : 0}%;background:${hell[i] ? [ICHF, DUF][i] : LEISE[i]}"></i></u>`, wert = (i) => `<b${hell[i] ? ' class="hell"' : ''}>${zahlen(werte[i])}</b>`, sagt = (x) => (x === null ? 'nichts eingetragen' : komma(x));
  return `<li data-zeile="${k}"><span class="nur-vorlesen">${name}: du ${sagt(werte[0])}, ${esc(p.name)} ${sagt(werte[1])}</span><div aria-hidden="true">${wert(0)}<span>${k === 'serie' ? SYMBOL.blitz : ''}${name}</span>${wert(1)}</div><div class="d-balken" aria-hidden="true">${balken(0)}${balken(1)}</div></li>`;
}
/** Die Namen bleiben beim Scrollen oben stehen. Im Feld daneben steht der Stift, wenn Tage fehlen, und beim Ablesen der Wert des Tages */
const fehltText = (x) => (x.luecke ? `<span class="nur-vorlesen">, ${x.da} von ${x.n} Tagen eingetragen</span><span class="d-fehlt" aria-hidden="true">${SYMBOL.stift}${x.da}/${x.n}</span>` : '');
export function duell(ich, p, art, unten = '') {
  return `${vorlagen(art)}<div class="d-bild" data-griff>${[ich, p].map((x) => `<div><button type="button" class="v-kater kater-tipp" data-kater="${esc(x.id)}"></button>${haus(x, art, x.nr)}</div>`).join('')}<div class="d-fenster" tabindex="0" role="slider" aria-label="Tag ablesen" aria-valuemin="1" aria-valuemax="${ich.n}" aria-valuenow="${ich.n}" aria-valuetext="Noch kein Tag gewählt"></div></div>
    <div class="d-namen"><div><i style="background:${ICHF}"></i><b>Du</b><span class="d-neben">${fehltText(ich)}</span></div><time aria-hidden="true"></time><div><span class="d-neben">${fehltText(p)}</span><b>${esc(p.name)}</b><i style="background:${DUF}"></i></div></div>
    <ul class="d-zeilen">${zeilenZwei(ich, p).map((z) => zweiZeile(z, p)).join('')}</ul>${unten}
    <details class="mehr d-verlauf"><summary><h3>Verlauf</h3>${SYMBOL.unten}</summary><h3>${ich.n > 7 ? 'Schnitt je Woche' : 'Pro Tag'}</h3><div id="vgl-tag"></div><h3>Schnitt je Wochentag</h3><div id="vgl-woche">${wochentage(ich, p)}</div></details>`;
}
const datum = (iso) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)), dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`, tagText = (iso) => { const d = datum(iso); return `${WT[d.getDay()]}, ${dm(d)}`; };
const wert = (x) => (x === null ? 'offen' : x ? `${x}×` : 'frei');
function wochentage(ich, p) {
  const am = (x, wt) => schnitt(x.tag.filter((a) => datum(a.iso).getDay() === wt));
  const t = [1, 2, 3, 4, 5, 6, 0].map((wt) => [WT[wt], am(ich, wt), am(p, wt)]), mx = Math.max(0.1, ...t.flatMap((x) => [x[1] || 0, x[2] || 0])), balken = (v, f) => `<u><i style="width:${v ? Math.max(3, r1(v / mx * 100)) : 0}%;background:${f}"></i></u>`;
  return `<ul class="d-woche">${t.map(([w, a, b]) => `<li><span class="nur-vorlesen">${w}: du ${zahlen(a)}, ${esc(p.name)} ${zahlen(b)}</span><b aria-hidden="true">${zahlen(a)}</b>${balken(a, ICHF)}<em aria-hidden="true">${w}</em>${balken(b, DUF)}<b aria-hidden="true">${zahlen(b)}</b></li>`).join('')}</ul>`;
}
const SCHRITT = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 };
/** Häuser ablesen: Antippen oder seitwärts ziehen wählt einen Tag, in beiden Häusern denselben. Noch einmal antippen hebt die Wahl auf.
 * Hoch und runter gehört dem Blatt: Scrollen übernimmt der Browser (touch-action), Schließen griff.js */
export function ablesen(el, ich, p) {
  const f = el.querySelector('.d-fenster'), svg = [...el.querySelectorAll('.d-bild > div > svg')], feld = [...el.querySelectorAll('.d-neben')], zeit = el.querySelector('.d-namen time'), sonst = feld.map((x) => x.innerHTML), n = ich.n; let nun = null, zug = null, gezogen = false;
  const zeige = (i) => {
    nun = i; for (const s of svg) { const w = s.querySelector('.d-wahl'), u = i === null ? null : s.querySelectorAll('use')[i]; w.toggleAttribute('hidden', !u); if (u) { w.setAttribute('x', u.getAttribute('x') - 1); w.setAttribute('y', u.getAttribute('y') - 1); } }
    el.querySelector('.d-namen').classList.toggle('liest', i !== null);
    if (i === null) { feld.forEach((x, k) => { x.innerHTML = sonst[k]; }); zeit.textContent = ''; f.setAttribute('aria-valuetext', 'Noch kein Tag gewählt'); return; }
    const iso = ich.tag[i].iso, a = wert(ich.tag[i].wert), b = wert(p.tag[i].wert); feld[0].textContent = a; feld[1].textContent = b; zeit.innerHTML = `<span>${tagText(iso).replace(' ', ' </span>')}`; f.setAttribute('aria-valuenow', i + 1); f.setAttribute('aria-valuetext', `${tagText(iso)}: Du ${a}, ${p.name} ${b}`);
  };
  const bei = (e, k) => { const r = svg[k].getBoundingClientRect(), m = HAUS.B / r.width; return tagBei((e.clientX - r.left) * m, (e.clientY - r.top) * m, n); }, welches = (e) => (e.clientX < (svg[0].getBoundingClientRect().right + svg[1].getBoundingClientRect().left) / 2 ? 0 : 1);
  f.onpointerdown = (e) => { gezogen = false; zug = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, k: welches(e), an: false } : null; };
  f.onpointermove = (e) => {
    if (!zug || !e.isPrimary) return; const dx = Math.abs(e.clientX - zug.x), dy = Math.abs(e.clientY - zug.y);
    if (!zug.an) { if (Math.max(dx, dy) < 8) return; gezogen = true; if (dy >= dx) { zug = null; return; } zug.an = true; f.setPointerCapture(e.pointerId); }
    const i = bei(e, zug.k); if (i !== nun) zeige(i);
  };
  f.onpointerup = f.onpointercancel = () => { zug = null; };
  f.onclick = (e) => { if (gezogen) { gezogen = false; return; } const i = bei(e, welches(e)); zeige(i === nun ? null : i); };
  f.onkeydown = (e) => { const d = SCHRITT[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); zeige(Math.max(0, Math.min(n - 1, nun === null ? (d === -999 ? 0 : n - 1) : nun + d))); };
}
/** Verlauf: je Tag ein Balkenpaar, ab 30 Tagen je Woche der Schnitt. Wochen zählen von heute zurück, die älteste kann kürzer sein */
export function gruppen(tag) {
  if (tag.length <= 7) return tag.map((t) => [t]);
  const g = []; for (let i = tag.length; i > 0; i -= 7) g.unshift(tag.slice(Math.max(0, i - 7), i)); return g;
}
export function verlauf(el, ich, p) {
  const W = el.clientWidth; if (!W) return;
  const A = gruppen(ich.tag), B = gruppen(p.tag), n = A.length, woche = ich.n > 7, paar = A.map((t, i) => [schnitt(t), schnitt(B[i])]), max = Math.max(1, ...paar.flat().map((x) => x || 0)), H = 116, hh = H - 8, sx = W / n, b = Math.min(24, (sx - 6) / 2);
  // Ganz frei ist ein flacher Strich am Boden, nichts eingetragen bleibt leer
  const balken = (v, i, k) => { if (v === null) return ''; const h = Math.max(3, v / max * hh); return `<rect x="${r1((i + 0.5) * sx + (k ? 1 : -b - 1))}" y="${r1(H - h)}" width="${r1(b)}" height="${r1(h)}" rx="${r1(Math.min(4, h / 2))}" fill="${k ? DUF : ICHF}"/>`; };
  const name = (i) => (woche ? dm(datum(A[i][0].iso)) : WT[datum(A[i][0].iso).getDay()]), jede = Math.ceil(38 / sx);
  const schrift = (i) => { const x = (i + 0.5) * sx, rand = woche ? 19 : 11, [wo, x1] = x < rand ? ['start', 0] : x > W - rand ? ['end', W] : ['middle', x]; return `<text x="${r1(x1)}" y="${H + 18}" text-anchor="${wo}">${name(i)}</text>`; };
  el.innerHTML = `<p class="d-lesen" aria-hidden="true"></p><svg class="d-chart" width="${W}" height="${H + 26}" viewBox="0 0 ${W} ${H + 26}" tabindex="0" role="slider" aria-label="${woche ? 'Woche' : 'Tag'} ablesen" aria-valuemin="1" aria-valuemax="${n}"><rect class="d-wahl" width="${r1(sx)}" height="${H + 26}" rx="8" fill="#fff4dc" opacity=".12"/>${paar.map(([x, y], i) => balken(x, i, 0) + balken(y, i, 1) + ((n - 1 - i) % jede ? '' : schrift(i))).join('')}</svg>`;
  const svg = el.querySelector('svg'), lesen = el.querySelector('.d-lesen'), sagt = (x) => (x === null ? 'offen' : woche ? komma(x) : wert(x)); let nun = n - 1;
  const zeige = (i) => { nun = Math.max(0, Math.min(n - 1, i)); const g = A[nun], wann = woche ? (g.length > 1 ? `${dm(datum(g[0].iso))} bis ${dm(datum(g.at(-1).iso))}` : dm(datum(g[0].iso))) : tagText(g[0].iso), [x, y] = paar[nun].map(sagt); lesen.innerHTML = `<b>${wann}</b><span>Du ${x}</span><span>${esc(p.name)} ${y}</span>`; svg.querySelector('.d-wahl').setAttribute('x', r1(nun * sx)); svg.setAttribute('aria-valuenow', nun + 1); svg.setAttribute('aria-valuetext', `${wann}: Du ${x}, ${p.name} ${y}`); };
  const zu = (e) => zeige(Math.floor((e.clientX - svg.getBoundingClientRect().left) / sx)); zeige(n - 1);
  svg.onpointerdown = zu; svg.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.buttons) zu(e); };
  svg.onkeydown = (e) => { const d = SCHRITT[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); zeige(nun + d); } };
}

// ------------------------------------------------------------------ Challenge als Karte: Antippen öffnet das Blatt mit allem
/** Ein Strich je Tag der Challenge, vergangene leuchten */
const lauf = (tagNr, dauer) => `<span class="v-lauf" role="img" aria-label="Tag ${tagNr} von ${dauer}">${Array.from({ length: Math.min(30, dauer) }, (_, i) => `<i class="${i < Math.round(tagNr * Math.min(30, dauer) / dauer) ? 'an' : ''}"></i>`).join('')}</span>`;
export const challengeKarte = ({ art, titel, text, leise = '', fahne: f, tagNr, dauer }) => `<button type="button" class="v-karte" data-ch="auf">${zeichenSvg(art, false, 34)}<span><b>${esc(titel)}</b><small>${f ? SYMBOL.fahne : ''}${esc(text)}${leise ? `<span class="nur-vorlesen">${esc(leise)}</span>` : ''}</small>${tagNr ? lauf(tagNr, dauer) : ''}</span>${SYMBOL.rechts}</button>`;

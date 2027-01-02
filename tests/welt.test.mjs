// Tests für Häuser, Fenster und Kater (welt/, logik.js), Farbkontraste, Namen und Versionsnummern.  Aufruf: node tests/welt.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import * as W from '../welt/haeuser.js';
import { HALTUNGEN, FREMD, ZUBEHOER, kater, katerSvg, einmal, icon } from '../welt/figur.js';
import { SYMBOL, WAND, zeichenSvg } from '../welt/formen.js';
const L = createRequire(import.meta.url)('../logik.js');
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const ARTEN = ['gras', 'zigaretten', 'bier'], ZUSTAENDE = ['offen', 'frei', 'zu', 'drin', 'drueber'];

// Fensterzustand aus Eintrag und Ziel
for (const [n, g, soll] of [[undefined, null, 'offen'], [undefined, 3, 'offen'], [0, null, 'frei'], [0, 3, 'frei'], [0, 0, 'frei'], [2, null, 'zu'], [1, 3, 'drin'], [3, 3, 'drin'], [4, 3, 'drueber'], [2, 0, 'zu']]) ok(`Zustand ${n} bei Grenze ${g}`, W.zustand(n, g) === soll, W.zustand(n, g));
// Ohne Farbe unterscheidbar: Auch wenn jede Farbe gleich wäre, sind alle fünf verschieden gezeichnet, groß und klein
const ohneFarbe = (s) => s.replace(/#[0-9a-f]{3,8}\b/gi, '#').replace(/id="[^"]*"|url\([^)]*\)/g, '').replace(/(fill-)?opacity="[^"]*"/g, '');
for (const a of ARTEN) for (const [b, h] of [[13, 30], [26, 32], [80, 115], [140, 160]]) { const f = ZUSTAENDE.map((z) => ohneFarbe(W.fenster(a, z, b, h, { k: 1 }))); ok(`${a} ${b}×${h}: fünf Fenster ohne Farbe verschieden`, new Set(f).size === 5); }
ok('„über der Grenze“ sagt auch das Bild, „ohne Ziel“ nicht', ohneFarbe(W.fenster('bier', 'zu', 26, 32, { k: 1 })).length < ohneFarbe(W.fenster('bier', 'drueber', 26, 32, { k: 1 })).length);

// Häuser
ok('ein Tag hat immer dasselbe Haus', W.altesHaus([{ art: 'gras', z: 'frei' }], 20453).svg === W.altesHaus([{ art: 'gras', z: 'frei' }], 20453).svg);
ok('Häuser sehen verschieden aus', new Set(Array.from({ length: 30 }, (_, i) => W.altesHaus([{ art: 'gras', z: 'zu' }], i).svg)).size > 8);
// Kalender: dasselbe Haus wie auf Start, Höhen verschieden, Fenster auf einer Linie, Boris verdeckt nichts
const dachVon = (s) => s.match(/scale\([^)]*\)"><path d="([^"]+)" fill="(#\w+)"/).slice(1).join(), FREI = (k) => ARTEN.slice(0, k).map((art) => ({ art, z: 'frei' }));
let gleichesHaus = true; for (let t = 20600; t < 20700; t++) { const a = W.altesHaus(FREI(1), t).svg, b = W.kalenderHaus(FREI(3), t, 52, 50), kamin = (s) => (s.match(/<rect[^>]*fill="(#\w+)"/) || [])[1]; if (dachVon(a) !== dachVon(b) || kamin(a) !== kamin(b)) gleichesHaus = false; }
ok('Start und Kalender: 100 Tage mit gleichem Dach, gleicher Farbe und gleichem Schornstein', gleichesHaus);
const plaene = Array.from({ length: 84 }, (_, i) => W.bauplan(W.tagNummer(2027, 0, 1) + i)), kamine = plaene.filter((p) => p.kamin).length; ok('Schornstein nur bei manchen', kamine > 20 && kamine < 70, kamine);
ok('Nachbarn sind verschieden hoch', plaene.every((p, i) => !i || Math.abs(p.hoch - plaene[i - 1].hoch) > 0.12)); ok('Nachbarn haben nie dasselbe Dach', plaene.every((p, i) => !i || (p.art !== plaene[i - 1].art && p.dach !== plaene[i - 1].dach)));
for (const [g, zb, hh] of [['klein', 44, 42], ['iPhone SE, eine Art', 51.3, 52], ['iPhone SE', 51.3, 48], ['iPhone 13', 53.4, 62], ['iPhone 13, eine Art', 53.4, 71], ['Mac', 92, 61], ['groß', 60, 86]]) for (const k of [1, 2, 3]) {
  const m = W.kalenderMasse(k, zb, hh), fall = `Kalender ${g}, ${k} Arten`; ok(`${fall}: Dächer passen ins Feld, dazwischen bleibt Luft`, m.b * (1 + 18 / 118) < zb - 2 && m.hoch - m.r * 60 / 52 >= 0, JSON.stringify(m));
  ok(`${fall}: kein Dach über einem Fenster`, m.tief < m.fy - 2 && m.fy + m.fh < hh - 2 && m.x0 > m.x + 3); if (g !== 'klein') ok(`${fall}: Höhen sichtbar verschieden`, m.tief - m.hoch >= 6, (m.tief - m.hoch).toFixed(1));
  const h = W.kalenderHaus(FREI(k), 20600, zb, hh, { heute: true }); ok(`${fall}: Boris steht ganz über der Dachkante`, h.includes('class="boris"') === (m.kopf > 0) && m.kopf < m.tief - 1); if (g !== 'klein') ok(`${fall}: … und ist da`, m.kopf >= 12, m.kopf);
}
ok('kommende Tage bleiben dunkel', !/#(e0685f|b8518a|8a5cc4|d98256|5f6fd0)|boris/.test(W.kalenderHaus(FREI(3), 20600, 52, 50, { zu: true })));
for (const [g, B, H] of [['klein', 320, 568], ['iPhone SE', 375, 667], ['iPhone 13', 390, 844], ['iPhone 13 Safari', 390, 664], ['iPhone Pro Max', 430, 932], ['iPad', 820, 1180], ['Mac', 1440, 900], ['Mac klein', 1180, 720]]) for (const k of [1, 2, 3]) for (const nachts of [false, true]) {
  const m = W.heuteMasse(B, H, k, B > 820, nachts), fall = `${g}, ${k} Arten${nachts ? ', nachts' : ''}`;
  ok(`${fall}: Fenster mindestens 44 px`, m.fb >= 44 && m.fh >= 44, `${m.fb}×${m.fh}`);
  ok(`${fall}: Haus passt ins Bild, Nachbarn schauen hervor`, m.B < B && k * m.fb + (k - 1) * m.lu <= m.b + 0.5, JSON.stringify(m));
  ok(`${fall}: über dem Dach ist Platz für den Kater`, H - m.h >= m.kater * 0.9 || m.kater < 44, JSON.stringify(m));
}
for (let n = 0; n <= 90; n++) ok(`Turm mit ${n} Fenstern`, (W.turm('gras', n, 1, { b: 78, sp: n > 30 ? 6 : 3, stufe: 30 }).match(/<rect[^>]*rx="[\d.]+"[^>]*>/g) || []).length >= n);

// Kater: jede Haltung mit jedem Zubehör und jedem Fell, keine doppelten Kennungen auf der Seite
const bilder = new Set();
for (const h of Object.keys(HALTUNGEN)) for (const z of ['', ...Object.keys(ZUBEHOER)]) { const s = katerSvg(h, { zeug: z }); bilder.add(s); ok(`Kater ${h} ${z || 'ohne'}`, s.startsWith('<svg') && !/undefined|NaN/.test(s)); }
ok('jede Haltung und jedes Zubehör sieht anders aus', bilder.size === Object.keys(HALTUNGEN).length * 7, bilder.size);
ok('dieselben sechs Teile wie beim Hasen', Object.keys(ZUBEHOER).sort().join() === 'brille,fliege,krone,muetze,schal,zylinder');
ok('fünf weitere Felle', new Set(FREMD.map((fell) => katerSvg('fit', { fell }))).size === 5);
const ids = (s) => [...s.matchAll(/ id="([^"]+)"/g)].map((t) => t[1]), zwei = ids(einmal(katerSvg('fit')) + einmal(katerSvg('fit'))); ok('Kennungen sind eindeutig', zwei.length > 1 && new Set(zwei).size === zwei.length);
ok('Symbole der Reiter', ['start', 'kalender', 'vergleich', 'ich'].every((s) => SYMBOL[s]) && ARTEN.every((a) => zeichenSvg(a, true) !== zeichenSvg(a, false)));

// Haltung: aus allen Arten abgeleitet, schlafen nur nachts oder ohne Daten
const T = '2027-01-21', um = (h, tag = 21) => new Date(2027, 0, tag, h, 0), gras = (tage, ziele = []) => ({ tage, ziele }), ziel3 = [{ ab: '2027-01-01', ziel: 'hoechstens', grenze: 3 }], weg = [{ ab: '2027-01-01', ziel: 'aufhoeren', grenze: null }];
for (const [was, arten, tag, jetzt, feiert, soll] of [
  ['leeres Konto', [gras({})], T, um(12), false, 'schlaf'],
  ['heute offen', [gras({ '2027-01-20': 0 })], T, um(12), false, 'fragt'],
  ['heute offen, spät am Abend: fragt noch', [gras({ '2027-01-20': 0 })], T, um(23), false, 'fragt'],
  ['alles frei', [gras({ [T]: 0 })], T, um(12), false, 'fit'],
  ['eine Art offen', [gras({ [T]: 0 }), gras({})], T, um(12), false, 'fragt'],
  ['geraucht', [gras({ [T]: 2 })], T, um(12), false, 'muede'],
  ['in der Grenze', [gras({ [T]: 0 }), gras({ [T]: 3 }, ziel3)], T, um(12), false, 'fit'],
  ['über der Grenze', [gras({ [T]: 0 }), gras({ [T]: 4 }, ziel3)], T, um(12), false, 'muede'],
  ['ganz aufhören, trotzdem eine', [gras({ [T]: 1 }, weg)], T, um(12), false, 'muede'],
  ['feiert', [gras({ [T]: 0 })], T, um(12), true, 'feiert'],
  ['nachts, alles eingetragen', [gras({ [T]: 0 })], T, um(22), false, 'schlaf'],
  ['nachts, geraucht', [gras({ [T]: 2 })], T, um(23), false, 'schlaf'],
  ['nach Mitternacht, gestern eingetragen', [gras({ [T]: 0 })], '2027-01-22', um(1, 22), false, 'schlaf'],
  ['nach Mitternacht, gestern offen', [gras({ '2027-01-20': 0 })], T, um(1, 22), false, 'fragt'],
  ['morgens um fünf ist er wach', [gras({ [T]: 0 })], '2027-01-22', um(5, 22), false, 'fragt'],
]) ok(`Haltung: ${was}`, L.haltung(arten, tag, jetzt, feiert) === soll, L.haltung(arten, tag, jetzt, feiert));
for (const [frei, tage, da, soll] of [[16, 30, 30, 'fit'], [15, 30, 30, 'muede'], [0, 30, 12, 'muede'], [0, 30, 0, 'schlaf'], [4, 7, 4, 'fit'], [3, 7, 7, 'muede']]) ok(`Vergleich: ${frei} von ${tage}`, L.vergleichHaltung(frei, tage, da) === soll);

// Kontrast nach WCAG: Schrift 4,5 : 1, große Zeichen und Zustände 3 : 1
const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8'), farbe = (n) => css.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))[1];
const hell = (f) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const kontrast = (a, b) => { const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [v, h, min] of [['text', 'grund', 4.5], ['text', 'boden', 4.5], ['text', 'flaeche', 4.5], ['text', 'feld', 4.5], ['text-2', 'grund', 4.5], ['text-2', 'boden', 4.5], ['text-2', 'flaeche', 4.5], ['text-2', 'feld', 4.5], ['text-2', 'leiste-f', 4.5], ['auf-gelb', 'gelb', 4.5], ['gelb', 'boden', 4.5], ['gelb', 'flaeche', 4.5], ['gelb', 'feld', 4.5], ['fehler', 'boden', 4.5], ['fehler', 'flaeche', 4.5], ['daten', 'flaeche', 3], ['k-schrift', 'k-grund', 4.5], ['k-schrift-2', 'k-grund', 4.5], ['k-schrift-wasser', 'k-wasser', 4.5], ['k-route', 'k-strasse-1', 1.5]]) { const k = kontrast(farbe(v), farbe(h)); ok(`Kontrast ${v} auf ${h}`, k >= min, k.toFixed(2)); }
for (const wand of WAND) ok(`Schrift auf Wand ${wand}`, kontrast('#fff4dc', wand) >= 4.5, kontrast('#fff4dc', wand).toFixed(2));
const heute = W.heuteHaus(W.heuteMasse(390, 844, 3, false, false)); ok('Schrift am großen Haus', heute.includes('#423a96') && kontrast('#fff4dc', '#423a96') >= 4.5 && kontrast(farbe('text-2'), '#423a96') >= 4.5);

// Versionen und Offline-Speicher
const lies = (d) => fs.readFileSync(new URL('../' + d, import.meta.url), 'utf8'), html = lies('index.html'), sw = lies('sw.js'), v = sw.match(/V = '(\d+)'/)[1];
const verweise = ['index.html', 'app.js', 'vergleich.js', 'seiten.js', 'kater.js', 'rueckblick.js', ...fs.readdirSync(new URL('../welt/', import.meta.url)).map((d) => 'welt/' + d)].flatMap((d) => [...lies(d).matchAll(/(?:src="|href="|from '|import ')[^"']+\.(?:js|css)\?v=(\d+)/g)].map((t) => [d, t[1]]));
// Kleine Fenster in den Zeilen des Vergleichs: Vorhang, Falte und Umriss heben sich ab, auch auf der eigenen Zeile
for (const [n, a, b] of [['Vorhang auf der Liste', '#b87cc6', '#2a2468'], ['Vorhang auf der eigenen Zeile', '#b87cc6', '#37308a'], ['Umriss', '#a79fdc', '#37308a'], ['Zahl auf der Fahne', '#4a2a13', '#ffcf4a'], ['du gegen die andere Person', '#b3a4ff', '#37308a'], ['du, ruhiger', '#a8997f', '#37308a'], ['andere Person, ruhiger', '#8b80d6', '#37308a']]) ok('Vergleich: ' + n, kontrast(a, b) >= (n.startsWith('Zahl') ? 4.5 : 3) && lies(n.startsWith('Zahl') ? 'welt/haeuser.js' : 'vergleich.js').includes(a), kontrast(a, b).toFixed(2));
ok('überall dieselbe Version', verweise.length > 10 && verweise.every((x) => x[1] === v), JSON.stringify(verweise.filter((x) => x[1] !== v)));
const liste = [...sw.slice(sw.indexOf('DATEIEN'), sw.indexOf('self.add')).matchAll(/'([^']+\.[a-z0-9]+)(?:\?v=\d+)?'/g)].map((t) => t[1]);
ok('alle Offline-Dateien gibt es', liste.every((d) => fs.existsSync(new URL('../' + d, import.meta.url))), liste.filter((d) => !fs.existsSync(new URL('../' + d, import.meta.url))).join());
ok('alle Module im Offline-Speicher', ['vergleich.js', 'seiten.js', 'wischen.js', 'symbole.js', 'griff.js', 'gefuehl.js', 'erinnerung.js', 'ablage.js', 'rueckblick.js', 'warten.js', 'speichern.js', 'kater.js', ...fs.readdirSync(new URL('../welt/', import.meta.url)).map((d) => 'welt/' + d)].every((d) => liste.includes(d)));
ok('jedes Skript der Seite im Offline-Speicher', [...html.matchAll(/<script[^>]* src="([^"?]+)/g)].every((t) => liste.includes(t[1])), [...html.matchAll(/<script[^>]* src="([^"?]+)/g)].map((t) => t[1]).filter((d) => !liste.includes(d)).join());
// Web Awesome lädt Dialog, Blatt und Schalter nach: Ohne Netz muss jedes Teil schon da sein
const wa = new Set(), folge = (d) => { if (wa.has(d) || !fs.existsSync(new URL('../' + d, import.meta.url))) return; wa.add(d); for (const t of lies(d).matchAll(/(?:from|import)\s*["'](\.[^"']+\.js)["']/g)) folge(new URL(t[1], 'x:/' + d).pathname.slice(1)); };
folge('vendor/webawesome/webawesome.loader.js'); for (const k of new Set([...(html + lies('app.js')).matchAll(/<wa-([a-z-]+)/g)].map((t) => t[1]))) folge(`vendor/webawesome/components/${k}/${k}.js`);
const alleDateien = vm.runInNewContext(sw.slice(0, sw.indexOf('self.add')) + ';DATEIEN', {}).map((d) => d.split('?')[0]);
ok('alle Teile von Web Awesome im Offline-Speicher', wa.size > 50 && [...wa].every((d) => alleDateien.includes(d)), [...wa].filter((d) => !alleDateien.includes(d)).join());
// Stildateien: alles, was die Seite direkt oder über @import lädt. Fehlt eine, bleibt der Bildschirm bei langsamem Netz leer
const stile = new Set(), stil = (d) => { if (stile.has(d)) return; stile.add(d); for (const t of lies(d).matchAll(/@import url\('([^']+)'\)/g)) stil(new URL(t[1], 'x:/' + d).pathname.slice(1)); };
for (const t of html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)) stil(t[1]);
ok('alle Stildateien im Offline-Speicher', stile.size > 9 && [...stile].every((d) => alleDateien.includes(d)), [...stile].filter((d) => !alleDateien.includes(d)).join());
ok('auch die zusammengesetzten Namen gibt es', alleDateien.every((d) => d === './' || fs.existsSync(new URL('../' + d, import.meta.url))));

// Name: nirgends mehr HaseBau oder Hase, außer in Schlüsseln, Dateinamen und Adressen, die bleiben müssen (siehe DESIGN.md)
ok('Name Purrpose', /<title>Purrpose</.test(html) && /"name": "Purrpose"/.test(lies('manifest.webmanifest')) && /"short_name": "Purrpose"/.test(lies('manifest.webmanifest')) && /apple-mobile-web-app-title" content="Purrpose"/.test(html));
const ohneKommentar = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/ .*$/gm, '$1');
const erlaubt = /„Purrpose“ \(ältere Symbole heißen „HaseBau“\)/;
for (const d of ['index.html', 'app.js', 'vergleich.js', 'kater.js', 'warten.js', 'symbole.js', 'seiten.js', 'karte.js', 'rueckblick.js', 'erinnerung.js', 'logik.js', 'manifest.webmanifest']) { const t = ohneKommentar(lies(d)).replace(erlaubt, '').match(/.{0,40}(HaseBau|Hasenbau|Hasezähler|Snoop\b|🐰|Hoppel).{0,30}/); ok(`${d}: kein alter Name im Text`, !t, t && t[0]); }
const funktion = lies('supabase/functions/erinnerung/index.ts'), TEXTE = [/'Boris'/, /'Na, heute schon eingetragen\?'/];
ok('Mitteilungen kommen von Boris, Ersatztext gleich', [sw, funktion].every((d) => TEXTE.every((t) => t.test(d)) && !/'Purrpose'|Der Kater fragt|Snoop|HaseBau|🐰/.test(d)));
ok('Das Fragezeichen nennt die zwei Zeiten, „Ich“ nicht mehr, keine Auswahl', lies('rundgang.js').includes('14:30 und 21:00 Uhr') && !html.includes('14:30') && !/er-woche|er-ende/.test(html + lies('app.js') + css));
const alt = ['snoop.js', 'welt/plan.js', 'welt/hohl.js', 'welt/szene.js', 'welt/welt.js', 'schriften/figtree.woff2', 'schriften/bricolage-grotesque.woff2'];
ok('nichts von der Hasenwelt ist übrig', alt.every((d) => !fs.existsSync(new URL('../' + d, import.meta.url)) && !alleDateien.includes(d)), alt.filter((d) => fs.existsSync(new URL('../' + d, import.meta.url))).join());
// Was auf installierten Geräten liegt, muss die neue Fassung wiederfinden
const quelle = ['app.js', 'ablage.js', 'speichern.js', 'kater.js', 'gefuehl.js', 'karte.js', 'erinnerung.js', 'arten.js', 'sw.js', 'logik.js'].map(lies).join('\n');
for (const k of ['hasebau.entwurf.', 'hasebau.artstand.', 'hasebau.artwartet.', 'hasebau.stand.', 'hasebau.wahl.', 'hasebau.wartet.', 'hasebau.vibration', 'hasezaehler.feier.', 'hasezaehler.challenge.', 'hasezaehler.offene.', 'hasezaehler.snoop', 'hasedb.erinnerung', 'hasebau-senden-', "'hasebau-v'"]) ok(`Schlüssel bleibt: ${k}`, quelle.includes(k));
// Icon und Ladebild sind der gezeichnete Kater, nicht ein vergessener alter Stand
ok('Icon ist aktuell', lies('icons/icon.svg').includes(icon().match(/<g[\s\S]{0,400}/)[0].slice(0, 300)));
ok('Ladebild steht fest in der Seite', html.includes('id="lade-kater"') && html.includes(kater('wartet').replaceAll('§', 'lk').replace(/\n\s*/g, '').slice(0, 300)), 'node werkzeug/bilder.mjs laufen lassen');

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

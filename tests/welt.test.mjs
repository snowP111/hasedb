// Tests für die Zuordnung der Tage zur Welt (welt/plan.js), die Trefferflächen und die Versionsnummern.  Aufruf: node tests/welt.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { masse, plaetze, plan, treffer, ZIELE } from '../welt/plan.js';
import { hohl } from '../welt/hohl.js';
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const FAELLE = { alltag: [0, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2, 5, 2, 3], serie: Array(14).fill(0), leer: Array(14).fill(null), offen: [1, 2, 0, 0, 1, null, 3, 0, 0, 0, 0, 0, 0, null], wechsel: Array.from({ length: 14 }, (_, i) => (i % 2 ? 0 : 1)) };
const tage = (a, davor = 0) => { let l = davor; return a.map((n) => ({ anzahl: n, lauf: (l = n === 0 ? l + 1 : 0) })); };
const GERAETE = { 'iPhone SE': [375, 667, 0], 'iPhone 13': [390, 844, 47], 'iPhone 13 Safari': [390, 664, 0], 'iPhone Pro Max': [430, 932, 59], iPad: [820, 1180, 24], Mac: [1440, 900, 17], 'Mac klein': [1180, 720, 17], 'Mac groß': [1920, 1080, 17],
  // mehrere Arten: Die Kapsel hat eine zweite Zeile, am Mac nachts eine dritte
  'iPhone SE, Arten': [375, 667, 48], 'iPhone 13, Arten': [390, 844, 95], 'Mac, Arten': [1440, 900, 65], 'Mac klein, nachts': [1180, 720, 113] };
const kasten = (q) => [q.x - q.b / 2, q.y - q.h / 2, q.x + q.b / 2, q.y + q.h / 2];
const ueberlappt = (a, b) => { const [p, q] = [kasten(a), kasten(b)]; return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.5 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.5; };

// Zuordnung
const m = masse(390, 844, 47);
for (const [n, a] of Object.entries(FAELLE)) {
  const p = plan(tage(a), m);
  ok(`${n}: 14 Tage`, p.orte.length === 14);
  ok(`${n}: Art je Tag`, p.orte.every((o, i) => o.art === (a[i] === null ? 'offen' : a[i] === 0 ? 'frei' : 'geraucht')), p.orte.map((o) => o.art).join());
  ok(`${n}: Reihenfolge bleibt`, p.orte.every((o, i) => o.i === i && o.anzahl === a[i]));
  ok(`${n}: jede Kammer genau in einem Lauf`, p.laeufe.flat().sort((x, y) => x - y).join() === a.map((x, i) => (x === 0 ? i : -1)).filter((x) => x >= 0).join());
  ok(`${n}: Läufe sind zusammenhängende Tage einer Reihe`, p.laeufe.every((l) => l.every((i, k) => !k || (i === l[k - 1] + 1 && p.orte[i].kammer.reihe === p.orte[l[k - 1]].kammer.reihe))));
}
ok('nur heute ist heute', plan(tage(FAELLE.alltag), m).orte.filter((o) => o.heute).map((o) => o.i).join() === '13');
ok('heute offen: Snoop wartet auf der Wiese', plan(tage(FAELLE.offen), m).wo === 'wiese');
ok('heute eingetragen: Snoop ist im Wohnzimmer', plan(tage(FAELLE.alltag), m).wo === 'stube' && plan(tage(FAELLE.serie), m).wo === 'stube');
ok('lange Serie zählt über das Fenster hinaus', plan(tage(FAELLE.serie, 126), m).serie === 140, plan(tage(FAELLE.serie, 126), m).serie);

// Räume und Trefferflächen auf allen Geräten
ok('vier Räume führen zu vier Reitern', Object.values(ZIELE).map((z) => z.ansicht).sort().join() === 'einstellungen,karte,smoke,sorten');
ok('jeder Raum hat einen Namen mit Ziel', Object.values(ZIELE).every((z) => /^\S+, .+ öffnen$/.test(z.name)));
for (const [g, [b, h, oben]] of Object.entries(GERAETE)) {
  const mm = masse(b, h, oben), f = b / mm.B;
  ok(`${g}: genau vier Räume`, plaetze(mm).raeume.map((r) => r.n).sort().join() === Object.keys(ZIELE).sort().join());
  for (const [n, a] of Object.entries(FAELLE)) {
    const p = plan(tage(a), mm), alle = [...p.orte.map((o) => ({ n: 'Tag ' + (o.i + 1), ...treffer(o) })), ...p.raeume.map((r) => ({ n: r.n, x: r.x, y: r.y, b: r.tb, h: r.th }))];
    const klein = alle.filter((q) => Math.min(q.b, q.h) * f < 43.95), raus = alle.filter((q) => { const k = kasten(q).map((v) => v * f); return k[0] < -0.5 || k[2] > b + 0.5 || k[1] < 0 || k[3] > h; }), paare = [];
    alle.forEach((q, i) => alle.slice(i + 1).forEach((r) => { if (ueberlappt(q, r)) paare.push(q.n + '/' + r.n); }));
    ok(`${g}, ${n}: Ziele mindestens 44 px`, !klein.length, klein.map((q) => `${q.n} ${(q.b * f).toFixed(1)}×${(q.h * f).toFixed(1)}`).join(', '));
    ok(`${g}, ${n}: nichts überlappt`, !paare.length, paare.join(', '));
    ok(`${g}, ${n}: alles im Bild`, !raus.length, raus.map((q) => q.n).join(', '));
  }
}

// Kontur: Mündungen sind eine einzige weiche Form
const h = hohl(['M30 40Q60 20 90 40Q100 85 60 85Q20 85 30 40Z'], [{ d: 'M60 60Q130 60 200 60', w: 20 }], [0, 0, 240, 120], 4, 14);
ok('Raum und Gang verschmelzen zu einer Kontur', (h.d.match(/M/g) || []).length === 1, h.d.slice(0, 80)); ok('innen hohl, außen Erde', h.abstand(60, 60) < 0 && h.abstand(150, 60) < 0 && h.abstand(150, 110) > 0);

// Versionen und Offline-Speicher
const lies = (d) => fs.readFileSync(new URL('../' + d, import.meta.url), 'utf8'), html = lies('index.html'), sw = lies('sw.js'), v = sw.match(/V = '(\d+)'/)[1];
const verweise = ['index.html', 'app.js', 'seiten.js', 'snoop.js', 'rueckblick.js', ...fs.readdirSync(new URL('../welt/', import.meta.url)).map((d) => 'welt/' + d)].flatMap((d) => [...lies(d).matchAll(/(?:src="|href="|from '|import ')[^"']+\.(?:js|css)\?v=(\d+)/g)].map((t) => [d, t[1]]));
ok('überall dieselbe Version', verweise.length > 10 && verweise.every((x) => x[1] === v), JSON.stringify(verweise.filter((x) => x[1] !== v)));
const liste = [...sw.slice(sw.indexOf('DATEIEN'), sw.indexOf('self.add')).matchAll(/'([^']+\.[a-z0-9]+)(?:\?v=\d+)?'/g)].map((t) => t[1]);
ok('alle Offline-Dateien gibt es', liste.every((d) => fs.existsSync(new URL('../' + d, import.meta.url))), liste.filter((d) => !fs.existsSync(new URL('../' + d, import.meta.url))).join());
ok('alle Module im Offline-Speicher', ['seiten.js', 'wischen.js', 'symbole.js', 'griff.js', 'gefuehl.js', 'erinnerung.js', 'ablage.js', 'rueckblick.js', ...fs.readdirSync(new URL('../welt/', import.meta.url)).map((d) => 'welt/' + d)].every((d) => liste.includes(d)));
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
ok('Name HaseBau', /<title>HaseBau</.test(html) && /"name": "HaseBau"/.test(lies('manifest.webmanifest')) && !/Hasenbau/.test(html));

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

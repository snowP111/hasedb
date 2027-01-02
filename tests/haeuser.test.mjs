// Tests zur Häuserreihe (Finger, Trackpad, Pfeiltasten, Reihenende) und zur Bedienbarkeit aller Ansichten auf allen Geräten. Im echten Browser, Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/haeuser.test.mjs <Teil des Namens>
import { geraet, datenbank, iso, LUCAS, PATONG } from './browser.mjs';
let gut = 0, schlecht = 0; const F = {}, nur = process.argv[2] || '';
const pruefe = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', was, x); } };
const pause = (G, ms) => G.p.waitForTimeout(ms), ansicht = (G) => G.p.evaluate(() => window.__hase.Z.ansicht);
/** Beispieldaten: k Arten, lauf = Länge der Serie, leer = kein Eintrag, namen = weitere Konten */
function daten({ k = 1, lauf = 0, leer = false, namen = [] } = {}) {
  const DB = datenbank(); if (leer) DB.tage.clear();
  for (let i = 1; i <= lauf; i++) DB.setz(LUCAS, iso(i), 0);
  ['zigaretten', 'bier'].slice(0, k - 1).forEach((a) => { DB.verfolge(LUCAS, a, true, 1.5); if (!leer) for (let i = 1; i < 40; i++) DB.setzArt(LUCAS, a, iso(i), i % 5); });
  if (k > 1) DB.ziele.push({ user_id: LUCAS, art: 'zigaretten', ab: iso(60), ziel: 'hoechstens', grenze: 3 });
  namen.forEach((name, i) => { const id = `${i + 3}0000000-0000-4000-8000-000000000000`; DB.tabellen.profile.push({ user_id: id, name, gruppe: LUCAS, snoop: '' }); for (let n = 0; n < 30; n++) DB.setz(id, iso(n), n % (i + 2) ? 0 : 1); });
  return DB;
}
const GERAETE = { 'iPhone 13': { width: 390, height: 844 }, 'iPhone 13 Safari': { width: 390, height: 664 }, 'iPhone SE': { width: 375, height: 667 }, klein: { width: 320, height: 568 }, Mac: null, 'Mac, 200 %': { width: 640, height: 400 } };
const auf = async (DB = daten(), o = {}) => { const G = await geraet(DB, o); await G.anmelden(); await G.los(); await G.da(); await G.frisch(); await pause(G, 300); G.cdp = o.mac ? null : await G.c.newCDPSession(G.p); return G; };
async function zieh(G, von, nach, { ms = 160, n = 8 } = {}) {
  let zeit = Date.now() / 1000; const t = (type, p) => G.cdp.send('Input.dispatchTouchEvent', { type, timestamp: zeit, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await t('touchStart', von); for (let i = 1; i <= n; i++) { zeit += ms / n / 1000; await t('touchMove', [von[0] + (nach[0] - von[0]) * i / n, von[1] + (nach[1] - von[1]) * i / n]); await pause(G, ms / n); } await t('touchEnd'); await pause(G, 900);
}
/** Welcher Tag steht in der Mitte? 0 = heute */
const mitte = (G) => G.p.evaluate(() => { const m = innerWidth / 2, a = [...document.querySelectorAll('#zeile > .haus')].reverse(), l = (x) => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - m); }; return a.reduce((b, x, i) => (l(x) < l(a[b]) ? i : b), 0); });
const weg = (G) => G.p.evaluate(() => { const s = document.querySelector('#strasse'); return Math.round(s.scrollWidth - s.clientWidth - s.scrollLeft); });

F['Häuser: Finger'] = async (ok) => {
  const G = await auf(), y = await G.p.evaluate(() => document.querySelector('#fenster').getBoundingClientRect().top + 30);
  ok('heute steht in der Mitte, ältere links', (await mitte(G)) === 0 && await G.p.evaluate((g) => { const a = [...document.querySelectorAll('#zeile > button.haus')]; return a.length === 30 && a[29].dataset.tag === g && a[29].getBoundingClientRect().right <= document.querySelector('.haus.gross').getBoundingClientRect().left + 1; }, iso(1)));
  await zieh(G, [90, y], [330, y + 4]); const a = await weg(G); ok('nach rechts ziehen zeigt frühere Tage', a > 150, a); ok('der Reiter bleibt', (await ansicht(G)) === 'start');
  await zieh(G, [330, y], [90, y + 4]); await zieh(G, [330, y], [60, y]); await zieh(G, [330, y], [60, y]); ok('zurück bei heute', (await weg(G)) < 2, await weg(G)); ok('am rechten Ende springt nichts in den nächsten Reiter', (await ansicht(G)) === 'start' && await G.p.evaluate(() => !document.body.classList.contains('wischt')));
  await G.p.evaluate(() => { document.querySelector('#strasse').scrollLeft = 0; }); await pause(G, 200); await zieh(G, [60, y + 80], [340, y + 80]); await zieh(G, [60, y + 80], [340, y + 80]); ok('am linken Ende auch nicht', (await ansicht(G)) === 'start' && await G.p.evaluate(() => document.querySelector('#strasse').scrollLeft) === 0);
  const tag = await G.p.evaluate(() => [...document.querySelectorAll('#zeile > button.haus')].find((x) => x.getBoundingClientRect().left > 20).dataset.tag); await G.p.tap(`#zeile [data-tag="${tag}"]`); await pause(G, 500); ok('ein Haus antippen öffnet seinen Tag', await G.p.evaluate((t) => document.querySelector('#blatt').open && document.querySelector('#tag-editor').dataset.tag === t, tag)); await G.blattZu();
  await G.reiter('kalender'); await G.reiter('start'); ok('die Reihe steht wie verlassen', await G.p.evaluate(() => document.querySelector('#strasse').scrollLeft) < 3); await G.reiter('start'); await pause(G, 1000); ok('noch einmal auf Start tippen: heute', (await weg(G)) < 2); return G;
};
F['Himmel: Wischen wechselt den Reiter'] = async (ok) => {
  const G = await auf(); await zieh(G, [320, 120], [60, 124]); ok('am Himmel nach links: Kalender', (await ansicht(G)) === 'kalender'); await zieh(G, [60, 300], [330, 304]); ok('zurück: Start', (await ansicht(G)) === 'start');
  await zieh(G, [60, 120], [330, 124]); ok('vor Start kommt nichts', (await ansicht(G)) === 'start');
  await G.reiter('vergleich'); await zieh(G, [320, 300], [60, 304]); ok('Vergleich → Ich', (await ansicht(G)) === 'ich'); await zieh(G, [320, 300], [60, 304]); ok('nach Ich kommt nichts', (await ansicht(G)) === 'ich');
  await G.p.click('#zu-sorten'); await pause(G, 300); await zieh(G, [60, 500], [330, 504]); ok('von den Sorten nach rechts: zurück auf den Dachboden', (await ansicht(G)) === 'ich', await ansicht(G)); return G;
};
F['Häuser: Trackpad und Pfeiltasten am Mac'] = async (ok) => {
  const G = await auf(daten({ k: 3 }), { mac: true }); await G.p.mouse.move(640, 600); for (let i = 0; i < 12; i++) await G.p.mouse.wheel(-60, 0); await pause(G, 400); const a = await weg(G); ok('Trackpad nach links: frühere Tage', a > 400, a);
  for (let i = 0; i < 40; i++) await G.p.mouse.wheel(80, 0); await pause(G, 400); ok('rechts ist bei heute Schluss, der Reiter bleibt', (await weg(G)) < 2 && (await ansicht(G)) === 'start');
  const druck = async (t, n = 1) => { for (let i = 0; i < n; i++) { await G.p.keyboard.press(t); await pause(G, 120); } await pause(G, 700); };
  await druck('ArrowLeft'); ok('Pfeil links: gestern', (await mitte(G)) === 1, await mitte(G)); await druck('ArrowLeft', 3); ok('dreimal: drei Tage weiter', (await mitte(G)) === 4, await mitte(G)); await druck('ArrowRight', 2); ok('Pfeil rechts: zurück', (await mitte(G)) === 2, await mitte(G));
  await druck('Home'); ok('Pos1: ältester Tag', await G.p.evaluate(() => document.querySelector('#strasse').scrollLeft) < 3); await druck('ArrowLeft', 2); ok('weiter geht es nicht, der Reiter bleibt', (await ansicht(G)) === 'start'); await druck('End'); ok('Ende: heute', (await weg(G)) < 2); await druck('ArrowRight', 2); ok('auch rechts bleibt der Reiter', (await ansicht(G)) === 'start' && (await weg(G)) < 2);
  await G.p.focus(`#zeile [data-tag="${iso(1)}"]`); await druck('ArrowLeft'); ok('der Fokus wandert mit', await G.p.evaluate(() => document.activeElement.dataset.tag) === iso(2)); await G.p.keyboard.press('Enter'); await pause(G, 500); ok('Eingabetaste öffnet den Tag', await G.p.evaluate((t) => document.querySelector('#tag-editor')?.dataset.tag === t, iso(2))); const w = await weg(G); await druck('ArrowLeft', 2); ok('hinter einem Blatt ruhen die Pfeile', (await weg(G)) === w); return G;
};
F['Fenster: über der Grenze, ohne Ziel, offen'] = async (ok) => {
  const DB = daten({ k: 3 }); DB.setzArt(LUCAS, 'zigaretten', iso(0), 5); DB.setzArt(LUCAS, 'bier', iso(0), 5); const G = await auf(DB), f = (a) => G.p.evaluate((x) => { const b = document.querySelector(`#fenster [data-fenster="${x}"]`); return [b.dataset.z, [...b.querySelectorAll('b, small')].map((e) => e.textContent).join('|'), b.getAttribute('aria-label'), b.querySelector('svg').innerHTML.replace(/#[0-9a-f]{6}/g, '')]; }, a);
  const z = await f('zigaretten'), b = await f('bier'), g = await f('gras'); ok('über der Grenze sagt es', z[0] === 'drueber' && z[1].startsWith('5|2 über der Grenze') && /2 über der Grenze/.test(z[2]), z.slice(0, 3).join(' / '));
  ok('ohne Ziel steht nur die Zahl', b[0] === 'zu' && b[1] === '5|heute|' && !/Grenze/.test(b[2]), b.slice(0, 3).join(' / ')); ok('offen', g[0] === 'offen' && g[1].startsWith('?|offen'), g.slice(0, 3).join(' / ')); ok('ohne Farbe drei verschiedene Bilder', new Set([z[3], b[3], g[3]]).size === 3); return G;
};
F['Kater: folgt den Einträgen'] = async (ok) => {
  const G = await geraet(daten({ k: 2, lauf: 3 })), h = () => G.p.evaluate(() => document.querySelector('#kater .kater-figur').dataset.h), t = new Date(); t.setHours(14, 0, 0, 0); await G.p.clock.install({ time: t }); await G.anmelden(); await G.los(); await G.da(); await G.frisch();
  ok('fragt, solange heute offen ist', (await h()) === 'fragt'); await G.frei('gras'); ok('feiert den freien Tag', (await h()) === 'feiert'); await pause(G, 3200); ok('fragt nach der zweiten Art', (await h()) === 'fragt', await h());
  await G.plus('zigaretten', 2); ok('in der Grenze: fit', (await h()) === 'fit', await h()); await G.plus('zigaretten', 2); ok('darüber: müde', (await h()) === 'muede'); ok('und schimpft nicht', !/schade|leider|schlecht|versag|nicht geschafft/i.test(await G.p.evaluate(() => document.querySelector('#ansicht-start').textContent + [...document.querySelectorAll('#ansicht-start [aria-label]')].map((e) => e.getAttribute('aria-label')).join()))); return G;
};
F['Vergleich: müde bei der Hälfte, schläft nur ohne Daten'] = async (ok) => {
  const DB = daten({ namen: ['Halb', 'Leer'] }); DB.tage.clear(); for (let i = 0; i < 30; i++) { DB.setz(LUCAS, iso(i), i < 16 ? 0 : 1); DB.setz('30000000-0000-4000-8000-000000000000', iso(i), i < 15 ? 0 : 1); } const G = await auf(DB); await G.reiter('vergleich');
  const t = await G.p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#ansicht-vergleich [data-person]')].map((l) => [l.querySelector('b').textContent, [(l.querySelector('strong') || {}).textContent, l.querySelector('.kater-bild').getAttribute('class')]]))); ok('16 von 30: fit', t.Du[0] === '16' && /h-fit/.test(t.Du[1]), JSON.stringify(t)); ok('15 von 30: müde', t.Halb[0] === '15' && /h-muede/.test(t.Halb[1])); ok('ohne Einträge: schläft', t.Leer[0] === undefined && /h-schlaf/.test(t.Leer[1])); return G;
};

// Alle Ansichten: 44-px-Ziele, Namen für VoiceOver, nichts ragt seitlich heraus oder ist abgeschnitten
// Kalender: ein Monat mit sechs Wochen und der heutige Tag, im Browser gemessen
for (const g of ['iPhone 13', 'iPhone SE', 'klein', 'Mac']) for (const k of [1, 3]) F[`Kalender: ${g}, ${k} ${k > 1 ? 'Arten' : 'Art'}`] = async (ok) => {
  const G = await auf(daten({ k }), GERAETE[g] ? { kontext: { viewport: GERAETE[g] } } : { mac: true }), dachVon = (wo) => G.p.evaluate((w) => { const x = document.querySelector(w + ' svg'), d = x && [...x.querySelectorAll('g > path')].find((y) => /^#/.test(y.getAttribute('fill') || '')); return d && d.getAttribute('d') + d.getAttribute('fill'); }, wo);
  const gestern = iso(1), start = await dachVon(`#zeile [data-tag="${gestern}"]`); await G.reiter('kalender'); await pause(G, 500);
  const miss = () => G.p.evaluate(() => { const r = (x) => { const a = x.getBoundingClientRect(); return { o: a.top, u: a.bottom, l: a.left, r: a.right, b: a.width, h: a.height }; }; return [...document.querySelectorAll('.gasse')].map((z) => [...z.querySelectorAll('.tag')].map((t) => ({ tag: t.dataset.tag, zu: t.disabled, feld: r(t), zahl: r(t.querySelector('span')), dach: r(t.querySelector('svg > g[transform*="scale"]')), fenster: [...t.querySelectorAll('svg > g:has(> defs)')].map((f) => r(f.querySelector(':scope > path'))), boris: t.querySelector('.boris') && r(t.querySelector('.boris')) }))); });
  const pruefeMonat = (wochen, was) => { const alle = wochen.flat(); ok(`${was}: jeder Tag mindestens 44 px`, alle.every((t) => t.feld.b >= 44 && t.feld.h >= 44)); ok(`${was}: Fenster einer Reihe auf gleicher Höhe`, wochen.every((w) => new Set(w.flatMap((t) => t.fenster.map((f) => f.o.toFixed(1)))).size <= 1)); ok(`${was}: Dächer berühren sich nicht`, wochen.every((w) => w.every((t, i) => !i || t.dach.l > w[i - 1].dach.r + 0.5))); ok(`${was}: kommende Tage ohne Fenster`, alle.every((t) => !t.zu || !t.fenster.length)); };
  const jetzt = await miss(), heute = jetzt.flat().find((t) => t.tag === iso(0)); pruefeMonat(jetzt, 'dieser Monat'); ok('nur heute sitzt Boris auf dem Dach', jetzt.flat().every((t) => !t.boris || t === heute) && (g === 'klein' || !!heute.boris));
  if (heute.boris) ok('Boris verdeckt kein Fenster und keine Zahl', heute.fenster.every((f) => heute.boris.u < f.o) && heute.boris.u < heute.zahl.o && heute.boris.o >= heute.feld.o - 0.5, JSON.stringify(heute));
  if (gestern.slice(0, 7) !== iso(0).slice(0, 7)) { await G.p.click('#kal-zurueck'); await pause(G, 300); } ok('gestern: dasselbe Dach wie auf Start', !!start && (await dachVon(`#kalender [data-tag="${gestern}"]`)) === start);
  let w = []; for (let i = 0; i < 12 && w.length !== 6; i++) { await G.p.click('#kal-zurueck'); await pause(G, 120); w = await miss(); } ok('sechs Wochen gefunden', w.length === 6); pruefeMonat(w, 'sechs Wochen');
  const hoehen = w.filter((x) => x.length === 7).map((x) => { const d = x.map((t) => t.dach.u); return Math.max(...d) - Math.min(...d); }); ok('die Höhen sind in jeder vollen Woche verschieden', hoehen.every((h) => h >= (g === 'klein' ? 2 : 5)), hoehen.map((h) => h.toFixed(1)).join()); return G;
};

const SEITEN = ['start', 'kalender', 'vergleich', 'ich', 'sorten', 'statistik'];
const messe = (G) => G.p.evaluate(() => {
  const s = document.querySelector('.ansicht:not([hidden])'), B = document.querySelector('#app').clientWidth, sieht = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0, wer = (e) => (e.id ? '#' + e.id : e.className?.baseVal ?? e.className) + ' ' + (e.textContent || '').trim().slice(0, 20), rollt = (e) => e.closest('.strasse, .tuerme');
  const ziele = [...s.querySelectorAll('button, input, select, textarea, a[href], wa-switch')].concat([...document.querySelectorAll('#reiter button')]).filter(sieht);
  const klein = ziele.filter((e) => { const r = (e.closest('label') || e).getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => { const r = e.getBoundingClientRect(); return `${wer(e)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
  const stumm = ziele.filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('placeholder'))).map(wer), raus = [...s.querySelectorAll('*')].filter((e) => !e.closest('svg, .himmel, .kopf-bild, .strasse, .tuerme, .gasse') && sieht(e)).filter((e) => { const r = e.getBoundingClientRect(); return r.right > B + 1 || r.left < -1; }).map(wer);
  const zu = [...s.querySelectorAll('b, small, span, p, h2, button')].filter((e) => sieht(e) && !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).textOverflow !== 'ellipsis' && !rollt(e)).map(wer);
  const fenster = [...document.querySelectorAll('#fenster [data-fenster]')].filter(sieht), leiste = document.querySelector('#reiter').getBoundingClientRect().top, verdeckt = fenster.filter((f) => f.getBoundingClientRect().bottom > leiste + 1).map((f) => f.dataset.fenster + ' ' + Math.round(f.getBoundingClientRect().bottom - leiste));
  const woerter = [...document.querySelectorAll('#fenster b')].filter(sieht).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }), stoss = woerter.some((r, i) => i && woerter[i - 1].right > r.left + 1);
  return { klein: [...new Set(klein)], stumm, raus: [...new Set(raus)].slice(0, 6), zu: [...new Set(zu)].slice(0, 6), verdeckt, stoss, breite: document.documentElement.scrollWidth - innerWidth };
});
const FAELLE = { 'eine Art': { lauf: 5 }, 'zwei Arten': { k: 2, lauf: 5 }, 'drei Arten, lange Serie, lange Namen': { k: 3, lauf: 1234, namen: ['Maximiliane-Alexandra', 'Bo', 'Konstantin von und zu'] }, 'leeres Konto': { leer: true }, 'leeres Konto, drei Arten': { leer: true, k: 3 } };
for (const [g, v] of Object.entries(GERAETE)) F[`Bedienbar: ${g}`] = async (ok) => {
  let G; for (const [fall, d] of Object.entries(FAELLE)) {
    if (G) { await G.zu(); ok(`${alt}: keine Fehler`, !G.fehler.length, G.fehler.join()); } var alt = fall;
    G = await auf(daten(d), { mac: g.startsWith('Mac'), kontext: v ? { viewport: v } : {} });
    for (const a of SEITEN) {
      if (a === 'statistik') { await G.p.click('#ansicht-sorten [data-geh="statistik"]'); } else if (a !== 'start') await G.reiter(a); await pause(G, 120);
      const m = await messe(G), wo = `${fall}, ${a}: `; ok(wo + 'Ziele ab 44 px', !m.klein.length, m.klein.join('; ')); ok(wo + 'alles hat einen Namen', !m.stumm.length, m.stumm.join('; ')); ok(wo + 'nichts ragt heraus', !m.raus.length && m.breite <= 0, m.raus.join('; ') + ' ' + m.breite); ok(wo + 'nichts abgeschnitten', !m.zu.length, m.zu.join('; '));
      if (a === 'start') { ok(wo + 'Fenster samt Text über der Leiste', !m.verdeckt.length, m.verdeckt.join()); ok(wo + 'Zahlen stoßen nicht aneinander', !m.stoss); }
    }
  }
  return G;
};
F['Große Schrift: 130 %'] = async (ok) => {
  for (const [g, v] of [['iPhone 13', GERAETE['iPhone 13']], ['iPhone SE', GERAETE['iPhone SE']]]) {
    const G = await auf(daten({ k: 3, lauf: 40 }), { kontext: { viewport: v } });
    for (const a of SEITEN.slice(0, 5)) { if (a !== 'start') await G.reiter(a); await G.p.evaluate(() => { for (const e of document.querySelectorAll('.ansicht:not([hidden]) *')) if (!e.closest('svg') && !e.dataset.gross) { e.dataset.gross = 1; e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * (e.parentElement.dataset.gross && getComputedStyle(e).fontSize === getComputedStyle(e.parentElement).fontSize ? 1 : 1.3) + 'px'; } }); await pause(G, 100);
      const m = await messe(G); ok(`${g}, ${a}: nichts ragt heraus`, !m.raus.length && m.breite <= 0, m.raus.join('; ')); ok(`${g}, ${a}: nichts abgeschnitten`, !m.zu.length, m.zu.join('; ')); }
    if (g === 'iPhone SE') return G; await G.zu();
  }
};
F['VoiceOver: Häuser, Fenster und Kalender sprechen'] = async (ok) => {
  const G = await auf(daten({ k: 2, lauf: 3 })); const l = (s) => G.p.evaluate((x) => document.querySelector(x).getAttribute('aria-label'), s);
  ok('Haus nennt Tag und alle Arten', /^\S+, \d+\. \S+: Gras frei, Zigaretten 1×, geschafft$/.test(await l(`#zeile [data-tag="${iso(1)}"]`)), await l(`#zeile [data-tag="${iso(1)}"]`)); ok('Fenster nennt Art und Stand', /^Gras, heute: offen, Serie 4$/.test(await l('[data-fenster="gras"]')), await l('[data-fenster="gras"]')); ok('Kater', /^Boris (fragt nach heute|schläft)( und hat [^.]+)?\.$/.test(await l('#kater')), await l('#kater'));
  ok('aktiver Reiter ist genannt', await G.p.evaluate(() => document.querySelector('#reiter [aria-current]')?.dataset.ansicht === 'start')); await G.reiter('kalender'); ok('Kalendertag', /^Heute: Gras offen, Zigaretten offen$/.test(await l(`#kalender [data-tag="${iso(0)}"]`)), await l(`#kalender [data-tag="${iso(0)}"]`));
  ok('Zeichnungen schweigen', await G.p.evaluate(() => [...document.querySelectorAll('.ansicht svg')].every((s) => s.closest('[aria-hidden="true"]') || s.closest('button, [aria-label]')))); return G;
};

const faelle = Object.entries(F).filter(([n]) => n.includes(nur)); let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < faelle.length) {
    const [n, f] = faelle[i++]; let G; const ok = (was, b, x = '') => pruefe(`${n} | ${was}`, b, x);
    try { G = await f(ok); ok('keine Fehler im Browser', !G.fehler.length, G.fehler.join()); } catch (e) { ok('läuft durch', false, e.stack.split('\n').slice(0, 5).join('\n')); }
    if (G) await G.zu().catch(() => {});
  }
}));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

// Tests für Boris im echten Browser: Aussehen auf allen Seiten, Antippen, Übergänge, und dass nichts läuft, wenn nichts laufen soll. Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/boris.test.mjs <Teil des Namens>
import { geraet, datenbank, iso, LUCAS, PATONG } from './browser.mjs';
let gut = 0, schlecht = 0; const F = {}, nur = process.argv[2] || '';
const pruefe = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', was, x); } }, pause = (G, ms) => G.p.waitForTimeout(ms);
/** Lucas zählt Gras und Bier, die zweite Person Zigaretten. bier = Tage mit Bier von 30 */
function daten({ bier = 30, gras = 0, heute = true } = {}) {
  const DB = datenbank(); DB.tage.clear(); DB.verfolge(LUCAS, 'bier', true, 1); DB.verfolge(PATONG, 'zigaretten', true, 1);
  for (let i = heute ? 0 : 1; i < 30; i++) { DB.setz(LUCAS, iso(i), i === 0 ? gras : 0); DB.setzArt(LUCAS, 'bier', iso(i), i < bier ? 3 : 0); DB.setz(PATONG, iso(i), 0); DB.setzArt(PATONG, 'zigaretten', iso(i), 9); } return DB;
}
const auf = async (DB = daten(), o = {}) => { const G = await geraet(DB, { uhr: 15, ...o }); if (o.flott) await G.c.addInitScript(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...r) => s(f, ms >= 1600 && ms < 4601 ? ms / 12 : ms, ...r); }); await G.anmelden(); await G.los(); await G.da(); await G.frisch(); await pause(G, 400); return G; };
const kater = (G, s = '#kater') => G.p.evaluate((q) => { const e = document.querySelector(q + ' .kater-figur'); return `${e.dataset.h} ${e.dataset.look}${e.dataset.stufe}/${e.dataset.augen}`; }, s);
/** Läuft an irgendeinem Kater etwas? */
const laeuft = (G) => G.p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.kater-figur, .konfetti, .lade') && a.playState === 'running').length);
/** Alle 80 ms nachsehen: wie viele Kater bewegen sich zugleich, und welche Regungen kommen vor */
const beobachte = (G, ms) => G.p.evaluate(async (ms) => { const ende = performance.now() + ms, r = { meiste: 0, wer: new Set(), bilder: 0 }; while (performance.now() < ende) { const k = new Set(document.getAnimations().map((a) => a.effect?.target?.closest?.('.kater-figur')).filter(Boolean)); r.meiste = Math.max(r.meiste, k.size); k.forEach((x) => r.wer.add(x)); if (k.size) r.bilder++; await new Promise((f) => setTimeout(f, 80)); } return { ...r, wer: r.wer.size }; }, ms);
/** Warten, bis das gewollte Zurückgleiten nach einem Tipp (110 ms, siehe beende in kater.js) vorbei ist */
const ausgeglitten = (G) => G.p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().duration === 110).map((a) => a.finished.catch(() => {}))));
const verdeckt = (G, v) => G.p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);

F['Aussehen: überall derselbe Boris, mit Satz und Grund'] = async (ok) => {
  const G = await auf(); ok('Start', (await kater(G)) === 'muede bier3/0', await kater(G)); ok('Satz für die Sprachausgabe', (await G.p.getAttribute('#kater', 'aria-label')) === 'Boris ist müde und hat einen runden Bauch mit Schaumbart.', await G.p.getAttribute('#kater', 'aria-label'));
  await G.reiter('ich'); ok('Ich', (await kater(G, '#ich-kater')) === 'muede bier3/0'); await G.p.click('#ansicht-ich .hilfe'); ok('Das Fragezeichen sagt, woher', (await G.p.textContent('#rg-text')).includes('Bauch und Schaumbart kommen vom Bier der letzten 30 Tage.')); await G.p.click('.rg-aus'); ok('und was ein Tipp dort tut', /Zubehör wählen$/.test(await G.p.getAttribute('#ich-kater', 'aria-label')));
  await G.reiter('sorten'); ok('Sorten', (await kater(G, '#sorten-kater')) === 'muede bier3/0'); await G.reiter('vergleich'); ok('Vergleich', /bier3\/0$/.test(await kater(G, '#tuerme .du')), await kater(G, '#tuerme .du')); return G;
};
F['Antippen: jedes Mal anders, kurzer Satz, „Rückgängig“ bleibt'] = async (ok) => {
  const G = await auf(), art = []; for (let i = 0; i < 4; i++) { await G.p.click('#kater'); art.push(await G.p.evaluate(() => [...new Set(document.querySelector('#kater').getAnimations({ subtree: true }).map((a) => a.effect.target.getAttribute('class')))].sort().join('+') + document.querySelector('#kater').getAnimations({ subtree: true }).map((a) => a.effect.getTiming().duration).sort().at(-1))); await pause(G, 1300); }
  ok('vier verschiedene Antworten', new Set(art).size === 4, art.join(' | ')); ok('der Satz steht da', (await G.p.textContent('#meldung-text')) === 'Bauch und Schaumbart kommen vom Bier der letzten 30 Tage.');
  await pause(G, 4200); await G.plus('bier'); ok('nach dem Eintragen steht „Rückgängig“ da', await G.p.isVisible('#meldung-knopf')); await G.p.click('#kater'); ok('Boris verdrängt es nicht', await G.p.isVisible('#meldung-knopf')); return G;
};
F['Antippen: wie immer heißt ohne Satz'] = async (ok) => { const G = await auf(daten({ bier: 5 })); ok('wie immer', (await kater(G)) === 'muede 0/0', await kater(G)); await G.p.click('#kater'); ok('antwortet', (await laeuft(G)) > 0); ok('ohne Satz', await G.p.isHidden('#meldung')); await G.reiter('ich'); await G.p.click('#ansicht-ich .hilfe'); ok('Das Fragezeichen erklärt es', (await G.p.textContent('#rg-text')).includes('Ich verändere mich mit deinen letzten 30 Tagen.')); return G; };
F['Heute Gras: rote Augen sofort, zurück beim Ändern'] = async (ok) => {
  const G = await auf(); await G.auf('gras'); await G.p.click('[data-ed="plus"]'); await G.blattZu(); ok('mindestens Stufe 1, der Bauch bleibt', (await kater(G)) === 'muede bier3/1', await kater(G)); await G.minus('gras'); ok('wieder weg', / bier3\/0$/.test(await kater(G)), await kater(G)); return G;
};
F['Nachträge: mehrere Tage, mehrere Stufen'] = async (ok) => {
  const DB = daten({ bier: 0 }); DB.tage.clear(); for (const k of [...DB.zaehl?.keys?.() || []]) DB.zaehl.delete(k); const G = await auf(DB), vorher = await kater(G); for (let i = 1; i <= 12; i++) { DB.setzArt(LUCAS, 'bier', iso(i), 4); } for (let i = 13; i < 30; i++) DB.setzArt(LUCAS, 'bier', iso(i), 4);
  await G.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause(G, 1600); ok('Stufe 3 auf einmal', /bier3/.test(await kater(G)), `${vorher} → ${await kater(G)}`); return G;
};
F['Vergleich: die anderen verändern sich auch, ohne Wort darüber'] = async (ok) => {
  const G = await auf(daten(), { flott: true }); await G.reiter('vergleich'); await pause(G, 300); const s = `#tuerme [data-person="${PATONG}"]`; ok('Zigaretten der anderen Person', /zigaretten3\/0$/.test(await kater(G, s)), await kater(G, s));
  ok('beide auf den Türmen', (await G.p.$$('#tuerme .kater-figur')).length === 2); const v = await G.p.evaluate(() => document.querySelector('#ansicht-vergleich').textContent);
  // Fester Ablauf: Wen der Takt wählt und was er spielt, ist Zufall. Ab dem Tipp kommt er aus einer festen Folge, sonst trifft es in 7 s auch mal zweimal denselben
  await G.p.evaluate(() => document.addEventListener('click', () => { let z = 1; Math.random = () => (z = (z * 48271) % 2147483647) / 2147483647; }, { capture: true, once: true }));
  await G.p.click(`#tuerme [data-person="${LUCAS}"]`); ok('der eigene Turm: Boris antwortet, sonst nichts', (await laeuft(G)) > 0 && !(await G.p.evaluate(() => document.querySelector('#blatt').open)) && await G.p.isHidden('#meldung')); await ausgeglitten(G);
  const b = await beobachte(G, 7000); ok('höchstens einer bewegt sich', b.meiste === 1 && b.bilder > 5, JSON.stringify(b)); ok('beide kommen dran', b.wer === 2, b.wer); ok('kein Text über die Person', v === await G.p.evaluate(() => document.querySelector('#ansicht-vergleich').textContent));
  await G.p.click(s); await G.p.waitForSelector('#duell'); await pause(G, 500); const D = `#duell [data-kater="${PATONG}"]`, satz = await G.p.getAttribute(D, 'aria-label'); ok('Satz nennt Haltung und Aussehen', satz === 'Der Kater von Zweite ist fit und hat zerzaustes Fell und ein Rauchwölkchen.', satz); ok('groß genug zum Antippen', await G.p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }, D));
  const w = await G.p.evaluate(() => document.querySelector('#duell').textContent); await G.p.click(D); ok('antwortet im Zweiervergleich', (await laeuft(G)) > 0); ok('auch dort kein Text über die Person', await G.p.isHidden('#meldung') && w === await G.p.evaluate(() => document.querySelector('#duell').textContent) && !/Fell|Bauch|Rauchw|müde/.test(w)); await ausgeglitten(G);
  // Beide kurz nacheinander angetippt, in einem Zug: Vom ersten läuft nur noch das Zurückgleiten, die Antwort des zweiten beginnt erst danach
  const g = await G.p.evaluate(([a, b]) => { const von = (q) => document.querySelector(q + ' .kater-figur').getAnimations({ subtree: true }).map((x) => x.effect.getTiming()); document.querySelector(a).click(); document.querySelector(b).click(); return { erster: von(a).map((t) => t.duration), zweiter: von(b).filter((t) => t.duration !== 110).map((t) => t.delay) }; }, [`#duell [data-kater="${LUCAS}"]`, D]);
  ok('beim nächsten Tipp gleitet der vorige nur zurück', g.erster.length > 0 && g.erster.every((d) => d === 110) && g.zweiter.length > 0 && g.zweiter.every((d) => d >= 110), JSON.stringify(g)); await G.blattZu(); await pause(G, 300);
  await G.p.evaluate(() => { window.__figur = document.querySelector('#tuerme .kater-figur'); }); await G.p.click('#vgl-n [data-n="7"]'); ok('die Figur bleibt beim Umschalten', await G.p.evaluate(() => window.__figur.isConnected)); return G;
};
F['Regungen: nie zwei zugleich, mit Pausen, hinterher wie gezeichnet'] = async (ok) => {
  const G = await auf(daten({ bier: 0 }), { flott: true }); const r = await G.p.evaluate(async () => {
    const e = document.querySelector('#kater .kater-figur'), { kater } = await import('./welt/figur.js?v=41'), rein = (s) => { const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); t.innerHTML = s; for (const x of t.querySelectorAll('*')) { x.removeAttribute('style'); for (const a of [...x.attributes]) x.setAttribute(a.name, a.value.replace(/p\d+(?=[a-z)]|$)/g, '').replace(/§/g, '')); } return t.innerHTML.replace(/>\s+</g, '><'); };
    const soll = () => rein(kater(e.dataset.h, { zeug: e.dataset.z, look: e.dataset.look, stufe: +e.dataset.stufe, augen: +e.dataset.augen })), ist = () => rein(e.querySelector('svg').innerHTML), bad = [], warte = (ms) => new Promise((f) => setTimeout(f, ms));
    // Der Takt ruht, solange hier einzelne Regungen gespielt werden: spiele auf eine laufende ließe deren Zutaten stehen, in der App kommt das nicht vor. antworte räumt den schon geplanten Takt und eine laufende Regung weg
    const setz = window.setTimeout; window.setTimeout = (f, ms, ...r) => (f?.name === 'takt' ? 0 : setz(f, ms, ...r));
    window.Kater.antworte(e); for (const a of e.getAnimations({ subtree: true })) a.finish(); await warte(200);
    for (const [h, n] of [['fit', 'blinzeln schwanz ohr umsehen strecken putzen licht stern hopp ohren schief zwinkern'], ['muede', 'gaehnen putzen umsehen'], ['schlaf', 'atmen ohren spalt seufzen schwanz']]) { window.Kater.zeige(e, { haltung: h, aussehen: {} }); await warte(600); for (const x of n.split(' ')) { if (e.getAnimations({ subtree: true }).length) bad.push(x + ': davor läuft noch etwas'); const A = window.Kater.spiele(e, x); if (!A.laeuft.length) bad.push(x + ' leer'); for (const a of A.laeuft) a.finish(); await warte(10); if (ist() !== soll()) bad.push(x); } }
    window.setTimeout = setz;
    // Ab hier läuft der Takt wieder mit. Beginnt er gerade im Moment des Vergleichs eine Regung, wird auch die zu Ende gespielt. Was ohne Bewegung stehen bleibt, fällt weiter auf
    const zuEnde = async () => { for (let i = 0; i < 5; i++) { for (const a of e.getAnimations({ subtree: true })) a.finish(); await warte(10); if (!e.getAnimations({ subtree: true }).length) return; } };
    // Wechsel quer durch alle Haltungen und Stufen, auch mitten hinein
    const W = ['', 'bier', 'zigaretten', 'gras', 'fit'], Hs = ['fit', 'muede', 'schlaf', 'feiert', 'fragt'], Z = ['', 'zylinder', 'muetze', 'krone', 'brille', 'schal', 'fliege']; let s = 7; const z = (a) => a[(s = (s * 16807) % 2147483647) % a.length];
    for (let i = 0; i < 60; i++) { const look = z(W), stufe = look ? z([1, 2, 3]) : 0; window.Kater.zeige(e, { haltung: z(Hs), zeug: z(Z), aussehen: { look, stufe, augen: look === 'gras' ? stufe : z([0, 0, 1]) } }); if (i % 3) { await warte(z([20, 90, 200])); if (i % 5 === 0) window.Kater.antworte(e); continue; } await warte(560); await zuEnde(); if (ist() !== soll()) { const a = ist(), b = soll(); let q = 0; while (a[q] === b[q]) q++; bad.push(`Wechsel ${i}: ${JSON.stringify({ ...e.dataset })} …${a.slice(q - 60, q + 80)} ≠ ${b.slice(q - 10, q + 60)}`); }; }
    return bad; });
  ok('nichts bleibt zurück', !r.length, r.slice(0, 4).join(' | ')); return G;
};
F['Pausen: dazwischen steht er still'] = async (ok) => {
  const G = await auf(daten({ bier: 0 })); const r = await G.p.evaluate(async () => { const e = document.querySelector('#kater .kater-figur'); let still = 0, an = 0, gruppen = 0, war = false; const ende = performance.now() + 15000; while (performance.now() < ende) { const l = e.getAnimations({ subtree: true }).length > 0; if (l && !war) gruppen++; war = l; if (l) an++; else still++; await new Promise((f) => setTimeout(f, 60)); } return { still, an, gruppen }; }); ok('mehr Ruhe als Bewegung, aber er lebt', r.gruppen >= 2 && r.still > 40, JSON.stringify(r)); return G;
};
F['Schlaf: nur nachts oder ohne Daten, mit ruhigem Atem'] = async (ok) => {
  const DB = daten(); DB.tage.clear(); const G0 = await auf(datenbankLeer(), { flott: true }); ok('ohne Daten schläft er', /^schlaf 0/.test(await kater(G0)), await kater(G0)); const b = await beobachte(G0, 2500); ok('und atmet', b.bilder > 5, JSON.stringify(b)); await G0.zu(); return null;
};
function datenbankLeer() { const DB = datenbank(); DB.tage.clear(); return DB; }
F['Ruhe: „Weniger Bewegung“ zeigt nur Standbilder'] = async (ok) => {
  const G = await auf(daten(), { ruhig: true, flott: true }); let n = 0; for (const a of ['start', 'vergleich', 'ich', 'start']) { await G.reiter(a); for (let i = 0; i < 12; i++) { n += await laeuft(G); await pause(G, 60); } } ok('von selbst bewegt sich nichts', n === 0, n);
  await G.p.click('#kater'); n = await laeuft(G); ok('auch nicht beim Antippen, der Satz kommt trotzdem', n === 0 && await G.p.isVisible('#meldung-text')); await G.auf('gras'); await G.p.click('[data-ed="plus"]'); n = await laeuft(G); await G.blattZu(); n += await laeuft(G); ok('Wechsel sind sofort da', n === 0 && (await kater(G)) === 'muede bier3/1' && await G.p.evaluate(() => /Augen|#ffb3b4/.test(document.querySelector('#kater svg').innerHTML)), n); return G;
};
F['Ruhe: verdeckter Tab, kein Takt'] = async (ok) => {
  const G = await auf(daten(), { flott: true }); await G.p.click('#kater'); ok('vorher läuft etwas', (await laeuft(G)) > 0); await G.p.evaluate(() => { const s = window.setTimeout; window.__takt = 0; window.setTimeout = (f, ms, ...r) => { if (f && f.name === 'takt') window.__takt++; return s(f, ms, ...r); }; }); await verdeckt(G, true); let n = 0; for (let i = 0; i < 20; i++) { n += await laeuft(G); await pause(G, 60); } ok('verdeckt läuft nichts', n === 0, n); ok('auch kein Zeitgeber', (await G.p.evaluate(() => window.__takt)) === 0);
  await G.p.evaluate(() => window.Kater.zeige(document.querySelector('#kater .kater-figur'), { haltung: 'fit' })); ok('ein Wechsel im Hintergrund springt still', (await laeuft(G)) === 0); await verdeckt(G, false); ok('danach lebt er weiter', (await beobachte(G, 2500)).bilder > 0); return G;
};
F['Ruhe: außerhalb des Bildes'] = async (ok) => {
  const G = await auf(daten(), { flott: true }); await G.reiter('kalender'); await pause(G, 300); let n = 0; for (let i = 0; i < 15; i++) { n += await laeuft(G); await pause(G, 60); } ok('auf einem Reiter ohne Kater', n === 0, n);
  await G.reiter('ich'); await pause(G, 200); await G.p.evaluate(() => { const k = document.querySelector('#ich-kater'); let e = k; while (e && !(e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; (e || document.scrollingElement).scrollTop = 99999; }); await pause(G, 300); ok('er ist wirklich weggescrollt', await G.p.evaluate(() => document.querySelector('#ich-kater').getBoundingClientRect().bottom < 0)); n = 0; for (let i = 0; i < 15; i++) { n += await laeuft(G); await pause(G, 60); } ok('weggescrollt', n === 0, n); return G;
};
F['Maße: nichts ragt heraus, Ziele groß genug'] = async (ok) => {
  for (const [g, v] of [['iPhone 13', { width: 390, height: 844 }], ['iPhone SE', { width: 375, height: 667 }], ['Mac', null]]) { const G = await auf(daten(), v ? { kontext: { viewport: v } } : { mac: true }); for (const a of ['start', 'vergleich', 'ich']) { await G.reiter(a); await pause(G, 500); ok(`${g} ${a}: nichts ragt heraus`, await G.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.ansicht:not([hidden])').scrollWidth <= innerWidth)); if (process.env.BILDER) await G.p.screenshot({ path: `${process.env.BILDER}/${g.replace(' ', '-').toLowerCase()}-${a}.png` }); } ok(`${g}: keine Fehler`, !G.fehler.length, G.fehler.join()); await G.zu(); } return null;
};
await Promise.all(Object.entries(F).filter(([n]) => n.includes(nur)).map(async ([n, f]) => { let G; try { G = await f((w, b, x) => pruefe(`${n}: ${w}`, b, x)); if (G) pruefe(n + ': keine Fehler in der Seite', !G.fehler.length, G.fehler.join()); } catch (e) { pruefe(n, false, e.message.split('\n').slice(0, 2).join(' ')); } finally { await G?.zu?.(); } }));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

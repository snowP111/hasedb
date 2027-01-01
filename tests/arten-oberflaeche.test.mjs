// Tests zu mehreren Arten im echten Browser: einschalten, zählen, Ziel, nach Mitternacht, Challenge, ohne Netz, zwei Geräte, Kontowechsel, v32 neben v33. Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/arten-oberflaeche.test.mjs <Teil des Namens>. v32 kommt aus der Versionsgeschichte (Commit 26b1bbd), sonst wird der Fall übersprungen und gemeldet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { geraet, datenbank, iso, HIER, LUCAS, PATONG } from './browser.mjs';
let gut = 0, schlecht = 0; const F = {}, nur = process.argv[2] || '';
const pruefe = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', was, x); } };
const gleich = (was, a, b) => pruefe(was, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const H = iso(0), G1 = iso(1), auf = async (DB = datenbank(), o = {}) => { const G = await geraet(DB, o); if (o.zeit) await G.p.clock.setFixedTime(o.zeit); if (o.speicher) await speicherSetzen(G, o.speicher); if (!o.halt) await G.vorher(o.wer); return G; };
const text = (G, s) => G.p.evaluate((x) => { const e = document.querySelector(x); return e && !e.closest('[hidden]') ? e.textContent : null; }, s), warte = (G, ms) => G.p.waitForTimeout(ms);
const meldung = (G) => G.p.evaluate(() => document.querySelector('#meldung-text').textContent);
const wenn = (G, f, a) => G.p.waitForFunction(f, a, { timeout: 6000 }).then(() => true, () => false);
const bis = async (f) => { for (let i = 0; i < 60; i++) { if (f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const art = (G, a, wo = 'start') => G.p.click(`#${wo}-wahl [data-art="${a}"]`);
const schalte = (G, a) => G.p.click(`.gw[data-gw="${a}"] wa-switch`), ja = (G) => G.p.click('#bestaetigen-ja'), nein = (G) => G.p.click('#bestaetigen-nein');
const dialog = (G) => wenn(G, () => document.querySelector('#bestaetigen')?.open);
const alles = (G) => G.p.evaluate(() => ({ ...localStorage }));
async function speicherSetzen(G, s) { await G.p.route('https://app.test/leer', (r) => r.fulfill({ body: '<p>', contentType: 'text/html' })); await G.p.goto('https://app.test/leer'); await G.p.evaluate((x) => { for (const k in x) localStorage.setItem(k, x[k]); }, s); }
const mitArten = (...a) => { const DB = datenbank(); a.forEach((x) => DB.verfolge(LUCAS, x)); return DB; };
const challenge = (DB, wer, vor = 1) => { DB.tabellen.challenges = [{ id: 'c1', ersteller: LUCAS, beginn: iso(vor), dauer: 7, challenge_teilnahme: wer.map((user_id) => ({ user_id })) }]; return DB; };

F['ohne SQL wie bisher, danach genügt neu öffnen'] = async () => {
  const DB = datenbank(); DB.umbau = false; const G = await auf(DB);
  gleich('kein Umschalter, Worte wie in v32', [await text(G, '#start-wahl'), await text(G, '#start-frei'), /Tage? rauchfrei/.test(await text(G, '#serie-t'))], [null, 'Heute rauchfrei', true]);
  await G.p.click('[data-smoke="plus"]'); await bis(() => DB.wert(LUCAS, H) === 1); gleich('Gras zählt', [DB.wert(LUCAS, H), await meldung(G)], [1, 'Heute: 1×']);
  await G.reiter('einstellungen'); gleich('Hinweis statt Schaltern', [(await text(G, '#gw-text')).includes('umbau-gewohnheiten.sql'), await text(G, '#gw-liste')], [true, null]);
  DB.umbau = true; await G.los(); await G.da(); await G.frisch(); await G.reiter('einstellungen'); pruefe('nach dem SQL einmal neu geöffnet: Schalter da', await wenn(G, () => !document.querySelector('#gw-liste').hidden)); return G;
};
F['einschalten und schnell zählen'] = async () => {
  const DB = datenbank(), G = await auf(DB); gleich('anfangs nur Gras', await text(G, '#start-wahl'), null);
  await G.reiter('einstellungen'); pruefe('dabei steht, dass alle es sehen', (await text(G, '#gw-text')).startsWith('Alle Konten sehen')); await schalte(G, 'zigaretten'); await schalte(G, 'bier');
  await bis(() => DB.wahl.length === 2); gleich('gespeichert', DB.wahl.map((z) => [z.user_id, z.art, z.verfolgt]), [[LUCAS, 'zigaretten', true], [LUCAS, 'bier', true]]);
  await G.reiter('start'); await art(G, 'zigaretten'); await G.p.evaluate(() => { const b = document.querySelector('[data-smoke="plus"]'); for (let i = 0; i < 12; i++) b.click(); }); gleich('zwölf schnelle Tipps, sofort da', await text(G, '#start-heute'), '12');
  for (let i = 0; i < 8; i++) await G.p.touchscreen.tap(...await G.p.evaluate(() => { const r = document.querySelector('[data-smoke="plus"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  pruefe('acht echte Finger-Tipps dazu', await bis(() => DB.wertArt(LUCAS, 'zigaretten', H) === 20), DB.wertArt(LUCAS, 'zigaretten', H)); gleich('Meldung nennt Art und Tag', await meldung(G), 'Heute: Zigaretten 20×');
  await G.p.click('#meldung-knopf'); pruefe('Rückgängig nimmt einen Tipp zurück', await bis(() => DB.wertArt(LUCAS, 'zigaretten', H) === 19));
  await art(G, 'bier'); gleich('zwei Tipps: Bier', await text(G, '#start-frei'), 'Heute ohne Bier'); await G.p.click('#start-frei'); pruefe('frei eingetragen', await bis(() => DB.wertArt(LUCAS, 'bier', H) === 0)); gleich('Meldung frei', await meldung(G), 'Heute: ohne Bier');
  gleich('Gras unberührt', DB.wert(LUCAS, H), null); await art(G, 'gras'); await G.p.click('[data-smoke="plus"]'); await art(G, 'zigaretten'); await warte(G, 200); gleich('jede Art hat ihre Zahl', await text(G, '#start-heute'), '19');
  return G;
};
F['Knopf für frei, wenn Snoop im Bau sitzt'] = async () => {
  for (const mac of [false, true]) {
    const DB = mitArten('bier'); DB.setz(LUCAS, H, 0); const G = await auf(DB, { mac }); gleich('Gras ist eingetragen', await text(G, '#start-frei'), null); await art(G, 'bier');
    const r = await G.p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), a = q('#start-frei'), k = q('#kapsel'); return { frei: a.top >= k.bottom, im: a.left >= 0 && a.right <= innerWidth, kapsel: k.left >= 0 && k.right <= innerWidth }; });
    gleich('steht frei unter der Kapsel' + (mac ? ' (Mac)' : ''), r, { frei: true, im: true, kapsel: true }); if (mac) return G; await G.zu();
  }
};
F['ausschalten löscht nichts'] = async () => {
  const DB = mitArten('bier'); DB.setzArt(LUCAS, 'bier', G1, 4); const G = await auf(DB); await G.reiter('einstellungen'); await schalte(G, 'bier'); await bis(() => DB.wahl[0].verfolgt === false);
  gleich('aus, Eintrag bleibt', [DB.wahl[0].verfolgt, DB.wertArt(LUCAS, 'bier', G1)], [false, 4]); await schalte(G, 'gras'); await warte(G, 300); gleich('das Letzte bleibt an', [await meldung(G), await G.p.evaluate(() => document.querySelector('.gw[data-gw="gras"] wa-switch').checked)], ['Eine Art bleibt immer an', true]);
  await G.reiter('start'); gleich('Umschalter weg', await text(G, '#start-wahl'), null); await G.reiter('einstellungen'); await schalte(G, 'bier'); await G.reiter('smoke'); await art(G, 'bier', 'smoke'); await warte(G, 300);
  gleich('wieder an: alles da', await G.p.evaluate((k) => window.__hase.ablage().je('bier').tage()[k], G1), 4); return G;
};
F['Ziel und laufender Tag'] = async () => {
  const DB = mitArten('zigaretten', 'bier'); for (let i = 1; i < 5; i++) DB.setzArt(LUCAS, 'zigaretten', iso(i), i === 3 ? 0 : 2); const G = await auf(DB); await G.reiter('einstellungen');
  const form = async (a) => { await G.p.click(`.gw[data-gw="${a}"] .gw-ziel button`); await G.p.waitForSelector('#ziel-form'); await warte(G, 350); }, wahl = (w) => G.p.click(`#ziel-art wa-radio[value="${w}"]`), sichern = () => G.p.click('#ziel-form [type="submit"]');
  await form('zigaretten'); await wahl('hoechstens'); await sichern(); pruefe('ohne Zahl geht es nicht', /1 bis 200/.test(await text(G, '#ziel-fehler'))); await G.p.fill('#ziel-grenze', '3'); await G.p.fill('#ziel-preis', '0,4'); await sichern();
  await bis(() => DB.ziele.length && DB.wahl.find((z) => z.art === 'zigaretten').preis); gleich('Ziel ab heute, Preis', [DB.ziele, DB.wahl.find((z) => z.art === 'zigaretten').preis], [[{ grenze: 3, user_id: LUCAS, art: 'zigaretten', ab: H, ziel: 'hoechstens' }], 0.4]);
  await warte(G, 400); await G.reiter('start'); await art(G, 'zigaretten'); gleich('nichts rückwirkend', [await text(G, '#serie'), await text(G, '#serie-t'), await text(G, '#serie-ziel')], ['0', 'Tage geschafft', 'noch 3 bis zur Grenze']);
  await G.p.click('[data-smoke="plus"]'); gleich('darunter', [await text(G, '#serie'), await text(G, '#serie-ziel')], ['0', 'noch 2 bis zur Grenze']); await G.p.click('[data-smoke="plus"]'); await G.p.click('[data-smoke="plus"]'); gleich('genau auf der Grenze', [await text(G, '#serie'), await text(G, '#serie-ziel')], ['0', 'im Rahmen']);
  await G.p.click('[data-smoke="plus"]'); gleich('darüber', await text(G, '#serie-ziel'), '1 über der Grenze'); await bis(() => DB.wertArt(LUCAS, 'zigaretten', H) === 4);
  DB.ziele[0].ab = iso(3); await G.los(); await G.da(); await G.frisch(); await G.reiter('smoke'); await art(G, 'zigaretten', 'smoke'); await warte(G, 300);
  gleich('Ziel und freie Tage getrennt', [/^Höchstens 3 am Tag1 über der Grenze0 Tagegeschafft, Rekord 3$/.test(await text(G, '#smoke-ziel')), /^0 TageSerie1 TagRekord/.test(await text(G, '#smoke-kennzahlen')), /Ausgaben im \S+: 1,60 €|Ausgaben im \S+: \d+,\d0 €/.test(await text(G, '#smoke-ausgaben'))], [true, true, true]);
  await G.reiter('einstellungen'); await form('bier'); gleich('noch kein Rat', await text(G, '#ziel-rat'), ''); await wahl('aufhoeren'); await warte(G, 100); pruefe('Bier, ganz aufhören: der Rat steht da', (await text(G, '#ziel-rat')).startsWith('Wenn du täglich viel trinkst')); await sichern();
  await bis(() => DB.ziele.length === 2); gleich('gespeichert', DB.ziele[1].ziel, 'aufhoeren'); await G.reiter('smoke'); await art(G, 'bier', 'smoke'); pruefe('und in Smoke', (await text(G, '#smoke-rat')).endsWith('mit einer Ärztin oder einem Arzt.')); await art(G, 'zigaretten', 'smoke'); gleich('nur dort', await text(G, '#smoke-rat'), null); return G;
};
F['nach Mitternacht'] = async () => {
  const um = (h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); return d; }, HN = iso(-1), DB = mitArten('bier'); DB.setzArt(LUCAS, 'bier', H, 3);   // „heute“ ist hier morgen, H also gestern
  const G = await auf(DB, { zeit: um(1, 10) }); await art(G, 'bier'); gleich('Vorgabe Kalendertag', [await text(G, '#start-heute'), await G.p.getAttribute('#start-wahl [data-nacht=""]', 'aria-pressed')], ['–', 'true']);
  await G.p.click('[data-smoke="plus"]'); pruefe('zählt heute, Meldung nennt den Tag', await bis(() => DB.wertArt(LUCAS, 'bier', HN) === 1) && /^Heute, \d+\. \S+: Bier 1×$/.test(await meldung(G)), await meldung(G));
  await G.p.click(`#start-wahl [data-nacht="${H}"]`); gleich('ein Tipp: gestern', await text(G, '#start-heute'), '3'); await G.p.click('[data-smoke="plus"]'); pruefe('zählt gestern', await bis(() => DB.wertArt(LUCAS, 'bier', H) === 4) && /^Gestern, \d+\. \S+: Bier 4×$/.test(await meldung(G)), await meldung(G)); gleich('heute unverändert', DB.wertArt(LUCAS, 'bier', HN), 1);
  await art(G, 'gras'); gleich('gilt für alle Arten', await text(G, '#start-frei'), 'Gestern ohne Gras'); await G.p.click('#start-frei'); pruefe('Gras für gestern', await bis(() => DB.wert(LUCAS, H) === 0));
  await G.reiter('smoke'); await warte(G, 300); pruefe('Smoke folgt', (await text(G, '#tag-editor .tag-zeile span')).startsWith('Gestern, ')); await G.p.click('#smoke-wahl [data-nacht=""]'); pruefe('und zurück', (await text(G, '#tag-editor .tag-zeile span')).startsWith('Heute, '));
  await G.p.click(`#smoke-wahl [data-nacht="${H}"]`); await G.p.clock.setFixedTime(um(5, 1)); await G.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); pruefe('ab 5 Uhr wieder heute', await wenn(G, () => document.querySelector('#tag-editor .tag-zeile span').textContent === 'Heute' && !document.querySelector('#smoke-wahl [data-nacht]')));
  await G.reiter('start'); await art(G, 'bier'); await G.p.click('[data-smoke="plus"]'); pruefe('zählt heute', await bis(() => DB.wertArt(LUCAS, 'bier', HN) === 2), DB.wertArt(LUCAS, 'bier', HN)); return G;
};
F['Gras abschalten bei laufender Challenge'] = async () => {
  const DB = challenge(mitArten('bier'), [LUCAS, PATONG]), G = await auf(DB); await G.reiter('einstellungen'); await schalte(G, 'gras'); await dialog(G); pruefe('sagt es vorher', /Tage ohne Eintrag zählen dort als fehlend/.test(await text(G, '#bestaetigen-text'))); await nein(G); await warte(G, 500);
  gleich('abgebrochen: bleibt an', [await G.p.evaluate(() => document.querySelector('.gw[data-gw="gras"] wa-switch').checked), DB.wahl.length], [true, 1]);
  await schalte(G, 'gras'); await dialog(G); await ja(G); pruefe('bestätigt: aus', await bis(() => DB.wahl.some((z) => z.art === 'gras' && !z.verfolgt))); await warte(G, 400); await G.reiter('smoke'); await warte(G, 300);
  gleich('nur Bier, Challenge bleibt sichtbar', [await text(G, '#smoke-wahl'), (await text(G, '#challenge') || '').startsWith('Challenge'), (await text(G, '#tag-editor .knopf'))], [null, true, 'Ohne Bier']); await G.zu();
  const D2 = challenge(mitArten('bier'), [PATONG]), G2 = await auf(D2); await G2.reiter('einstellungen'); await schalte(G2, 'gras'); pruefe('nicht dabei: ohne Rückfrage', await bis(() => D2.wahl.some((z) => z.art === 'gras' && !z.verfolgt))); return G2;
};
F['ohne Netz und zwei Geräte'] = async () => {
  const DB = mitArten('zigaretten', 'bier'); DB.setzArt(LUCAS, 'bier', H, 1); const G = await auf(DB); await G.offline(true); await art(G, 'bier'); for (let i = 0; i < 2; i++) await G.p.click('[data-smoke="plus"]'); await art(G, 'zigaretten'); await G.p.click('[data-smoke="plus"]');
  await wenn(G, () => /2 Einträge warten/.test(document.querySelector('#ansicht-start .stand').textContent)); pruefe('zwei Einträge warten', /2 Einträge warten/.test(await text(G, '#ansicht-start .stand')), await text(G, '#ansicht-start .stand'));
  gleich('Schalter brauchen Netz', await (async () => { await G.reiter('einstellungen'); await schalte(G, 'bier'); await warte(G, 200); return [await meldung(G), DB.wahl.every((z) => z.verfolgt)]; })(), ['Geht nur mit Netz', true]);
  DB.setzArt(LUCAS, 'bier', H, 7); await G.offline(false); await wenn(G, () => document.querySelector('#blatt').open && /Welcher Wert/.test(document.querySelector('#blatt').label)); pruefe('Rückfrage nennt Bier', /^.*Bier: /.test(await text(G, '#blatt-inhalt')) && !/Zigaretten/.test(await text(G, '#blatt-inhalt')), await text(G, '#blatt-inhalt'));
  gleich('Zigarette ist angekommen', DB.wertArt(LUCAS, 'zigaretten', H), 1); await warte(G, 400); await G.p.click('[data-wahl="hier"]'); pruefe('„Hier“ gilt', await bis(() => DB.wertArt(LUCAS, 'bier', H) === 3)); return G;
};
F['Vergleich je Art'] = async () => {
  const DB = mitArten('zigaretten', 'bier'); DB.verfolge(PATONG, 'bier'); DB.setzArt(PATONG, 'bier', G1, 2); DB.setzArt(PATONG, 'zigaretten', G1, 9); const G = await auf(DB); await G.reiter('smoke'); await art(G, 'bier', 'smoke'); await warte(G, 300);
  pruefe('Bier: beide', /Zweite/.test(await text(G, '#vergleich')) && /2×/.test(await text(G, '#vergleich'))); await art(G, 'zigaretten', 'smoke'); await warte(G, 200); gleich('Zigaretten: Zweite zählt sie nicht mehr', await text(G, '#vergleich'), null);
  await art(G, 'gras', 'smoke'); await warte(G, 200); pruefe('Gras: alle', /Zweite/.test(await text(G, '#vergleich'))); return G;
};
F['Meine Daten sichern'] = async () => {
  const DB = mitArten('zigaretten'); DB.verfolge(LUCAS, 'bier', false, 2); DB.setzArt(LUCAS, 'bier', G1, 4); DB.setzArt(LUCAS, 'zigaretten', H, 3); DB.setzArt(PATONG, 'bier', G1, 77); const G = await auf(DB);
  await G.p.evaluate(() => { window.__b = []; const f = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => window.__b.push(t)); return f.call(URL, b); }; Object.defineProperty(navigator, 'canShare', { value: () => false }); });
  await G.reiter('einstellungen'); await G.p.click('#daten-sichern'); await wenn(G, () => !document.querySelector('#sichern-csv')?.disabled); pruefe('Arten einzeln genannt', /^Gras an 5 Tagen, (Bier an 1 Tag, Zigaretten an 1 Tag|Zigaretten an 1 Tag, Bier an 1 Tag),/.test(await text(G, '#sichern-text')), await text(G, '#sichern-text'));
  await warte(G, 400); await G.p.click('#sichern-csv'); await G.p.click('#sichern-json'); await wenn(G, () => window.__b.length === 2); const [csv, json] = await G.p.evaluate(() => window.__b), d = JSON.parse(json);
  pruefe('CSV mit Art, auch Ausgeschaltetes, nichts Fremdes', csv.startsWith('Datum;Art;Anzahl') && csv.includes(`${G1};Bier;4`) && csv.includes(`${H};Zigaretten;3`) && csv.includes(';Gras;') && !csv.includes('77'), csv); gleich('JSON', [d.zaehltage.length, d.rauchtage.length, d.gewohnheiten.length, json.includes('77')], [2, 5, 2, false]); return G;
};
F['anderes Konto sieht und sendet nichts Fremdes'] = async () => {
  const DB = mitArten('bier'); DB.verfolge(PATONG, 'bier'); const a = await auf(DB); await a.offline(true); await art(a, 'bier'); for (let i = 0; i < 6; i++) await a.p.click('[data-smoke="plus"]'); const s = await alles(a); await a.zu();
  for (const k of Object.keys(s)) if (!k.startsWith('hasebau.artwartet.')) delete s[k];     // so hinterlässt es ein Tab mit v32 nach dem Abmelden
  gleich('ein Eintrag liegt noch da', Object.keys(s), [`hasebau.artwartet.${LUCAS}.bier.${H}`]);
  const b = await auf(DB, { speicher: s, halt: true }); await b.anmelden(PATONG); const vor = DB.protokoll.length; await b.los(); await dialog(b); const alt = await text(b, '#bestaetigen-text');
  pruefe('nur die Anzahl', /wartet noch 1 Eintrag eines anderen Kontos/.test(alt) && !/Bier|6|\d{4}/.test(alt), alt); pruefe('dahinter nichts zu sehen', await b.p.evaluate(() => document.querySelector('#app').hidden)); await warte(b, 500); gleich('nichts gesendet', DB.protokoll.length, vor);
  await ja(b); await b.da(); await b.frisch(); await art(b, 'bier'); gleich('Zweite hat eigene Zahlen', [await text(b, '#start-heute'), DB.wertArt(PATONG, 'bier', H), DB.wertArt(LUCAS, 'bier', H)], ['–', null, null]); gleich('Fremdes ist weg', Object.keys(await alles(b)).filter((k) => k.includes(LUCAS)), []); await b.zu();
  const c = await auf(DB, { speicher: s }); pruefe('dasselbe Konto: kommt an', await bis(() => DB.wertArt(LUCAS, 'bier', H) === 6), DB.wertArt(LUCAS, 'bier', H)); gleich('ohne Rückfrage', await c.p.evaluate(() => document.querySelector('#bestaetigen').open), false); return c;
};
F['v32 neben v33'] = async () => {
  const alt = fs.mkdtempSync(path.join(os.tmpdir(), 'v32-'));
  try { execSync(`git archive 26b1bbd | tar -x -C "${alt}"`, { cwd: HIER, stdio: 'ignore' }); } catch (e) { console.log('ÜBERSPRUNGEN: v32 nicht gefunden (Versionsgeschichte fehlt).'); return null; }
  try {
    const DB = mitArten('bier'), a = await auf(DB, { wurzel: alt }); await a.offline(true); await a.p.click('[data-smoke="plus"]'); await a.p.click('[data-smoke="plus"]'); let s = await alles(a); gleich('v32 läuft ohne Fehler', a.fehler, []); await a.zu();
    const b = await auf(DB, { speicher: s }); pruefe('Update: wartende Einträge aus v32 kommen an', await bis(() => DB.wert(LUCAS, H) === 2), DB.wert(LUCAS, H)); await b.offline(true); await art(b, 'bier'); await b.p.click('[data-smoke="plus"]'); s = await alles(b); await b.zu();
    const c = await auf(DB, { wurzel: alt, speicher: s }); await c.p.click('[data-smoke="plus"]'); await bis(() => DB.wert(LUCAS, H) === 3); gleich('v32 zählt Gras weiter, Bier rührt es nicht an', [DB.wert(LUCAS, H), DB.wertArt(LUCAS, 'bier', H)], [3, null]);
    await c.reiter('einstellungen'); await c.p.click('#abmelden'); await wenn(c, () => !document.querySelector('#login').hidden); const rest = Object.keys(await alles(c)).filter((k) => k.startsWith('hasebau.artwartet.')); gleich('nach dem Abmelden in v32 liegt Bier noch da', rest.length, 1); s = await alles(c); await c.zu();
    const d = await auf(DB, { speicher: s }); pruefe('v33 schickt es für dasselbe Konto', await bis(() => DB.wertArt(LUCAS, 'bier', H) === 1)); return d;
  } finally { fs.rmSync(alt, { recursive: true, force: true }); }
};

// Offen sind vor 7, 5, 3, 2 und 1 Tagen. was: nur Gras („rauchfrei“), Gras neben anderen, Zigaretten
for (const mac of [false, true]) for (const was of ['nur Gras', 'Gras', 'Zigaretten']) F[`Tage offen: ${was}, ${mac ? 'Mac' : 'iPhone'}`] = async () => {
  const wo = `${was}, ${mac ? 'Mac' : 'iPhone'}: `, gras = was !== 'Zigaretten', DB = was === 'nur Gras' ? datenbank() : mitArten('zigaretten'), frei = was === 'nur Gras' ? 'rauchfrei' : gras ? 'ohne Gras' : 'ohne Zigarette', vorn = was === 'nur Gras' ? '' : was + ': ';
  for (const n of [8, 6, 4]) DB.setzArt(LUCAS, 'zigaretten', iso(n), 5);
  const wert = (n) => (gras ? DB.wert(LUCAS, iso(n)) : DB.wertArt(LUCAS, 'zigaretten', iso(n))), andere = () => JSON.stringify([...(gras ? DB.arten : DB.tage)].sort()), vorher = andere();
  const G = await auf(DB, { mac }); await G.reiter('smoke'); if (was === 'Zigaretten') await art(G, 'zigaretten', 'smoke'); await warte(G, 300); gleich(wo + 'fünf Tage offen', await text(G, '#offene-los'), '5 Tage offen');
  const taste = (t) => (mac ? G.p.click(`[data-nach="${t}"]`) : G.p.tap(`[data-nach="${t}"]`)), titel = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return new RegExp(`^${vorn}\\S+ ${d.getDate()}\\. \\S+$`); };
  const steht = async (n, i, wann) => { const [t, h] = await G.p.evaluate(() => [document.querySelector('#blatt').label, document.querySelector('#blatt-inhalt .hinweis')?.textContent]); pruefe(wo + wann, titel(n).test(t) && h === `Tag ${i} von 5`, `${t} | ${h}`); };
  const gespeichert = async (n, w, wann) => { await bis(() => wert(n) === w); gleich(wo + wann, wert(n), w); };
  await (mac ? G.p.click('#offene-los') : G.p.tap('#offene-los')); await warte(G, 500); await steht(7, 1, 'der älteste zuerst'); gleich(wo + 'Knopf', await text(G, '[data-nach="frei"]'), frei[0].toUpperCase() + frei.slice(1));
  await taste('frei'); await gespeichert(7, 0, 'frei steht in der Datenbank'); await steht(5, 2, 'weiter zum nächsten'); pruefe(wo + 'nennt den Wert', (await text(G, '#blatt-inhalt .entwurf span')).endsWith(': ' + frei), await text(G, '#blatt-inhalt .entwurf span'));
  await taste('plus'); await taste('plus'); await taste('minus'); await taste('zahl'); await gespeichert(5, 2, 'Zahl steht in der Datenbank'); pruefe(wo + 'nennt die Zahl', (await text(G, '#blatt-inhalt .entwurf span')).endsWith(': 2×'));
  await taste('zurueck'); await gespeichert(5, null, 'zurück nimmt die Zahl wieder heraus'); await steht(5, 2, 'derselbe Tag noch einmal'); gleich(wo + 'der Tag davor bleibt', wert(7), 0);
  await taste('plus'); await taste('plus'); await taste('zahl'); await gespeichert(5, 3, 'neue Zahl'); const vor = DB.protokoll.length;
  await steht(3, 3, 'dritter Tag'); await taste('weiter'); await steht(2, 4, 'übersprungen'); gleich(wo + 'Überspringen speichert nichts', [wert(3), DB.protokoll.length], [null, vor]);
  await taste('zahl'); await gespeichert(2, 1, 'ohne Ändern: 1×'); await taste('frei'); await gespeichert(1, 0, 'letzter Tag'); gleich(wo + 'fertig', await G.p.evaluate(() => document.querySelector('#blatt').label), 'Fertig');
  await taste('zurueck'); await gespeichert(1, null, 'zurück geht auch am Ende'); await steht(1, 5, 'letzter Tag noch einmal'); await taste('frei'); await gespeichert(1, 0, 'wieder eingetragen'); await taste('zu'); await warte(G, 500);
  gleich(wo + 'so steht es in der Datenbank', [7, 5, 3, 2, 1].map(wert), [0, 3, null, 1, 0]); gleich(wo + 'die andere Art ist unberührt', andere(), vorher); gleich(wo + 'einer bleibt offen', await text(G, '#offene-los'), '1 Tag offen');
  await G.los(); await G.da(); await G.frisch(); gleich(wo + 'nach dem Neuöffnen noch da', await G.p.evaluate(([a, ks]) => ks.map((k) => window.__hase.ablage().je(a).tage()[k] ?? null), [gras ? 'gras' : 'zigaretten', [7, 5, 3, 2, 1].map((n) => iso(n))]), [0, 3, null, 1, 0]); return G;
};
// Ein Gerät mit eingeschalteter Erinnerung. Abo und Erlaubnis sind nachgebaut, die Zeile in geraete kommt aus der Datenbank
async function mitErinnerung({ an = true, challenges = false, dabei = false } = {}) {
  const DB = dabei ? challenge(mitArten('bier'), [LUCAS, PATONG]) : mitArten('bier'), G = await auf(DB, { halt: true }); G.geraete = [];
  DB.tabellen.geraete = [{ adresse: 'https://push/1', zeit_woche: '18:00:00', zeit_ende: '14:00:00', erinnerung: an, challenges }];
  G.stoerung = async (n, q) => { if (/^DELETE geraete$|^POST geraet_/.test(n)) { G.geraete.push([n, q.postData() ? JSON.parse(q.postData()) : new URL(q.url()).searchParams.get('adresse')]); if (n === 'DELETE geraete') DB.tabellen.geraete = []; else DB.tabellen.geraete[0].erinnerung = JSON.parse(q.postData()).p_erinnerung; } return null; };
  await G.p.addInitScript(() => {
    const abo = { endpoint: 'https://push/1', options: {}, unsubscribe: async () => { localStorage.setItem('abo', 'beendet'); return true; }, toJSON: () => ({ endpoint: 'https://push/1', keys: { p256dh: 'a', auth: 'b' } }) };
    const pushManager = { getSubscription: async () => (localStorage.getItem('abo') === 'da' ? abo : null), subscribe: async () => { localStorage.setItem('abo', 'da'); return abo; } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({ pushManager }), getRegistration: async () => ({ pushManager }), register: async () => {}, addEventListener() {} } });
    Object.defineProperty(Notification, 'permission', { value: 'granted' });
  });
  await G.anmelden(LUCAS); await G.p.evaluate(([l, a, c]) => { localStorage.setItem('abo', 'da'); localStorage.setItem('hasedb.erinnerung', JSON.stringify({ user: l, adresse: 'https://push/1', woche: '18:00', ende: '14:00', an: a, challenges: c })); }, [LUCAS, an, challenges]);
  await G.los(); await G.da(); await G.frisch(); await G.reiter('einstellungen'); pruefe('Mitteilungen sind bereit', await wenn(G, (a) => { const s = document.querySelector('#er-an'); return !s.disabled && s.checked === a; }, an)); return G;
}
const grasAus = (G) => bis(() => G.DB.wahl.some((z) => z.user_id === LUCAS && z.art === 'gras' && !z.verfolgt)), erAn = (G) => G.p.evaluate(() => document.querySelector('#er-an').checked), abo = (G) => G.p.evaluate(() => localStorage.getItem('abo'));
const fragt = async (G) => { pruefe('fragt nach der Erinnerung', await wenn(G, () => { const d = document.querySelector('#bestaetigen'); return d.open && d.label === 'Erinnerung auch ausschalten?'; })); await warte(G, 350); };
F['Gras aus, Erinnerung: Anlassen'] = async () => {
  const G = await mitErinnerung(); await schalte(G, 'gras'); await fragt(G); gleich('beide Antworten', [await text(G, '#bestaetigen-ja'), await text(G, '#bestaetigen-nein'), await text(G, '#bestaetigen-text')], ['Ausschalten', 'Anlassen', 'Sie fragt auf diesem Gerät weiter nach Gras.']);
  await nein(G); await warte(G, 700); gleich('Gras aus, Erinnerung bleibt', [await grasAus(G), await erAn(G), await abo(G), G.geraete], [true, true, 'da', []]);
  await G.los(); await G.da(); await G.frisch(); await G.reiter('einstellungen'); pruefe('auch nach dem Neuöffnen', await wenn(G, () => document.querySelector('#er-an').checked && !document.querySelector('.gw[data-gw="gras"] wa-switch').checked));
  await schalte(G, 'gras'); await bis(() => G.DB.wahl.some((z) => z.art === 'gras' && z.verfolgt)); await warte(G, 400); gleich('Einschalten fragt nicht', await G.p.evaluate(() => document.querySelector('#bestaetigen').open), false); return G;
};
F['Gras aus, Erinnerung: Ausschalten'] = async () => {
  const G = await mitErinnerung(); await schalte(G, 'gras'); await fragt(G); await ja(G); await bis(() => G.geraete.length); await warte(G, 500);
  gleich('Gras aus, Abo beendet, Gerät ausgetragen', [await grasAus(G), await erAn(G), await abo(G), G.geraete], [true, false, 'beendet', [['DELETE geraete', 'eq.https://push/1']]]); return G;
};
F['Gras aus, Erinnerung aus: Challenge-Mitteilungen bleiben'] = async () => {
  const G = await mitErinnerung({ challenges: true, dabei: true }); await schalte(G, 'gras'); await dialog(G); gleich('erst die Challenge', await G.p.evaluate(() => document.querySelector('#bestaetigen').label), 'Gras ausschalten?'); await warte(G, 350); await ja(G); await fragt(G); await ja(G); await bis(() => G.geraete.length); await warte(G, 500);
  gleich('nur die Erinnerung geht aus', [await grasAus(G), await erAn(G), await G.p.evaluate(() => document.querySelector('#er-challenges').checked), await abo(G), G.geraete.map(([n, b]) => [n, b.p_erinnerung, b.p_challenges])], [true, false, true, 'da', [['POST geraet_eintragen', false, true]]]); return G;
};
F['Gras aus ohne Erinnerung: keine Frage'] = async () => {
  const G = await mitErinnerung({ an: false, challenges: true }); await schalte(G, 'gras'); await grasAus(G); await warte(G, 500); gleich('keine Frage, nichts geändert', [await G.p.evaluate(() => document.querySelector('#bestaetigen').open), G.geraete], [false, []]); return G;
};

// Vier zugleich, jeder Fall mit eigenem Browser
const offen = Object.entries(F).filter(([n]) => n.includes(nur));
await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = offen.shift());) { try { const G = await f[1](); if (G) { gleich(f[0] + ': keine Fehler in der Seite', G.fehler, []); await G.zu(); } } catch (e) { schlecht++; console.log('FEHLER:', f[0], String(e.message).split('\n').slice(0, 2).join(' ')); } } }));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

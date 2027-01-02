// Tests zu v35 im echten Browser: Challenge, Rückblick, Feier und Erinnerung für jede Art, mit und ohne umbau-alle-arten.sql, v34 daneben. Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/alle-arten.test.mjs <Teil des Namens>. v34 kommt aus der Versionsgeschichte (Commit e2a6e70), sonst wird der Fall übersprungen und gemeldet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { geraet, datenbank, iso, HIER, LUCAS, PATONG } from './browser.mjs';
let gut = 0, schlecht = 0; const F = {}, nur = process.argv[2] || '';
const pruefe = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', was, x); } };
const gleich = (was, a, b) => pruefe(was, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const H = iso(0), HINWEIS = /^Wenn du täglich viel trinkst, hör nicht von heute auf morgen allein auf\./;
const auf = async (DB, o = {}) => { const G = await geraet(DB, o); await G.vorher(o.wer); return G; };
/** DB mit neuem SQL. arten = was Lucas außer Gras zählt */
const neu = (...arten) => { const DB = datenbank(); DB.alleArten = true; arten.forEach((a) => DB.verfolge(LUCAS, a)); return DB; };
const challenge = (DB, art, wer, vor = 0, dauer = 7, ersteller = PATONG) => { DB.tabellen.challenges = [{ id: 'x1', ersteller, beginn: iso(vor), dauer, art, challenge_teilnahme: wer.map((user_id) => ({ user_id })) }]; return DB; };
const text = (G, s) => G.p.evaluate((x) => { const e = document.querySelector(x); return e && !e.closest('[hidden]') ? e.textContent : null; }, s), warte = (G, ms) => G.p.waitForTimeout(ms);
const meldung = (G) => G.p.evaluate(() => document.querySelector('#meldung-text').textContent), titel = (G) => G.p.evaluate(() => document.querySelector('#blatt').label), blattOffen = (G) => G.p.evaluate(() => document.querySelector('#blatt').open);
const wenn = (G, f, a) => G.p.waitForFunction(f, a, { timeout: 6000 }).then(() => true, () => false), sagt = (G, t) => wenn(G, (x) => document.querySelector('#meldung-text').textContent.includes(x), t);
const bis = async (f) => { for (let i = 0; i < 60; i++) { if (f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const frage = async (G) => { const da = await wenn(G, () => document.querySelector('#bestaetigen').open); await warte(G, 300); return da && G.p.evaluate(() => ({ titel: document.querySelector('#bestaetigen').label, text: document.querySelector('#bestaetigen-text').textContent, ja: document.querySelector('#bestaetigen-ja').textContent })); };
const keineFrage = (G) => G.p.evaluate(() => !document.querySelector('#bestaetigen').open);
const ja = async (G) => { await G.p.click('#bestaetigen-ja'); await wenn(G, () => !document.querySelector('#bestaetigen').open); }, nein = async (G) => { await G.p.click('#bestaetigen-nein'); await warte(G, 500); };
/** Im Vergleich steht eine Karte, alles andere im Blatt dahinter. v34 hat die Knöpfe noch direkt auf der Seite */
const chAuf = async (G) => { if (!(await G.p.$('#ch-blatt')) && await G.p.$('#challenge [data-ch="auf"]')) { await G.p.click('#challenge [data-ch="auf"]'); await G.p.waitForSelector('#ch-blatt'); await warte(G, 400); } };
const ch = async (G, was) => { if (!(await G.p.$(`#challenge [data-ch="${was}"]`))) await chAuf(G); await G.p.click(`:is(#challenge, #ch-blatt) [data-ch="${was}"]`); }, waehle = (G, a) => G.p.click(`#ch-art wa-radio[value="${a}"]`), starte = (G) => G.p.click('#ch-form [type="submit"]');
/** Was geschrieben wurde, in der Reihenfolge: gewohnheiten:bier, challenge_starten:bier … */
const spur = (DB) => DB.protokoll.map((p) => { const b = JSON.parse(p.text || '{}'); return p.tabelle + (b.art || b.p_art ? ':' + (b.art || b.p_art) : ''); }).filter((x) => /gewohnheiten|challenge/.test(x));
const formular = async (G) => { await G.reiter('vergleich'); await ch(G, 'neu'); await G.p.waitForSelector('#ch-form'); await warte(G, 400); };
const kopf = (G) => text(G, '#challenge b');
const FEHLER = { status: 500, text: JSON.stringify({ code: 'XX000', message: 'kaputt' }) };

// ------------------------------------------------------------------ Ohne das neue SQL
F['ohne SQL wie v34'] = async () => {
  const DB = datenbank(); DB.verfolge(LUCAS, 'bier'); let gestartet; const G = await auf(DB); G.stoerung = async (n, q) => { if (n === 'POST challenge_starten') gestartet = JSON.parse(q.postData()); };
  await formular(G); gleich('keine Wahl der Art', await G.p.$('#ch-art'), null); await starte(G); await bis(() => gestartet); gleich('gestartet wie bisher, ohne p_art', gestartet, { p_beginn: iso(-1), p_dauer: 7 }); await G.zu();
  const D2 = challenge(datenbank(), undefined, [PATONG], 0); D2.verfolge(LUCAS, 'bier'); delete D2.tabellen.challenges[0].art; const B = await auf(D2); await B.reiter('vergleich'); gleich('Überschrift ohne Art', await kopf(B), 'Challenge');
  await B.p.click('#vgl-wahl [data-art="bier"]'); await warte(B, 200); gleich('bei Bier keine Challenge', await kopf(B), null); return B;
};

// ------------------------------------------------------------------ Starten
F['starten: Vorschlag, Hinweis, Anzeige'] = async () => {
  const DB = neu('bier'); DB.verfolge(LUCAS, 'gras', false); const G = await auf(DB); await formular(G);
  gleich('vorgeschlagen ist, was man verfolgt', await G.p.evaluate(() => document.querySelector('#ch-art').value), 'bier'); pruefe('Hinweis zu Bier steht vor dem Start da', HINWEIS.test(await text(G, '#ch-rat')));
  await waehle(G, 'gras'); gleich('bei Gras kein Hinweis', await text(G, '#ch-rat'), ''); await waehle(G, 'bier'); await warte(G, 100); pruefe('zurück zu Bier: wieder da', HINWEIS.test(await text(G, '#ch-rat'))); gleich('keine Sperre', await G.p.evaluate(() => document.querySelector('#ch-form [type="submit"]').disabled), false);
  await starte(G); pruefe('angelegt', await sagt(G, 'Challenge angelegt')); gleich('ohne Rückfrage, nur der Start', spur(DB), ['challenge_starten:bier']); gleich('Überschrift nennt die Art', await kopf(G), 'Bier-Challenge'); return G;
};
F['starten: Art wird noch nicht gezählt'] = async () => {
  const DB = neu(), G = await auf(DB); await formular(G); gleich('vorgeschlagen ist Gras', await G.p.evaluate(() => document.querySelector('#ch-art').value), 'gras'); await waehle(G, 'zigaretten'); await starte(G);
  let f = await frage(G); gleich('fragt erst', [f.titel, f.text, f.ja], ['Zigaretten einschalten?', 'Zigaretten zählst du noch nicht. Für die Challenge wird es eingeschaltet, alle Konten sehen es.', 'Einschalten, starten']); await nein(G); gleich('Abbrechen: nichts geschrieben, Formular steht noch', [spur(DB), await blattOffen(G), await G.p.evaluate(() => document.querySelector('#ch-art').value)], [[], true, 'zigaretten']);
  await starte(G); await frage(G); await ja(G); pruefe('angelegt', await sagt(G, 'Challenge angelegt')); gleich('erst einschalten, dann starten', spur(DB), ['gewohnheiten:zigaretten', 'challenge_starten:zigaretten']); gleich('Art ist an', DB.wahl.map((z) => [z.art, z.verfolgt]), [['zigaretten', true]]);
  gleich('Überschrift', await kopf(G), 'Zigaretten-Challenge'); await G.reiter('start'); pruefe('Fenster ist da', !!(await G.p.$('#fenster [data-fenster="zigaretten"]'))); return G;
};
F['starten: eingeschaltet, aber nicht gestartet, zweiter Versuch'] = async () => {
  const DB = neu(), G = await auf(DB); await formular(G); await waehle(G, 'bier'); G.stoerung = async (n) => (n === 'POST challenge_starten' ? FEHLER : null);
  await starte(G); await frage(G); await ja(G); pruefe('sagt beides', await wenn(G, () => /^Bier ist eingeschaltet, aber die Challenge ist noch nicht gestartet\./.test(document.querySelector('#ch-fehler').textContent)), await text(G, '#ch-fehler')); gleich('Bier an, keine Challenge', [DB.wahl.map((z) => z.art), DB.tabellen.challenges.length], [['bier'], 0]);
  G.stoerung = null; await starte(G); pruefe('zweiter Versuch geht', await sagt(G, 'Challenge angelegt')); gleich('ohne neue Frage, nichts doppelt', [spur(DB), DB.wahl.length, DB.tabellen.challenges.length], [['gewohnheiten:bier', 'challenge_starten:bier'], 1, 1]); return G;
};
F['starten: einschalten scheitert'] = async () => {
  const DB = neu(), G = await auf(DB); await formular(G); await waehle(G, 'bier'); G.stoerung = async (n) => (n === 'POST gewohnheiten' ? FEHLER : null); await starte(G); await frage(G); await ja(G);
  pruefe('klare Meldung', await wenn(G, () => /^Bier ließ sich nicht einschalten, die Challenge ist nicht gestartet\./.test(document.querySelector('#ch-fehler').textContent)), await text(G, '#ch-fehler')); gleich('nichts gestartet, nichts an', [spur(DB), await G.p.evaluate(() => document.querySelectorAll('#gw-liste [aria-pressed="true"]').length <= 1)], [[], true]); return G;
};
F['starten: nur die Antwort geht verloren'] = async () => {
  const DB = neu('bier'), G = await auf(DB); await formular(G); await waehle(G, 'bier'); G.stoerung = async (n) => (n === 'POST challenge_starten' ? { status: 503, text: '{"message":"Failed to fetch"}', vor: true } : null); await starte(G); await warte(G, 1500); const erst = [await meldung(G), await text(G, '#ch-fehler')];
  G.stoerung = null; if (await blattOffen(G)) await starte(G); pruefe('am Ende steht sie da, ohne „Jemand war schneller“', await sagt(G, 'Challenge angelegt') && await kopf(G) === 'Bier-Challenge', `${erst} → ${await meldung(G)}`); gleich('nur eine', DB.tabellen.challenges.length, 1); return G;
};

// ------------------------------------------------------------------ Mitmachen
F['mitmachen: Bier, noch nicht gezählt'] = async () => {
  const DB = challenge(neu(), 'bier', [PATONG]), G = await auf(DB); await G.reiter('vergleich'); gleich('die Art steht auf der Einladung, auch wenn man sie nicht zählt', await kopf(G), 'Bier-Challenge'); await ch(G, 'mit'); const f = await frage(G);
  gleich('Titel und Knopf', [f.titel, f.ja], ['Bei der Bier-Challenge mitmachen?', 'Einschalten, mitmachen']); pruefe('Hinweis und Einschalten in einer Frage', HINWEIS.test(f.text) && /Bier zählst du noch nicht\..*alle Konten sehen es\.$/.test(f.text), f.text);
  await nein(G); gleich('Abbrechen: nichts', spur(DB), []); await ch(G, 'mit'); await frage(G); await ja(G); pruefe('dabei', await sagt(G, 'Du bist dabei')); gleich('Reihenfolge', spur(DB), ['gewohnheiten:bier', 'challenge_teilnahme']); gleich('in der Liste', DB.tabellen.challenges[0].challenge_teilnahme.length, 2); return G;
};
F['mitmachen: eingeschaltet, aber nicht dabei, zweiter Versuch'] = async () => {
  const DB = challenge(neu(), 'zigaretten', [PATONG]), G = await auf(DB); await G.reiter('vergleich'); G.stoerung = async (n) => (n === 'POST challenge_teilnahme' ? FEHLER : null); await ch(G, 'mit'); await frage(G); await ja(G);
  pruefe('sagt beides', await sagt(G, 'Zigaretten ist eingeschaltet, aber du machst noch nicht mit.'), await meldung(G)); gleich('Art an, nicht dabei', [DB.wahl.map((z) => z.art), DB.tabellen.challenges[0].challenge_teilnahme.length, !!(await G.p.$('#ch-blatt [data-ch="mit"]'))], [['zigaretten'], 1, true]);
  G.stoerung = null; await ch(G, 'mit'); pruefe('zweiter Versuch geht', await sagt(G, 'Du bist dabei')); gleich('ohne neue Frage, nichts doppelt', [await keineFrage(G), spur(DB), DB.wahl.length, DB.tabellen.challenges[0].challenge_teilnahme.length], [true, ['gewohnheiten:zigaretten', 'challenge_teilnahme'], 1, 2]); return G;
};
F['mitmachen: einschalten scheitert'] = async () => {
  const DB = challenge(neu(), 'zigaretten', [PATONG]), G = await auf(DB); await G.reiter('vergleich'); G.stoerung = async (n) => (n === 'POST gewohnheiten' ? FEHLER : null); await ch(G, 'mit'); await frage(G); await ja(G);
  pruefe('sagt es', await sagt(G, 'Zigaretten ließ sich nicht einschalten, du machst noch nicht mit.'), await meldung(G)); gleich('nichts eingetragen', [spur(DB), DB.wahl.length, DB.tabellen.challenges[0].challenge_teilnahme.length], [[], 0, 1]); G.stoerung = null; await ch(G, 'mit'); pruefe('fragt dann wieder', !!(await frage(G))); await ja(G); pruefe('und geht', await sagt(G, 'Du bist dabei')); return G;
};
F['mitmachen: nur die Antwort geht verloren, Frist vorbei, schon dabei'] = async () => {
  for (const [code, vor, soll] of [['XX000', true, 'Du bist dabei'], ['23505', true, 'Du bist schon dabei'], ['42501', false, 'Zigaretten ist eingeschaltet, aber du machst noch nicht mit. Mitmachen geht nur bis zum Ende des Starttags.']]) {
    const DB = challenge(neu(), 'zigaretten', [PATONG]), G = await auf(DB); await G.reiter('vergleich'); G.stoerung = async (n) => (n === 'POST challenge_teilnahme' ? { status: 400, text: JSON.stringify({ code, message: 'x' }), vor } : null); await ch(G, 'mit'); await frage(G); await ja(G); pruefe(code + ': ' + soll, await sagt(G, soll), await meldung(G)); gleich(code + ': nicht doppelt', DB.tabellen.challenges[0].challenge_teilnahme.length, vor ? 2 : 1); await G.zu();
  }
};
F['mitmachen: wird schon gezählt'] = async () => {
  const DB = challenge(neu('bier'), 'bier', [PATONG]), G = await auf(DB); await G.reiter('vergleich'); await ch(G, 'mit'); const f = await frage(G); pruefe('Bier: nur der Hinweis', HINWEIS.test(f.text) && !/zählst du noch nicht/.test(f.text) && f.ja === 'Mitmachen', f.text); await ja(G); pruefe('dabei', await sagt(G, 'Du bist dabei')); gleich('nur mitgemacht', spur(DB), ['challenge_teilnahme']); await G.zu();
  const D2 = challenge(neu(), 'gras', [PATONG]), B = await auf(D2); await B.reiter('vergleich'); gleich('auch Gras steht da', await kopf(B), 'Gras-Challenge'); await ch(B, 'mit'); pruefe('Gras: gleich dabei', await sagt(B, 'Du bist dabei') && await keineFrage(B)); return B;
};

// ------------------------------------------------------------------ Stand, Ergebnis, Ausschalten, Mitteilung angetippt
F['Stand und Ergebnis zählen die richtige Art'] = async () => {
  const DB = challenge(neu('bier'), 'bier', [LUCAS, PATONG], 3, 7); for (const n of [3, 2, 1]) { DB.setz(LUCAS, iso(n), 5); DB.setzArt(LUCAS, 'bier', iso(n), 0); DB.setz(PATONG, iso(n), 0); } DB.setzArt(PATONG, 'bier', iso(3), 2); DB.setzArt(PATONG, 'bier', iso(2), 0);
  const G = await auf(DB); await G.reiter('vergleich'); await chAuf(G); const zeilen = () => G.p.evaluate(() => [...document.querySelectorAll('.ch-tabelle tbody tr')].map((z) => [...z.children].map((c) => c.textContent).join('|')));
  gleich('Bier, nicht Gras', await zeilen(), ['1Test|3|0', '2Zweite|1|1']); const t = await text(G, '#ch-blatt'); pruefe('Worte zu Bier', /3 von 4 Tagen ohne Bier/.test(t) && /dann weniger getrunken/.test(t) && !/rauch/i.test(t), t); await G.blattZu(); await G.p.click('#vgl-wahl [data-art="gras"]'); await chAuf(G); gleich('steht auch bei Gras', [await kopf(G), (await zeilen()).length], ['Bier-Challenge', 2]); await G.zu();
  const D2 = challenge(neu('bier'), 'bier', [LUCAS, PATONG], 5, 3); for (const n of [5, 4, 3]) { D2.setz(PATONG, iso(n), 0); D2.setzArt(LUCAS, 'bier', iso(n), 0); D2.setzArt(PATONG, 'bier', iso(n), 1); }
  const B = await auf(D2); await B.reiter('vergleich'); pruefe('Ergebnis und Feier nennen die Art', await sagt(B, 'Bier-Challenge: Test hat gewonnen') && (await chAuf(B), /3 von 3 Tagen ohne Bier/.test(await text(B, '#ch-blatt'))), await meldung(B)); return B;
};
F['Ausschalten: Hinweis bei der Art der Challenge'] = async () => {
  const DB = challenge(neu('bier', 'zigaretten'), 'bier', [LUCAS], 2), G = await auf(DB); await G.reiter('ich'); await G.p.click('#gw-liste [data-gw="zigaretten"]'); await bis(() => DB.wahl.some((z) => z.art === 'zigaretten' && !z.verfolgt)); pruefe('andere Art: keine Frage', await keineFrage(G));
  await G.p.click('#gw-liste [data-gw="bier"]'); const f = await frage(G); gleich('Bier: sagt es vorher', [f.titel, /Tage ohne Eintrag zählen dort als fehlend/.test(f.text)], ['Bier ausschalten?', true]); await ja(G); pruefe('dann aus', await bis(() => DB.wahl.some((z) => z.art === 'bier' && !z.verfolgt))); await G.reiter('vergleich'); gleich('Challenge bleibt sichtbar', await kopf(G), 'Bier-Challenge'); return G;
};
F['Mitteilung zur Challenge angetippt'] = async () => {
  const DB = challenge(neu('bier'), 'bier', [PATONG]), G = await auf(DB); await G.p.evaluate(() => { location.hash = '#smoke'; }); pruefe('Vergleich mit der Art der Challenge', await wenn(G, () => window.__hase.Z.ansicht === 'vergleich' && document.querySelector('#vgl-wahl [data-art="bier"]').getAttribute('aria-pressed') === 'true')); gleich('Einladung nennt die Art', await kopf(G), 'Bier-Challenge'); return G;
};
const mitV34 = async (f) => {
  const alt = fs.mkdtempSync(path.join(os.tmpdir(), 'v34-'));
  try { execSync(`git archive e2a6e70 | tar -x -C "${alt}"`, { cwd: HIER, stdio: 'ignore' }); } catch (e) { console.log('ÜBERSPRUNGEN: v34 nicht gefunden (Versionsgeschichte fehlt).'); return null; }
  try { return await f(alt); } finally { fs.rmSync(alt, { recursive: true, force: true }); }
};
F['v34 neben v35'] = () => mitV34(async (alt) => {
  const DB = neu('bier'), a = await auf(DB, { wurzel: alt, wer: PATONG }), b = await auf(DB); await formular(b); await waehle(b, 'bier');       // v35 hat das Formular schon offen
  await a.reiter('vergleich'); await ch(a, 'neu'); await a.p.waitForSelector('#ch-form'); await warte(a, 400); await starte(a); pruefe('v34 startet weiter', await sagt(a, 'Challenge angelegt')); gleich('… und es ist Gras, ohne p_art', [DB.tabellen.challenges[0].art, spur(DB)], ['gras', ['challenge_starten']]);
  await starte(b); pruefe('v35 erfährt es', await sagt(b, 'Jemand war schneller'), await meldung(b)); gleich('und zeigt sie als Gras', [await kopf(b), DB.tabellen.challenges.length], ['Gras-Challenge', 1]); await ch(b, 'mit'); pruefe('mitmachen geht', await sagt(b, 'Du bist dabei'));
  await a.p.click('[data-ch="weg"]'); await frage(a); await ja(a); pruefe('v34 löscht', await sagt(a, 'Challenge gelöscht')); gleich('v34 ohne Fehler', a.fehler, []); await a.zu(); return b;
});

// ------------------------------------------------------------------ Rückblick
F['Rückblick: je Art, nichts zusammen'] = async () => {
  const d = new Date(); d.setDate(0); const davor = (n) => { const x = new Date(d); x.setDate(d.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const DB = neu('bier', 'zigaretten'); DB.tage.clear(); for (const n of [0, 1, 2]) DB.setz(LUCAS, davor(n), 0); for (const n of [0, 1, 2, 3, 4]) DB.setzArt(LUCAS, 'bier', davor(n), n ? 0 : 3);
  const G = await auf(DB); await G.reiter('kalender'); await G.p.click('#kal-zurueck'); await G.p.click('#kal-wahl [data-art=""]').catch(() => {}); await G.p.click('#kal-rueckblick'); const bild = async () => { await G.p.waitForSelector('#rueckblick-teilen:not([disabled])'); return G.p.evaluate(() => document.querySelector('#rueckblick-bild').alt); };
  let t = await bild(); pruefe('zuerst Gras', /: 3 Tage ohne Gras, längste Serie 3 Tage/.test(t), t); gleich('zur Wahl steht, wozu es Einträge gibt', await G.p.evaluate(() => [...document.querySelectorAll('[data-rb-art]')].map((b) => b.getAttribute('aria-label') + b.getAttribute('aria-pressed'))), ['Grastrue', 'Bierfalse']);
  await G.p.click('[data-rb-art="bier"]'); await warte(G, 200); t = await bild(); pruefe('dann Bier für sich', /: 4 Tage ohne Bier, längste Serie 4 Tage/.test(t) && !/Gras|rauch/.test(t), t);
  const [datei] = await Promise.all([G.p.waitForEvent('download'), G.p.evaluate(() => { navigator.canShare = undefined; document.querySelector('#rueckblick-teilen').click(); })]); pruefe('Dateiname mit Art', /^purrpose-bier-\d{4}-\d\d\.png$/.test(datei.suggestedFilename()), datei.suggestedFilename()); await G.blattZu();
  await G.p.click('#kal-wahl [data-art="zigaretten"]'); await warte(G, 200); gleich('Zigaretten ohne Einträge: kein Rückblick', await text(G, '#kal-rueckblick'), null); await G.p.click('#kal-wahl [data-art="bier"]'); await G.p.click('#kal-rueckblick'); t = await bild(); pruefe('nur Bier im Kalender: gleich Bier, keine Wahl', /ohne Bier/.test(t) && !(await G.p.$('[data-rb-art]')), t); await G.zu();
  const D2 = datenbank(); D2.setz(LUCAS, davor(0), 0); const B = await auf(D2); await B.reiter('kalender'); await B.p.click('#kal-zurueck'); await B.p.click('#kal-rueckblick'); await B.p.waitForSelector('#rueckblick-teilen:not([disabled])'); t = await B.p.evaluate(() => document.querySelector('#rueckblick-bild').alt); pruefe('wer nur Gras zählt, liest „rauchfrei“', /rauchfreie?r? Tage?/.test(t), t); return B;
};

// ------------------------------------------------------------------ Feier
const serie = (DB, art, n) => { for (let i = 1; i <= n; i++) if (art === 'gras') DB.setz(LUCAS, iso(i), 0); else DB.setzArt(LUCAS, art, iso(i), 0); };
F['Feier: je Art, zwei zugleich zusammen'] = async () => {
  const DB = neu('bier', 'zigaretten'); DB.tage.clear(); serie(DB, 'bier', 6); const G = await auf(DB); await G.frei('bier'); pruefe('Meilenstein für Bier', await sagt(G, '7 Tage ohne Bier'), await meldung(G)); pruefe('mit Rückgängig', await G.p.isVisible('#meldung-knopf'));
  await G.p.click('#meldung-knopf'); pruefe('nimmt Bier zurück', await bis(() => DB.wertArt(LUCAS, 'bier', H) === null)); await G.frei('bier'); await warte(G, 1200); pruefe('am selben Tag nicht noch einmal', !/7 Tage/.test(await meldung(G)), await meldung(G)); await G.zu();
  const D2 = neu('bier', 'zigaretten'); D2.tage.clear(); serie(D2, 'gras', 2); serie(D2, 'bier', 6); D2.setzArt(LUCAS, 'zigaretten', iso(9), 0); D2.setzArt(LUCAS, 'zigaretten', iso(8), 0); D2.setzArt(LUCAS, 'zigaretten', iso(7), 0); serie(D2, 'zigaretten', 3);
  const B = await auf(D2); await B.p.evaluate(() => { window.__feiern = 0; const f = window.Kater.feiern; window.Kater.feiern = (...a) => { window.__feiern++; return f(...a); }; }); await B.frei('gras'); pruefe('erst Gras', await sagt(B, '3 Tage ohne Gras')); await B.frei('bier'); pruefe('Bier kommt dazu', await sagt(B, 'Neue Rekorde: 3 Tage ohne Gras und 7 Tage ohne Bier'), await meldung(B)); gleich('der Kater feiert einmal', await B.p.evaluate(() => window.__feiern), 1);
  await B.p.click('#meldung-knopf'); pruefe('Rückgängig gilt für beide', await bis(() => D2.wert(LUCAS, H) === null && D2.wertArt(LUCAS, 'bier', H) === null)); await warte(B, 5200); await B.frei('zigaretten'); pruefe('Rekord je Art', await sagt(B, 'Neuer Rekord: 4 Tage ohne Zigarette'), await meldung(B));
  const s = await B.p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('hasezaehler.feier.')).sort()); gleich('Gras behält seinen Schlüssel', s, [`hasezaehler.feier.${LUCAS}`, `hasezaehler.feier.${LUCAS}.bier`, `hasezaehler.feier.${LUCAS}.zigaretten`]); return B;
};
F['Feier: zwei warten auf den frischen Stand'] = async () => {
  const DB = neu('bier'); DB.tage.clear(); serie(DB, 'gras', 6); serie(DB, 'bier', 2); for (let n = 20; n < 40; n++) DB.setz(LUCAS, iso(n), 0); const G = await auf(DB); G.netz = { ms: 1500, kbs: 1e5 }; await G.los(); await G.da(); await G.frei('gras'); await G.frei('bier'); pruefe('noch keine Feier', !/Tage ohne/.test(await meldung(G) || '')); await G.frisch(); pruefe('dann eine gemeinsame', await sagt(G, '7 Tage ohne Gras, dazu neuer Rekord: 3 Tage ohne Bier'), await meldung(G)); return G;
};

// ------------------------------------------------------------------ Erinnerung angetippt
const tippe = async (G, tag = H) => { await G.p.evaluate((t) => { location.hash = '#tag=' + t; }, tag); await G.p.waitForSelector('#blatt-inhalt [data-nach]'); await warte(G, 450); };
F['Erinnerung: erste offene Art, dann die nächste'] = async () => {
  const DB = neu('zigaretten', 'bier'); DB.setz(LUCAS, H, 0); const G = await auf(DB); await tippe(G); pruefe('Gras ist da, gefragt wird nach Zigaretten', (await titel(G)).startsWith('Zigaretten: Heute, '), await titel(G)); gleich('nichts von selbst', spur(DB).length + DB.arten.size, 0);
  await G.p.evaluate(() => { document.querySelector('[data-nach="frei"]').click(); document.querySelector('[data-nach="frei"]').click(); }); await warte(G, 500); pruefe('weiter mit Bier', (await titel(G)).startsWith('Bier: Heute, ')); gleich('Doppeltipp trägt Bier nicht ein', [DB.wertArt(LUCAS, 'zigaretten', H), DB.wertArt(LUCAS, 'bier', H)], [0, null]);
  await G.p.click('[data-nach="zurueck"]'); pruefe('Rückgängig im Blatt', await bis(() => DB.wertArt(LUCAS, 'zigaretten', H) === null) && (await titel(G)).startsWith('Zigaretten: ')); await G.p.click('[data-nach="plus"]'); await G.p.click('[data-nach="zahl"]'); await warte(G, 500); gleich('Zahl', DB.wertArt(LUCAS, 'zigaretten', H), 2); await G.p.click('[data-nach="frei"]'); await warte(G, 700); gleich('fertig, Blatt zu', [DB.wertArt(LUCAS, 'bier', H), await blattOffen(G)], [0, false]);
  await tippe(G); const t = await text(G, '#blatt-inhalt'); pruefe('alles da: der Stand je Art', /ohne GrasGras, schon eingetragen.*2×Zigaretten, schon eingetragen.*ohne BierBier, schon eingetragen/.test(t), t); pruefe('Titel ohne Art', (await titel(G)).startsWith('Heute, ')); return G;
};
F['Erinnerung: Feier, während es im Blatt weitergeht'] = async () => {
  const DB = neu('bier'); DB.tage.clear(); serie(DB, 'gras', 2); serie(DB, 'bier', 6); const G = await auf(DB); await tippe(G); await G.p.click('[data-nach="frei"]'); pruefe('feiert Gras', await sagt(G, '3 Tage ohne Gras')); gleich('über dem Blatt ohne „Rückgängig“', await G.p.isVisible('#meldung-knopf'), false); await warte(G, 400);
  await G.p.click('[data-nach="frei"]'); pruefe('dann beide', await sagt(G, 'Neue Rekorde: 3 Tage ohne Gras und 7 Tage ohne Bier'), await meldung(G)); await warte(G, 400); await G.p.click('#meldung-knopf'); pruefe('Rückgängig nimmt beide zurück', await bis(() => DB.wert(LUCAS, H) === null && DB.wertArt(LUCAS, 'bier', H) === null)); return G;
};
F['Erinnerung: Gras aus'] = async () => {
  const DB = neu('bier'); DB.verfolge(LUCAS, 'gras', false); const G = await auf(DB, { mac: true }); await tippe(G); pruefe('fragt nach Bier', (await titel(G)).startsWith('Bier: '), await titel(G)); await G.p.click('[data-nach="frei"]'); await warte(G, 700); gleich('eine Art: fertig', [DB.wertArt(LUCAS, 'bier', H), DB.wert(LUCAS, H), await blattOffen(G)], [0, null, false]); return G;
};
F['Gras ausschalten: keine Frage nach der Erinnerung'] = async () => {
  const DB = neu('bier'), G = await auf(DB); await G.reiter('ich'); await G.p.click('#gw-liste [data-gw="gras"]'); await bis(() => DB.wahl.some((z) => z.art === 'gras' && !z.verfolgt)); await warte(G, 600); pruefe('sie folgt den Arten von selbst', await keineFrage(G)); return G;
};

const offen = Object.entries(F).filter(([n]) => n.includes(nur));
await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = offen.shift());) { try { const G = await f[1](); if (G) { gleich(f[0] + ': keine Fehler in der Seite', G.fehler, []); await G.zu(); } } catch (e) { schlecht++; console.log('FEHLER:', f[0], String(e.message).split('\n').slice(0, 2).join(' ')); } } }));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

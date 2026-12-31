// Tests für den Betrieb ohne Netz (ablage.js) mit dem echten supabase-js gegen eine nachgebaute Datenbank.  Aufruf: node tests/ablage.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { ablage, verbindung, fremdeEintraege, verwirfFremde, vergissStaende, entwuerfe, vergissEntwuerfe } from '../ablage.js';
import { Nachbau, LUCAS, PATONG } from './nachbau.mjs';
globalThis.self ??= globalThis; globalThis.location ??= { href: 'https://nachbau.invalid/', toString() { return this.href; } }; globalThis.importScripts ??= () => {};   // das Paket erwartet einen Browser
const supabase = createRequire(import.meta.url)('../vendor/supabase/supabase.js'), L = createRequire(import.meta.url)('../logik.js');
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const gleich = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const T1 = '2026-12-29', T2 = '2026-12-30', T3 = '2026-12-31';

/** localStorage mit Platzgrenze (platz, in Zeichen) und Sperre. */
class Lager {
  constructor() { this.m = new Map(); this.platz = Infinity; this.zu = false; }
  p() { if (this.zu) throw new Error('SecurityError'); }
  get length() { this.p(); return this.m.size; } key(i) { this.p(); return [...this.m.keys()][i] ?? null; }
  getItem(k) { this.p(); return this.m.has(k) ? this.m.get(k) : null; } removeItem(k) { this.p(); this.m.delete(k); }
  setItem(k, w) { this.p(); let n = k.length + String(w).length; for (const [a, b] of this.m) if (a !== k) n += a.length + b.length; if (n > this.platz) throw new Error('QuotaExceededError'); this.m.set(k, String(w)); }
}
const sperren = () => { let k = Promise.resolve(); return { request: (_, f) => { const p = k.then(f); k = p.catch(() => {}); return p; } }; };

/** Ein Gerät: eigener Speicher, eigenes Netz. netz.wie: an | aus | hin (Anfrage scheitert) | antwortWeg (kommt an, Antwort nicht) */
function geraet(D, uid = LUCAS, lager = new Lager(), locks = sperren()) {
  const g = { D, uid, lager, netz: { wie: 'an', nurSchreiben: false }, meldungen: [], erledigt: [], bilder: [], fenster: { navigator: { onLine: true, locks } }, vorSchreiben: null, nachSchreiben: null };
  Object.defineProperty(g.fenster, 'localStorage', { get() { if (lager.zu) throw new Error('SecurityError'); return lager; } });
  g.angemeldet = uid;
  const holen = async (u, o = {}) => {
    const m = o.method || 'GET', schreibt = m !== 'GET';
    const wie = g.netz.nurSchreiben && !schreibt ? 'an' : g.netz.wie;
    if (schreibt && g.vorSchreiben) { const f = g.vorSchreiben; g.vorSchreiben = null; await f(); }
    if (wie === 'aus' || wie === 'hin') throw new TypeError('Load failed');
    const a = D.antwort(m, String(u), Object.fromEntries(new Headers(o.headers)), o.body);
    if (schreibt && g.nachSchreiben) { const f = g.nachSchreiben; g.nachSchreiben = null; await f(); }
    if (wie === 'antwortWeg') throw new TypeError('Load failed');
    return new Response(a.status === 204 ? null : a.text, { status: a.status, headers: a.kopf });
  };
  // Die Sitzung kommt fest vom Gerät, gesprochen wird über das echte Paket
  const sb = supabase.createClient('https://nachbau.invalid', 'schluessel', { global: { fetch: holen }, accessToken: async () => (g.angemeldet ? 't-' + (g.ausweis || g.angemeldet) : null) });
  g.start = () => {
    const db = verbindung(sb, uid); db.sitzung = async () => g.angemeldet;
    g.A = ablage({ uid, db, fenster: g.fenster, melde: (t) => g.meldungen.push(t), erledigt: (k, w) => g.erledigt.push([k, w]), wechsel: () => g.bilder.push(g.A.tage()), jetzt: () => Date.UTC(2026, 11, 31, 12) });
    return g;
  };
  g.laden = async () => { const s = g.A.beginn(), { data } = await sb.from('rauchtage').select('user_id,datum,anzahl'); const tage = {}; for (const z of data) (tage[z.user_id] ||= {})[z.datum] = z.anzahl; return g.A.neuerStand({ tage, hases: [{ id: 1 }] }, s); };
  g.aus = () => { g.netz.wie = 'aus'; g.fenster.navigator.onLine = false; }; g.an = () => { g.netz.wie = 'an'; g.fenster.navigator.onLine = true; };
  g.neu = () => { g.start(); g.A.gemerkt(); return g; };                      // App geschlossen und wieder geöffnet
  g.plus = (k) => g.A.eintragen(k, { schritt: 1 }); g.minus = (k) => g.A.eintragen(k, { schritt: -1 }); g.wert = (k, w) => g.A.eintragen(k, { wert: w });
  g.zeigt = (k) => g.A.tage()[k] ?? null; g.fertig = () => g.A.senden();
  return g.start();
}
const paar = async (start = {}) => { const D = new Nachbau(); for (const [k, n] of Object.entries(start)) D.setz(LUCAS, k, n); const a = geraet(D), b = geraet(D); await a.laden(); await b.laden(); return { D, a, b }; };
const leer = (g) => g.A.anzahl() === 0 && ![...g.lager.m.keys()].some((k) => k.startsWith('hasebau.wartet.'));

// ---------------------------------------------------------------- Mit Netz wie bisher
{ const { D, a } = await paar({ [T3]: 1 });
  a.plus(T3); gleich('Zahl springt sofort', a.zeigt(T3), 2); a.plus(T3); a.plus(T3); await a.fertig();
  gleich('schnelle Tipps zählen alle', D.wert(LUCAS, T3), 4); ok('danach wartet nichts', leer(a)); gleich('keine Meldung', a.meldungen, []);
  a.minus(T3); a.wert(T2, 0); await a.fertig(); gleich('minus und rauchfrei', [D.wert(LUCAS, T3), D.wert(LUCAS, T2)], [3, 0]);
  a.wert(T2, null); await a.fertig(); gleich('entfernen löscht die Zeile', D.wert(LUCAS, T2), null);
  a.plus(T1); a.minus(T1); await a.fertig(); ok('hin und zurück', D.wert(LUCAS, T1) === null || D.wert(LUCAS, T1) === 0);
  a.minus(T2); gleich('minus ohne Eintrag tut nichts', a.zeigt(T2), null); }
{ const { D, a } = await paar(); a.nachSchreiben = () => { a.plus(T3); }; a.wert(T3, 0); await a.fertig(); gleich('Tipp während des Speicherns geht nicht verloren', D.wert(LUCAS, T3), 1); ok('fertig', leer(a)); }

// ---------------------------------------------------------------- Ohne Netz, Reihenfolge, letzter Wert je Tag
{ const { D, a } = await paar({ [T3]: 2 });
  a.aus(); a.plus(T3); a.wert(T2, 0); a.plus(T1); a.plus(T3); a.plus(T3);
  gleich('sofort sichtbar', [a.zeigt(T1), a.zeigt(T2), a.zeigt(T3)], [1, 0, 5]); gleich('als wartend erkennbar', a.A.wartend(), [T1, T2, T3]);
  gleich('Feier: gilt ab dem Gerät als sicher', a.erledigt[1], [T2, 0]);
  await a.fertig(); gleich('ohne Netz geht nichts raus', D.protokoll.length, 0);
  a.neu(); gleich('nach dem Schließen alles da', [a.zeigt(T1), a.zeigt(T2), a.zeigt(T3)], [1, 0, 5]);
  a.an(); D.protokoll.length = 0; await a.fertig();
  gleich('je Tag nur eine Anfrage mit dem letzten Wert', D.protokoll.map((p) => JSON.parse(p.text).anzahl).sort(), [0, 1, 5]); ok('alles gespeichert', leer(a) && D.wert(LUCAS, T3) === 5);
  a.aus(); a.neu(); gleich('Gespeichertes steht auch im gemerkten Stand', a.zeigt(T3), 5); }
{ const { D, a } = await paar(); let t = 0; a.aus(); const db = {}; a.wert(T3, 0); a.wert(T1, 0); a.an(); await a.fertig(); ok('beide Tage da', D.wert(LUCAS, T3) === 0 && D.wert(LUCAS, T1) === 0); void t; void db; }
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); a.minus(T3); ok('hin und zurück ohne Netz: nichts wartet', leer(a)); a.wert(T3, null); a.an(); await a.fertig(); gleich('Entfernen ohne Netz', D.wert(LUCAS, T3), null); }

// ---------------------------------------------------------------- Doppeltes Senden und Abbruch mitten im Speichern
{ const { D, a } = await paar({ [T3]: 2 }); a.netz = Object.assign(a.netz, { wie: 'antwortWeg', nurSchreiben: true }); a.plus(T3); await a.fertig();
  gleich('kam an, Antwort fehlt: wartet', [D.wert(LUCAS, T3), a.A.wartend()], [3, [T3]]);
  a.netz.wie = 'an'; await a.fertig(); gleich('Schritt zählt nicht doppelt', D.wert(LUCAS, T3), 3); ok('fertig, keine Frage', leer(a) && !a.A.konflikte().length); }
{ const { D, a } = await paar({ [T3]: 2 }); a.netz.wie = 'antwortWeg'; a.plus(T3); await a.fertig(); a.neu(); a.netz.wie = 'an'; await a.fertig(); gleich('auch nach dem Schließen nicht doppelt', D.wert(LUCAS, T3), 3); ok('fertig', leer(a)); }
{ const { D, a } = await paar({ [T3]: 2 }); a.netz.wie = 'antwortWeg'; a.plus(T3); await a.fertig(); a.aus(); a.plus(T3); a.an(); await a.fertig(); gleich('weiterer Tipp nach verlorener Antwort', [D.wert(LUCAS, T3), a.A.konflikte().length], [4, 0]); }
{ const { D, a } = await paar(); a.netz.wie = 'antwortWeg'; a.wert(T3, 0); await a.fertig(); a.netz.wie = 'an'; await a.fertig(); gleich('neuer Tag, Antwort fehlt', [D.wert(LUCAS, T3), leer(a)], [0, true]); }
{ const { D, a } = await paar({ [T3]: 3 }); a.netz.wie = 'antwortWeg'; a.wert(T3, null); await a.fertig(); a.netz.wie = 'an'; await a.fertig(); gleich('Löschen, Antwort fehlt', [D.wert(LUCAS, T3), leer(a)], [null, true]); }
{ const { D, a } = await paar({ [T3]: 2 }); a.netz.wie = 'hin'; a.plus(T3); await a.fertig(); gleich('Anfrage kam nie an', D.wert(LUCAS, T3), 2); a.netz.wie = 'an'; await a.fertig(); gleich('dann genau einmal', D.wert(LUCAS, T3), 3); }
{ const { D, a } = await paar({ [T3]: 2 }); a.vorSchreiben = () => new Promise(() => {}); a.plus(T3); await new Promise((f) => setTimeout(f, 20)); const b = geraet(D, LUCAS, a.lager); b.A.gemerkt(); await b.fertig(); gleich('App mitten im Senden beendet', [D.wert(LUCAS, T3), b.A.anzahl()], [3, 0]); }
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); a.an(); await Promise.all([a.fertig(), a.fertig(), a.fertig()]); gleich('dreimal angestoßen, einmal gezählt', [D.wert(LUCAS, T3), D.protokoll.length], [3, 1]); }
{ const D = new Nachbau(); D.setz(LUCAS, T3, 2); const lager = new Lager(), schloss = sperren(), a = geraet(D, LUCAS, lager, schloss), b = geraet(D, LUCAS, lager, schloss); await a.laden(); await b.laden();
  a.aus(); a.plus(T3); a.an(); await Promise.all([a.fertig(), b.fertig()]); gleich('zwei Tabs, einmal gezählt', [D.wert(LUCAS, T3), D.protokoll.length], [3, 1]);
  b.bilder.length = 0; a.aus(); a.plus(T2); b.A.andererTab(`hasebau.wartet.${LUCAS}.${T2}`); gleich('anderer Tab sieht den wartenden Eintrag', b.bilder.at(-1)?.[T2], 1); }

// ---------------------------------------------------------------- Zwei Geräte, eines ohne Netz: fragen
{ const { D, a, b } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); b.plus(T3); b.plus(T3); b.plus(T3); await b.fertig(); a.an(); await a.fertig();
  gleich('nichts überschrieben, beides da', [D.wert(LUCAS, T3), a.A.konflikte()], [5, [{ tag: T3, hier: 3, dort: 5 }]]); gleich('bis zur Antwort gilt der Server', a.zeigt(T3), 5);
  ok('Tippen auf den Tag fragt', a.plus(T3) === 'frage'); a.neu(); gleich('Frage bleibt nach dem Schließen', a.A.konflikte().length, 1);
  await a.fertig(); gleich('ohne Antwort geht nichts raus', D.wert(LUCAS, T3), 5);
  await a.A.antwort(T3, true, 5); gleich('„hier“ gilt', [D.wert(LUCAS, T3), leer(a)], [3, true]); }
{ const { D, a, b } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); b.wert(T3, null); await b.fertig(); a.an(); await a.fertig(); gleich('anderes Gerät hat gelöscht: auch fragen', a.A.konflikte(), [{ tag: T3, hier: 3, dort: null }]); await a.A.antwort(T3, false, null); gleich('„anderes Gerät“ gilt', [D.wert(LUCAS, T3), a.zeigt(T3), leer(a)], [null, null, true]); }
{ const { D, a, b } = await paar(); a.aus(); a.wert(T3, 0); b.wert(T3, 0); await b.fertig(); a.an(); await a.fertig(); gleich('gleicher Wert: keine Frage', [D.wert(LUCAS, T3), a.A.konflikte().length, leer(a)], [0, 0, true]); }
{ const { D, a, b } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); b.minus(T3); await b.fertig(); a.an(); await a.fertig(); b.minus(T3); await b.fertig(); await a.A.antwort(T3, true, 1); gleich('inzwischen wieder geändert: neu fragen', [D.wert(LUCAS, T3), a.A.konflikte()], [0, [{ tag: T3, hier: 3, dort: 0 }]]);
  b.plus(T3); b.plus(T3); b.plus(T3); await b.fertig(); await a.laden(); ok('anderes Gerät kommt auf denselben Wert: Frage erledigt', leer(a) && a.zeigt(T3) === 3); }
{ const { D, a, b } = await paar({ [T3]: 2 }); a.netz.wie = 'antwortWeg'; a.plus(T3); await a.fertig(); await b.laden(); b.plus(T3); await b.fertig(); a.netz.wie = 'an'; await a.fertig(); gleich('Antwort fehlte und jemand war danach dran: fragen statt raten', [D.wert(LUCAS, T3), a.A.konflikte().length], [4, 1]); }

// ---------------------------------------------------------------- Mit Netz auf veraltetem Stand: rechnen, nicht fragen
{ const { D, a, b } = await paar({ [T3]: 2 }); b.plus(T3); b.plus(T3); await b.fertig(); a.plus(T3); await a.fertig(); gleich('+1 gilt ab dem Serverwert', [D.wert(LUCAS, T3), a.zeigt(T3), a.A.konflikte().length, a.meldungen], [5, 5, 0, ['Stand aktualisiert']]); }
{ const { D, a, b } = await paar({ [T3]: 2 }); b.plus(T3); await b.fertig(); a.plus(T3); await a.fertig(); gleich('Server steht zufällig auf dem Zielwert: Schritt zählt trotzdem', D.wert(LUCAS, T3), 4); }
{ const { D, a, b } = await paar({ [T3]: 2 }); b.plus(T3); b.plus(T3); await b.fertig(); a.minus(T3); await a.fertig(); gleich('−1 ab dem Serverwert', D.wert(LUCAS, T3), 3); }
{ const { D, a, b } = await paar(); b.plus(T3); b.plus(T3); await b.fertig(); a.plus(T3); await a.fertig(); gleich('Tag war hier noch leer', D.wert(LUCAS, T3), 3); }
{ const { D, a, b } = await paar({ [T3]: 1 }); b.wert(T3, null); await b.fertig(); a.minus(T3); await a.fertig(); gleich('−1 auf gelöschten Tag macht ihn nicht rauchfrei', [D.wert(LUCAS, T3), a.zeigt(T3)], [null, null]); }
{ const { D, a, b } = await paar(); b.plus(T3); b.plus(T3); b.plus(T3); await b.fertig(); a.wert(T3, 0); await a.fertig(); gleich('„rauchfrei“ überschreibt nichts still', [D.wert(LUCAS, T3), a.zeigt(T3), a.A.konflikte().length, a.meldungen[0]], [3, 3, 0, 'Stand aktualisiert, nichts geändert']); ok('und Snoop feiert nicht', a.erledigt.every((x) => x[1] !== 0)); }
{ const { D, a, b } = await paar({ [T3]: 2 }); b.plus(T3); await b.fertig(); a.vorSchreiben = () => { a.plus(T3); }; a.plus(T3); await a.fertig(); gleich('zwei Schritte auf altem Stand', D.wert(LUCAS, T3), 5); }
{ const { D, a, b } = await paar({ [T3]: 2 }); await Promise.all([a, b].map((g) => { g.plus(T3); g.plus(T3); return g.fertig(); })); await a.fertig(); await b.fertig(); gleich('beide gleichzeitig mit Netz', D.wert(LUCAS, T3), 6); }

// ---------------------------------------------------------------- Laden, während etwas wartet
{ const { D, a } = await paar({ [T2]: 0, [T3]: 2 }); a.aus(); a.wert(T3, 0); a.bilder.length = 0; a.fenster.navigator.onLine = true; a.netz.wie = 'an'; a.netz.nurSchreiben = true; a.netz.wie = 'hin';
  D.setz(LUCAS, T1, 0); await a.laden(); gleich('neuer Stand, Wartendes liegt darüber', a.A.tage(), { [T1]: 0, [T2]: 0, [T3]: 0 }); gleich('Serie stimmt dabei', L.rauch(a.A.tage(), L.ausIso(T3)).serie, 3);
  a.netz.wie = 'an'; await a.fertig(); ok('nie zurückgesprungen', a.bilder.every((b) => b[T3] === 0), JSON.stringify(a.bilder)); }
{ const { a } = await paar({ [T3]: 2 }); const s = a.A.beginn(); a.plus(T3); await a.fertig(); a.A.neuerStand({ tage: { [LUCAS]: { [T3]: 2 } } }, s); gleich('altes Laden kommt nach dem Speichern an', a.zeigt(T3), 3); }
{ const { a } = await paar(); const s1 = a.A.beginn(), s2 = a.A.beginn(); a.A.neuerStand({ tage: { [LUCAS]: { [T3]: 7 } } }, s2); ok('überholtes Laden gilt nicht', a.A.neuerStand({ tage: {} }, s1) === false && a.zeigt(T3) === 7); }

// ---------------------------------------------------------------- Tageswechsel
{ const { D, a } = await paar({ [T2]: 1 }); a.aus(); a.plus(T2); a.plus(T3); a.an(); await a.fertig(); gleich('der Tag des Tippens gilt, auch nach Mitternacht', [D.wert(LUCAS, T2), D.wert(LUCAS, T3)], [2, 1]); }

// ---------------------------------------------------------------- Konten
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); a.wert(T2, 0); a.an(); a.angemeldet = PATONG; await a.fertig(); gleich('nie unter dem anderen Konto', [D.protokoll.length, D.wert(PATONG, T3), a.A.anzahl()], [0, null, 2]);
  gleich('fremde Einträge: nur die Anzahl', fremdeEintraege(a.fenster, PATONG), 2); gleich('eigene zählen nicht als fremd', fremdeEintraege(a.fenster, LUCAS), 0);
  const p = geraet(D, PATONG, a.lager); ok('das andere Konto sieht weder Stand noch Einträge', p.A.gemerkt() === null && p.A.anzahl() === 0);
  verwirfFremde(a.fenster, PATONG); vergissStaende(a.fenster, PATONG); ok('verworfen: nichts bleibt vom alten Konto', ![...a.lager.m.keys()].some((k) => k.includes(LUCAS)), [...a.lager.m.keys()].join()); }
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); a.plus(T3); a.an(); a.vorSchreiben = () => { a.angemeldet = PATONG; }; await a.fertig(); gleich('Wechsel mitten im Senden: Wert geht noch an das alte Konto', [D.wert(PATONG, T3), D.wert(LUCAS, T3)], [null, 3]); }
for (const [n, start] of [['Zeile da', { [T3]: 2 }], ['neuer Tag', {}]]) { const { D, a } = await paar(start); a.aus(); a.plus(T3); a.an(); a.ausweis = PATONG; await a.fertig(); gleich(`Ausweis schon vom anderen Konto (${n}): Rechte halten, Eintrag wartet`, [D.wert(PATONG, T3), D.wert(LUCAS, T3), a.A.wartend()], [null, start[T3] ?? null, [T3]]); a.ausweis = null; await a.fertig(); gleich(`danach kommt er an (${n})`, D.wert(LUCAS, T3), (start[T3] || 0) + 1); }
{ const { a } = await paar({ [T3]: 2 }); a.lager.setItem('hasedb.karte.orte-' + LUCAS, '[]'); a.lager.setItem('hasedb.karte.3d', 'true'); a.aus(); a.plus(T3); const s = a.A.beginn(); a.A.vergessen(); a.A.neuerStand({ tage: {} }, s); a.plus(T3); gleich('Abmelden räumt alles, Einstellungen bleiben', [...a.lager.m.keys()], ['hasedb.karte.3d']); }

// ---------------------------------------------------------------- Speicher voll oder gesperrt
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); let n = 0; for (const [k, w] of a.lager.m) n += k.length + w.length; a.lager.platz = n + 20; a.plus(T3);
  gleich('voll: der Stand weicht, der Eintrag bleibt', [...a.lager.m.keys()], [`hasebau.wartet.${LUCAS}.${T3}`]); gleich('Zahl bleibt', a.zeigt(T3), 3); a.neu(); a.an(); await a.fertig(); gleich('und kommt an', D.wert(LUCAS, T3), 3); }
{ const { D, a } = await paar({ [T3]: 2 }); a.lager.zu = true; a.plus(T3); await a.fertig(); gleich('gesperrt mit Netz: geht direkt', [D.wert(LUCAS, T3), a.zeigt(T3), a.meldungen], [3, 3, []]);
  a.aus(); a.plus(T3); gleich('gesperrt ohne Netz: springt mit Meldung zurück', [a.zeigt(T3), a.meldungen.length], [3, 1]);
  a.fenster.navigator.onLine = true; a.netz.wie = 'hin'; a.plus(T3); gleich('Zahl springt erst', a.zeigt(T3), 4); await a.fertig(); gleich('Netz tot, Speicher zu: zurück', [a.zeigt(T3), a.meldungen.length, a.A.anzahl()], [3, 2, 0]); }
{ const { D, a } = await paar({ [T3]: 2 }); a.lager.platz = 0; a.wert(T2, 0); await a.fertig(); gleich('voll mit Netz: geht direkt', [D.wert(LUCAS, T2), a.zeigt(T2)], [0, 0]); }
{ const { a } = await paar({ [T3]: 2 }); a.lager.setItem(`hasebau.wartet.${LUCAS}.${T3}`, '{kaputt'); a.lager.setItem(`hasebau.stand.${LUCAS}`, 'x'); a.neu(); ok('kaputter Speicher stört nicht', a.A.anzahl() === 0 && a.A.gemerkt() === null); }

// ---------------------------------------------------------------- Ablehnung durch den Server
{ const { D, a } = await paar(); a.lager.setItem(`hasebau.wartet.${LUCAS}.${T3}`, JSON.stringify({ n: 999, basis: null, ohneNetz: true })); a.aus(); a.plus(T2); a.an(); await a.fertig(); gleich('abgelehnter Eintrag hält die anderen nicht auf', [D.wert(LUCAS, T2), a.A.anzahl(), /Nicht gespeichert/.test(a.meldungen[0])], [1, 1, true]); }

// ---------------------------------------------------------------- Service Worker: Dateien ohne Netz, bei schlechtem Netz und bei Fehlerseiten
{ const horcher = {}, SEITE = 'https://x/hasedb/', inhalt = new Map([[SEITE, 'alt'], ['https://x/app.js?v=1', 'alt']]); let wie, uhr, rufe = 0;
  const fach = { match: async (r) => inhalt.get(r.url), put: async (r, a) => { inhalt.set(r.url, a.name); } }, caches = { match: fach.match, open: async () => fach };
  vm.runInNewContext(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self: { addEventListener: (n, f) => { horcher[n] = f; } }, caches, URL, Promise, location: { origin: 'https://x' }, fetch: () => { rufe++; return wie(); }, setTimeout: (f, ms) => { uhr = f; uhr.ms = ms; } });
  const frag = (url = SEITE, method = 'GET') => { let a = 'durchgelassen'; horcher.fetch({ request: { url, method }, respondWith: (p) => { a = p; } }); return a; }, antwort = (name, gutso) => ({ name, ok: gutso, clone() { return this; } }), kurz = () => new Promise((f) => setTimeout(f, 5));
  wie = async () => { throw new TypeError('weg'); }; gleich('ohne Netz aus dem Speicher', await frag(), 'alt');
  let nein = false; await frag('https://x/fehlt.js').catch(() => { nein = true; }); ok('fehlt die Datei auch dort: Fehler', nein);
  wie = () => new Promise(() => {}); const p = frag(); uhr(); gleich('hängt das Netz, kommt die Startseite aus dem Speicher', [await p, uhr.ms], ['alt', 1000]);
  rufe = 0; gleich('Dateien der Version sofort aus dem Speicher, ohne Netz', [await frag('https://x/app.js?v=1'), rufe], ['alt', 0]);
  wie = async () => antwort('502', false); await frag(); await kurz(); gleich('Fehlerseite ersetzt nichts', inhalt.get(SEITE), 'alt');
  wie = async () => antwort('neu', true); gleich('mit Netz die neue Startseite', (await frag()).name, 'neu'); await kurz(); gleich('und gemerkt', inhalt.get(SEITE), 'neu');
  gleich('neue Version einer Datei kommt aus dem Netz', (await frag('https://x/app.js?v=2')).name, 'neu'); await kurz(); gleich('und ist gemerkt', inhalt.get('https://x/app.js?v=2'), 'neu');
  gleich('Datenbank geht am Speicher vorbei', frag('https://db/rauchtage'), 'durchgelassen'); }

// ---------------------------------------------------------------- Rückgängig (logik.js gegenTat über die Ablage)
const mitZurueck = (g, k, tat) => { const alt = g.A.tage()[k]; g.A.eintragen(k, tat); const neu = g.A.tage()[k]; return () => { const gegen = L.gegenTat(tat, alt, neu, g.A.tage()[k]); if (gegen) g.A.eintragen(k, gegen); return !!gegen; }; };
{ const { D, a } = await paar({ [T3]: 2 });
  let z = mitZurueck(a, T3, { schritt: 1 }); await a.fertig(); z(); await a.fertig(); gleich('zurück nach +1', D.wert(LUCAS, T3), 2);
  z = mitZurueck(a, T2, { wert: 0 }); await a.fertig(); z(); await a.fertig(); gleich('zurück nach rauchfrei: wieder kein Eintrag', D.wert(LUCAS, T2), null);
  z = mitZurueck(a, T3, { wert: null }); await a.fertig(); z(); await a.fertig(); gleich('zurück nach Entfernen', D.wert(LUCAS, T3), 2);
  z = mitZurueck(a, T1, { schritt: 1 }); z(); await a.fertig(); gleich('zurück, während noch gespeichert wird', D.wert(LUCAS, T1), null); ok('nichts wartet', leer(a)); }
{ const { D, a } = await paar({ [T3]: 2 }); a.aus(); const z = mitZurueck(a, T3, { schritt: 1 }); z(); ok('ohne Netz hin und zurück: nichts wartet', leer(a)); gleich('Anzeige wie vorher', a.zeigt(T3), 2); }
{ const { D, a, b } = await paar({ [T3]: 2 }); b.plus(T3); b.plus(T3); await b.fertig();
  const z = mitZurueck(a, T3, { schritt: 1 }); await a.fertig(); gleich('veralteter Stand: ab dem Serverwert', D.wert(LUCAS, T3), 5); z(); await a.fertig(); gleich('zurück nimmt nur den eigenen Schritt', D.wert(LUCAS, T3), 4); }
{ const { D, a, b } = await paar(); b.plus(T3); b.plus(T3); await b.fertig();
  const z = mitZurueck(a, T3, { schritt: 1 }); z(); await a.fertig(); gleich('erster Tipp sofort zurück: fremde Einträge bleiben', D.wert(LUCAS, T3), 2); }

// ---------------------------------------------------------------- Angefangene Texte
{ const lager = new Lager(), f = geraet(new Nachbau(), LUCAS, lager).fenster, E = entwuerfe(f, LUCAS);
  E.setz('review.7', 'halb'); E.setz('sorte', { name: 'Lava' });
  gleich('Entwurf bleibt nach neuem Öffnen', [entwuerfe(f, LUCAS).lies('review.7'), entwuerfe(f, LUCAS).lies('sorte').name], ['halb', 'Lava']);
  gleich('anderes Konto sieht nichts', entwuerfe(f, PATONG).lies('sorte'), null);
  vergissStaende(f); gleich('Abmeldung durch Ablauf behält Entwürfe', E.lies('review.7'), 'halb');
  vergissEntwuerfe(f, LUCAS); gleich('eigene bleiben beim Start', E.lies('review.7'), 'halb');
  E.weg('review.7'); gleich('Verwerfen', [E.lies('review.7'), E.lies('sorte').name], [null, 'Lava']);
  vergissEntwuerfe(f, PATONG); gleich('anderes Konto meldet sich an: weg', E.lies('sorte'), null);
  E.setz('sorte', { name: 'x' }); const g = geraet(new Nachbau(), LUCAS, lager); g.A.vergessen(); gleich('Abmelden löscht Entwürfe', entwuerfe(g.fenster, LUCAS).lies('sorte'), null);
  lager.zu = true; E.setz('sorte', { name: 'im Kopf' }); gleich('gesperrter Speicher: bis zum Schließen', E.lies('sorte').name, 'im Kopf'); E.weg('sorte'); gleich('und verwerfbar', E.lies('sorte'), null); }

// ---------------------------------------------------------------- Mehr als 1000 Zeilen, über das echte Paket
{ const viele = Array.from({ length: 2345 }, (_, i) => ({ id: i + 1 })), D = new Nachbau({ hases: viele, reviews: viele, orte: viele });
  const sb = supabase.createClient('https://nachbau.invalid', 'schluessel', { accessToken: async () => 't-' + LUCAS, global: { fetch: async (u, o = {}) => { const x = D.antwort(o.method || 'GET', String(u), Object.fromEntries(new Headers(o.headers)), o.body); return new Response(x.text, { status: x.status, headers: x.kopf }); } } });
  for (const t of ['hases', 'reviews', 'orte']) { const r = await L.alleZeilen((von, bis) => sb.from(t).select('*', { count: 'exact' }).order('id').range(von, bis)); gleich(t + ': alle Zeilen', [r.data.length, r.data.at(-1).id], [2345, 2345]); }
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../karte.js', import.meta.url), 'utf8');
  for (const t of ['hases', 'reviews', 'orte', 'rauchtage']) ok(t + ' wird seitenweise geladen', new RegExp(`alleZeilen\\(\\(von, bis\\) => (X\\.)?sb\\.from\\('${t}'\\)`).test(app)); }

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

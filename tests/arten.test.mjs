// Tests für mehrere Arten (Gras, Zigaretten, Bier): Rechnung, Ablage je Art, alter Tab mit v32 neben v33. Echtes supabase-js, nachgebaute Datenbank.  Aufruf: node tests/arten.test.mjs
// ablage.js aus v32 kommt aus der Versionsgeschichte (Commit 26b1bbd). Fehlt sie, wird dieser Teil übersprungen und gemeldet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import * as NEU from '../ablage.js';
import { ALLE, ARTEN, zaehlt, verfolgte } from '../arten.js';
import { Nachbau, LUCAS, PATONG } from './nachbau.mjs';
globalThis.self ??= globalThis; globalThis.location ??= { href: 'https://nachbau.invalid/', toString() { return this.href; } }; globalThis.importScripts ??= () => {};
const supabase = createRequire(import.meta.url)('../vendor/supabase/supabase.js'), L = createRequire(import.meta.url)('../logik.js');
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const gleich = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const T1 = '2026-12-30', T2 = '2026-12-31';

// ---------------------------------------------------------------- Arten und Auswahl
gleich('Arten', ALLE, ['gras', 'zigaretten', 'bier']); ok('Schlüssel passen zur Datenbank', ALLE.every((a) => /^[a-z]{2,20}$/.test(a)));
gleich('ohne Wahl nur Gras', verfolgte(undefined), ['gras']); gleich('dazu Bier', verfolgte({ bier: { verfolgt: true } }), ['gras', 'bier']);
gleich('Gras aus', verfolgte({ gras: { verfolgt: false }, bier: { verfolgt: true } }), ['bier']); gleich('nie leer', verfolgte({ gras: { verfolgt: false } }), ['gras']);
ok('nur ein Preis schaltet nichts um', zaehlt({ gras: { preis: 5 } }, 'gras') && !zaehlt({ bier: { preis: 5 } }, 'bier'));
gleich('Hinweis bei Bier im Wortlaut', ARTEN.bier.hinweis, 'Wenn du täglich viel trinkst, hör nicht von heute auf morgen allein auf. Der Entzug kann gefährlich sein. Sprich vorher mit einer Ärztin oder einem Arzt.');

// ---------------------------------------------------------------- Ziel je Art
const H = new Date(2026, 11, 31), hoch = (g, ab) => ({ ab, ziel: 'hoechstens', grenze: g }), auf = (ab) => ({ ab, ziel: 'aufhoeren', grenze: null }), keins = (ab) => ({ ab, ziel: 'keins', grenze: null });
const serie = (t, z) => { const r = L.zielSerie(t, z, H); return [r.serie, r.rekord]; };
const woche = { '2026-12-26': 3, '2026-12-27': 5, '2026-12-28': 0, '2026-12-29': 2, '2026-12-30': 5 };
gleich('ohne Ziel keine Serie', serie(woche, []), [0, 0]);
gleich('bis zur Grenze geschafft', serie(woche, [hoch(5, '2026-12-26')]), [5, 5]);
gleich('darüber unterbricht', serie(woche, [hoch(4, '2026-12-26')]), [0, 2]);
gleich('nicht rückwirkend: erst ab dem Tag', serie(woche, [hoch(5, '2026-12-29')]), [2, 2]);
gleich('neues Ziel lässt alte Tage stehen', serie({ ...woche, '2026-12-30': 1 }, [hoch(5, '2026-12-26'), hoch(1, '2026-12-30')]), [5, 5]);
gleich('strenger ab heute ändert gestern nicht', serie(woche, [hoch(5, '2026-12-26'), hoch(1, '2026-12-31')]), [5, 5]);
gleich('Reihenfolge der Zeilen egal', L.grenzeAm([hoch(1, '2026-12-30'), hoch(5, '2026-12-26')], '2026-12-31'), 1);
gleich('Ziel beendet', serie(woche, [hoch(5, '2026-12-26'), keins('2026-12-29')]), [0, 3]);
gleich('fehlender Tag unterbricht', serie({ '2026-12-27': 1, '2026-12-28': 1, '2026-12-30': 1 }, [hoch(5, '2026-12-26')]), [1, 2]);
gleich('heute unter der Grenze zählt noch nicht', serie({ ...woche, '2026-12-31': 1 }, [hoch(5, '2026-12-26')]), [5, 5]);
gleich('heute 0 zählt bei „höchstens“ auch noch nicht', serie({ ...woche, '2026-12-31': 0 }, [hoch(5, '2026-12-26')]), [5, 5]);
gleich('heute darüber beendet sofort', serie({ ...woche, '2026-12-31': 6 }, [hoch(5, '2026-12-26')]), [0, 5]);
gleich('morgen zählt der Tag', L.zielSerie({ ...woche, '2026-12-31': 1 }, [hoch(5, '2026-12-26')], new Date(2027, 0, 1)).serie, 6);
gleich('aufhören: frei zählt, auch heute', serie({ '2026-12-29': 1, '2026-12-30': 0, '2026-12-31': 0 }, [auf('2026-12-29')]), [2, 2]);
gleich('freie Serie bleibt davon getrennt', L.rauch(woche, H).serie, 0);
gleich('Tag: heute offen, gestern geschafft', ['2026-12-31', '2026-12-30'].map((k) => L.zielTag({ '2026-12-31': 2, '2026-12-30': 2 }, [hoch(3, '2026-12-01')], k, '2026-12-31')), ['offen', 'geschafft']);

// ---------------------------------------------------------------- Nach Mitternacht
const um = (h, m = 0) => L.nochGestern(new Date(2027, 0, 1, h, m));
gleich('0 bis 5 Uhr', [um(0), um(1), um(4, 59)], [T2, T2, T2]); gleich('ab 5 Uhr nicht mehr', [um(5), um(12), um(23, 59)], ['', '', '']);

// ---------------------------------------------------------------- Sicherung
{ const z = { zaehltage: { bier: { [T2]: 2, [T1]: 0 }, zigaretten: { [T2]: 9 } }, gewohnheiten: { bier: { verfolgt: false, preis: 1.5 } }, ziele: { bier: [hoch(3, T1)] } };
  const d = L.sicherung({ uid: 'x', name: 'n', stand: T2, tage: { [T1]: 1 }, hases: [], orte: [], mehr: z });
  gleich('JSON: alle Arten einzeln', d.zaehltage, [{ datum: T1, art: 'bier', anzahl: 0 }, { datum: T2, art: 'bier', anzahl: 2 }, { datum: T2, art: 'zigaretten', anzahl: 9 }]);
  gleich('JSON: Auswahl und Ziele, auch ausgeschaltet', [d.gewohnheiten, d.ziele, d.rauchtage], [[{ art: 'bier', verfolgt: false, preis: 1.5 }], [{ art: 'bier', ab: T1, ziel: 'hoechstens', grenze: 3 }], [{ datum: T1, anzahl: 1 }]]);
  ok('JSON ohne Umbau wie v32', !('zaehltage' in L.sicherung({ uid: 'x', name: 'n', stand: T2, tage: {}, hases: [], orte: [] })));
  gleich('CSV mit Art', L.eintraegeCsv([{ name: 'Gras', tage: { [T2]: 1 } }, { name: 'Bier', tage: z.zaehltage.bier }]), `Datum;Art;Anzahl\r\n${T1};Bier;0\r\n${T2};Gras;1\r\n${T2};Bier;2\r\n`); }

// ---------------------------------------------------------------- Ein Gerät mit allen Arten
class Lager { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, w) { this.m.set(k, String(w)); } removeItem(k) { this.m.delete(k); } }
const sperren = () => { const m = new Map(); return { request: (n, f) => { const p = (m.get(n) || Promise.resolve()).then(f); m.set(n, p.catch(() => {})); return p; } }; };
function geraet(D, uid = LUCAS, lager = new Lager(), M = NEU, locks = sperren()) {
  const g = { D, uid, lager, netz: 'an', meldungen: [], angemeldet: uid, fenster: { navigator: { onLine: true, locks }, localStorage: lager } };
  const holen = async (u, o = {}) => {
    const m = o.method || 'GET'; if (g.netz === 'aus') throw new TypeError('Load failed');
    const a = D.antwort(m, String(u), Object.fromEntries(new Headers(o.headers)), o.body);
    if (g.netz === 'antwortWeg' && m !== 'GET') throw new TypeError('Load failed');
    return new Response(a.status === 204 ? null : a.text, { status: a.status, headers: a.kopf });
  };
  const sb = g.sb = supabase.createClient('https://nachbau.invalid', 'schluessel', { global: { fetch: holen }, accessToken: async () => (g.angemeldet ? 't-' + g.angemeldet : null) });
  const db = (art) => ({ ...M.verbindung(sb, uid, art), sitzung: async () => g.angemeldet }), melde = (t, ms, art) => g.meldungen.push([art, t]);
  if (M.ablagen) g.A = M.ablagen({ arten: ALLE, uid, db, fenster: g.fenster, melde }); else g.A = M.ablage({ uid, db: db(), fenster: g.fenster, melde });
  g.laden = async () => {
    const s = g.A.beginn(), tage = {}; for (const z of (await sb.from('rauchtage').select('*')).data) (tage[z.user_id] ||= {})[z.datum] = z.anzahl;
    if (!M.ablagen) return g.A.neuerStand({ tage }, s);
    const r = await sb.from('zaehltage').select('*'), mehr = r.error ? null : { tage: {}, gewohnheiten: {}, ziele: {} };
    if (mehr) for (const z of r.data) ((mehr.tage[z.art] ||= {})[z.user_id] ||= {})[z.datum] = z.anzahl;
    return g.A.neuerStand({ tage, mehr }, s);
  };
  g.aus = () => { g.netz = 'aus'; g.fenster.navigator.onLine = false; }; g.an = () => { g.netz = 'an'; g.fenster.navigator.onLine = true; };
  g.plus = (art, k = T2) => g.A.je(art).eintragen(k, { schritt: 1 }); g.zeigt = (art, k = T2) => g.A.je(art).tage()[k] ?? null;
  return g;
}
const wartende = (lager) => [...lager.m.keys()].filter((k) => /^hasebau\.(art)?wartet\./.test(k));
const server = (D, k = T2, u = LUCAS) => [D.wert(u, k), D.wertArt(u, 'zigaretten', k), D.wertArt(u, 'bier', k)];

{ const D = new Nachbau(), g = geraet(D); await g.laden();
  for (let i = 0; i < 25; i++) g.plus('zigaretten'); gleich('25 schnelle Tipps, sofort alle da', g.zeigt('zigaretten'), 25);
  g.plus('bier'); g.plus('gras'); await g.A.senden();
  gleich('jede Art für sich auf dem Server', server(D), [1, 25, 1]); gleich('nichts wartet mehr', [g.A.anzahl(), wartende(g.lager)], [0, []]);
  ok('gesendet wird gesammelt', D.protokoll.filter((p) => p.tabelle === 'zaehltage' && JSON.parse(p.text).art !== 'bier' && p.filter?.art !== 'eq.bier').length < 25, D.protokoll.length);
  ok('geschrieben wird immer mit Art', D.protokoll.filter((p) => p.tabelle === 'zaehltage' && p.methode !== 'POST').every((p) => p.filter.art && p.filter.user_id === LUCAS && p.filter.anzahl));
  D.setzArt(LUCAS, 'bier', T2, 200); await g.laden(); g.plus('bier'); gleich('bei 200 ist Schluss', [g.zeigt('bier'), g.A.anzahl()], [200, 0]); }

{ const D = new Nachbau(); D.setz(LUCAS, T2, 1); D.setzArt(LUCAS, 'bier', T2, 1); D.setzArt(LUCAS, 'zigaretten', T2, 5);
  const a = geraet(D), b = geraet(D); await a.laden(); await b.laden();
  a.plus('bier'); await a.A.senden(); b.plus('bier'); b.plus('zigaretten'); await b.A.senden();
  gleich('zwei Geräte mit Netz: beide Biere zählen', server(D), [1, 6, 3]); gleich('Meldung trägt die Art', b.meldungen, [['bier', 'Stand aktualisiert']]);
  await a.laden(); b.aus(); b.plus('bier'); b.plus('bier'); b.plus('zigaretten'); gleich('ohne Netz wartet jede Art', b.A.wartend(), [{ art: 'zigaretten', tag: T2 }, { art: 'bier', tag: T2 }]);
  a.A.je('bier').eintragen(T2, { wert: 0 }); await a.A.senden(); b.an(); await b.A.senden();
  gleich('Rückfrage nur bei Bier', b.A.konflikte(), [{ art: 'bier', tag: T2, hier: 5, dort: 0 }]); gleich('Zigaretten sind durch', server(D), [1, 7, 0]);
  await b.A.je('bier').antwort(T2, true, 0); gleich('Antwort „Hier“', server(D), [1, 7, 5]);
  b.netz = 'antwortWeg'; b.plus('bier'); await b.A.senden(); b.an(); await b.A.senden(); gleich('verlorene Antwort zählt nicht doppelt', server(D), [1, 7, 6]);
  const alt = b.A.je('bier').tage()[T2]; b.plus('bier'); await b.A.senden(); b.A.je('bier').eintragen(T2, L.gegenTat({ schritt: 1 }, alt, alt + 1, b.zeigt('bier'))); await b.A.senden(); gleich('Rückgängig', server(D), [1, 7, 6]); }

{ const D = new Nachbau(), g = geraet(D); D.setzArt(PATONG, 'bier', T2, 4); await g.laden(); g.aus(); g.plus('bier'); g.plus('gras');
  const n = geraet(D, LUCAS, g.lager); n.aus(); const s = n.A.gemerkt(); gleich('neu geöffnet ohne Netz: Stand und Wartendes', [s.daten.mehr.tage.bier[PATONG], n.zeigt('bier'), n.zeigt('gras'), n.A.anzahl()], [{ [T2]: 4 }, 1, 1, 2]);
  n.an(); await n.A.senden(); gleich('danach gesendet', server(D), [1, null, 1]);
  D.umbau = false; await n.laden(); gleich('ohne Tabellen: kein „mehr“ im Stand', n.A.gemerkt().daten.mehr, null); n.plus('gras'); await n.A.senden(); gleich('Gras läuft weiter', D.wert(LUCAS, T2), 2);
  D.umbau = true; await n.laden(); gleich('nach dem SQL genügt einmal laden', !!n.A.gemerkt().daten.mehr, true); }

// ---------------------------------------------------------------- v32 neben v33
let V32 = null; const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'v32-'));
try { fs.writeFileSync(path.join(ordner, 'ablage.mjs'), execFileSync('git', ['show', '26b1bbd:ablage.js'], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] })); V32 = await import(pathToFileURL(path.join(ordner, 'ablage.mjs')).href); } catch (e) { console.log('ÜBERSPRUNGEN: ablage.js aus v32 nicht gefunden (Versionsgeschichte fehlt).'); }
fs.rmSync(ordner, { recursive: true, force: true });
if (V32) {
  { const D = new Nachbau(), alt = geraet(D, LUCAS, undefined, V32); D.setz(LUCAS, T1, 1); await alt.laden(); alt.aus(); alt.A.eintragen(T2, { schritt: 1 }); alt.A.eintragen(T1, { schritt: 1 });
    const neu = geraet(D, LUCAS, alt.lager); gleich('wartende v32-Einträge sind nach dem Update da', [neu.A.gemerkt() && neu.zeigt('gras'), neu.zeigt('gras', T1), neu.A.anzahl()], [1, 2, 2]);
    await neu.A.senden(); gleich('und kommen an', [D.wert(LUCAS, T2), D.wert(LUCAS, T1), neu.A.anzahl()], [1, 2, 0]); }

  { const D = new Nachbau(), neu = geraet(D); await neu.laden(); neu.aus(); neu.plus('bier'); neu.plus('zigaretten'); neu.plus('gras');
    const alt = geraet(D, LUCAS, neu.lager, V32); alt.A.gemerkt(); gleich('v32 sieht nur Gras', [alt.A.anzahl(), alt.A.wartend()], [1, [T2]]);
    await alt.A.senden(); await alt.laden(); gleich('v32 schickt nur Gras und schreibt nichts Fremdes', server(D), [1, null, null]); gleich('Bier und Zigaretten liegen noch', wartende(neu.lager).length, 2);
    neu.an(); await neu.A.senden(); gleich('v33 schickt den Rest', server(D), [1, 1, 1]);
    gleich('Stand der Arten überlebt v32', geraet(D, LUCAS, neu.lager).A.gemerkt().daten.mehr !== null, true); }

  // Der alte Tab meldet ab und kennt die neuen Schlüssel nicht
  for (const wer of ['dasselbe Konto', 'ein anderes Konto']) {
    const D = new Nachbau(), neu = geraet(D); D.setzArt(LUCAS, 'bier', T1, 7); await neu.laden(); neu.aus(); neu.plus('bier'); neu.plus('bier'); neu.plus('zigaretten', T1);
    geraet(D, LUCAS, neu.lager, V32).A.vergessen(); gleich(wer + ': v32 lässt sie liegen', wartende(neu.lager).length, 2);
    if (wer === 'dasselbe Konto') {
      gleich('Anmeldung: nichts Fremdes', NEU.fremdeEintraege(neu.fenster, LUCAS), 0);
      const g = geraet(D, LUCAS, neu.lager); await g.laden(); gleich('gehören weiter Lucas', [g.zeigt('bier'), g.zeigt('zigaretten', T1)], [2, 1]); await g.A.senden(); gleich('und kommen an', [server(D), server(D, T1)], [[null, null, 2], [null, 1, 7]]);
    } else {
      gleich('genannt wird nur die Anzahl', NEU.fremdeEintraege(neu.fenster, PATONG), 2);
      const vorher = D.protokoll.length, p = geraet(D, PATONG, neu.lager);
      // Noch vor der Antwort auf die Rückfrage: nichts zu sehen, nichts wird gesendet
      gleich('kein Tag, kein Wert', [p.A.gemerkt(), p.A.anzahl(), p.A.wartend(), p.A.konflikte(), p.A.mehrTage()], [null, 0, [], [], { zigaretten: {}, bier: {} }]);
      await p.A.senden(); await p.laden(); await p.A.senden(); gleich('nichts davon gesendet', [D.protokoll.length - vorher, server(D, T2, PATONG), server(D)], [0, [null, null, null], [null, null, null]]);
      NEU.vergissStaende(p.fenster, PATONG); ok('fremder Stand ist weg', ![...p.lager.m.keys()].some((k) => k.includes(LUCAS) && !/wartet/.test(k)), [...p.lager.m.keys()].join());
      p.plus('bier'); gleich('eigene Einträge stören nicht', NEU.fremdeEintraege(p.fenster, PATONG), 2); await p.A.senden();
      NEU.verwirfFremde(p.fenster, PATONG); gleich('nach „Verwerfen“ weg', [NEU.fremdeEintraege(p.fenster, PATONG), wartende(p.lager)], [0, []]); gleich('Eigenes ist angekommen', server(D, T2, PATONG), [null, null, 1]);
    }
  }
}
{ const D = new Nachbau(), g = geraet(D); await g.laden(); g.aus(); ALLE.forEach((a) => g.plus(a)); g.A.vergessen(); gleich('Abmelden in v33 räumt alles weg', [...g.lager.m.keys()], []); }

// ---------------------------------------------------------------- Mehr als 1000 Zeilen
{ const D = new Nachbau(), g = geraet(D); for (let i = 0; i < 2300; i++) D.setzArt(LUCAS, 'bier', L.plusIso('2020-01-01', i), i % 5);
  const r = await L.alleZeilen((von, bis) => g.sb.from('zaehltage').select('*', { count: 'exact' }).order('user_id').order('datum').order('art').range(von, bis)); gleich('zaehltage: alle Zeilen', [r.data.length, new Set(r.data.map((z) => z.datum)).size], [2300, 2300]);
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8'); for (const t of ['zaehltage', 'gewohnheiten', 'ziele']) ok(t + ' wird seitenweise geladen', app.includes(`alleZeilen((von, bis) => sb.from('${t}')`)); }

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);

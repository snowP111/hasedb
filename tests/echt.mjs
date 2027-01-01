// Öffnet für die Tests eine leere Datenbank: echtes PostgreSQL (ECHT=<Ordner mit pg und embedded-postgres>, dazu wahlweise PGURL auf diesem Rechner) oder PGlite (PGLITE).
// Andere Rechner als localhost lehnt es ab, damit nie die echte Datenbank getroffen wird. In der Sandbox von Claude Code geht nur PGlite.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { rollenSicher } from './banden-grundlage.mjs';

/** { query, exec, zu, neu() = weitere Verbindung (nur echt) } oder null */
export async function oeffne() {
  if (!process.env.ECHT) {
    if (!process.env.PGLITE) return null;
    const { PGlite } = await import(process.env.PGLITE), { btree_gist } = await import(process.env.PGLITE.replace(/index\.js$/, 'contrib/btree_gist.js')), db = new PGlite({ extensions: { btree_gist } });
    return { query: (s, p) => db.query(s, p), exec: (s) => db.exec(s), zu: () => db.close(), neu: null, echt: false };
  }
  const holen = createRequire(path.join(path.resolve(process.env.ECHT), 'x.js')), pg = holen('pg');
  let url = process.env.PGURL, eigen = null, ordner = '';
  if (url) { const h = new URL(url).hostname; if (!['localhost', '127.0.0.1', '[::1]'].includes(h)) { console.log('FEHLER: PGURL muss auf localhost zeigen, nicht auf ' + h); process.exit(1); } } else {
    const { default: Echt } = await import(pathToFileURL(holen.resolve('embedded-postgres')).href), port = 20000 + Math.floor(Math.random() * 20000);
    ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'purrpose-pg-'));
    eigen = new Echt({ databaseDir: path.join(ordner, 'daten'), port, user: 'postgres', password: 'test', persistent: false, onLog: () => {}, onError: () => {} });
    try { await eigen.initialise(); await eigen.start(); } catch (e) { fs.rmSync(ordner, { recursive: true, force: true }); console.log('FEHLER: PostgreSQL startet nicht: ' + String((e && e.message) || e).slice(0, 400)); process.exit(1); }
    url = `postgres://postgres:test@localhost:${port}/postgres`;
  }
  const NAME = 'purrpose_test_' + Date.now().toString(36), offen = [];
  const verbinde = async (db) => { const u = new URL(url); if (db) u.pathname = '/' + db; const c = new pg.Client({ connectionString: u.href }); c.on('error', () => {}); await c.connect(); offen.push(c); return c; };
  const wurzel = await verbinde(''); await wurzel.query(`create database ${NAME}`);
  const neu = async () => { const c = await verbinde(NAME); return { query: (s, p) => c.query(s, p), exec: (s) => c.query(rollenSicher(s)) }; };
  return { ...(await neu()), neu, echt: true, zu: async () => {
    for (const c of offen.slice(1)) await c.end().catch(() => {});
    await wurzel.query(`drop database if exists ${NAME} with (force)`).catch(() => {}); await wurzel.end().catch(() => {});
    if (eigen) await eigen.stop().catch(() => {}); if (ordner) fs.rmSync(ordner, { recursive: true, force: true });
  } };
}

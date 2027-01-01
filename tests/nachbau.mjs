// Nachbau der Supabase-Schnittstelle für Tests: rauchtage und zaehltage mit Filtern, eindeutigem Schlüssel und Rechten, dazu gewohnheiten, ziele und Anmeldung. umbau = false: umbau-gewohnheiten.sql ist noch nicht gelaufen. Spricht nie mit der echten Datenbank.
export const LUCAS = '11111111-1111-4111-8111-111111111111', PATONG = '22222222-2222-4222-8222-222222222222';
const j = (status, inhalt, kopf = {}) => ({ status, kopf: { 'content-type': 'application/json', ...kopf }, text: inhalt === null ? '' : JSON.stringify(inhalt) });

export class Nachbau {
  constructor(tabellen = {}) { this.tage = new Map(); this.tabellen = tabellen; this.protokoll = []; this.gesperrt = new Set(); this.vorher = null; this.umbau = true; this.arten = new Map(); this.wahl = []; this.ziele = []; }
  setz(uid, tag, n) { const k = uid + '|' + tag; if (n === null) this.tage.delete(k); else this.tage.set(k, n); }
  wert(uid, tag) { const k = uid + '|' + tag; return this.tage.has(k) ? this.tage.get(k) : null; }
  /** Dasselbe für eine weitere Art (Tabelle zaehltage) */
  setzArt(uid, art, tag, n) { const k = `${uid}|${tag}|${art}`; if (n === null) this.arten.delete(k); else this.arten.set(k, n); }
  wertArt(uid, art, tag) { return this.arten.get(`${uid}|${tag}|${art}`) ?? null; }
  verfolge(uid, art, verfolgt = true, preis = null) { this.wahl = [...this.wahl.filter((z) => z.user_id !== uid || z.art !== art), { user_id: uid, art, verfolgt, preis }]; }
  sitzung(uid, sek = 3600) { return { access_token: 't-' + uid, refresh_token: 'r-' + uid, token_type: 'bearer', expires_in: sek, expires_at: Math.floor(Date.now() / 1000) + sek, user: { id: uid, aud: 'authenticated', email: uid === LUCAS ? 'lucas@example.org' : 'patong@example.org' } }; }
  /** Eine Anfrage beantworten. { status, kopf, text } */
  antwort(methode, adresse, kopf, text) {
    const u = new URL(adresse), wer = ((kopf.authorization || kopf.Authorization || '').match(/^Bearer t-(.+)$/) || [])[1] || null;
    if (u.pathname.startsWith('/auth/v1/')) {
      if (u.pathname.endsWith('/logout')) return j(204, null);
      const b = JSON.parse(text || '{}'), uid = b.refresh_token ? b.refresh_token.slice(2) : /patong/.test(b.email) ? PATONG : LUCAS;
      return this.gesperrt.has(uid) ? j(400, { code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }) : j(200, this.sitzung(uid));
    }
    const t = u.pathname.split('/').pop();
    if (['zaehltage', 'gewohnheiten', 'ziele'].includes(t) && !this.umbau) return j(404, { code: 'PGRST205', message: `Could not find the table 'public.${t}' in the schema cache` });
    if (t === 'gewohnheiten' || t === 'ziele') {
      const schluessel = t === 'ziele' ? ['user_id', 'art', 'ab'] : ['user_id', 'art'], feld = t === 'ziele' ? 'ziele' : 'wahl';
      if (methode === 'GET') return j(200, wer ? this[feld] : [], { 'content-range': `0-${Math.max(0, this[feld].length - 1)}/${wer ? this[feld].length : 0}` });
      const b = JSON.parse(text), gleich = (z) => schluessel.every((k) => z[k] === b[k]);
      this.protokoll.push({ methode, tabelle: t, wer, text });
      if (methode !== 'POST' || b.user_id !== wer) return j(403, { code: '42501', message: 'new row violates row-level security policy' });
      const alt = this[feld].find(gleich) || (t === 'ziele' ? { grenze: null } : { verfolgt: true, preis: null });
      this[feld] = [...this[feld].filter((z) => !gleich(z)), { ...alt, ...b }]; return j(201, []);
    }
    if (t !== 'rauchtage' && t !== 'zaehltage') {
      if (methode !== 'GET' && methode !== 'HEAD') return j(methode === 'POST' ? 201 : 200, []);
      // Wie Supabase: offset/limit und die Gesamtzahl, höchstens 1000 Zeilen je Antwort
      const alle = wer ? this.tabellen[t] || [] : [], von = +(u.searchParams.get('offset') || 0), teil = alle.slice(von, von + Math.min(1000, +(u.searchParams.get('limit') || 1000)));
      return j(200, teil, { 'content-range': `${von}-${von + Math.max(0, teil.length - 1)}/${alle.length}` });
    }
    const gras = t === 'rauchtage', lager = gras ? this.tage : this.arten, felder = gras ? ['user_id', 'datum'] : ['user_id', 'datum', 'art'], schl = (z) => felder.map((f) => z[f]).join('|');
    const filter = Object.fromEntries([...u.searchParams].filter(([, w]) => w.startsWith('eq.')).map(([k, w]) => [k, w.slice(3)]));
    const zeilen = [...lager].map(([k, anzahl]) => ({ ...Object.fromEntries(k.split('|').map((w, i) => [felder[i], w])), anzahl })).filter((z) => Object.entries(filter).every(([k, w]) => String(z[k]) === w));
    if (methode === 'GET') {
      const von = +(u.searchParams.get('offset') || 0), alle = wer ? zeilen.sort((a, b) => (schl(a) < schl(b) ? -1 : 1)) : [], teil = alle.slice(von, von + Math.min(1000, +(u.searchParams.get('limit') || 1000)));
      return j(200, teil, { 'content-range': `${von}-${von + Math.max(0, teil.length - 1)}/${alle.length}` });
    }
    this.protokoll.push({ methode, tabelle: t, filter, wer, text });
    const b = text ? JSON.parse(text) : null;
    if (methode === 'POST') {
      if (b.user_id !== wer) return j(403, { code: '42501', message: 'new row violates row-level security policy' });
      if (!(b.anzahl >= 0 && b.anzahl <= 200) || !/^\d{4}-\d\d-\d\d$/.test(b.datum) || (!gras && (!/^[a-z]{2,20}$/.test(b.art) || b.art === 'gras'))) return j(400, { code: '23514', message: 'Prüfregel verletzt' });
      if (lager.has(schl(b))) return j(409, { code: '23505', message: 'duplicate key value' });
      lager.set(schl(b), b.anzahl); return j(201, [{ datum: b.datum }]);
    }
    const eigene = zeilen.filter((z) => z.user_id === wer);
    for (const z of eigene) if (methode === 'DELETE') lager.delete(schl(z)); else lager.set(schl(z), b.anzahl);
    return j(200, eigene.map((z) => ({ datum: z.datum })));
  }
}

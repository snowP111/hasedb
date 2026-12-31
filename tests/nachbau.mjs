// Nachbau der Supabase-Schnittstelle für Tests: rauchtage mit Filtern, eindeutigem Schlüssel und Rechten, dazu Anmeldung. Spricht nie mit der echten Datenbank.
export const LUCAS = '11111111-1111-4111-8111-111111111111', PATONG = '22222222-2222-4222-8222-222222222222';
const j = (status, inhalt, kopf = {}) => ({ status, kopf: { 'content-type': 'application/json', ...kopf }, text: inhalt === null ? '' : JSON.stringify(inhalt) });

export class Nachbau {
  constructor(tabellen = {}) { this.tage = new Map(); this.tabellen = tabellen; this.protokoll = []; this.gesperrt = new Set(); this.vorher = null; }
  setz(uid, tag, n) { const k = uid + '|' + tag; if (n === null) this.tage.delete(k); else this.tage.set(k, n); }
  wert(uid, tag) { const k = uid + '|' + tag; return this.tage.has(k) ? this.tage.get(k) : null; }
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
    if (t !== 'rauchtage') {
      if (methode !== 'GET' && methode !== 'HEAD') return j(methode === 'POST' ? 201 : 200, []);
      // Wie Supabase: offset/limit und die Gesamtzahl, höchstens 1000 Zeilen je Antwort
      const alle = wer ? this.tabellen[t] || [] : [], von = +(u.searchParams.get('offset') || 0), teil = alle.slice(von, von + Math.min(1000, +(u.searchParams.get('limit') || 1000)));
      return j(200, teil, { 'content-range': `${von}-${von + Math.max(0, teil.length - 1)}/${alle.length}` });
    }
    const filter = Object.fromEntries([...u.searchParams].filter(([, w]) => w.startsWith('eq.')).map(([k, w]) => [k, w.slice(3)]));
    const zeilen = [...this.tage].map(([k, anzahl]) => { const [user_id, datum] = k.split('|'); return { user_id, datum, anzahl }; }).filter((z) => Object.entries(filter).every(([k, w]) => String(z[k]) === w));
    if (methode === 'GET') return j(200, wer ? zeilen.sort((a, b) => (a.user_id + a.datum < b.user_id + b.datum ? -1 : 1)) : [], { 'content-range': `0-${Math.max(0, zeilen.length - 1)}/${wer ? zeilen.length : 0}` });
    this.protokoll.push({ methode, filter, wer, text });
    const b = text ? JSON.parse(text) : null;
    if (methode === 'POST') {
      if (b.user_id !== wer) return j(403, { code: '42501', message: 'new row violates row-level security policy' });
      if (!(b.anzahl >= 0 && b.anzahl <= 200)) return j(400, { code: '23514', message: 'Prüfregel verletzt' });
      if (this.wert(wer, b.datum) !== null) return j(409, { code: '23505', message: 'duplicate key value' });
      this.setz(wer, b.datum, b.anzahl); return j(201, [{ datum: b.datum }]);
    }
    const eigene = zeilen.filter((z) => z.user_id === wer);
    for (const z of eigene) this.setz(wer, z.datum, methode === 'DELETE' ? null : b.anzahl);
    return j(200, eigene.map((z) => ({ datum: z.datum })));
  }
}

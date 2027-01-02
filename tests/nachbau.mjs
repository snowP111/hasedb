// Nachbau der Supabase-Schnittstelle für Tests: rauchtage und zaehltage mit Filtern, eindeutigem Schlüssel und Rechten, dazu gewohnheiten, ziele und Anmeldung. umbau = false: umbau-gewohnheiten.sql ist noch nicht gelaufen. alleArten = true: umbau-alle-arten.sql ist gelaufen, dann gibt es auch Challenges zum Starten und Mitmachen. Spricht nie mit der echten Datenbank.
export const LUCAS = '11111111-1111-4111-8111-111111111111', PATONG = '22222222-2222-4222-8222-222222222222';
const j = (status, inhalt, kopf = {}) => ({ status, kopf: { 'content-type': 'application/json', ...kopf }, text: inhalt === null ? '' : JSON.stringify(inhalt) });

/** Funktionen aus supabase/umbau-banden.sql mit ihren Angaben (laden.test.mjs vergleicht sie mit dem SQL) */
export const RUFE = { stand_laden: ['p_kennt', 'p_heute', 'p_arten'], preis_setzen: ['p_art', 'p_preis'], bande_gruenden: ['p_name', 'p_zeichen'], bande_ansehen: ['p_code'], bande_beitreten: ['p_code'], bande_verlassen: [], bande_entfernen: ['p_mitglied'],
  bande_leitung_abgeben: ['p_mitglied'], bande_aendern: ['p_name', 'p_zeichen'], bande_code_neu: [], bande_ziel_setzen: ['p_art', 'p_monat', 'p_tage'], anstupsen: ['p_an', 'p_spruch'], anstupser_laden: [], anstupser_gesehen: ['p_ids'] };

export class Nachbau {
  constructor(tabellen = {}) { this.tage = new Map(); this.tabellen = tabellen; this.protokoll = []; this.gesperrt = new Set(); this.vorher = null; this.umbau = true; this.alleArten = false; this.arten = new Map(); this.wahl = []; this.ziele = []; this.banden = null; }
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
    if (u.pathname.includes('/rpc/') && (RUFE[t])) return this.ruf(t, wer, JSON.parse(text || '{}'));
    if (t === 'gewohnheiten' || t === 'ziele') {
      const schluessel = t === 'ziele' ? ['user_id', 'art', 'ab'] : ['user_id', 'art'], feld = t === 'ziele' ? 'ziele' : 'wahl';
      if (methode === 'GET') return j(200, wer ? this[feld] : [], { 'content-range': `0-${Math.max(0, this[feld].length - 1)}/${wer ? this[feld].length : 0}` });
      const b = JSON.parse(text), gleich = (z) => schluessel.every((k) => z[k] === b[k]);
      this.protokoll.push({ methode, tabelle: t, wer, text });
      if (methode !== 'POST' || b.user_id !== wer) return j(403, { code: '42501', message: 'new row violates row-level security policy' });
      const alt = this[feld].find(gleich) || (t === 'ziele' ? { grenze: null } : { verfolgt: true, preis: null });
      this[feld] = [...this[feld].filter((z) => !gleich(z)), { ...alt, ...b }]; return j(201, []);
    }
    if (t === 'challenges' && methode === 'GET' && !this.alleArten && u.searchParams.get('select') === 'art') return j(400, { code: '42703', message: 'column challenges.art does not exist' });
    if (t === 'geraete' && methode === 'GET' && !this.stups && /anstupser/.test(u.searchParams.get('select') || '')) return j(400, { code: '42703', message: 'column geraete.anstupser does not exist' });
    if (this.alleArten && methode !== 'GET' && ['challenge_starten', 'challenge_teilnahme', 'challenges'].includes(t)) return this.challenge(t, methode, u, wer, text);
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
  /** Die Funktionen aus umbau-banden.sql. this.banden = null: Umbau fehlt, sonst Liste von { id, name, zeichen, leitung, mitglieder: [Konto], code }. Die Regeln selbst prüfen die SQL-Tests. */
  bandeVon(uid) { return (this.banden || []).find((b) => b.mitglieder.includes(uid)) || null; }
  ruf(t, wer, b) {
    const nein = (code, message, status = 400) => j(status, { code, message });
    if (/^anstups/.test(t) && !this.stups) return nein('PGRST202', `Could not find the function public.${t} in the schema cache`, 404);
    if (!this.banden || Object.keys(b).some((k) => !RUFE[t].includes(k))) return nein('PGRST202', `Could not find the function public.${t} in the schema cache`, 404);
    if (!wer) return nein('42501', 'permission denied for function ' + t, 401);
    this.protokoll.push({ methode: 'POST', tabelle: t, wer, text: JSON.stringify(b) });
    const B = this.bandeVon(wer), leitung = !!B && B.leitung === wer, neuerCode = () => Array.from({ length: 10 }, (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(i * 7 + (this.nr = (this.nr || 0) + 1)) % 32]).join('');
    // umbau-anstupsen.sql: this.stups = Liste von { id, von, an, spruch, tag, gesehen }, undefined = fehlt. Die Regeln prüft anstupsen-sql.test.mjs
    if (/^anstups/.test(t)) {
      const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()), dabei = (x) => !!B && B.mitglieder.includes(x);
      if (t === 'anstupser_laden') return j(200, { tag, heute: this.stups.filter((x) => x.von === wer && x.tag === tag).map((x) => x.an), neu: this.stups.filter((x) => x.an === wer && !x.gesehen && dabei(x.von)).map(({ id, von, spruch }) => ({ id, von, spruch })) });
      if (t === 'anstupser_gesehen') { for (const x of this.stups) if (x.an === wer && b.p_ids.includes(x.id)) x.gesehen = true; return j(204, null); }
      if (!(Number.isInteger(b.p_spruch) && b.p_spruch >= 1 && b.p_spruch <= 4)) return nein('22023', 'Diesen Spruch gibt es nicht.'); if (b.p_an === wer || !dabei(b.p_an)) return nein('P0002', 'Diese Person ist nicht in deiner Bande.');
      if (this.stups.some((x) => x.von === wer && x.an === b.p_an && x.tag === tag)) return j(200, { status: 'schon' });
      this.stups.push({ id: 's' + (this.nr = (this.nr || 0) + 1), von: wer, an: b.p_an, spruch: b.p_spruch, tag }); return j(200, { status: 'ok' });
    }
    if (t === 'stand_laden') return j(200, this.stand(wer, b.p_kennt || {}));
    if (t === 'preis_setzen') { const alt = this.wahl.find((z) => z.user_id === wer && z.art === b.p_art); this.verfolge(wer, b.p_art, alt ? alt.verfolgt : b.p_art === 'gras', b.p_preis); return j(204, null); }
    if (t === 'bande_gruenden') { if (B) return nein('22023', 'Du bist schon in einer Bande.'); const id = 'b' + (this.nr = (this.nr || 0) + 1); this.banden.push({ id, name: b.p_name.trim(), zeichen: b.p_zeichen, leitung: wer, mitglieder: [wer], code: neuerCode() }); return j(200, id); }
    if (t === 'bande_ansehen' || t === 'bande_beitreten') {
      const z = this.banden.find((x) => x.code === b.p_code.toUpperCase().replace(/[^A-Z0-9]/g, '')), n = (this.versuche ||= new Map()).get(wer) || 0;
      const status = n >= 10 ? 'zu_viele' : !z ? 'falsch' : z === B ? 'dabei' : B ? 'schon' : z.mitglieder.length >= 50 ? 'voll' : 'ok'; if (status === 'falsch') this.versuche.set(wer, n + 1);
      if (t === 'bande_ansehen') return j(200, { status, ...(z && status !== 'zu_viele' ? { name: z.name, zeichen: z.zeichen, mitglieder: z.mitglieder.length } : {}) });
      if (status === 'ok') z.mitglieder.push(wer); return j(200, { status });
    }
    if (!B) return nein('22023', 'Du bist in keiner Bande.');
    const raus = (x) => { B.mitglieder = B.mitglieder.filter((y) => y !== x); if (!B.mitglieder.length) this.banden = this.banden.filter((y) => y !== B); else if (B.leitung === x) B.leitung = B.mitglieder[0]; };
    if (t === 'bande_verlassen') { raus(wer); return j(204, null); }
    if (!leitung) return nein('42501', 'Das darf nur die Leitung.', 403);
    if (t === 'bande_entfernen') { raus(b.p_mitglied); B.code = neuerCode(); } else if (t === 'bande_leitung_abgeben') B.leitung = b.p_mitglied; else if (t === 'bande_aendern') { B.name = b.p_name.trim(); B.zeichen = b.p_zeichen; } else if (t === 'bande_ziel_setzen') { B.ziele = (B.ziele || []).filter((z) => z.art !== b.p_art || z.monat !== b.p_monat); if (b.p_tage !== null) B.ziele.push({ art: b.p_art, monat: b.p_monat, tage: b.p_tage }); } else if (t === 'bande_code_neu') { B.code = neuerCode(); return j(200, B.code); }
    return j(204, null);
  }
  /** Antwort von stand_laden. Von den anderen kommt hier alles statt 90 Tage: Der Übertrag wird in banden-laden-sql.test.mjs geprüft. this.vor = { Konto: { vor, praegt } } legt ihn fest. */
  stand(wer, kennt) {
    const B = this.bandeVon(wer), leute = B ? B.mitglieder : [wer], P = (uid) => (this.tabellen.profile || []).find((x) => x.user_id === uid), marke = (x) => String([...JSON.stringify(x)].reduce((a, z) => (a * 31 + z.charCodeAt(0)) >>> 0, 7)), personen = {};
    const teil = (x, k) => { const m = marke(x); return kennt[k] === m ? { marke: m } : { ...x, marke: m }; }, gleiche = (this.tabellen.profile || []).filter((x) => P(wer) && x.gruppe === P(wer).gruppe).map((x) => x.user_id);
    for (const uid of leute) {
      const p = P(uid) || { name: null, gruppe: null, snoop: null }, tage = {}, wahl = {}, ziele = {};
      for (const [k, n] of this.tage) { const [u, d] = k.split('|'); if (u === uid) (tage.gras ||= {})[d] = n; }
      for (const [k, n] of this.arten) { const [u, d, a] = k.split('|'); if (u === uid) (tage[a] ||= {})[d] = n; }
      for (const z of this.wahl) if (z.user_id === uid) wahl[z.art] = { verfolgt: z.verfolgt, preis: uid === wer ? z.preis : null };
      for (const z of this.ziele) if (z.user_id === uid) (ziele[z.art] ||= []).push({ ab: z.ab, ziel: z.ziel, grenze: z.grenze });
      const voll = (o) => (Object.keys(o).length ? o : null), ueber = (uid !== wer && this.vor && this.vor[uid]) || {};
      personen[uid] = teil({ name: p.name, gruppe: p.gruppe, snoop: p.snoop || null, tage: voll(tage), gewohnheiten: voll(wahl), ziele: voll(ziele), vor: ueber.vor || null, praegt: ueber.praegt || null }, uid);
    }
    const challenges = (this.tabellen.challenges || []).filter((c) => c.ersteller === wer || leute.includes(c.ersteller)).slice(0, 2);
    return { heute: '', personen, sorten: teil({ hases: this.tabellen.hases || [], reviews: (this.tabellen.reviews || []).filter((r) => r.user_id === wer || gleiche.includes(r.user_id)) }, 'sorten'), challenges: JSON.parse(JSON.stringify(challenges)), gruppe: gleiche.length ? gleiche : [wer],
      bande: B && { id: B.id, name: B.name, zeichen: B.zeichen, leitung: B.leitung, erstellt: '2027-01-01T00:00:00Z', code: B.code, mitglieder: [...B.mitglieder], ziele: [...(B.ziele || [])] } };
  }
  /** Wie umbau-alle-arten.sql: höchstens eine, die noch nicht ausgewertet ist. Ohne p_art (Browser mit v34) ist es Gras. */
  challenge(t, methode, u, wer, text) {
    const b = text ? JSON.parse(text) : {}, l = (this.tabellen.challenges ||= []), id = (u.searchParams.get(t === 'challenges' ? 'id' : 'challenge_id') || '').slice(3);
    this.protokoll.push({ methode, tabelle: t, wer, text });
    if (t === 'challenge_starten') {
      if (l.some((c) => { const d = new Date(c.beginn + 'T12:00'); d.setDate(d.getDate() + c.dauer); return d > new Date(); })) return j(409, { code: '23P01', message: 'Es gibt schon eine Challenge.' });
      const c = { id: 'c' + (this.nr = (this.nr || 0) + 1), ersteller: wer, beginn: b.p_beginn, dauer: b.p_dauer, art: b.p_art || 'gras', challenge_teilnahme: [{ user_id: wer }] }; l.unshift(c); return j(200, c.id);
    }
    if (t === 'challenge_teilnahme' && methode === 'POST') {
      const c = l.find((x) => x.id === b.challenge_id); if (!c) return j(409, { code: '23503', message: 'fehlt' });
      if (c.challenge_teilnahme.some((x) => x.user_id === wer)) return j(409, { code: '23505', message: 'duplicate key value' });
      c.challenge_teilnahme.push({ user_id: wer }); return j(201, null);
    }
    if (t === 'challenges') { this.tabellen.challenges = l.filter((x) => x.id !== id || x.ersteller !== wer); return j(200, [{ id }]); }
    const c = l.find((x) => x.id === id); if (c) c.challenge_teilnahme = c.challenge_teilnahme.filter((x) => x.user_id !== wer); return j(200, [{ user_id: wer }]);
  }
}

// Purrpose – Funktion „erinnerung“: verschickt die Erinnerung, die Mitteilungen zur Challenge und Anstupser als Web-Push.
// Ganze Datei im Supabase-Dashboard einfügen (Edge Functions, Name genau: erinnerung) und die JWT-Prüfung der
// Plattform ausschalten: Die Funktion prüft selbst.
//   Zeitplan: Kopfzeile x-zeitplan-geheimnis → alles Fällige, in Portionen: erst in der Datenbank belegt, dann gesendet.
//             Läuft mit und ohne umbau-banden.sql: Fehlt es, nimmt sie die Funktionen von vorher. Ohne umbau-anstupsen.sql gibt es keine Anstupser.
//   Probe:    Anmeldung der App + { adresse } → nur dieses eine eigene Gerät
// Secrets: VAPID_OEFFENTLICH, VAPID_PRIVAT, ZEITPLAN_GEHEIMNIS (alle aus werkzeug/schluessel.mjs)
// Ohne Paket, nur WebCrypto: Verschlüsselung RFC 8291, Ausweis RFC 8292.

declare const Deno: any;

// Man liest es auf dem Sperrbildschirm mit: Kein Text nennt, was jemand zählt. Titel und Text stehen gleich in sw.js
const TITEL = 'Boris', TEXT = 'Na, heute schon eingetragen?';   // Boris ist der Kater. Den Namen der App schreibt iOS selbst dazu
const KONTAKT = 'https://snowp111.github.io/hasedb/';   // „sub“ im Ausweis: wer sendet
type Bytes = Uint8Array<ArrayBuffer>;
type Geraet = { adresse: string; p256dh: string; auth: string };
type Inhalt = { titel: string; text: string; art?: string };   // art: Der Service Worker wählt danach tag und Ziel beim Antippen
type Faellig = Geraet & { id: string; rest_sekunden: number };
type ChallengeZeile = Faellig & { art: string; name: string | null; beginn: string; dauer: number; ab_heute: boolean };
type AnstupserZeile = Faellig & { name: string | null; name2: string | null; anzahl: number; spruch: number };
type Umgebung = (name: string) => string | undefined;

// ------------------------------------------------------------------ Hilfen
const utf8 = (s: string) => new TextEncoder().encode(s) as Bytes;
export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const ausB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) as Bytes;
function kette(...teile: Uint8Array[]): Bytes {
  const r = new Uint8Array(teile.reduce((n, t) => n + t.length, 0)); let i = 0;
  for (const t of teile) { r.set(t, i); i += t.length; }
  return r;
}

/** Vergleich in konstanter Zeit: beide Seiten gehasht, damit auch die Länge nichts verrät. */
export async function gleich(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s)))));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/** Nur diese Push-Dienste, sonst könnte jemand die Funktion auf beliebige Adressen loslassen. */
export function erlaubt(adresse: string): boolean {
  let u: URL; try { u = new URL(adresse); } catch { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
    (u.hostname.endsWith('.push.apple.com') || u.hostname === 'fcm.googleapis.com' || u.hostname.endsWith('.push.services.mozilla.com'));
}

// ------------------------------------------------------------------ RFC 8291: Inhalt für genau dieses Gerät verschlüsseln
async function hkdf(salz: Bytes, schluessel: Bytes, info: Bytes, laenge: number): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', schluessel, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salz, info }, k, laenge * 8));
}
/** fest: nur für den Test gegen das Beispiel im RFC, sonst entstehen Salz und Schlüsselpaar jedes Mal neu. */
export async function verschluesseln(text: string, p256dh: string, auth: string, fest?: { salz: Bytes; paar: CryptoKeyPair }): Promise<Bytes> {
  const kurve = { name: 'ECDH', namedCurve: 'P-256' };
  const salz = fest ? fest.salz : crypto.getRandomValues(new Uint8Array(16));
  const paar = fest ? fest.paar : await crypto.subtle.generateKey(kurve, true, ['deriveBits']) as CryptoKeyPair;
  const geraet = ausB64(p256dh), wir = new Uint8Array(await crypto.subtle.exportKey('raw', paar.publicKey));
  const geraetKey = await crypto.subtle.importKey('raw', geraet, kurve, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: geraetKey }, paar.privateKey, 256));
  const ikm = await hkdf(ausB64(auth), ecdh, kette(utf8('WebPush: info\0'), geraet, wir), 32);
  const cek = await hkdf(salz, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salz, ikm, utf8('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const inhalt = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, kette(utf8(text), new Uint8Array([2]))));
  return kette(salz, new Uint8Array([0, 0, 16, 0, wir.length]), wir, inhalt);   // Satzgröße 4096, dann unser öffentlicher Schlüssel
}

// ------------------------------------------------------------------ RFC 8292: Ausweis gegenüber dem Push-Dienst
export async function ausweis(adresse: string, oeffentlich: string, privat: string, jetzt = Date.now()): Promise<string> {
  const p = ausB64(oeffentlich);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)), d: privat };
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const teil = (o: unknown) => b64(utf8(JSON.stringify(o)));
  const kopf = teil({ typ: 'JWT', alg: 'ES256' }) + '.' + teil({ aud: new URL(adresse).origin, exp: Math.floor(jetzt / 1000) + 12 * 3600, sub: KONTAKT });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf8(kopf)));
  return `vapid t=${kopf}.${b64(sig)}, k=${oeffentlich}`;
}

/** Der Ausweis gilt je Push-Dienst 12 Stunden. Innerhalb eines Laufs genügt einer, das Signieren ist der teuerste Teil */
const ausweise = new Map<string, { bis: number; a: Promise<string> }>();
function ausweisFuer(adresse: string, env: Umgebung): Promise<string> {
  const k = new URL(adresse).origin + env('VAPID_OEFFENTLICH'), da = ausweise.get(k); if (da && da.bis > Date.now()) return da.a;
  const a = ausweis(adresse, env('VAPID_OEFFENTLICH')!, env('VAPID_PRIVAT')!); ausweise.set(k, { bis: Date.now() + 3600000, a }); a.catch(() => ausweise.delete(k)); return a;
}

/** Sendet an ein Gerät. ttl = so viele Sekunden darf der Push-Dienst es noch versuchen (Gerät aus oder ohne Netz). */
async function senden(g: Geraet, inhalt: Inhalt, ttl: number, env: Umgebung): Promise<number> {
  if (!erlaubt(g.adresse)) return 0;
  const r = await fetch(g.adresse, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { Authorization: await ausweisFuer(g.adresse, env), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' },
    body: await verschluesseln(JSON.stringify(inhalt), g.p256dh, g.auth),
  });
  const grund = (await r.text().catch(() => '')).slice(0, 200);
  if (!r.ok) console.error('Push abgelehnt', new URL(g.adresse).hostname, r.status, grund);   // ohne Adresse: sie ist geheim
  return r.status;
}

// ------------------------------------------------------------------ Anfragen
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST' };
const antwort = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Schlüssel des Servers: neue Form (SUPABASE_SECRET_KEYS) oder die alte service_role. */
function serverKopf(env: Umgebung): Record<string, string> {
  let neu: string | undefined; try { neu = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default; } catch { /* alte Form */ }
  if (neu) return { apikey: neu };
  const alt = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  return { apikey: alt, Authorization: 'Bearer ' + alt };
}

/** So viel schafft ein Lauf: Der Zeitplan wartet 30 s auf die Antwort, und Supabase begrenzt die Rechenzeit je Aufruf. Was übrig bleibt, nimmt der nächste Lauf (jede Minute). */
export const PORTION = 100, HOECHSTENS = 400, BEGINNT_BIS = 12000;
type Zahlen = { faellig: number; gesendet: number; entfernt: number; fehler: number };
class Fehlt extends Error {}   // Die Datenbank kennt die Funktion nicht: umbau-banden.sql ist noch nicht gelaufen

/** Ruft eine Datenbankfunktion auf, die fällige Zeilen belegt. */
async function belegen<Z>(funktion: string, angaben: unknown, env: Umgebung, kopf: Record<string, string>): Promise<Z[]> {
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + funktion, { method: 'POST', headers: kopf, body: JSON.stringify(angaben), signal: AbortSignal.timeout(20000) });
  if (r.ok) return await r.json();
  const text = (await r.text()).slice(0, 300);
  throw r.status === 404 && /PGRST202/.test(text) ? new Fehlt(text) : new Error(r.status + ' ' + text);
}

/** Sendet an jede Zeile, erst nach dem Belegen. Ein Gerät, das es nicht mehr gibt, fällt weg. */
async function sendeAlle<Z extends Faellig>(zeilen: Z[], inhalt: (z: Z) => Inhalt, los: number, z: Zahlen, env: Umgebung, kopf: Record<string, string>) {
  z.faellig += zeilen.length;
  await Promise.all(zeilen.map(async (g) => {
    try {
      const ttl = g.rest_sekunden - Math.ceil((Date.now() - los) / 1000);
      if (ttl <= 0) return;                                  // Zeit vorbei: nichts nachholen
      const s = await senden(g, inhalt(g), ttl, env);
      if (s === 404 || s === 410) {
        const weg = await fetch(env('SUPABASE_URL') + '/rest/v1/geraete?id=eq.' + g.id, { method: 'DELETE', headers: kopf });
        if (weg.ok) z.entfernt++; else z.fehler++;
      } else if (s >= 200 && s < 300) z.gesendet++; else z.fehler++;
    } catch (e) { z.fehler++; console.error('Senden fehlgeschlagen', String(e).slice(0, 200)); }
  }));
}

/**
 * Belegt und sendet in Portionen: Bricht ein Lauf ab, fehlt höchstens die letzte. Eine neue Portion beginnt nur, solange Zeit ist, sonst wäre sie belegt und nie gesendet.
 * weiter(letzte Portion) liefert die Angaben für die nächste oder null = fertig. alt = Funktion von vor umbau-banden.sql, sie belegt alles auf einmal. Leer = vorher gab es nichts.
 * Wirft nur, wenn schon das erste Belegen scheitert.
 */
async function inPortionen<Z extends Faellig>(funktion: string, alt: string, weiter: (p: Z[] | null) => unknown, inhalt: (z: Z) => Inhalt, env: Umgebung): Promise<Zahlen> {
  const kopf = { ...serverKopf(env), 'Content-Type': 'application/json' }, z = { faellig: 0, gesendet: 0, entfernt: 0, fehler: 0 }, start = Date.now();
  for (let angaben = weiter(null), erste = true; angaben && (erste || (z.faellig < HOECHSTENS && Date.now() - start < BEGINNT_BIS)); erste = false) {
    const los = Date.now(); let zeilen: Z[], war = funktion;
    try { zeilen = await belegen<Z>(funktion, angaben, env, kopf); } catch (e) {
      if (erste && e instanceof Fehlt && !alt) return z;
      if (erste && e instanceof Fehlt) { zeilen = await belegen<Z>(alt, {}, env, kopf); war = alt; } else if (erste) throw e; else { z.fehler++; console.error('Belegen fehlgeschlagen', String(e).slice(0, 300)); break; }
    }
    await sendeAlle(zeilen, inhalt, los, z, env, kopf);
    angaben = war === alt ? null : weiter(zeilen);
  }
  return z;
}
/** Nächste Geräte: hinter der höchsten id der vorigen Portion. Weniger als eine volle Portion heißt: durch */
const naechsteGeraete = (p: Faellig[] | null) => (!p ? { p_menge: PORTION } : p.length < PORTION ? null : { p_menge: PORTION, p_nach: p.map((g) => g.id).sort().at(-1) });
/** Je Portion bis zu 50 Personen mit allen ihren Geräten */
const naechsteAnstupser = (p: unknown[] | null) => (!p || p.length ? { p_menge: 50 } : null);
const naechsteChallenges = (p: unknown[] | null) => (!p || p.length ? { p_menge: 3 } : null);

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** Ein Name als Titel: eine Zeile, höchstens 40 Zeichen. Leer, wenn nichts Lesbares übrig bleibt. Steuerzeichen für die Schreibrichtung fallen weg, sie könnten den Titel verdrehen */
function sauber(roh: string | null): string {
  const name = [...(roh || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, 40).join('').trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : '';
}
/** Die vier Sprüche, Nummer 1 bis 4. Die App schickt nur die Nummer, der Text entsteht hier. Dieselben stehen auf den Knöpfen (bande.js, ein Test vergleicht) */
export const SPRUECHE = ['Du schaffst das!', 'Stark, weiter so!', 'Denk an dich!', 'Ich glaub an dich!'];
/** Einer: Name und Spruch. Mehrere zusammen: „Mira und Jonas“ oder „Mira und 2 weitere“ feuern dich an. Nie eine Art, nie fremder Text außer dem Namen */
export function anstupserInhalt(z: Pick<AnstupserZeile, 'name' | 'name2' | 'anzahl' | 'spruch'>): Inhalt {
  const name = sauber(z.name) || 'Jemand aus deiner Bande', art = 'anstupser';
  if (!(z.anzahl > 1)) return { titel: name, text: SPRUECHE[z.spruch - 1] || SPRUECHE[0], art };
  const zweiter = z.anzahl === 2 ? sauber(z.name2) : '';
  return { titel: `${name} und ${zweiter || (z.anzahl === 2 ? 'noch jemand' : `${z.anzahl - 1} weitere`)}`, text: 'feuern dich an', art };
}
/** Titel und Text zur Challenge, nur aus der Datenbank. Die Art steht erst in der App auf der Einladung. Der Name kommt von einer Person: eine Zeile, höchstens 40 Zeichen. */
export function challengeInhalt(z: Pick<ChallengeZeile, 'art' | 'name' | 'beginn' | 'dauer' | 'ab_heute'>): Inhalt {
  if (z.art === 'ende') return { titel: TITEL, text: 'Die Challenge ist vorbei! Schau in Purrpose, wer gewonnen hat.', art: 'challenge-ende' };
  const name = sauber(z.name);
  if (!name) return { titel: TITEL, text: 'Es gibt eine neue Challenge. Schau in Purrpose, ob du mitmachen willst.', art: 'challenge-neu' };
  const [, monat, tag] = z.beginn.split('-').map(Number);
  const ab = z.ab_heute ? 'heute' : `${tag}. ${MONATE[monat - 1]}`;
  return { titel: name, text: `Neue Challenge: ${z.dauer} ${z.dauer === 1 ? 'Tag' : 'Tage'} ab ${ab}. Machst du mit?`, art: 'challenge-neu' };
}

/** Erinnerung, Challenge und Anstupser laufen nebeneinander: Scheitert ein Teil (oder fehlt sein Umbau), geht der andere trotzdem raus. */
async function zeitplan(env: Umgebung): Promise<Response> {
  const [e, c, a] = await Promise.allSettled([
    inPortionen<Faellig>('geraete_portion', 'geraete_belegen', naechsteGeraete, () => ({ titel: TITEL, text: TEXT }), env),
    inPortionen<ChallengeZeile>('challenge_portion', 'challenge_belegen', naechsteChallenges, challengeInhalt, env),
    inPortionen<AnstupserZeile>('anstupser_portion', '', naechsteAnstupser, anstupserInhalt, env),
  ]);
  if (e.status === 'rejected') console.error('Erinnerung: Belegen fehlgeschlagen', String(e.reason));
  if (c.status === 'rejected') console.error('Challenge: Belegen fehlgeschlagen (umbau-challenge-mitteilungen.sql ausgeführt?)', String(c.reason));
  if (a.status === 'rejected') console.error('Anstupser: Belegen fehlgeschlagen', String(a.reason));
  const challenge = c.status === 'fulfilled' ? c.value : { fehler: 'datenbank' }, anstupser = a.status === 'fulfilled' ? a.value : { fehler: 'datenbank' };
  return e.status === 'fulfilled' ? antwort(200, { ...e.value, challenge, anstupser }) : antwort(502, { fehler: 'datenbank', challenge, anstupser });
}

/** Probe: Die Datenbank wird mit der Anmeldung der Person gefragt, die Regeln (RLS) zeigen nur eigene Geräte. */
async function probe(req: Request, env: Umgebung): Promise<Response> {
  const person = req.headers.get('authorization') || '', apikey = req.headers.get('apikey') || '';
  if (!/^Bearer [^.\s]+\.[^.\s]+\.[^.\s]+$/.test(person) || !apikey) return antwort(401, { fehler: 'anmeldung' });
  const adresse = (await req.json().catch(() => null))?.adresse;
  if (typeof adresse !== 'string' || !erlaubt(adresse)) return antwort(400, { fehler: 'adresse' });
  const url = `${env('SUPABASE_URL')}/rest/v1/geraete?adresse=eq.${encodeURIComponent(adresse)}`, kopf = { apikey, Authorization: person };
  const r = await fetch(url + '&select=adresse,p256dh,auth', { headers: kopf });
  if (r.status === 401 || r.status === 403) return antwort(401, { fehler: 'anmeldung' });
  if (!r.ok) return antwort(502, { fehler: 'datenbank' });
  const [g]: Geraet[] = await r.json();
  if (!g) return antwort(404, { fehler: 'geraet' });
  let s = 0; try { s = await senden(g, { titel: TITEL, text: 'Probe: ' + TEXT }, 60, env); } catch (e) { console.error('Probe fehlgeschlagen', String(e).slice(0, 200)); }
  if (s === 404 || s === 410) { await fetch(url, { method: 'DELETE', headers: kopf }); return antwort(404, { fehler: 'geraet' }); }
  return s >= 200 && s < 300 ? antwort(200, { gesendet: 1 }) : antwort(502, { fehler: 'push', status: s });
}

export async function bearbeiten(req: Request, env: Umgebung): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return antwort(405, { fehler: 'methode' });
  const geheimnis = env('ZEITPLAN_GEHEIMNIS');
  if (!geheimnis || !env('VAPID_OEFFENTLICH') || !env('VAPID_PRIVAT')) return antwort(503, { fehler: 'secrets' });
  const gezeigt = req.headers.get('x-zeitplan-geheimnis');
  if (gezeigt !== null) return await gleich(gezeigt, geheimnis) ? zeitplan(env) : antwort(401, { fehler: 'geheimnis' });
  return probe(req, env);
}

if (typeof Deno !== 'undefined') Deno.serve((req: Request) => bearbeiten(req, (n) => Deno.env.get(n)));

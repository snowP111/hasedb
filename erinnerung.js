// Purrpose – Mitteilungen auf diesem Gerät: Push-Abo im Browser und Zeile in der Tabelle „geraete“ gemeinsam verwalten.
// Drei Schalter teilen sich beides: „an“ (Erinnerung), „challenges“ und „anstupser“. Das Gerät bleibt angemeldet, solange einer an ist.
// Rechnet und spricht nur mit dem, was hineingereicht wird (Tests: tests/erinnerung.test.mjs). Oberfläche in app.js.
/** Gefragt wird fest um 14:30 und 21:00 (supabase/umbau-boris.sql). Die zwei alten Uhrzeiten wirken nicht mehr, die Datenbank verlangt sie aber beim Anmelden. */
export const VORGABE = { woche: '18:00', ende: '14:00' };
const MERK = 'hasedb.erinnerung', ZULETZT = 'hasedb.erinnerung.zuletzt';
export const SATZ = {
  schluessel: 'Mitteilungen sind noch nicht eingerichtet.',
  challenges: 'Für Challenges fehlt noch supabase/umbau-challenge-mitteilungen.sql.',
  umbau: 'Datenbank noch nicht umgebaut – bitte supabase/umbau-erinnerung.sql ausführen.',
  homescreen: 'Tippe in Safari auf „Teilen“, dann auf „Zum Home-Bildschirm“ und öffne Purrpose von dort.',
  browser: 'Dieser Browser kann keine Mitteilungen empfangen.',
  gesperrtHandy: 'Mitteilungen sind gesperrt: Erlaube sie in den iPhone-Einstellungen unter „Mitteilungen“ → „Purrpose“ (ältere Symbole heißen „HaseBau“).',
  gesperrt: 'Mitteilungen sind gesperrt: Erlaube sie in den Einstellungen des Browsers für diese Seite.',
  neu: 'Die Mitteilungen ließen sich nicht erneuern. Bitte schalte sie neu ein.',
  netz: 'Keine Verbindung.',
};
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const frist = (p, ms) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('Zeit abgelaufen')), ms))]);

/** @param u { sb, schluessel, fenster, wechsel } – fenster = window (im Test nachgebaut), wechsel() = Zustand hat sich geändert */
export function erinnerung({ sb, schluessel, fenster: w, wechsel }) {
  const n = w.navigator;
  let lager; try { lager = w.localStorage; } catch (e) { /* gesperrt */ }
  lager = lager || { getItem: () => null, setItem() {}, removeItem() {} };   // sonst startet die ganze App nicht
  const handy = /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1);
  const kann = 'serviceWorker' in n && 'PushManager' in w && 'Notification' in w;
  const AUS = { an: false, challenges: false, anstupser: false }, irgendeiner = (s) => s.an || s.challenges || s.anstupser;
  // mitChallenges: Die Datenbank kennt die Schalter. Sonst gilt die alte Form, die Erinnerung läuft dann wie bisher
  // mitAnstupser: Die Datenbank hat umbau-anstupsen.sql. Sonst fehlt der Schalter in der Oberfläche ganz
  const e = { ...AUS, mitChallenges: false, mitAnstupser: false, bereit: false, satz: '', ...VORGABE };

  const lies = (k) => { try { return JSON.parse(lager.getItem(k) || 'null'); } catch (x) { return null; } };
  const merke = (k, v) => { if (weg && v != null && k === MERK) return; try { if (v == null) lager.removeItem(k); else lager.setItem(k, JSON.stringify(v)); } catch (x) { /* privates Fenster */ } };
  const erlaubnis = () => w.Notification.permission;
  const zeige = (o) => { Object.assign(e, o); wechsel(e); };
  // Eins nach dem anderen, sonst kommen sich Prüfen beim Start und ein Tipp auf den Schalter in die Quere
  let kette = Promise.resolve();
  const nacheinander = (f) => { const p = kette.then(f); kette = p.catch(() => {}); return p; };

  let weg = false;                                                             // Abmelden läuft: nichts mehr neu anlegen
  const anmeldung = () => frist(n.serviceWorker.ready, 8000);
  const abo = async () => (await anmeldung()).pushManager.getSubscription();
  /** Zum Beenden: Ohne Service Worker gibt es kein Abo, dann nicht auf ready warten. */
  const aboDa = async () => { const r = await n.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };
  /** Abo im Browser beenden. Geht auch ohne Netz, danach zeigt das Gerät nichts mehr an. */
  async function aboBeenden() { try { const a = await aboDa(); return !a || await a.unsubscribe(); } catch (x) { return false; } }
  const passtSchluessel = (a) => { const k = a.options && a.options.applicationServerKey; return !k || b64(k) === schluessel; };
  const dbSatz = (f) => (/geraete|geraet_anmelden|geraet_eintragen|does not exist|schema cache/i.test(f.message) ? SATZ.umbau : !n.onLine || /fetch|network|load failed|timeout|abgelaufen/i.test(f.message) ? SATZ.netz : 'Mitteilungen: ' + f.message);
  const db = async (frage) => { let r; try { r = await frist(frage, 10000); } catch (x) { r = { error: x }; } return r; };
  const lesen = (spalten, adresse) => db(sb.from('geraete').select(spalten).eq('adresse', adresse).maybeSingle());
  /** Kennt die Datenbank eine Spalte noch nicht, mit weniger noch einmal fragen */
  async function zeile(adresse) {
    const alt = (z) => !!z.error && (z.error.code === '42703' || /column .*does not exist/i.test(z.error.message)), grund = 'adresse,zeit_woche,zeit_ende';
    let z = await lesen(grund + ',erinnerung,challenges,anstupser', adresse); if (!alt(z)) { if (!z.error) e.mitChallenges = e.mitAnstupser = true; return z; }
    z = await lesen(grund + ',erinnerung,challenges', adresse); if (!alt(z)) { if (!z.error) { e.mitChallenges = true; e.mitAnstupser = false; } return z; }
    e.mitChallenges = e.mitAnstupser = false; return lesen(grund, adresse);
  }

  /** Neues oder vorhandenes Abo holen und mit allen Schaltern in der Datenbank eintragen. frisch = altes Abo vorher beenden. */
  async function eintragen(ich, zeiten, schalter, alt, frisch) {
    const pm = (await anmeldung()).pushManager; let a = await pm.getSubscription();
    if (a && (frisch || !passtSchluessel(a))) { await a.unsubscribe(); a = null; }
    if (!a) { if (weg) return; a = await pm.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(schluessel) }); }
    if (weg) { await a.unsubscribe(); return; }
    const s = a.toJSON(), glatt = (t) => t.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const { error } = await db(sb.rpc(e.mitAnstupser ? 'geraet_schalter' : e.mitChallenges ? 'geraet_eintragen' : 'geraet_anmelden', { p_adresse: s.endpoint, p_p256dh: glatt(s.keys.p256dh), p_auth: glatt(s.keys.auth), p_zeit_woche: zeiten.woche, p_zeit_ende: zeiten.ende, p_alt: alt || null, p_zuletzt: lies(ZULETZT), ...(e.mitChallenges ? { p_erinnerung: schalter.an, p_challenges: schalter.challenges } : {}), ...(e.mitAnstupser ? { p_anstupser: !!schalter.anstupser } : {}) }));
    if (error) throw error;
    merke(MERK, { user: ich, adresse: s.endpoint, woche: zeiten.woche, ende: zeiten.ende, an: schalter.an, challenges: schalter.challenges, ...(e.mitAnstupser ? { anstupser: !!schalter.anstupser } : {}) });
  }
  /** Abo beenden, Zeile löschen, vergessen. Der Tag der letzten Erinnerung bleibt gemerkt: höchstens eine je Gerät und Tag. */
  async function beenden(ms) {
    const m = lies(MERK), a = await aboDa().catch(() => null), adresse = (m && m.adresse) || (a && a.endpoint);
    const weg = await aboBeenden();
    if (adresse) {
      try { const { data } = await frist(sb.from('geraete').delete().eq('adresse', adresse).select('zuletzt_erinnert'), ms); if (data && data[0] && data[0].zuletzt_erinnert) merke(ZULETZT, data[0].zuletzt_erinnert); }
      catch (x) { /* ohne Netz: das Abo ist beendet, der Versand räumt die Zeile beim nächsten Mal auf */ }
    }
    merke(MERK, null);
    return weg;
  }

  /** Beim Start und beim Zurückkommen: Passt das Abo noch? Sonst leise erneuern. Fragt nie nach der Erlaubnis. */
  const pruefe = (ich) => nacheinander(async () => {
    if (!schluessel) return zeige({ ...AUS, bereit: false, satz: SATZ.schluessel });
    if (!kann) return zeige({ ...AUS, bereit: false, satz: handy && !n.standalone ? SATZ.homescreen : SATZ.browser });
    let m = lies(MERK);
    if (m && m.user !== ich) { await aboBeenden(); merke(MERK, null); m = null; }      // gehört noch der Person davor
    if (erlaubnis() !== 'granted') {
      if (m) { await beenden(4000); m = null; }
      const zu = erlaubnis() === 'denied';
      if (zu) return zeige({ ...AUS, bereit: false, satz: handy ? SATZ.gesperrtHandy : SATZ.gesperrt });
    }
    try {
      const a = await abo(), z = await zeile((m && m.adresse) || (a && a.endpoint) || '-');   // auch ohne Abo fragen: Gibt es die Tabelle schon?
      if (z.error) {
        const satz = dbSatz(z.error), netz = satz === SATZ.netz;
        // Ohne Netz gilt, was auf dem Gerät steht: an nur mit bestehendem Abo
        const da = !!(m && a && a.endpoint === m.adresse);
        return zeige({ an: da && m.an !== false, challenges: da && !!m.challenges, anstupser: da && !!m.anstupser, bereit: false, satz: netz && !m ? '' : satz, ...(m ? { woche: m.woche, ende: m.ende } : {}) });
      }
      const zeiten = z.data ? { woche: z.data.zeit_woche.slice(0, 5), ende: z.data.zeit_ende.slice(0, 5) } : m ? { woche: m.woche, ende: m.ende } : { woche: e.woche, ende: e.ende };
      // Vor v27 gemerkt oder ohne Umbau: Dann ging es nur um die Erinnerung
      const schalter = z.data && e.mitChallenges ? { an: z.data.erinnerung, challenges: z.data.challenges } : { an: !m || m.an !== false || !e.mitChallenges, challenges: !!(m && m.challenges && e.mitChallenges) };
      // Anstupser: Wo schon Mitteilungen an sind, ist der neue Schalter nach dem Update an (leer = noch nicht entschieden), sonst aus
      const offen = e.mitAnstupser && (z.data ? z.data.anstupser == null : !!m && m.anstupser === undefined);
      schalter.anstupser = e.mitAnstupser && (offen ? irgendeiner(schalter) : !!(z.data || m || {}).anstupser);
      if (!m && !z.data) { if (a) await a.unsubscribe(); return zeige({ ...AUS, bereit: true, satz: '' }); }   // Abo ohne eigene Zeile
      const passt = a && z.data && a.endpoint === z.data.adresse && passtSchluessel(a);
      if (passt && !offen) merke(MERK, { user: ich, adresse: a.endpoint, ...zeiten, an: schalter.an, challenges: schalter.challenges, ...(e.mitAnstupser ? { anstupser: schalter.anstupser } : {}) });
      else if (passt) { try { await eintragen(ich, zeiten, schalter, a.endpoint); } catch (x) { schalter.anstupser = false; } }   // nur der neue Schalter fehlt: beim nächsten Start noch einmal
      else await eintragen(ich, zeiten, schalter, m && m.adresse, !z.data);        // Zeile weg heißt: der Push-Dienst kennt das alte Abo nicht mehr
      zeige({ ...schalter, bereit: true, satz: '', ...zeiten });
    } catch (x) { zeige({ ...AUS, bereit: true, satz: SATZ.neu }); }
  });

  /** art: 'an' (Erinnerung), 'challenges' oder 'anstupser'. Nur nach einem Tipp: Die Frage nach der Erlaubnis muss sofort kommen, sonst lehnt iOS sie ab. */
  function schalten(ich, art, wert) {
    const frage = !wert || erlaubnis() === 'granted' ? Promise.resolve('granted') : w.Notification.requestPermission();
    return nacheinander(async () => {
      const ja = await frage;
      if (ja !== 'granted') return zeige({ ...AUS, bereit: ja !== 'denied', satz: ja === 'denied' ? (handy ? SATZ.gesperrtHandy : SATZ.gesperrt) : '' });
      const schalter = { an: e.an, challenges: e.challenges, anstupser: e.anstupser, [art]: wert };
      if (!irgendeiner(schalter)) {
        const weg = await beenden(6000);
        return zeige({ ...AUS, [art]: !weg, bereit: true, satz: weg ? '' : 'Ausschalten hat nicht geklappt. Bitte noch einmal versuchen.' });
      }
      const m = lies(MERK), vorher = { an: e.an, challenges: e.challenges, anstupser: e.anstupser };
      try { await eintragen(ich, { woche: e.woche, ende: e.ende }, schalter, m && m.adresse); zeige({ ...schalter, bereit: true, satz: '' }); }
      catch (x) {
        if (!m) { await aboBeenden(); merke(MERK, null); }      // war ganz aus: kein halbes Abo stehen lassen
        zeige({ ...(m ? vorher : AUS), bereit: true, satz: dbSatz(x) });
      }
    });
  }

  /** Gibt zurück, was gemeldet werden soll. */
  const probe = (ich) => nacheinander(async () => {
    const m = lies(MERK); if (!m) return SATZ.neu;
    let r; try { r = await frist(sb.functions.invoke('erinnerung', { body: { adresse: m.adresse } }), 20000); } catch (x) { r = { error: x }; }
    if (!r.error) return 'Probe ist unterwegs';
    const status = r.error.context && r.error.context.status, was = status ? await r.error.context.json().catch(() => ({})) : {};
    if (was.fehler === 'geraet') { pruefe(ich); return 'Das Gerät wird neu angemeldet. Bitte gleich noch einmal versuchen.'; }
    if (was.fehler === 'secrets') return 'In der Funktion „erinnerung“ fehlen noch die Secrets.';
    if (was.fehler === 'push') return `Der Push-Dienst hat abgelehnt (${was.status || 'keine Antwort'}).`;
    if (!n.onLine) return SATZ.netz;
    return status ? `Probe nicht verschickt (${status}).` : 'Die Funktion „erinnerung“ antwortet nicht.';
  });

  /** Vor dem Abmelden: Abo immer beenden, auch wenn der Server nicht antwortet. Stellt sich nicht hinter einer laufenden Prüfung an, die legt ab jetzt nichts mehr an. */
  const abmelden = (ms = 1000) => { weg = true; return kann ? beenden(ms) : Promise.resolve(true); };
  /** Start ohne Anmeldung (abgelaufen oder Beenden damals gescheitert): Hier soll nichts mehr ankommen. */
  const ohneKonto = () => nacheinander(async () => { if (kann && await aboBeenden()) merke(MERK, null); });

  return { stand: e, pruefe, schalten, probe, abmelden, ohneKonto };
}

// Purrpose – erzeugt die Schlüssel für die Erinnerung.  Aufruf im eigenen Terminal: node werkzeug/schluessel.mjs
// Zeigt alles nur an und speichert nichts. Nur einmal nötig: Mit neuen Schlüsseln müssen alle Geräte neu angemeldet werden.
import { webcrypto as c } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export async function erzeuge() {
  const paar = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    oeffentlich: Buffer.from(await c.subtle.exportKey('raw', paar.publicKey)).toString('base64url'),
    privat: (await c.subtle.exportKey('jwk', paar.privateKey)).d,
    geheimnis: Buffer.from(c.getRandomValues(new Uint8Array(32))).toString('base64url'),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.stdout.isTTY) { console.error('Bitte direkt im Terminal starten, damit die privaten Schlüssel in keiner Datei landen.'); process.exit(1); }
  const s = await erzeuge();
  console.log(`
ÖFFENTLICH (darf jeder sehen, kommt in config.js bei pushSchluessel und in die Secrets)
VAPID_OEFFENTLICH
${s.oeffentlich}

PRIVAT (nur in die Secrets der Funktion, niemandem schicken, auch nicht Claude)
VAPID_PRIVAT
${s.privat}

ZEITPLAN_GEHEIMNIS (in die Secrets und in den Platzhalter im SQL Editor)
${s.geheimnis}

Lass das Fenster offen, bis alles eingetragen ist: Gespeichert wird nichts.
`);
}

# HaseBau

Web-App für Sorten, Reviews, Smoke-Counter und Karte. Hieß vorher „Hasenbau“ (v21) und „Hasezähler“, Repo und Adresse heißen weiter `hasedb`.

## Stand
- v31 (2026-12-31): Warten verschwindet oder ist zu sehen. Kein SQL, keine neue Bibliothek. Regeln in `DESIGN.md` („Warten“).
  - Start: Der gemerkte Stand steht sofort da (`Z.laedt`), auch vor der Anmeldung (`hatStand`). Von selbst Geladenes geht über `nachladen()` und `leise()`, nie direkt über `zeichne()`: Es wartet auf Finger, Tippen, Blatt und Wisch und hält Lage und Fokus. `Z.laedt` sperrt Challenge-Ergebnis, Feiern und „Tage offen“.
  - `speichern.js`: Review, Sorte ändern, Name und Snoop liegen als Schicht über dem Serverstand (`Z.roh`, `belege()`), bis ein später begonnenes Laden sie enthält. Der Text bleibt so lange Entwurf (`review.…`, `sorte.<id>`, `name`).
  - `warten.js`: `warteAuf(knopf, text, f)` für jeden Knopf, der auf den Server wartet, `snoopWartet` für alles andere. Ist der Text länger als der Knopf, reserviert `data-wartet` den Platz.
  - `sw.js`: Nur die Startseite fragt zuerst das Netz (1 s), alles andere kommt gleich aus dem Speicher. **Wer etwas in `vendor/` oder `schriften/` tauscht, muss die Version hochzählen**, sonst sieht es niemand.
  - MapLibre lädt erst mit der Karte oder in Ruhe voraus (`Karte.voraus`, Bedingung `darfVoraus` in `logik.js`).
  - Abmelden: höchstens dreimal 1 s, das Abo endet ohne auf `ready` zu warten.
- v30 (2026-12-31): Fünf Erleichterungen. Kein SQL, keine neue Bibliothek.
  - Smoke: Zeile „n Tage offen“ (`offeneTage` in `logik.js`: die 7 Tage vor heute, erst ab dem ersten Eintrag). Ausgeblendet werden genau diese Tage (`hasezaehler.offene.…`), ein neuer holt die Zeile zurück.
  - `speichereTag` zeigt 5 s „Rückgängig“ (`gegenTat`: Schritte als Gegenschritt). Meldungen sind über einem offenen Blatt nicht antippbar, dort steht „Rückgängig“ im Blatt.
  - Angefangene Reviews und eine neue Sorte: `entwuerfe` in `ablage.js` (`hasebau.entwurf.<Konto>`), weg beim Abmelden und bei einem anderen Konto.
  - Profil „Meine Daten sichern“: JSON (`sicherung` in `logik.js`, nur Eigenes und die Sortenliste) und CSV der Rauchtage.
  - Sorten, Reviews und Orte laden seitenweise (`alleZeilen`), Profile nicht.
- v29 (2026-12-31): HaseBau ohne Netz. Kein SQL nötig.
  - `ablage.js` (ohne Oberfläche): gemerkter Stand und wartende Rauchtage je Konto im `localStorage`, getrennt gespeichert. Ist kein Platz, weicht der Stand, nie ein Eintrag. Aufbau eines Eintrags steht im Kopf der Datei.
  - Geschrieben wird nur, wenn auf dem Server noch der letzte bekannte Wert steht (`verbindung().schreibe`), auch mit Netz. Eigene Rauchtage nie direkt in `Z.tage` ändern, sondern über `speichereTag`; angezeigt wird immer `A.tage()` (Serverstand, darüber alles Wartende).
  - `Z.ohne` = es gilt der gemerkte Stand, `Z.getrennt` = es gibt keinen (nur dann schläft Snoop). Alles außer Rauchtagen ist ohne Netz gesperrt (`nurMitNetz`).
  - Anfragen brechen nach 15 s ab. `sw.js` merkt sich keine Fehlerseiten.
- v28 (2026-12-31): „Rückblick“ unter dem Kalender im Reiter Smoke, für den gezeigten Monat (nur mit Einträgen). Bild 1080 × 1350, auf dem Gerät gezeichnet, „Teilen“ über das Menü des Geräts, sonst Speichern.
  - Rechnung `rueckblick()` in `logik.js`, Zeichnung und Teilen in `rueckblick.js`. Das Bild entsteht beim Öffnen, damit `navigator.share` direkt auf den Tipp folgt.
  - `rauchtage` wird seitenweise geladen (`alleZeilen` in `logik.js`, sortiert nach `user_id`, `datum`). Sorten, Reviews und Orte seit v30 auch.
- v27 (2026-12-29): Mitteilungen zur Challenge („neu“ und „vorbei“). Im Profil heißt der Bereich „Mitteilungen“, mit zwei Schaltern je Gerät. Sind beide aus, wird das Gerät abgemeldet.
  - `supabase/umbau-challenge-mitteilungen.sql` (nach den beiden anderen): Spalten `erinnerung` und `challenges` in `geraete`, Tabelle `challenge_mitteilungen`. Wer wann was bekommt, steht nur in `challenge_belegen`. Die App ab v27 meldet über `geraet_eintragen` an, ohne den Umbau weiter über `geraet_anmelden`.
  - `geraet_anmelden` und `geraete_belegen` stehen wortgleich in `umbau-erinnerung.sql` und im neuen Umbau, immer beide ändern (ein Test vergleicht sie). Nur so ist die Reihenfolge der Dateien egal.
  - Die Funktion `erinnerung` verschickt beides getrennt, Titel und Text baut `challengeInhalt`. `sw.js` öffnet beim Antippen den Reiter Smoke (Nachricht an die offene App, sonst `#smoke`).
- v26 (2026-12-29): Rauchfreie Challenge im Reiter Smoke, über dem Vergleich.
  - Rechnung `challenge()` in `logik.js`: Phase, Plätze, Gewinner, immer Berliner Zeit. Gespeichert wird kein Stand, er kommt aus `rauchtage`.
  - `supabase/umbau-challenge.sql`: Tabellen `challenges` und `challenge_teilnahme`. Anlegen nur über `challenge_starten`. Fehlt der Umbau, steht dort nur ein Hinweis.
  - Oberfläche in `app.js` (`zeichneChallenge`, `feiereChallenge`). Die Feier ist je Gerät gemerkt (`hasezaehler.challenge.…`).
- v25 (2026-12-29): Die Erinnerung kommt von „Snoop“ und fragt „Heute schon 🐰 geraucht?“ (Probe mit „Probe: “ davor). Titel und Text kommen aus dem Push, dieselben stehen als Rückfall in `sw.js`. Die Funktion muss dafür in Supabase neu eingefügt werden.
- v24 (2026-12-29): Erinnerung per Push, wenn der Tag noch offen ist, je Gerät Mo–Fr (Vorgabe 18:00) und Sa/So (Vorgabe 14:00), im Profil. Kein Zähler am App-Icon.
  - `erinnerung.js`: Abo und Zeile gemeinsam verwalten, Prüfung bei jedem Start und beim Zurückkommen, Abmelden beendet das Abo auch ohne Netz. `sw.js` zeigt die Mitteilung.
  - `supabase/umbau-erinnerung.sql`: Tabelle `geraete`, Zeitplan alle 15 Minuten. Die Fälligkeit steht nur dort (`geraete_belegen`).
  - `supabase/functions/erinnerung/index.ts`: Versand ohne Paket, JWT-Prüfung der Plattform aus, sie prüft selbst. Schlüssel aus `werkzeug/schluessel.mjs`, der öffentliche steht in `config.js` (`pushSchluessel`).
- v23 (2026-12-29): Zwischen den Reitern lässt sich wischen, am iPhone mit dem Finger, am Mac mit zwei Fingern auf dem Trackpad. Rechnung in `wischen.js` (rein, mit Tests), Finger und Trackpad in `seiten.js`, das Hinlegen der Seiten in `app.js` (`lege`, `fertig`).
- Gestaltung seit v22 aus dem App-Icon abgeleitet, Regeln in `DESIGN.md`.
- Die Nachbarseiten werden in Ruhe im Voraus gezeichnet (`zeichneVorab`). Wer Daten ändert, ruft `zeichne()` auf, dann gelten alle anderen Seiten als veraltet.
- MapLibre 5.24.1. `sw.js` räumt nur Caches mit `hasedb-`, `hasenbau-` und `hasebau-` am Anfang auf.
- Startseite: Snoops Bau füllt den Bildschirm. Hügel = Rauchtag, kleine Kammer = rauchfrei, vier große Räume führen zu Sorten, Smoke, Karte und Profil. Reines SVG ohne Bibliothek, Code in `welt/`.
- Statistik ist über den Knopf oben in Sorten erreichbar. Sortieren steht im Filterblatt.
- Schriften und Bibliotheken liegen lokal. Von außen kommen nur Datenbank, Kartenkacheln und Straßendaten.
- Tests: `node tests/logik.test.js`, `node tests/graph.test.js`, `node tests/welt.test.mjs` (Tage → Welt, Trefferflächen, Versionsnummern), `node tests/wischen.test.mjs` (Wischen, Caches), `node tests/ablage.test.mjs` (ohne Netz, zwei Geräte, Konten, Speicher; Datenbank nachgebaut in `tests/nachbau.mjs`), `node tests/speichern.test.mjs` (Speichern dahinter), `node tests/schneller.test.mjs` (echter Browser: Start, Speichern, Knöpfe, Karte, Abmelden, mit `MAC=1` in Mac-Breite; Aufruf im Kopf von `tests/browser.mjs`), `node tests/tempo.mjs` (misst Wartezeiten), `node tests/erinnerung.test.mjs` (Verschlüsselung, Funktion, Service Worker, Gerät), `node tests/erinnerung-sql.test.mjs`, `node tests/challenge-sql.test.mjs` und `node tests/challenge-mitteilungen-sql.test.mjs` (SQL mit PGlite, Aufruf im Kopf der Datei).
- Neue Version: Zahl hinter `?v=` in `index.html`, `app.js`, `seiten.js`, `snoop.js`, `rueckblick.js`, `welt/*.js` und `V` in `sw.js` gemeinsam erhöhen. Der Welt-Test meldet Abweichungen.

## Aufgaben
- [ ] Auf dem echten iPhone: App öffnen (sofort da?), Review speichern, abmelden, erste Karte. Zählt Safari beim Vorausladen und „Weniger Bewegung“ wie erwartet? ➕ 2026-12-31
- [ ] Auf dem echten iPhone (Homescreen-App): „Meine Daten sichern“, beide Knöpfe. Kommt das Teilen-Menü und landet die Datei in „Dateien“? ➕ 2026-12-31
- [ ] Auf dem echten iPhone: Flugmodus an, eintragen, App schließen, öffnen, Flugmodus aus. Kommt der Eintrag von selbst an? Danach denselben Tag am Mac und ohne Netz am iPhone ändern: Kommt die Rückfrage? ➕ 2026-12-31
- [ ] Challenge mit zwei Konten: verlassen und löschen ➕ 2026-12-29
- [ ] iPhone 13, Homescreen-App: Ist der leere Streifen unter der Tab-Leiste weg? Die App nimmt dort jetzt die Bildschirmhöhe (`--hoch`), auf dem Gerät noch nicht bestätigt ➕ 2026-12-28
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] Auf dem echten iPhone wischen: Gefühl und Flüssigkeit, schräge Wische (scrollt die Seite dabei mit?), Karte vom linken Rand in Safari (dort gibt es auch die Zurück-Geste), Karte noch sichtbar beim Zurückwischen ➕ 2026-12-29
- [ ] Am Mac mit dem echten Trackpad wischen: Schwung und Nachrollen, getestet ist bisher nur mit nachgestellten Ereignissen ➕ 2026-12-29

## Entscheidungen
- 2026-12-31: Scheitert das Laden, gelten Challenge-Ergebnis und „Tage offen“ wie bisher aus dem gemerkten Stand. Gewartet wird nur, solange der frische unterwegs ist.
- 2026-12-31: Ein geleertes Review ist Löschen und wartet auf den Server.
- 2026-12-31: Vorausgeladen werden MapLibre, Kartenstil mit Beschreibungen und Orte, nicht die Straßendaten (2,5 MB) und keine Kacheln. Safari nennt die Netzqualität nicht, dort zählt, ob der Stand in unter 1,5 s da war.
- 2026-12-31: Heute zählt nicht als offen (der Tag läuft noch), Tage vor dem allerersten Eintrag auch nicht.
- 2026-12-31: Die Sicherung enthält keine Challenges und keine fremden Reviews oder Orte. Sie braucht Netz, sonst wäre sie unbemerkt unvollständig.
- 2026-12-31: Bei Widerspruch zwischen zwei Geräten wird gefragt, aber nur bei Einträgen, die ohne Netz entstanden oder hängen geblieben sind (Lucas). Zusammenzählen könnte doppelt zählen, „der Letzte gewinnt“ überschreibt still.
- 2026-12-31: Mit Netz auf veraltetem Stand: +1 und −1 gelten ab dem Serverwert („Stand aktualisiert“, Lucas). „Rauchfrei“ und „Entfernen“ überschreiben einen fremden Wert nicht, sondern zeigen ihn.
- 2026-12-31: Grenze ohne SQL: Kommen zwei Geräte ohne Netz auf denselben Wert, gilt der Tag als gleich (zweimal +1 von 2 ergibt 3). Geräte mit v28 oder älter überschreiben weiter ungefragt.
- 2026-12-31: Einträge eines anderen Kontos: Beim Anmelden wird nur die Anzahl genannt, nie Tag oder Wert (Lucas).
- 2026-12-31: Aus einem gemerkten Stand von vor dem Ende einer Challenge zeigt die App kein Ergebnis, es könnten Einträge der anderen fehlen.
- 2026-12-31: Rückblick des laufenden Monats vergleicht den Vormonat nur bis zum selben Tag (gestern, solange heute offen ist), sonst stünde ein halber Monat gegen einen ganzen. Abgeschlossene Monate vergleichen ganz.
- 2026-12-29: „Neue Challenge“ verfällt um 22:00, „Challenge vorbei“ um Mitternacht. Wer nach 22:00 für denselben Tag startet, löst keine Mitteilung aus (Lucas).
- 2026-12-29: Vorhandene Geräte bekamen „Challenges“ beim Umbau an, für neue ist es aus, bis jemand es einschaltet (Lucas).
- 2026-12-29: Challenge: Niemand fliegt raus. Es zählen rauchfreie Tage, dann weniger fehlende Einträge, dann weniger geraucht, sonst gewinnen alle Gleichen (Lucas).
- 2026-12-29: Verlassen und Löschen gehen nur bis zur Auswertung (12:00 am Folgetag), danach bleibt das Ergebnis stehen. Einträge ändern wirkt auch danach, ohne zweite Feier (Lucas).
- 2026-12-29: „Höchstens eine“ ist eine Ausschlussregel über die Zeit vom Anlegen bis zur Auswertung. Ein eindeutiger Index ginge nicht, weil das Ende allein durch Zeitablauf kommt.
- 2026-12-29: Konto der startenden Person gelöscht: Die Challenge läuft weiter, `ersteller` ist leer, löschen kann sie dann niemand mehr in der App (Lucas).
- 2026-12-29: Die Zeile „from HaseBau“ in der Mitteilung setzt iOS selbst, sie lässt sich nicht entfernen. Darum steht Snoop im Titel.
- 2026-12-29: Eigenes Geheimnis für den Zeitplan statt des Supabase-Secret-Keys: pg_net legt es kurz lesbar ab, und mit ihm lässt sich nur die Erinnerung auslösen.
- 2026-12-29: Scheitert ein Versand, gibt es an dem Tag keinen zweiten Versuch, sonst wären doppelte Mitteilungen möglich (Lucas).
- 2026-12-29: Wer nach der Uhrzeit einschaltet, wird beim nächsten Lauf noch am selben Tag erinnert (Lucas).
- 2026-12-29: Wischen läuft umgekehrt zu HamsterRad: Finger nach links = Reiter rechts daneben (Lucas).
- 2026-12-29: Finger über Touch-Ereignisse statt Pointer-Ereignisse, weil nur dort `preventDefault` das Scrollen nach der Entscheidung sicher anhält.
- 2026-12-29: MapLibre passt seine Größe nicht mehr selbst an (`trackResize: false`), sondern über `passen()` in `karte.js`. Sonst schrumpft die versteckte Karte auf 400 × 300 und springt beim Hinwischen.
- 2026-12-28: `icons/icon.svg` ist die Grundlage der Designsprache (Lucas). Die realistische 3D-Fassung ist verworfen, sie wirkte gruselig.
- 2026-12-28: Räume sind ein zweiter Weg zu den Reitern, die Tab-Leiste bleibt unverändert (Lucas). Kein Text und keine Pfeile im Bau.
- 2026-12-28: Unter der Erde bleibt es leer und ruhig, Tiefe kommt aus den Erdschichten (Lucas).
- 2026-12-28: Räume und Gänge sind eine einzige berechnete Kontur statt einzelner Formen. Nur so verlaufen die Mündungen ohne Kanten, auch in Safari.
- 2026-12-28: Speicher-Schlüssel im Browser (`hasezaehler.…`, `hasedb.karte.…`) bleiben, sonst gingen Einstellungen verloren.
- 2026-12-28: „Dark Swiss“ und „Lucas OS Glas“ gelten hier nicht mehr.

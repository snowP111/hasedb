# Purrpose

Web-App für Sorten, Reviews, Zähler (Gras, Zigaretten, Bier) und Karte. Hieß vorher HaseBau, Hasenbau und Hasezähler, Repo und Adresse heißen weiter `hasedb`.

## Stand
- v34 (2027-01-01): Neue Oberfläche nach Entwurf A „Über den Dächern“, neuer Name, Kater statt Hase. Kein SQL, keine neue Bibliothek, Datenbank und Funktion `erinnerung` unverändert. Regeln in `DESIGN.md`.
  - Vier Reiter: Start (Häuserreihe), Kalender (Monat, Bilanz je Art, Rückblick), Vergleich (Türme, Challenge, Tabelle), Ich (Arten, Zubehör, Konto, Mitteilungen). Sorten, Statistik und Karte sind Seiten dahinter (`HINTER`, `reihe()` in `app.js`).
  - Zeichnungen sind reine Funktionen, die SVG-Text liefern: `welt/figur.js` (Kater), `welt/haeuser.js` (Häuser, Fenster, Himmel, Türme, Dachboden), `welt/formen.js` (Zeichen, Symbole). `einmal()` macht Kennungen eindeutig, `setz()` und `gleicheAb()` in `app.js` tauschen nur, was sich geändert hat.
  - Regeln des Katers: `haltung` und `vergleichHaltung` in `logik.js`. Fensterzustand: `zustand` in `welt/haeuser.js`. Takt, Hüpfen, Feier: `kater.js` (früher `snoop.js`).
  - Eingetragen wird in einem Blatt (`zeigeTag`, `zeichneTag`), weiter nur über `speichereTag`. ±1 ist darin still, die Meldung mit „Rückgängig“ kommt beim Schließen.
  - Lage der Häuserreihe ist der Abstand zu heute (`reihenWeg`), nicht `scrollLeft`.
- Mehrere Arten (v33): `arten.js` ist die Liste mit ihren Worten. **SQL nötig: `supabase/umbau-gewohnheiten.sql`**, ohne zählt nur Gras.
  - Gras steht in `rauchtage`, alles andere in `zaehltage`. `gewohnheiten` = verfolgt und Preis, `ziele` = eine Zeile je „gilt ab“.
  - `ablage` je Art, `ablagen` fasst sie zusammen (`A.je('bier')`). Gras behält seine Schlüssel, andere liegen unter `hasebau.artwartet.<Konto>.<Art>.<Tag>`.
  - `aktArt()` = gewählte Art, `zaehltag()` = heute oder nachts auf Wunsch gestern (0 bis 5 Uhr). Ziel: `grenzeAm`, `zielTag`, `zielSerie` in `logik.js`.
  - Nur für Gras: Challenge, Erinnerung, Rückblick, Meilenstein-Feier.
- Ohne Netz (v29): `ablage.js` merkt Stand und wartende Einträge je Konto. Geschrieben wird nur, wenn auf dem Server noch der letzte bekannte Wert steht. `Z.ohne` = es gilt der gemerkte Stand, `Z.getrennt` = es gibt keinen. Alles andere braucht Netz (`nurMitNetz`).
- Warten (v31): Der gemerkte Stand steht sofort da (`Z.laedt`). Von selbst Geladenes geht über `nachladen()` und `leise()`, nie direkt über `zeichne()`. `speichern.js` legt Ungespeichertes als Schicht über den Serverstand, `warten.js` für Knöpfe (`warteAuf`) und den Kater (`katerWartet`).
- `sw.js`: Nur die Startseite fragt zuerst das Netz (1 s), alles andere kommt aus dem Speicher. **Wer etwas in `vendor/` oder `schriften/` tauscht, muss die Version hochzählen.**
- Bedienung: `symbole.js` (Bewegung der Reiter), `griff.js` (Blatt herunterziehen), `gefuehl.js` (Vibration, nur Android), `wischen.js` und `seiten.js` (Wischen). Scrollstand je Reiter in `stellen`, Regel `stelle` in `logik.js`.
- Mitteilungen: `erinnerung.js`, `sw.js`, Funktion `erinnerung`, `supabase/umbau-erinnerung.sql` und `umbau-challenge-mitteilungen.sql` (`geraet_anmelden` und `geraete_belegen` stehen in beiden wortgleich). Antippen öffnet `#tag=JJJJ-MM-TT` oder `#smoke` (= Vergleich, der Name bleibt wegen alter Mitteilungen).
- Challenge: `challenge()` in `logik.js`, `supabase/umbau-challenge.sql`. Rückblick: `rueckblick()` in `logik.js`, Bild in `rueckblick.js`.
- Karte: MapLibre 5.24.1, lädt mit der Karte oder in Ruhe voraus (`darfVoraus`).
- Tests ohne Browser: `node tests/<name>` für `logik.test.js`, `graph.test.js`, `welt.test.mjs` (Häuser, Kater, Kontrast, Namen, Versionen), `wischen`, `ablage`, `arten`, `speichern`, `erinnerung` (je `.test.mjs`).
- Tests im Browser (Aufruf im Kopf von `tests/browser.mjs`): `haeuser` (Häuserreihe, 44 px, Geräte), `arten-oberflaeche` (Arten, Update von v33, „Tage offen“), `schneller` (auch mit `MAC=1`), `feinschliff`, dazu `tests/tempo.mjs` (Wartezeiten, Bildrate).
- Tests für SQL (PGlite, Aufruf im Kopf der Datei): `erinnerung-sql`, `gewohnheiten-sql`, `challenge-sql`, `challenge-mitteilungen-sql`.
- Neue Version: Zahl hinter `?v=` in `index.html`, `app.js`, `seiten.js`, `kater.js`, `rueckblick.js`, `welt/*.js` und `V` in `sw.js` gemeinsam erhöhen. Der Welt-Test meldet Abweichungen. Icons und Ladebild: `werkzeug/bilder.mjs`.

## Aufgaben
- [ ] iPhone: Update auf v34 prüfen, danach Homescreen-Symbol erneuern (Anleitung im PR) ➕ 2027-01-01
- [ ] iPhone: Läuft das Wischen durch die Häuser flüssig? Gemessen ist nur im Browser am Mac ➕ 2027-01-01
- [ ] iPhone: VoiceOver auf Start, Kalender und im Blatt ausprobieren ➕ 2027-01-01
- [ ] Nächster Auftrag: Texte der Mitteilungen von „Snoop“ auf den Kater umstellen (Funktion `erinnerung`, Ersatztext in `sw.js`) ➕ 2027-01-01
- [ ] `supabase/umbau-gewohnheiten.sql` im SQL Editor ausführen, dann die App einmal neu öffnen (Lucas) ➕ 2027-01-01
- [ ] Auf dem echten iPhone: im Blatt schnell +1 tippen, nachts „Gestern“ am Haus wählen, „Tage offen“ durchgehen ➕ 2027-01-01
- [ ] Später für alle Arten: Challenge, Erinnerung, Rückblick ➕ 2027-01-01
- [ ] Auf dem echten iPhone: „Probe schicken“, Mitteilung antippen, einmal mit offener und einmal mit geschlossener App. Kommt das Blatt mit dem richtigen Tag? Dazu Blatt am Kopf herunterziehen und die Symbole ansehen ➕ 2027-01-01
- [ ] Auf dem echten iPhone: App öffnen (sofort da?), Review speichern, abmelden, erste Karte. Zählt Safari beim Vorausladen und „Weniger Bewegung“ wie erwartet? ➕ 2026-12-31
- [ ] Auf dem echten iPhone (Homescreen-App): „Meine Daten sichern“, beide Knöpfe. Kommt das Teilen-Menü und landet die Datei in „Dateien“? ➕ 2026-12-31
- [ ] Auf dem echten iPhone: Flugmodus an, eintragen, App schließen, öffnen, Flugmodus aus. Kommt der Eintrag von selbst an? Danach denselben Tag am Mac und ohne Netz am iPhone ändern: Kommt die Rückfrage? ➕ 2026-12-31
- [ ] Challenge mit zwei Konten: verlassen und löschen ➕ 2026-12-29
- [ ] iPhone 13, Homescreen-App: Ist der leere Streifen unter der Tab-Leiste weg? Die App nimmt dort jetzt die Bildschirmhöhe (`--hoch`), auf dem Gerät noch nicht bestätigt ➕ 2026-12-28
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] Auf dem echten iPhone wischen: Gefühl und Flüssigkeit, schräge Wische (scrollt die Seite dabei mit?), Karte vom linken Rand in Safari (dort gibt es auch die Zurück-Geste), Karte noch sichtbar beim Zurückwischen ➕ 2026-12-29
- [ ] Am Mac mit dem echten Trackpad wischen: Schwung und Nachrollen, getestet ist bisher nur mit nachgestellten Ereignissen ➕ 2026-12-29

## Entscheidungen
- 2027-01-01: Die App heißt Purrpose. Repo, Adresse, Tabellen, Spalte `snoop`, Speicherschlüssel, Cache-Namen und die Funktion `erinnerung` behalten ihre alten Namen, sonst gingen Anmeldung, Mitteilungen oder wartende Einträge verloren (Lucas).
- 2027-01-01: Mitteilungen heißen bis zum nächsten Auftrag „Snoop“ mit 🐰, auch der Ersatztext in `sw.js` (Lucas).
- 2027-01-01: Schlafend ist der Kater nur nachts oder ohne Daten. Im Vergleich ist er bis zur Hälfte freier Tage müde (Lucas).
- 2027-01-01: Auf den Häusern blättert Wischen nur durch die Tage, auch am Ende der Reihe. Heute steht rechts (Lucas).
- 2027-01-01: „Ohne Ziel“ ist neutral: Vorhang zu, nur die Zahl. Nur „über der Grenze“ hat den Querbalken (Lucas).
- 2027-01-01: Alle Konten sehen alles. Nichts zählt über Arten zusammen (Lucas). „Tage offen“ zählt Tage, auch wenn an einem mehrere Arten fehlen.
- 2027-01-01: „Gestern“ (nachts) gibt es nur noch auf Start, direkt am Haus. Im Kalender tippt man den Tag an.
- 2027-01-01: iOS wechselt Symbol und Namen einer Homescreen-App nicht von selbst (WebKit-Fehler 216197). Löschen und neu hinzufügen löscht den Gerätespeicher und das Abo.
- 2027-01-01: Bei „höchstens X“ kommt heute erst in die Zielserie, wenn der Tag vorbei ist. Darüber beendet sie sofort. Bei „ganz aufhören“ zählt ein freier Tag gleich, wie die freie Serie.
- 2027-01-01: Nachts bleibt der Kalendertag die Vorgabe, „Gestern“ gilt für alle Arten, bis 5 Uhr oder bis zum Neuöffnen (Lucas).
- 2027-01-01: Ausschalten blendet aus. Wer eine Art nicht zählt, fehlt dort auch im Vergleich. Eine Art bleibt immer an. Ist Gras aus, bleibt eine laufende Challenge sichtbar (Lucas).
- 2027-01-01: Ausgaben stehen nur in der eigenen Ansicht und rechnen den Monat mit dem aktuellen Preis.
- 2027-01-01: Keine Vibration am iPhone. Safari kennt `navigator.vibrate` nicht, der Umweg über einen versteckten Schalter ist laut mehreren Bibliotheken seit iOS 26.5 gesperrt, und die Homescreen-App verrät ihre iOS-Version nicht verlässlich.
- 2027-01-01: Eine Mitteilung gehört zu dem Tag, an dem sie eintrifft. Das genügt, weil sie beim Versand nur bis Mitternacht gültig ist.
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
- 2026-12-29: Eigenes Geheimnis für den Zeitplan statt des Supabase-Secret-Keys: pg_net legt es kurz lesbar ab, und mit ihm lässt sich nur die Erinnerung auslösen.
- 2026-12-29: Scheitert ein Versand, gibt es an dem Tag keinen zweiten Versuch, sonst wären doppelte Mitteilungen möglich (Lucas).
- 2026-12-29: Wer nach der Uhrzeit einschaltet, wird beim nächsten Lauf noch am selben Tag erinnert (Lucas).
- 2026-12-29: Wischen läuft umgekehrt zu HamsterRad: Finger nach links = Reiter rechts daneben (Lucas).
- 2026-12-29: Finger über Touch-Ereignisse statt Pointer-Ereignisse, weil nur dort `preventDefault` das Scrollen nach der Entscheidung sicher anhält.
- 2026-12-29: MapLibre passt seine Größe nicht mehr selbst an (`trackResize: false`), sondern über `passen()` in `karte.js`. Sonst schrumpft die versteckte Karte auf 400 × 300 und springt beim Hinwischen.

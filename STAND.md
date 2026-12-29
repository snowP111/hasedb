# HaseBau

Web-App für Sorten, Reviews, Smoke-Counter und Karte. Hieß vorher „Hasenbau“ (v21) und „Hasezähler“, Repo und Adresse heißen weiter `hasedb`.

## Stand
- v23 (2026-12-29): Zwischen den Reitern lässt sich wischen, am iPhone mit dem Finger, am Mac mit zwei Fingern auf dem Trackpad. Rechnung in `wischen.js` (rein, mit Tests), Finger und Trackpad in `seiten.js`, das Hinlegen der Seiten in `app.js` (`lege`, `fertig`).
- Gestaltung seit v22 aus dem App-Icon abgeleitet, Regeln in `DESIGN.md`.
- Die Nachbarseiten werden in Ruhe im Voraus gezeichnet (`zeichneVorab`). Wer Daten ändert, ruft `zeichne()` auf, dann gelten alle anderen Seiten als veraltet.
- MapLibre 5.24.1. `sw.js` räumt nur Caches mit `hasedb-`, `hasenbau-` und `hasebau-` am Anfang auf.
- Startseite: Snoops Bau füllt den Bildschirm. Hügel = Rauchtag, kleine Kammer = rauchfrei, vier große Räume führen zu Sorten, Smoke, Karte und Profil. Reines SVG ohne Bibliothek, Code in `welt/`.
- Statistik ist über den Knopf oben in Sorten erreichbar. Sortieren steht im Filterblatt.
- Zähler und „Heute rauchfrei“ ändern die Zahl sofort und speichern dahinter. Schlägt das fehl, springt die Zahl zurück und eine Meldung erscheint.
- Datenbank, `logik.js` und Wegfinder unverändert.
- Schriften und Bibliotheken liegen lokal. Von außen kommen nur Datenbank, Kartenkacheln und Straßendaten.
- Tests: `node tests/logik.test.js`, `node tests/graph.test.js`, `node tests/welt.test.mjs` (Tage → Welt, Trefferflächen, Versionsnummern), `node tests/wischen.test.mjs` (Wischen, Caches).
- Neue Version: Zahl hinter `?v=` in `index.html`, `app.js`, `seiten.js`, `snoop.js`, `welt/*.js` und `V` in `sw.js` gemeinsam erhöhen. Der Welt-Test meldet Abweichungen.

## Aufgaben
- [ ] iPhone 13, Homescreen-App: Ist der leere Streifen unter der Tab-Leiste weg? Die App nimmt dort jetzt die Bildschirmhöhe (`--hoch`), auf dem Gerät noch nicht bestätigt ➕ 2026-12-28
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] Auf dem echten iPhone wischen: Gefühl und Flüssigkeit, schräge Wische (scrollt die Seite dabei mit?), Karte vom linken Rand in Safari (dort gibt es auch die Zurück-Geste), Karte noch sichtbar beim Zurückwischen ➕ 2026-12-29
- [ ] Am Mac mit dem echten Trackpad wischen: Schwung und Nachrollen, getestet ist bisher nur mit nachgestellten Ereignissen ➕ 2026-12-29

## Entscheidungen
- 2026-12-29: Wischen läuft umgekehrt zu HamsterRad: Finger nach links = Reiter rechts daneben (Lucas).
- 2026-12-29: Finger über Touch-Ereignisse statt Pointer-Ereignisse, weil nur dort `preventDefault` das Scrollen nach der Entscheidung sicher anhält.
- 2026-12-29: MapLibre passt seine Größe nicht mehr selbst an (`trackResize: false`), sondern über `passen()` in `karte.js`. Sonst schrumpft die versteckte Karte auf 400 × 300 und springt beim Hinwischen.
- 2026-12-28: `icons/icon.svg` ist die Grundlage der Designsprache (Lucas). Die realistische 3D-Fassung ist verworfen, sie wirkte gruselig.
- 2026-12-28: Räume sind ein zweiter Weg zu den Reitern, die Tab-Leiste bleibt unverändert (Lucas). Kein Text und keine Pfeile im Bau.
- 2026-12-28: Unter der Erde bleibt es leer und ruhig, Tiefe kommt aus den Erdschichten (Lucas).
- 2026-12-28: Räume und Gänge sind eine einzige berechnete Kontur statt einzelner Formen. Nur so verlaufen die Mündungen ohne Kanten, auch in Safari.
- 2026-12-28: Speicher-Schlüssel im Browser (`hasezaehler.…`, `hasedb.karte.…`) bleiben, sonst gingen Einstellungen verloren.
- 2026-12-28: „Dark Swiss“ und „Lucas OS Glas“ gelten hier nicht mehr.

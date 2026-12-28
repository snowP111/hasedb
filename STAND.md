# HaseBau

Web-App für Sorten, Reviews, Smoke-Counter und Karte. Hieß vorher „Hasenbau“ (v21) und „Hasezähler“, Repo und Adresse heißen weiter `hasedb`.

## Stand
- v22 (2026-12-28): neue Gestaltung in der ganzen App, abgeleitet aus dem App-Icon. Regeln in `DESIGN.md`.
- Startseite: Snoops Bau füllt den Bildschirm. Hügel = Rauchtag, kleine Kammer = rauchfrei, vier große Räume führen zu Sorten, Smoke, Karte und Profil. Reines SVG ohne Bibliothek, Code in `welt/`.
- Statistik ist über den Knopf oben in Sorten erreichbar. Sortieren steht im Filterblatt.
- Zähler und „Heute rauchfrei“ ändern die Zahl sofort und speichern dahinter. Schlägt das fehl, springt die Zahl zurück und eine Meldung erscheint.
- Datenbank, `logik.js` und Wegfinder unverändert.
- Schriften und Bibliotheken liegen lokal. Von außen kommen nur Datenbank, Kartenkacheln und Straßendaten.
- Tests: `node tests/logik.test.js`, `node tests/graph.test.js`, `node tests/welt.test.mjs` (Tage → Welt, Trefferflächen, Versionsnummern).
- Neue Version: Zahl hinter `?v=` in `index.html`, `app.js`, `snoop.js`, `welt/*.js` und `V` in `sw.js` gemeinsam erhöhen. Der Welt-Test meldet Abweichungen.

## Aufgaben
- [ ] iPhone 13, Homescreen-App: Ist der leere Streifen unter der Tab-Leiste weg? Die App nimmt dort jetzt die Bildschirmhöhe (`--hoch`), auf dem Gerät noch nicht bestätigt ➕ 2026-12-28
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] MapLibre 4.7.1 hat eine bekannte Sicherheitslücke (GHSA-jrc7-96c5-q579, behoben ab 5.24.1): Update als eigener Auftrag ➕ 2026-12-28
- [ ] `sw.js` löscht beim Aktivieren alle fremden Caches der Domain, auch von anderen GitHub-Pages-Apps ➕ 2026-12-28

## Entscheidungen
- 2026-12-28: `icons/icon.svg` ist die Grundlage der Designsprache (Lucas). Die realistische 3D-Fassung ist verworfen, sie wirkte gruselig.
- 2026-12-28: Räume sind ein zweiter Weg zu den Reitern, die Tab-Leiste bleibt unverändert (Lucas). Kein Text und keine Pfeile im Bau.
- 2026-12-28: Unter der Erde bleibt es leer und ruhig, Tiefe kommt aus den Erdschichten (Lucas).
- 2026-12-28: Räume und Gänge sind eine einzige berechnete Kontur statt einzelner Formen. Nur so verlaufen die Mündungen ohne Kanten, auch in Safari.
- 2026-12-28: Speicher-Schlüssel im Browser (`hasezaehler.…`, `hasedb.karte.…`) bleiben, sonst gingen Einstellungen verloren.
- 2026-12-28: „Dark Swiss“ und „Lucas OS Glas“ gelten hier nicht mehr.

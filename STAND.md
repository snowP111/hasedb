# Hasenbau

Web-App für Sorten, Reviews, Smoke-Counter und Karte. Hieß bis v20 „Hasezähler“, Repo und Adresse heißen weiter `hasedb`.

## Stand
- v21 (2026-12-28): neue Gestaltung „Der Bau“, neuer Name „Hasenbau“, neues App-Icon. Regeln in `DESIGN.md`.
- Startseite: Schnitt durch 14 Tage. Rauchfreie Tage graben den Gang, Rauchtage sind Hügel, Snoop sitzt am Tagesstand.
- Funktionen, Datenbank, `logik.js` und Wegfinder unverändert.
- Schriften, MapLibre und supabase-js liegen lokal. Von außen kommen nur Datenbank, Kartenkacheln und Straßendaten.
- Tests: `node tests/logik.test.js`, `node tests/graph.test.js`.

## Aufgaben
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] MapLibre 4.7.1 hat eine bekannte Sicherheitslücke (GHSA-jrc7-96c5-q579, behoben ab 5.24.1): Update als eigener Auftrag ➕ 2026-12-28
- [ ] `sw.js` löscht beim Aktivieren alle fremden Caches der Domain, auch von anderen GitHub-Pages-Apps ➕ 2026-12-28

## Entscheidungen
- 2026-12-28: Richtung „Der Bau“ statt „Die Fährte“ (Lucas). „Dark Swiss“ und „Lucas OS Glas“ gelten hier nicht mehr.
- 2026-12-28: Name „Hasenbau“, weil er die Idee trägt. Speicher-Schlüssel im Browser (`hasezaehler.…`, `hasedb.karte.…`) bleiben, sonst gingen Einstellungen verloren.
- 2026-12-28: Profil ist fünfter Reiter statt Knopf oben. So braucht das iPhone keine Kopfleiste.
- 2026-12-28: Im Tag-Editor fehlt „Rauchfrei“ für heute, das macht der Hauptknopf.

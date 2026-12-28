# Hasenbau

Web-App für Sorten, Reviews, Smoke-Counter und Karte. Hieß bis v20 „Hasezähler“, Repo und Adresse heißen weiter `hasedb`.

## Stand
- **Entwurf „HaseBau“ im Stil des Icons (2026-12-28, Stufe 1, zweite Fassung): wartet auf Lucas' Ja, noch nicht übernehmen.** `entwurf.html` mit `welt/` (`plan.js` Tage → Orte, `formen.js` Snoop, Dinge, Symbole, `szene.js` Ebenen, `welt.js` Bewegung), reines SVG ohne Bibliothek; Bilder `docs/screenshots/entwurf-*.png`. Die App (v21) ist unverändert.
- v21 (2026-12-28): neue Gestaltung „Der Bau“, neuer Name „Hasenbau“, neues App-Icon. Regeln in `DESIGN.md`.
- Startseite: Schnitt durch 14 Tage. Rauchfreie Tage graben den Gang, Rauchtage sind Hügel, Snoop sitzt am Tagesstand.
- Funktionen, Datenbank, `logik.js` und Wegfinder unverändert.
- Schriften, MapLibre und supabase-js liegen lokal. Von außen kommen nur Datenbank, Kartenkacheln und Straßendaten.
- Tests: `node tests/logik.test.js`, `node tests/graph.test.js`.

## Aufgaben
- [ ] Stufe 2 nach Lucas' Ja: Entwurf in der ganzen App umsetzen, `entwurf.html` und `docs/bilder` entfernen ➕ 2026-12-28
- [ ] iPhone 13: leerer Streifen unter der Tab-Leiste. Vermutung: `100%` und `position: fixed` enden in der Homescreen-App um die Höhe der Statusleiste zu früh; der Entwurf nimmt die Bildschirmhöhe direkt. Auf dem Gerät bestätigen ➕ 2026-12-28
- [ ] Auf dem echten iPhone prüfen: Abstand der Leiste zum Home-Balken, Tastatur, Homescreen-Start ➕ 2026-12-28
- [ ] MapLibre 4.7.1 hat eine bekannte Sicherheitslücke (GHSA-jrc7-96c5-q579, behoben ab 5.24.1): Update als eigener Auftrag ➕ 2026-12-28
- [ ] `sw.js` löscht beim Aktivieren alle fremden Caches der Domain, auch von anderen GitHub-Pages-Apps ➕ 2026-12-28

## Entscheidungen
- 2026-12-28 (Entwurf): `icons/entwurf-icon.svg` ist die Grundlage der Designsprache: wenige runde Flächen, sanfte Verläufe, keine Umrisse, keine Texturen. Die realistische 3D-Fassung mit three.js ist verworfen, sie wirkte gruselig.
- 2026-12-28 (Entwurf): Rauchtag = weicher Erdhügel, eine Kuppe je Eintrag (höchstens 6), rauchfreier Tag = Kammer im Bau, kein Eintrag = nichts. Snoops Zuhause ist immer da, damit auch viele Rauchtage gefüllt aussehen. „Heute rauchfrei“ steht als Sprechblase bei Snoop, nur solange heute offen ist.
- 2026-12-28: Richtung „Der Bau“ statt „Die Fährte“ (Lucas). „Dark Swiss“ und „Lucas OS Glas“ gelten hier nicht mehr.
- 2026-12-28: Name „Hasenbau“, weil er die Idee trägt. Speicher-Schlüssel im Browser (`hasezaehler.…`, `hasedb.karte.…`) bleiben, sonst gingen Einstellungen verloren.
- 2026-12-28: Profil ist fünfter Reiter statt Knopf oben. So braucht das iPhone keine Kopfleiste.
- 2026-12-28: Im Tag-Editor fehlt „Rauchfrei“ für heute, das macht der Hauptknopf.

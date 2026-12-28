# Gestaltung: Der Bau

Die App ist ein Schnitt durch die Erde. Oben ist Luft, dann die Grasnarbe, darunter Erde mit eingegrabenen Kammern.
Rauchfreie Tage graben Snoops Gang tiefer, Rauchtage liegen als Hügel obendrauf. Snoop sitzt dort, wo der Tag steht.
Dunkel, warm, ruhig. Alle Werte stehen als Variablen oben in `style.css`; andere Dateien lesen sie von dort.

## Farben
| Variable | Wert | Wofür |
|---|---|---|
| `--grund` | `#1a1310` | Luft, Navigation, Kammern, Felder |
| `--erde` | `#2a201a` | Fläche unter der Grasnarbe, Blätter, Dialoge |
| `--akzent` | `#a9cde0` | nur Hauptknopf, aktiver Reiter, wichtigster Wert, laufende Serie |
| `--text`, `--text-2` | `#f1e8dc`, `#b3a294` | Text, Nebentext (beide mindestens 4,5:1) |
| `--rand`, `--rand-feld`, `--narbe` | `#46372d`, `#806b5b`, `#6b5443` | Linien, Rahmen von Feldern und Knöpfen, Grasnarbe |
| `--druck` | `#392c24` | gedrückt, überfahren, gewählt |
| `--daten`, `--daten-leise` | `#8c7869`, `#5a473b` | Diagramme, alte Gänge |
| `--fehler` | `#ff7a6b` | nur Fehler und Löschen |
| `--nase` | `#e5483a` | nur Snoops Nase |

Kartenfarben heißen `--k-…` und werden in `karte.js` über `farbe('…')` gelesen. `theme-color`, Manifest und Icon wiederholen `--grund`.

## Formen
- Rundungen: `--r-1` 10 (klein), `--r-2` 14 (Knopf, Feld), `--r-3` 22 (Kammer, Blatt, Navigation). Kreise für Orte und Höhlen.
- Abstände: `--a-1` 8, `--a-2` 16, `--a-3` 24, `--a-4` 40.
- Schrift: Bricolage Grotesque (`--titel`) für Titel und große Zahlen, Figtree (`--schrift`) für den Rest. Beide lokal in `schriften/`.
- Bewegung: `--zeit` 160 ms mit `--kurve`. Drücken verkleinert leicht. „Weniger Bewegung“ schaltet alles ab.

## Regeln
- Ein Titel, dann Inhalt. Keine Erklärtexte, normale Schreibung, keine Großbuchstaben-Etiketten.
- Höchstens ein Hauptknopf (`.knopf.voll`) je Ansicht. Eine Sache, ein Knopf.
- Gewählt heißt `--druck` plus heller Rand, nicht Akzent.
- Rot und Grün sind Zustände. Zustände nie nur über Farbe zeigen (Kalender: Haken oder Zahl).
- Diagramme gedeckt, nur der höchste Wert trägt den Akzent. Im Vergleich: du Akzent, andere gedeckt.
- Ziele mindestens 44 px, Eingabefelder 16 px Schrift (sonst zoomt iOS).
- Kein Leuchten, keine Verläufe, kein Glas. Schatten nur an Schwebendem.
- Nichts lädt von außen außer Datenbank, Kartenkacheln und Straßendaten.

## Aufteilung
- Mac: Schacht links (`.schacht`), unter 1100 px schmal mit Symbolen. Inhalt nutzt die ganze Breite.
- iPhone (bis 820 px): schwebende Leiste unten, `.haupt` darüber am Daumen, Blätter und Dialoge von unten.

## Bausteine in `style.css`
- Seite: `.ansicht` > `.himmel` (Titel, Hauptknopf) + `.erde` (Inhalt); `.kammer`, `.kammern`, `.raster.zwei`, `.box-kopf`
- Bedienen: `.knopf` (`.voll`, `.gefahr`, `.loeschen`), `.knopfreihe`, `.klein`, `.textlink`, `.eingabe`, `.beschr`, `.chips`, `.modi`
- Zeigen: `.kennzahlen`, `.tabelle`, `.liste-zeilen`/`.zeile`, `.balken`, `.diagramm`, `.etikett`, `.kuerzel`, `.meldung`
- Leitbild: `.schnitt` (14 Tage; Gang zeichnet `zeichneGang()` in `app.js`), `.hoehle` (Kreis mit Snoop), `.bahn` (Serie)
- Karte: `.feld`, `.mk`, `.nav-leiste`. Web Awesome wird unter `html.wa-dark` auf die Variablen gelegt.

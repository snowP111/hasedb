# Gestaltung: HaseBau

Grundlage ist das App-Icon `icons/icon.svg`. Alles soll aussehen, als käme es von derselben Hand: wenige, große, weiche, runde Formen. Prüffrage für jede neue Fläche: neben das Icon legen.

## Stil
- Keine Umrisslinien, keine Fototexturen, kein Rauschen, keine harten Schatten.
- Tiefe entsteht durch sanfte Verläufe, überlappende Ebenen und wenige große, weiche Schatten.
- Unter der Erde bleibt es ruhig: höchstens 3 Steine und 2 Möhren oder Rüben am iPhone (Mac 4 und 3). Freie Erde darf leer sein, nichts als Ersatz hinzufügen.

## Farben (`:root` in `style.css`, Zeichnungen in `welt/formen.js`)
| Rolle | Wert |
|---|---|
| Grund, Erde (Flächen), zwei Stufen darüber | `#2c1e17`, `#38281f`, `#48342a`, `#5d4434` |
| Creme (Text, Gewähltes) und zweiter Text | `#fdf6ea`, `#d3bda8` |
| Rosé, warme Brauntöne (Zeichnung, Diagramme) | `#dbb199`, `#b98a66`, `#70503b` |
| Akzent zum Bedienen, nur dafür | `#a9cde0` |
| Rot: nur Snoops Nase, Fehler, Löschen | `#e5483a`, als Text `#ff9385` |

Text mindestens 4,5:1. Text steht nie auf einer Zeichnung, sondern auf einer Fläche.

## Snoop
Eine Figur für alles (`F.snoopSvg` / `F.snoopIn`): Kopf, Ohren, Augen und Nase genau wie im Icon, dazu ein runder Körper. Haltungen: offen, frei, geraucht, feiert, schlaf (keine Verbindung und kein gemerkter Stand), augen-zu (Passwort), graebt (etwas wird geholt) und uhr (eine Antwort steht aus). Andere Personen haben keine rote Nase (`.fremd`). `snoop.js` hält ihn lebendig.

## Der Bau (Startseite)
- `welt/plan.js` ordnet zu, `welt/szene.js` zeichnet, `welt/hohl.js` verschmilzt Räume und Gänge zu einer Kontur, `welt/welt.js` setzt Trefferflächen und bewegt die Ebenen.
- Rauchtag = weicher Erdhügel auf der Wiese, rauchfrei = kleine Kammer, kein Eintrag = nichts. Ein Tipp zeigt Tag und Anzahl. Kein Vorwurf: Der Bau ist auch nach vielen Rauchtagen warm und eingerichtet.
- Vier große Räume führen zu den Reitern: Vorratskammer → Sorten, Wohnzimmer (Kalender) → Smoke, Kartenzimmer → Karte, Schlafzimmer (Garderobe) → Profil. Keine Beschriftung, keine Pfeile, aber ein Name für VoiceOver.
- Trefferflächen: mindestens 44 px, nichts überlappt. `tests/welt.test.mjs` prüft das auf acht Bildschirmgrößen.
- Darüber liegen nur Kapsel, Tab-Leiste und, solange heute offen ist, „Heute rauchfrei“ als Sprechblase. Ohne Netz kommt unter die Kapsel eine kleinere mit dem Stand und der Zahl wartender Einträge.

## Mehrere Arten (Gras, Zigaretten, Bier)
- Wer nur Gras zählt, sieht alles wie vorher. Ab zwei Arten steht ein Umschalter in der Kapsel und oben in Smoke (`.wahl`), die gewählte Art ist Creme. Von 0 bis 5 Uhr steht „Heute / Gestern“ daneben.
- Der Bau und Snoop erzählen nur von Gras. Sitzt Snoop schon drin, steht „Heute ohne Bier“ unter der Kapsel statt als Sprechblase.
- Kalender: Creme = frei, Rosé = in der Grenze, Braun = darüber oder ohne Ziel. Mit Grenze steht eine Legende darunter.
- Ziele ohne Vorwurf: „noch 2 bis zur Grenze“, „im Rahmen“, „1 über der Grenze“. Nie Rot, nie Ausrufezeichen. Nichts wird über Arten zusammengezählt.

## Seiten zum Arbeiten
- Oben ein Kopfbild aus derselben Welt (`kopfbild`), darunter eine ruhige Platte ohne Textur. Keine sichtbaren Seitentitel, die Ansicht heißt nur für VoiceOver.
- Unten schwebt nur die Tab-Leiste (am Mac oben). Höchstens ein blauer Hauptknopf je Ansicht. Ziele mindestens 44 px.
- Ohne Netz steht der Stand als leise Zeile oben auf der Platte, blau nur, wenn etwas zu klären ist. Wartende Tage tragen im Kalender einen kleinen Punkt.
- Jeder Reiter öffnet dort, wo man war, nach 10 Minuten oder an einem neuen Tag wieder oben. Noch ein Tipp auf den aktiven Reiter scrollt nach oben.
- Was gewählt ist, steht nicht nur als Farbe da, sondern auch als `aria-pressed` oder `aria-current`. Jedes Feld hat einen Namen, alles Antippbare geht mit der Tastatur, und der Fokus bleibt beim Neuzeichnen.
- Felder und Knöpfe sind rahmenlose, runde Flächen. Gewählt = Creme, Hauptaktion = Blau.

## Warten
- Was auf dem Gerät liegt, steht sofort da. Neue Werte kommen leise nach: nichts springt, verliert den Fokus oder ändert sich unter dem Finger, beim Tippen oder in einem offenen Blatt. Einzige Ausnahme: Das Blatt zur Erinnerung zeigt nur noch den Stand, sobald ein anderes Gerät den Tag eingetragen hat.
- Ein Knopf, der auf den Server wartet, sagt nach 0,3 s, was passiert („Wird gelöscht …“). Größe und Fokus bleiben, er wird nicht blass.
- Dauert es über 1 s, erscheint Snoop in einer Kapsel oben: Er gräbt oder schaut auf die Uhr. Mit „Weniger Bewegung“ ein stilles Bild. Bei einer Rückfrage ruht er.
- Keine künstlichen Pausen, keine erfundenen Fortschrittsbalken.

## Bewegung
- Rückmeldung 140 ms, kleine Übergänge 160 bis 220 ms, aus einem Raum heraus 340 ms, Kurve `cubic-bezier(.23,1,.32,1)`. Die Seite wechselt über die Tab-Leiste sofort.
- Symbole der Tab-Leiste bewegen sich beim Antippen einmal so, wie sie heißen (Lucas, 01.01.2027): Start = Licht geht an, Sorten = Deckel hüpft und der Inhalt schwappt, Smoke = zwei Wölkchen, Karte = Nadel springt, Profil = Ohren wackeln. Höchstens 0,7 s, nur `transform` und `opacity`, Anfang und Ende in Ruhelage, bei schnellem Tippen von vorn. Nach einem Wisch erst nach dem Einrasten, nie bei Bedienung per Tastatur.
- Ein Blatt von unten trägt einen kleinen Griff und folgt am Kopf dem Finger nach unten. Zu geht es ab 30 % der Höhe (höchstens 160 px) oder mit Schwung, sonst federt es in 220 ms zurück.
- Wischen zwischen den Reitern: Finger nach links = Reiter rechts daneben. Seite, Nachbar und Markierung der Tab-Leiste gleiten gemeinsam unter dem Finger, nur mit `transform`. Beim Loslassen rastet eine Feder ohne Nachschwingen mit dem Schwung des Fingers ein, vor Start und nach Profil gibt die Seite zäh nach (15 %). Auf der Karte nur von den Rändern aus (je 28 px).
- Unter dem Finger wird nichts neu gezeichnet oder geladen, sondern erst nach dem Einrasten.
- Von selbst bewegt sich wenig: alle 2 bis 5 Sekunden ein Blinzeln, ein Ohr oder etwas Gras, dazu glimmen die vier Raumlampen. Im Hintergrund ruht alles.
- „Weniger Bewegung“: keine Bewegung, nur Farbe und Deckkraft. Nach einem Wisch wechselt der Reiter sofort, Blätter stehen ohne Gleiten da und folgen dem Finger nicht.

## Maße
Handy-Grenze 820 px. `--hoch` ist die Höhe der App (Homescreen-App am iPhone: Bildschirmhöhe), darum kein `position: fixed` und kein `height: 100%` für feste Leisten.

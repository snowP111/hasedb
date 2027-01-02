# Gestaltung: Purrpose

Eine Stadt bei Nacht, von den Dächern aus gesehen. Jeder Tag ist ein Haus, jede gezählte Art ein Fenster darin, jeder freie Tag ein Licht. Auf dem Dach sitzt ein Kater, er heißt Boris. Vorlage ist Entwurf A „Über den Dächern“ (Branch `feature/katerfrei-entwurf`, `entwurf/a-daecher.js`). Prüffrage für jede neue Fläche: neben `docs/screenshots/vergleich-*.png` legen.

## Stil
- Flache, große, weiche Formen mit runden Ecken. Keine Umrisslinien, keine Texturen, keine harten Schatten. Tiefe entsteht durch Ebenen: Himmel, ferne Stadt, Häuser, Fenster.
- Das Bild trägt die Aussage, Worte ergänzen nur. Ein großer Wert, darunter höchstens zwei kurze Zeilen.
- **Text muss sich verdienen.** Ein Satz bleibt nur, wenn weder ein Zeichen noch ein klares Wort am Schalter dasselbe sagt. Was man einmal wissen muss, erklärt das Fragezeichen. Ohne Rundgang muss trotzdem klar sein, was jeder Schalter tut.
- Nie kürzen: den Hinweis zu Bier und Entzug, was die Bande vor dem Beitritt zu sehen bekommt, Rückfragen vor dem Entfernen und Verlassen, Fehlermeldungen, beim Einschalten „deine Bande sieht es“.
- Es ist immer Nacht. Das einzige Warme sind Licht, Mond und was sich bedienen lässt.
- Zeichnungen sind SVG aus `welt/`. Keine Bilddateien, keine Bibliothek.

## Farben (`:root` in `style.css`, Zeichnungen in `welt/formen.js`)
| Rolle | Wert |
|---|---|
| Himmel von oben nach unten | `#16164a`, `#3a2f80`, `#8a4f98` |
| Grund, Boden der Seiten, Fläche, Feld darauf | `#1b1a50`, `#2a2468`, `#37308a`, `#4c44a6` |
| Text, zweiter Text | `#fff4dc`, `#cfc8f2` |
| Gelb: Mond, Gewähltes, Hauptaktion, Links | `#ffdf8a`, Text darauf `#1b1950` |
| Licht je Art (hell, tief) | Zigaretten `#ffc1a0` `#ff8f6b`, Bier `#ffe9a0` `#ffc541`, Gras `#d3f5c0` `#86d98f` |
| Wände | `#37307c` `#2f3a8a` `#4a3486` `#3b3f95` `#2b2f78`, heute `#423a96` |
| Dächer | `#e0685f` `#b8518a` `#8a5cc4` `#d98256` `#5f6fd0`, heute `#e0685f` |
| Fehler als Text, Löschen | `#ffab9c`, `#c0353f` |

Text mindestens 4,5:1, Symbole und Zustände mindestens 3:1. Text steht auf einer ruhigen Fläche oder einer Hauswand, nie auf Fenstern oder auf der fernen Stadt.

## Schrift
Jost (`schriften/jost.woff2`, 400 bis 800), für alles. Große Werte 700, Knöpfe 600 bis 700, Text 400 bis 500. Nie unter 13 px. Ziffern stehen gleich breit, wo sie untereinander stehen.

## Kater
Eine Figur für alles (`welt/figur.js`): ein Guss wie eine Glocke, ein Knickohr, ein dunkler Fleck am linken Ohr. Der Schwanz sagt, was los ist. `kater.js` hält ihn lebendig.

| Haltung | Wann |
|---|---|
| fragend | heute ist bei mindestens einer gezählten Art noch offen |
| fit | alles frei oder in der Grenze |
| müde | sonst. Wach, mit halb offenen Augen und einem zufriedenen Mund, ab und zu gähnt er |
| feiernd | kurz nach einem neuen freien Tag, an einem Tag mit Meilenstein (in irgendeiner Art) den ganzen Tag, wenn alle Arten frei sind |
| schlafend | nur nachts (22 bis 5 Uhr), wenn alles eingetragen ist, oder wenn es keine Daten gibt |

- Im Vergleich: mehr als die Hälfte der Tage frei = fit, sonst müde, gar keine Einträge = schlafend.
- Meilensteine und Rekorde feiert er je Art. Kommen mehrere kurz nacheinander, gibt es eine gemeinsame Meldung, und er feiert einmal.
- Er schimpft nie. Kein trauriges Gesicht, kein Ausrufezeichen, kein Rot. Müde heißt müde.
- Zubehör (Zylinder, Mütze, Krone, Brille, Schal, Fliege) passt zu jeder Haltung und jeder Stufe. Die Schlüssel in der Datenbank bleiben. Andere Personen haben ein anderes Fell (`FREMD`).
- Beim Passwort macht er die Augen zu, beim Warten wedelt er.

### Aussehen: die letzten 30 Tage
Boris sieht mit der Zeit so aus, wie sein Mensch gerade lebt. Liebevoll und komisch, nie krank, eklig oder traurig, und immer klar derselbe Kater. Bildtafeln: `docs/screenshots/boris-stufen.png` und `boris-alle.png`, neu mit `node werkzeug/boris-tafel.mjs`.

| Was prägt | Stufe 1 | Stufe 2 | Stufe 3 |
|---|---|---|---|
| Bier | kleines Bäuchlein | runder Bauch | dazu Schaumbart |
| Zigaretten | Fell etwas grauer | zerzaust | dazu ein Rauchwölkchen |
| Gras (nur die Augen) | leicht gerötet, etwas schwer | deutlich rot, halb zu | richtig rot, nur ein Spalt, zufriedener Blick |
| viele geschaffte Tage | Fell glänzt | aufrecht, schlank, hellwach | dazu ein Stirnband |

- Je Art zählt der Anteil der Tage, die nicht geschafft sind: ab 25, 50 und 75 %. Geschafft heißt frei oder mit „höchstens“ in der Grenze (heute erst, wenn der Tag vorbei ist). Offene Tage zählen nicht. Nichts wird über Arten zusammengezählt, gezählt wird nur, was die Person verfolgt.
- Die Art mit dem höchsten Anteil prägt, bei Gleichstand Gras, Zigaretten, Bier. Sie wechselt erst, wenn eine andere zwei Tage Vorsprung hat. So lange zeigt ihr Bild die Stufe des höchsten Anteils.
- Glanz gibt es nach 7, 14 und 21 geschafften Tagen, wenn es bei jeder verfolgten Art läuft. Ein Ausrutscher kostet eine Stufe, nicht alles.
- Ein einzelner Tag ändert höchstens eine Stufe. Darum sieht er unter 7 eingetragenen Tagen aus wie immer, eine Art prägt ab 10 und wirkt voll ab 12. Wer mehrere Tage nachträgt, sieht auch mehrere Stufen auf einmal.
- Ist heute Gras eingetragen, sind die Augen für den Rest des Tages mindestens in Stufe 1 rot, egal was sonst prägt. Die Sonnenbrille darf sie verdecken, im Schlaf sind sie zu. Rote Augen müssen auch klein anders aussehen als müde: farbiges Auge, rötliches Lid, kleinere Pupille.
- Woher es kommt, steht nur beim eigenen Kater: beim Antippen auf Start und im Fragezeichen von Start und „Ich“, ein Satz ohne Urteil. Bei den anderen gibt es nur eine Antwort. Die Sprachausgabe nennt Haltung und Aussehen in einem Satz.
- Wie immer bleiben: App-Icon, Ladebild, der kleine Kopf im Kalender und das Rückblick-Bild (es zeigt nur eine Art).

## Häuser
- Heute ist das große Haus mit dem roten Dach, der Kater sitzt darauf. Frühere Tage stehen links davon, rechts warten dunkle Häuser ohne Fenster. 30 Tage, ältere im Kalender.
- Vier Dachformen und fünf Farben wechseln sich fest ab, damit derselbe Tag immer gleich aussieht, auf Start, im Kalender und auf dem Rückblick-Bild. Manche Häuser haben einen Schornstein, Nachbarn sind verschieden hoch.
- Im Kalender stehen die Fenster einer Reihe trotzdem auf gleicher Höhe, damit man sie vergleichen kann. Zwischen den überstehenden Dächern bleibt ein Spalt. Heute hat das rote Dach, darüber schaut Boris' Kopf heraus. Er verdeckt nie ein Fenster oder eine Zahl, bei zu wenig Platz fehlt er.
- In der fernen Stadt brennt je freiem Tag ein Licht in der Farbe der Art.
- Kalender = Gassen mit sieben Häusern. Vergleich = Türme, je freiem Tag ein Fenster, alle auf demselben Boden. Ich = Dachboden mit Regal (Sorten), Fernrohr (Karte) und den gezählten Arten.

## Fenster
Ein Fenster je Art, immer in der Reihenfolge Gras, Zigaretten, Bier. Die Zustände unterscheiden sich in der Form, nicht nur in der Farbe:

| Zustand | Bild | Darunter |
|---|---|---|
| frei | Licht an, Fensterkreuz, kein Vorhang | „8 Tage frei“ |
| in der Grenze | Licht an, Vorhang von beiden Seiten halb zu | „2 von 3“, „noch 1“ |
| über der Grenze | Vorhang ganz zu, heller Querbalken mit „+1“ | „4“, „1 über der Grenze“ |
| ohne Ziel | Vorhang ganz zu, sonst nichts | nur die Zahl |
| offen | Läden zu | „?“, „offen“ |

Der Querbalken ist die Grenze. Er bleibt auch in den kleinen Fenstern zu sehen. Ohne Ziel gibt es keine Grenze, also auch keinen Balken und kein Urteil. „Ganz aufhören“ mit einer Zahl über 0 sieht genauso aus. Nichts wird über Arten zusammengezählt.

Klein, in den Zeilen und im Zweiervergleich, gilt dieselbe Sprache: frei = helles Fenster mit Kreuz, in der Grenze = Vorhang halb zu, nicht frei = Vorhang zu, offen = nur der Umriss. Über andere steht kein Urteil, darum fehlt dort der Querbalken. Bei 90 Tagen ist ein Feld eine Woche und füllt sich von unten mit ihren freien Tagen.

## Seiten
- Vier Reiter: Start, Kalender, Vergleich, Ich. Nur der aktive trägt seinen Namen, die anderen nur ihr Symbol (mit `aria-label`).
- Oben eine Szene, darunter auf dem Boden alles zum Arbeiten. Der Boden schaut beim Öffnen immer ein Stück hervor, damit klar ist, dass es weitergeht.
- Sorten, Statistik und Karte sind volle Seiten hinter „Ich“ mit „Zurück“ oben links. Der Reiter „Ich“ bleibt dabei aktiv.
- Bande: alles steht im Vergleich, in „Ich“ nichts davon. Oben links Zeichen im gelben Kreis, Name und Mitgliederzahl, Antippen öffnet das Blatt mit Code, Ziel und Mitgliedern. Zeichen kommen aus der festen Liste in `bande.js`, einfarbig in `currentColor`. Vor dem Beitritt steht immer, was die Bande sieht und was nicht.
- Eingetragen wird immer im selben Blatt: Fenster oder Haus antippen, zählen oder „Frei“.
- Hinweise (Tage offen, Stand ohne Netz, Wartendes) stehen als leise Zeile am Himmel, gelb nur, wenn etwas zu klären ist. Wartende Tage tragen im Kalender einen Punkt neben der Zahl.
- In „Ich“ steht Seltenes (Sicherung, Karte, Vibration, Abmelden, Version) zugeklappt unter „Mehr“.
- Im Kalender bleibt oben eine Zeile für Hinweise und Fragezeichen frei. Auf dem kleinsten Handy steht dort auch der Monat.
- Was gewählt ist, steht nicht nur als Farbe da, sondern auch als `aria-pressed` oder `aria-current`. Der Fokus bleibt beim Neuzeichnen. Ziele mindestens 44 px.
- Mac (ab 821 px): dieselbe Stadt, breiter. Die Häuserreihe läuft über die ganze Breite, Häuser, Türme und Kater sind größer, Auswahl und Monat stehen nebeneinander, Blätter kommen von rechts, der Inhalt darunter steht zweispaltig.

## Rundgang, „Neu“ und Fragezeichen
- Das Fragezeichen steht auf jedem der vier Reiter am selben Platz oben rechts, unter der Aussparung, 44 px, ruhig in `--text-2`. Es verdeckt nie eine Zahl, einen Kater oder „Tage offen“. Es erklärt nur diesen Reiter und nur, was gerade zu sehen ist, und bietet den ganzen Rundgang an.
- Rundgang: höchstens fünf Schritte an echten Stellen, je Schritt ein kurzer Satz von Boris. Die Stelle bleibt hell mit gelbem Rand, alles andere wird dunkel. Die Karte liegt nie auf der Stelle. Ist Boris selbst die Stelle, sitzt kein zweiter auf der Karte.
- Nichts darunter lässt sich antippen, nichts wird eingetragen. „Überspringen“ geht immer (auch Esc) und zählt als gesehen.
- „Neu“ nach einem Update: höchstens drei Punkte, je ein Satz, mit „Zeigen“. Nur was man bemerkt. Wer mehrere Versionen verpasst hat, sieht das Wichtigste aus allen.
- Beides kommt zuletzt: nach Mitteilung, Einladungslink, Rückfragen und der Frage nach dem Namen, nur auf Start und in Ruhe.

## Vergleich: Siegertreppe
- Die ersten drei stehen auf Türmen (zu viert alle vier), in der Mitte der erste. Alle anderen sind Zeilen, ab etwa zehn gekürzt auf die Nächsten und die eigenen Nachbarn. Wer nichts eingetragen hat, kommt danach, wer die Art nicht zählt, ganz am Ende mit „zählt das nicht“.
- Der Platz richtet sich nur nach den freien Tagen. Gleiche Zahl = gleicher Platz, danach geht es lückenlos weiter: 1, 2, 2, 3, auch in der Challenge. „geteilt“ sagt nur die Sprachausgabe, zwei gleiche Zahlen zeigen es schon. Die Nummer steht nur bei den ersten drei und bei einem selbst: Wer hinten liegt, wird nicht vorgeführt.
- Der Platz hängt als kleines Schild am Turm, in den Zeilen neben dem Namen, die 1 in Gold. Auf dem Turm von Platz 1 weht eine goldene Fahne ohne Zahl (`fahne`), auch in der Challenge. Die Krone ist Zubehör und sagt nichts über den Platz.
- Unter jedem Turm stehen drei Zeilen auf gleicher Höhe: Zahl, Name, eine ruhige Zeile. Nichts bricht um, lange Namen enden mit „…“. In der ruhigen Zeile: Blitz mit Zahl = freie Tage in Folge, erst ab 2. Stift = vergangene Tage fehlen. Sonst bleibt sie leer. Die Zeilen der Liste genauso, die genaue Zahl („24/30“) steht im Zweiervergleich. Heute offen zählt nicht als fehlend.
- Der Mond (`zielMond`) füllt sich mit dem gemeinsamen Ziel der Bande, von rechts nach links. Ohne festes Ziel füllt ihn ein Vorschlag, der so heißt und nicht gefeiert wird. Ohne Bande ist er einfach ein Mond.
- Antippen vergleicht zu zweit (nächster Abschnitt). Sich selbst antippen: nur Boris antwortet.
- Eigener Platz: Am iPhone eine Leiste, solange die eigene Zeile nicht zu sehen ist. Die Seite endet über ihr, sie liegt nie auf einem Eintrag. Am Mac steht er links unter den Türmen, die dort stehen bleiben.
- Die Challenge ist eine Karte, alles dazu steht in ihrem Blatt.

## Zweiervergleich und Anstupsen
- Auf einen Blick: zwei Häuser, darunter beide Namen mit ihrer Farbe (du Gelb `#ffdf8a`, die andere Person Lila `#b3a4ff`), höchstens drei Zeilen, der Knopf. Auf dem iPhone 13 und SE ohne Scrollen. Die Namen bleiben beim Scrollen oben stehen.
- Je Zeile zwei Balken von der Mitte nach außen, im selben Maß. Der bessere Wert ist hell und fett, der andere ruhiger (`#a8997f`, `#8b80d6`, mindestens 3:1), bei Gleichstand beide hell. Nie Rot, nie ein Urteil in Worten.
- Zeilen: freie Tage, Serie (fehlt, wenn beide 0 haben), Schnitt pro Tag. Beim Schnitt ist weniger besser, es zählen nur eingetragene Tage. Hat jemand nichts eingetragen, steht „–“ und dort leuchtet keine Seite. Keine Summen: Die sind unfair, wenn jemand weniger einträgt.
- Fehlen Tage, steht der Stift mit Zahl („22/30“) am Namen.
- Ein Fenster antippen oder seitwärts ziehen: Tag und beide Werte erscheinen bei den Namen, nichts verschiebt sich. Hoch und runter gehört dem Blatt: scrollen, und von ganz oben nach unten ziehen schließt, auch auf einem Haus (`data-griff`).
- „Verlauf“ ist zugeklappt: bei 7 Tagen je Tag, sonst je Woche ein Balkenpaar, dazu der Schnitt je Wochentag. Keine Legenden, die Farben erklären die Namen, die Fenster das Fragezeichen im Kopf des Blatts (44 px, mit Abstand zum Schließen).
- Anstupsen: erst der Knopf, dann einer von vier festen Sprüchen, kein freier Text. Nie ein Vorwurf, nie eine Art. Danach steht ruhig „Heute angestupst“. Ob die andere Person Mitteilungen bekommt, verrät die App nie. Ohne Netz ist der Knopf gesperrt.
- Wer angestupst wurde, findet einen gelben Pfotenabdruck am eigenen Turm, in der eigenen Zeile und in der Leiste mit dem Platz, Boris freut sich einmal. Mehrere werden zusammengefasst („Mira und 2 weitere“).

## Challenge, Rückblick, Mitteilungen
- Die Challenge trägt Zeichen und Namen ihrer Art („Bier-Challenge“) und steht im Vergleich bei jeder Art, weil alle mitmachen können. Die Worte darin passen zur Art („ohne Bier“, „getrunken“).
- Wer eine Art noch nicht zählt, wird vor dem Einschalten gefragt. Der Hinweis zu Bier steht ruhig im selben Blatt, ohne Rot und ohne Sperre.
- Der Rückblick zeigt immer eine Art in ihrer Farbe. Auf dem Bild steht nichts von den anderen. Hinter Zahl und Text brennt kein Licht (`ohne` in `himmel`).
- Mitteilungen liest man auf dem Sperrbildschirm mit: Sie nennen nie, was jemand zählt. Absender ist Boris, bei einer Einladung und beim Anstupsen die Person. Anstupser kommen nur von 8 bis 22 Uhr. „Purrpose“ steht nie im Titel, das schreibt iOS dazu.

## Wischen
- Auf den Häusern blättert Wischen nur durch die Tage, auch am Ende der Reihe. Am Himmel darüber und auf allen anderen Seiten wechselt es den Reiter. Die Reihe fängt darum nur an, wo ein Haus steht (`pointer-events`).
- Am Mac geht dasselbe mit zwei Fingern auf dem Trackpad und mit den Pfeiltasten (Pos1 = ältester Tag, Ende = heute).
- Auf den Seiten hinter „Ich“ führt Wischen nach rechts zurück. Auf der Karte nur von den Rändern aus (je 28 px).
- Seite, Nachbar und Markierung der Tab-Leiste gleiten gemeinsam unter dem Finger, nur mit `transform`. Eine Feder ohne Nachschwingen rastet ein, am Anfang und Ende gibt die Seite zäh nach (15 %). Unter dem Finger wird nichts neu gezeichnet oder geladen.

## Warten
- Was auf dem Gerät liegt, steht sofort da. Neue Werte kommen leise nach: nichts springt, verliert den Fokus oder ändert sich unter dem Finger, beim Tippen oder in einem offenen Blatt. Einzige Ausnahme: Das Blatt zur Erinnerung zeigt nur noch den Stand, sobald ein anderes Gerät den Tag eingetragen hat.
- Ein Knopf, der auf den Server wartet, sagt nach 0,3 s, was passiert. Größe und Fokus bleiben, er wird nicht blass. Dauert es über 1 s, erscheint der Kater in einer Kapsel oben. Bei einer Rückfrage ruht er.
- Keine künstlichen Pausen, keine erfundenen Fortschrittsbalken.

## Bewegung
- Rückmeldung 140 ms, kleine Übergänge 160 bis 220 ms, Kurve `cubic-bezier(.23,1,.32,1)`. Die Seite wechselt über die Tab-Leiste sofort.
- Wird ein Tag frei, geht im Fenster flackernd das Licht an (0,7 s), der Kater hüpft.
- Symbole der Tab-Leiste bewegen sich beim Antippen einmal so, wie sie heißen: Start = Licht in der Tür, Kalender = die Häuser hüpfen nacheinander, Vergleich = der mittlere Turm wächst, Ich = der Kater legt den Kopf schief und blinzelt. Höchstens 0,7 s, nur `transform` und `opacity`, nie bei Bedienung per Tastatur.
- Ein Blatt von unten folgt am Kopf dem Finger. Zu geht es ab 30 % der Höhe (höchstens 160 px) oder mit Schwung.
- Boris lebt: blinzeln, Ohr, Schwanz, umsehen, putzen, strecken, gähnen, nach einem Licht tappen, auf Start auch einer Sternschnuppe nachschauen. Zufällig, mit Pausen von 1,6 bis 4,6 s, nie zwei zugleich, auf der ganzen Seite bewegt sich höchstens ein Kater. Schlafend atmet er ruhig.
- Angetippt antwortet er reihum auf vier Arten, im Schlaf auf vier leisere. Haltung und Aussehen fließen in 0,4 s ineinander, hinlegen und aufstehen in 0,5 s. Andere Augen kommen mit einem Lidschlag.
- Im Hintergrund, außerhalb des Bildes und bei „Weniger Bewegung“ läuft nichts, auch kein Zeitgeber.
- „Weniger Bewegung“: keine Bewegung, nur Farbe und Deckkraft.

## Maße
Handy-Grenze 820 px. `--hoch` ist die Höhe der App (Homescreen-App am iPhone: Bildschirmhöhe), darum kein `position: fixed` und kein `height: 100%` für feste Leisten. Kleinste geprüfte Größe: 320 × 568.

Icons und Ladebild entstehen aus `welt/figur.js` mit `node werkzeug/bilder.mjs`. Entwurf und App nebeneinander: `docs/screenshots/vergleich-iphone.png` und `vergleich-mac.png`, für den Vergleich `siegertreppe-*.png`. Zweiervergleich und Anstupsen: `zweiervergleich-v41.png`. Stand v40: `tuerme-v40.png`, `rundgang-v40.png`, `ich-vorher-nachher.png`.

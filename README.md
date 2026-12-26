# BeddlRush

![BeddlRush: Erdnüssli rast im Einkaufswagen durch den Laden](vorschau.jpg)

Vier Supermarkt-Spiele fürs iPhone, direkt im Browser. Spiel als Erdnüssli, Mandarinli oder eine freischaltbare Figur, sammle Rappen und knack den Highscore.

- **Bandgumper:** Spring per Tippen über die Kassenbänder und lande nur auf freien Stellen.
- **Wägelirase:** Sitz im Einkaufswagen und rase durch die Gänge. Wisch zum Ausweichen, Springen und Ducken.
- **Priis-Duell:** Zwei Produkte, ein Preis. Tipp auf das teurere.
- **BeddlBattle:** Du gegen einen Freund, live von Handy zu Handy. Das Glücksrad lost aus 24 Mini-Spielen aus, drei Siege gewinnen.

**Spielen:** https://sibop-mur.github.io/beddlrush/

**Nur BeddlBattle:** https://sibop-mur.github.io/beddlrush/beddlbattle/ (jedes Mini-Spiel einzeln, gegen den Computer oder mit Freunden)

**Alle Mini-Spiele mit Bildern:** [SPIELE.md](SPIELE.md)

Aufs iPhone als App: Link in Safari öffnen → Teilen → Zum Home-Bildschirm.

## Features

- Spielauswahl mit Vorschaubildern und eigenen Rekorden. Oben bleiben Zurück, Shop und Ton immer am gleichen Ort
- Figur wählen in einem eigenen Fenster, «Neu in …» zeigt, was sich geändert hat
- Bandgumper: Kassenbänder in Gegenrichtung, leere Bodenfelder, Spezial-Bänder (Stop & Go, Turbo, Wechsel), Warentrenner, Combos mit Flamme, Freezes (max. 3), Ladenwelten alle 25 Bänder
- Wägelirase: Themenbereiche Kühlecke, Night Shopping, Gemüse-Markt, Aktionstag, Bayram-Basar, Drogerie & Apotheke und im Dezember Weihnachtsmarkt, jeder mit eigener Musik, eigenen Hindernissen und eigenen Münzen
- Wägelirase: Überraschungen ab 1500 m (Ladenschluss, Ausverkauf, frisch geputzter Boden). Ab 2500 m wird es bis 6000 m langsam schneller und dichter, dafür zählt jeder Meter doppelt
- Wägelirase: Ladendetektiv, Rampen, Rekord-Linie, Rappen-Regen, Zweite Chance (je weiter, desto teurer) und Power-ups (Magnet, Schutzschild, x2, Sprungfedern, Rakete, Mystery-Box)
- Wägelirase zusammen (bisher nur auf der Testseite): Zu zweit auf derselben Strecke, wer einen Unfall baut, schaut zu und feuert an
- Priis-Duell: 154 Schweizer oder 200 deutsche Produkte (Flagge im Startfenster), 5 Stufen, Serien und 3 Herzen (keine offiziellen Preise eines Ladens)
- BeddlBattle: Link schicken oder fünfstelligen Code durchgeben, ein Konto braucht es nicht. 24 Mini-Spiele (Wägelirase, Bandgumper, Priis-Duell, Fangen, Müsterli, WC-Papier, Putschauto, Päärli, Schnäppli, Baguette-Ritter, Undercover, Taschenlampe, Kasse offen!, Glace-Hockey, Wackelturm, Bitzeli meh, Blitz-Stress, Kassen-Beat, Wägelischlange, Milchflut, Popcorn-Bomber, Käse-Curling, Kühlschrank-Kunst, Greifarm), keines kommt zweimal. Einmal pro Partie darf jede Person ein Spiel ablehnen (Veto)
- BeddlBattle: ab der zweiten Runde oft eine Sonderregel, bei 2:2 ein schnelleres Finale, Gemeinheiten für das andere Handy (Joghurt, Licht aus, Karton, Seifenboden, Grosseinkauf), Windschatten für die Person hinten, Kassenzettel, Revanche und eine Bilanz gegen jeden Namen
- Rappen-Shop mit Anprobe: Hüte, Kleider, Brillen, Bärte, Schmuck, Häute und Wägeli (vom Taxi bis zur Badewanne, jedes mit eigener Hupe)
- Freischaltbare Figuren: Baumnüssli, Zitröneli, Rüebli, Chriesi, Brokkoli, Avocädeli, Kassezetteli. Dazu vier, die nur in der Kiste stecken: Gipfeli, Fonduechäsli, Chili, Goldigs Eili. Jede hat eine eigene Eigenschaft
- Märkli-Karte: In jedem Spiel gibt es Märkli, 10 davon sind eine Kiste mit Rappen, Shop-Sachen oder einer Figur. Freigespielte Figuren kommen in der goldenen Kiste, Sprungspuren, Chläber und einige Outfits gibt es nur dort
- Score nach der Runde als Bild teilen, mit „Schlag mich“-Link direkt ins richtige Spiel
- Wägelirase: Schilder zeigen, wie weit die anderen aus der Rangliste gekommen sind
- Musik und Soundeffekte, mit einem Knopf ganz stumm. Konfetti bei neuem Rekord
- Rangliste pro Gerät und Spiel, optional gemeinsam für alle über Supabase (anonyme Spielerkonten)
- Installierbar als App (PWA) mit Offline-Modus, Grafik passt sich automatisch ans Gerät an

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Die Seite mit allen Fenstern und Knöpfen |
| `css/style.css` | Aussehen der Seite |
| `js/` | Das Spiel, aufgeteilt in kleine Dateien (Übersicht unten) |
| `config.js` | Supabase-Zugang für die gemeinsame Rangliste und das BeddlBattle (optional). `ohneRangliste: true` lässt nur das BeddlBattle zu, `probeSchilder` zeigt Beispiel-Namen im Wägelirase, `introImmer: true` zeigt das Intro bei jedem Öffnen, `probeKiste: true` gibt Kisten zum Ausprobieren, `einzeltest: true` zeigt im Menü den Knopf «Einzeltest» (alles für Testseiten). `nurBattle: true` öffnet statt der Spielauswahl gleich alle Mini-Spiele von BeddlBattle |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und App-Icon |
| `vorschau.jpg` | Titelbild, das WhatsApp und andere beim Verschicken des Links zeigen (Adresse steht in `index.html`) |
| `sw.js` | Offline-Modus |
| `produkte.js` | Schweizer Produktliste mit Richtpreisen fürs Priis-Duell |
| `produkte-de.js` | Deutsche Produktliste fürs Priis-Duell: 200 Produkte mit Preisen aus [Open Prices](https://prices.openfoodfacts.org) von Open Food Facts, Lizenz [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Die Datei steht unter derselben Lizenz |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste (Bandgumper) |
| `supabase-konten.sql` | Anonyme Spielerkonten: ein Eintrag pro Spieler, nur selbst verbesserbar (legt auch die Wägelirase-Rangliste an) |
| `supabase-duell.sql` | Gemeinsame Rangliste fürs Priis-Duell und Freigabe aller Figuren (nach den beiden anderen ausführen) |
| `supabase-namen.sql` | Prüft Namen auch in der Datenbank und erlaubt, den eigenen Namen zu ändern (nach `supabase-duell.sql` ausführen) |
| `fonts/` | Schrift Baloo 2 mit Lizenz (SIL Open Font License) |
| `ANLEITUNG.md` | Kurzanleitung |
| `SPIELE.md`, `doku/` | Übersicht aller Spiele mit Bildern, Strafen und Änderungen. Bei jeder Änderung an einem Spiel nachführen |
| `IDEEN.md` | Ideen, die noch nicht beschlossen sind |
| `test/` | Testseite: dasselbe Spiel mit Hilfen zum Ausprobieren und ohne gemeinsame Rangliste. Über «Einzeltest» startet jedes Mini-Spiel direkt, gegen den Computer oder ein zweites Handy |
| `beddlbattle/` | Eigene Seite nur für BeddlBattle: jedes Mini-Spiel einzeln oder die ganze Partie, gegen den Computer oder mit Freunden. Eine Kopie des Spiels mit eigenem Startbild, eigener `config.js`, eigenem Icon und ohne gemeinsame Rangliste |
| `werkzeug/seiten.py` | Baut `test/` und `beddlbattle/` nach einer Änderung am Spiel neu: `python3 werkzeug/seiten.py test` und `python3 werkzeug/seiten.py beddlbattle`. Solange es «Zusammen fahren» erst auf der Testseite gibt, entsteht `test/` auf einem eigenen Arbeitszweig |

### Aufbau von `js/`

Ohne Build-Schritt: Der Browser lädt die Dateien direkt als JavaScript-Module, gestartet wird mit `js/start.js`.

| Ordner | Inhalt |
|---|---|
| `kern/` | Spielstand, Leinwand, Gerätespeicher, Effekte und kleine Hilfen |
| `ton/` | Soundeffekte (`ton.js`), Musik (`musik.js`) und ein Wächter, der den Ton auf dem iPhone nach einem Anruf oder App-Wechsel wieder weckt und ihn auf Wunsch ganz abstellt (`wecker.js`) |
| `fortschritt/` | Rekorde, Rappen, Figuren mit Eigenschaften, Märkli-Karte und Shop |
| `rangliste/` | Ranglisten auf dem Gerät und gemeinsam (Supabase) |
| `zeichnen/` | Figuren, Outfits, Artikel, Rappen, Power-ups und Grundformen |
| `bandgumper/` | Bandgumper: Bänder, Ladenwelten, Ablauf, Bild |
| `waegelirase/` | Wägelirase: Regeln, Themenbereiche, Strecke, Ablauf, Bild |
| `priisduell/` | Priis-Duell: Länder mit Preisen (`laender.js`), Produktwahl, Ablauf, Packungen |
| `battle/` | BeddlBattle: Leitung von Handy zu Handy (`leitung.js`), Warteraum (`raum.js`), Ablauf einer Partie (`partie.js`) und je eine Datei pro Mini-Spiel. Gemeinsames: Spielfeld von oben mit Steuerkreis (`arena.js`), Fahrzeuge, die sich schubsen (`karren.js`), Laden von oben (`laden.js`), Kleinteile zum Zeichnen (`requisiten.js`), Punkte für mehrere Durchgänge (`durchgang.js`), Vorlagen und Bewertung der Zeichnungen (`vorlagen.js`), Gemeinheiten und Pannen (`gemein.js`, `pannen.js`). Ein neues Mini-Spiel wird in `spiele.js` angemeldet |
| `einzeltest/` | Mini-Spiele einzeln starten: Fenster mit allen Spielen (`fenster.js`), ein Computer, der jedes davon spielen kann (`computer.js`, `spieler.js`), der Knopf auf der Testseite (`start.js`) und das Startbild von `beddlbattle/` (`seite.js`). Das richtige Spiel lädt den Ordner nicht |
| `kiste/` | Kiste auspacken: Inhalt mit Chancen, Ablauf, Kiste, Auftritte der Figuren, Geräusche |
| `intro/` | Kurzes Intro beim ersten Öffnen am Tag, mit einem Tipp zu überspringen |
| `ui/` | Spielauswahl, Kopfzeile, Fenster und Eingabe |

Neue Dateien in `js/` auch in `index.html` (Vorausladen) und in `sw.js` (Offline-Modus) eintragen.

Das BeddlBattle läuft direkt von Handy zu Handy über Supabase Realtime (Broadcast). Ein zufälliger Code mit fünf Zeichen bestimmt den Raum; er steckt im Einladungslink und lässt sich auch eintippen. Dafür braucht es keine Tabelle, und es wird nichts gespeichert. Das Handy, das einlädt, lost die Runden aus und schickt sie fertig ans andere, damit beide genau dasselbe sehen.

Einrichtung der gemeinsamen Rangliste: siehe [ANLEITUNG.md](ANLEITUNG.md).

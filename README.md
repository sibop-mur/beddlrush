# BeddlRush

Endlose Supermarkt-Spiele fürs iPhone. Spiel als Erdnüssli, Mandarinli oder eine freischaltbare Figur, sammle Rappen und knack den Highscore.

- **Bandgumper:** Spring per Tippen über die Kassenbänder und lande nur auf freien Stellen.
- **Wägelirase:** Sitz im Einkaufswagen und rase durch die Gänge. Wisch zum Ausweichen, Springen und Ducken.
- **???:** ein geheimes drittes Spiel, nur mit Passwort.

**Spielen:** https://sibop-mur.github.io/beddlrush/

Aufs iPhone als App: Link in Safari öffnen → Teilen → Zum Home-Bildschirm.

## Features

- Spielauswahl mit Vorschaubildern und «Was ist neu»-Fenster
- Bandgumper: Kassenbänder in Gegenrichtung, leere Bodenfelder, Spezial-Bänder (Stop & Go, Turbo, Wechsel), Warentrenner, Combos mit Flamme, Freezes (max. 3), Ladenwelten alle 25 Bänder
- Wägelirase: Themenbereiche Kühlecke, Night Shopping, Gemüse-Markt, Aktionstag, Bayram-Basar, Drogerie & Apotheke und im Dezember Weihnachtsmarkt, jeder mit eigener Musik, eigenen Hindernissen und eigenen Münzen
- Wägelirase: Ladendetektiv, Rampen, Rekord-Linie, Rappen-Regen, Zweite Chance und Power-ups (Magnet, Schutzschild, x2, Sprungfedern, Rakete, Mystery-Box)
- Tagesaufgaben und Rappen-Shop mit Wägeli-Farben, Hüten und Start-Schild
- Freischaltbare Figuren: Baumnüssli, Zitröneli, Rüebli, Chriesi, Brokkoli
- Musik, Soundeffekte, Konfetti bei neuem Rekord
- Rangliste pro Gerät und Spiel, optional gemeinsam für alle über Supabase (anonyme Spielerkonten)
- Installierbar als App (PWA) mit Offline-Modus, Grafik passt sich automatisch ans Gerät an

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Das ganze Spiel |
| `config.js` | Supabase-Zugang für die gemeinsame Rangliste (optional) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und App-Icon |
| `sw.js` | Offline-Modus |
| `produkte.js` | Produktliste mit Richtpreisen für das geheime Spiel |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste (Bandgumper) |
| `supabase-konten.sql` | Anonyme Spielerkonten: ein Eintrag pro Spieler, nur selbst verbesserbar (legt auch die Wägelirase-Rangliste an) |
| `ANLEITUNG.md` | Kurzanleitung |

Einrichtung der gemeinsamen Rangliste: siehe [ANLEITUNG.md](ANLEITUNG.md).

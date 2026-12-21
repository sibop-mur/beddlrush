# BeddlRush

Endlose Supermarkt-Spiele fürs iPhone. Spiel als Erdnüssli, Mandarinli oder eine freischaltbare Figur, sammle Rappen und knack den Highscore.

- **Bandgumper:** Spring per Tippen über die Kassenbänder und lande nur auf freien Stellen.
- **Wägelirase (Beta):** Sitz im Einkaufswagen und rase durch die Gänge. Wisch zum Ausweichen, Springen und Ducken.

**Spielen:** https://sibop-mur.github.io/beddlrush/

Aufs iPhone als App: Link in Safari öffnen → Teilen → Zum Home-Bildschirm.

## Features

- Spielauswahl mit Vorschaubildern
- Kassenbänder in Gegenrichtung, leere Bodenfelder, Spezial-Bänder (Stop & Go, Turbo, Wechsel)
- Rappen-Münzen und Power-ups: Lupe, Sanduhr, Magnet, Schutzschild
- Combos mit Flamme und Sprüchen, Freezes (max. 3)
- Freischaltbare Figuren: Baumnüssli, Zitröneli, Rüebli
- Ladenwelten alle 25 Bänder: Frischmarkt, Weihnachtszeit, Nacht-Shopping
- Musik, Soundeffekte, Konfetti bei neuem Rekord
- Rangliste pro Gerät und Spiel, optional gemeinsam für alle über Supabase
- Installierbar als App (PWA) mit Offline-Modus

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Das ganze Spiel |
| `config.js` | Supabase-Zugang für die gemeinsame Rangliste (optional) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und App-Icon |
| `sw.js` | Offline-Modus |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste (Bandgumper) |
| `supabase-wagen.sql` | Datenbank-Tabelle für die Rangliste (Wägelirase) |
| `supabase-konten.sql` | Anonyme Spielerkonten: ein Eintrag pro Spieler, nur selbst verbesserbar (legt auch die Wägelirase-Rangliste an) |
| `supabase-update-2.1.sql` | Update für bestehende Ranglisten: erlaubt die neuen Figuren Chriesi und Brokkoli |
| `ANLEITUNG.md` | Kurzanleitung |

Einrichtung der gemeinsamen Rangliste: siehe [ANLEITUNG.md](ANLEITUNG.md).

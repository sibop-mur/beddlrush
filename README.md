# BeddlRush

Ein endloses Hüpfspiel im Supermarkt: Spiel als Erdnüssli, Mandarinli oder eine freischaltbare Figur und spring per Tippen über die Kassenbänder. Lande nur auf freien Stellen, sammle Rappen und Power-ups und knack den Highscore.

**Spielen:** https://sibop-mur.github.io/beddlrush/

Aufs iPhone als App: Link in Safari öffnen → Teilen → Zum Home-Bildschirm.

## Features

- Kassenbänder in Gegenrichtung, leere Bodenfelder, Spezial-Bänder (Stop & Go, Turbo, Wechsel)
- Rappen-Münzen und Power-ups: Lupe, Sanduhr, Magnet, Schutzschild
- Combos mit Flamme und Sprüchen, Freezes (max. 3)
- Freischaltbare Figuren: Baumnüssli, Zitröneli, Rüebli
- Ladenwelten alle 25 Bänder: Frischmarkt, Weihnachtszeit, Nacht-Shopping
- Musik, Soundeffekte, Konfetti bei neuem Rekord
- Rangliste pro Gerät, optional gemeinsam für alle über Supabase
- Installierbar als App (PWA) mit Offline-Modus

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Das ganze Spiel |
| `config.js` | Supabase-Zugang für die gemeinsame Rangliste (optional) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und App-Icon |
| `sw.js` | Offline-Modus |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste |
| `ANLEITUNG.md` | Schritt-für-Schritt-Anleitung |

Einrichtung der gemeinsamen Rangliste: siehe [ANLEITUNG.md](ANLEITUNG.md).

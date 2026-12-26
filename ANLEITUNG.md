# BeddlRush – Anleitung

## Spielen und aufs iPhone legen

1. **https://sibop-mur.github.io/beddlrush/** in **Safari** öffnen.
2. **Teilen** → **Zum Home-Bildschirm** → **Hinzufügen**.

Tipp: Lautlos-Schalter auf laut, sonst gibt es keine Musik.

## Nur BeddlBattle spielen

1. **https://sibop-mur.github.io/beddlrush/beddlbattle/** öffnen. Auch diese Seite lässt sich auf den Home-Bildschirm legen.
2. Auf ein Mini-Spiel oder auf **Ganze Partie** tippen.
3. **Gegen Computer** startet sofort. **Freund einladen** gibt dir einen Link und einen Code fürs andere Handy.

## Gemeinsame Rangliste (optional)

Ohne diesen Teil funktioniert das Spiel auch, die Rangliste gilt dann pro Gerät.

1. Auf **supabase.com** ein Konto erstellen und ein **neues Projekt** anlegen (Free-Plan, Region Zürich oder Frankfurt).
2. Unter **Authentication → Sign In / Providers** die Option **Allow anonymous sign-ins** einschalten. Damit bekommt jedes Gerät beim ersten Rekord unsichtbar ein anonymes Spielerkonto (ohne Name, E-Mail oder Passwort).
   Im **SQL Editor** zuerst den Inhalt von [`supabase.sql`](supabase.sql) einfügen und **Run** klicken, danach dasselbe mit [`supabase-konten.sql`](supabase-konten.sql) dann mit [`supabase-duell.sql`](supabase-duell.sql) und zuletzt mit [`supabase-namen.sql`](supabase-namen.sql). Das zweite Skript legt auch die Rangliste für den Wägelirase an und sorgt dafür, dass jeder Spieler genau einen Eintrag hat, den nur er selbst verbessern kann. Das dritte ergänzt die Rangliste fürs Priis-Duell; am Schluss muss dort dreimal `true` stehen.
3. Unter **Project Settings → API Keys** die **Project URL** und den **Publishable key** (bzw. „anon public“) kopieren.
4. In [`config.js`](config.js) beide Werte eintragen und speichern.

In `config.js` gehört **nur** der öffentliche Schlüssel. Ein **Secret key** bzw. **service_role** Key darf nie in dieses Repository.

## Dateien

| Datei | Wofür |
|---|---|
| `index.html`, `css/`, `js/` | Das Spiel (Aufbau siehe [README](README.md)) |
| `config.js` | Zugang zur gemeinsamen Rangliste (optional) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und Icon |
| `sw.js` | Offline-Modus |
| `beddlbattle/`, `test/` | Seite nur für BeddlBattle und Testseite, jede mit eigener `config.js` |
| `produkte.js` | Schweizer Produktliste mit Richtpreisen fürs Priis-Duell |
| `produkte-de.js` | Deutsche Produktliste fürs Priis-Duell, Preise aus Open Prices (Lizenz ODbL 1.0) |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste (Bandgumper) |
| `supabase-konten.sql` | Anonyme Spielerkonten: ein Eintrag pro Spieler, nur selbst verbesserbar (legt auch die Wägelirase-Rangliste an) |
| `supabase-duell.sql` | Gemeinsame Rangliste fürs Priis-Duell und Freigabe aller Figuren (nach den beiden anderen ausführen) |
| `supabase-namen.sql` | Prüft Namen auch in der Datenbank und erlaubt, den eigenen Namen zu ändern (nach `supabase-duell.sql` ausführen) |

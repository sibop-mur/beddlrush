# BeddlRush – Anleitung

## Spielen und aufs iPhone legen

1. **https://sibop-mur.github.io/beddlrush/** in **Safari** öffnen.
2. **Teilen** → **Zum Home-Bildschirm** → **Hinzufügen**.

Tipp: Lautlos-Schalter auf laut, sonst gibt es keine Musik.

## Gemeinsame Rangliste (optional)

Ohne diesen Teil funktioniert das Spiel auch, die Rangliste gilt dann pro Gerät.

1. Auf **supabase.com** ein Konto erstellen und ein **neues Projekt** anlegen (Free-Plan, Region Zürich oder Frankfurt).
2. Im **SQL Editor** den Inhalt von [`supabase.sql`](supabase.sql) einfügen und **Run** klicken. Danach dasselbe mit [`supabase-wagen.sql`](supabase-wagen.sql) für den Wägelirase. Wer die Tabellen schon vor Version 2.1 angelegt hat, führt einmal [`supabase-update-2.1.sql`](supabase-update-2.1.sql) aus, damit Chriesi und Brokkoli in die Rangliste dürfen.
3. Unter **Project Settings → API Keys** die **Project URL** und den **Publishable key** (bzw. „anon public“) kopieren.
4. In [`config.js`](config.js) beide Werte eintragen und speichern.

In `config.js` gehört **nur** der öffentliche Schlüssel. Ein **Secret key** bzw. **service_role** Key darf nie in dieses Repository.

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Das Spiel |
| `config.js` | Zugang zur gemeinsamen Rangliste (optional) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und Icon |
| `sw.js` | Offline-Modus |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste (Bandgumper) |
| `supabase-wagen.sql` | Datenbank-Tabelle für die Rangliste (Wägelirase) |
| `supabase-update-2.1.sql` | Update für bestehende Ranglisten: erlaubt die neuen Figuren Chriesi und Brokkoli |

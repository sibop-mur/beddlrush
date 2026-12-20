# BeddlRush als eigene Website mit App-Icon

Mit dieser Anleitung läuft BeddlRush auf einer eigenen, kostenlosen Website. Danach kannst du:

- das Spiel per Link an alle schicken, ohne Claude-Konto,
- es auf dem iPhone als **App-Icon** auf den Home-Bildschirm legen (Vollbild, funktioniert auch offline),
- eine **gemeinsame Rangliste für alle** nutzen (optional, mit Supabase).

Dauer: etwa 15 Minuten. Schritt 1 ist optional, die Website läuft bereits.

---

## Was in diesem Ordner liegt

| Datei | Wofür |
|---|---|
| `index.html` | Das Spiel |
| `config.js` | Hier kommen später die Supabase-Daten rein |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | App-Name und App-Icon |
| `sw.js` | Offline-Modus |
| `supabase.sql` | Datenbank-Tabelle für die Rangliste |
| `ANLEITUNG.md` | Diese Anleitung |

---

## Schritt 1 (optional): Gemeinsame Rangliste mit Supabase

Ohne diesen Schritt funktioniert alles, die Rangliste ist dann aber nur pro Gerät.

1. Gehe auf **supabase.com** und erstelle ein kostenloses Konto.
2. Klicke auf **New project**. Name z. B. `beddlrush`, ein Datenbank-Passwort wählen (gut aufbewahren), Region **Central EU (Frankfurt)** oder **Zurich** wenn angeboten. Auf **Create new project** klicken und 1–2 Minuten warten.
3. Links im Menü **SQL Editor** öffnen, den ganzen Inhalt der Datei `supabase.sql` einfügen und auf **Run** klicken. Es sollte „Success“ erscheinen.
4. Links auf **Project Settings → API** (oder **Data API**) gehen und zwei Werte kopieren:
   - **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - **anon public** Key (ein langer Text, der mit `eyJ` beginnt)
5. Öffne `config.js` mit einem Texteditor und trage beide Werte ein:

   ```js
   window.BEDDL_CONFIG = {
     supabaseUrl: 'https://abcdefgh.supabase.co',
     supabaseKey: 'eyJhbGciOi...'
   };
   ```

   Den **anon public** Key darfst du hier eintragen, der ist für Websites gedacht. Den **service_role** Key niemals verwenden.

---

## Schritt 2: Website (läuft bereits über GitHub Pages)

Das Spiel liegt in diesem GitHub-Repository und wird automatisch über **GitHub Pages** veröffentlicht:

**https://sibop-mur.github.io/beddlrush/**

Jede Änderung, die im Branch `main` landet, ist nach ein bis zwei Minuten online.

**Supabase-Daten eintragen (aus Schritt 1):** Auf GitHub die Datei `config.js` öffnen, oben rechts auf den Stift (Edit) klicken, die zwei Werte eintragen und unten auf **Commit changes** klicken. Kurz warten, fertig.

*Alternative ohne GitHub:* Den ganzen Ordner auf **app.netlify.com/drop** ziehen.

---

## Schritt 3: Aufs iPhone als App

1. Den Link **https://sibop-mur.github.io/beddlrush/** in **Safari** öffnen (nicht in einer anderen App).
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen und **Hinzufügen** tippen.

Jetzt hast du ein BeddlRush-Icon, das im Vollbild startet wie eine echte App. Tipp: Lautlos-Schalter auf laut stellen, sonst hörst du keine Musik.

---

## Rangliste aufräumen

Falls jemand schummelt oder einen unpassenden Namen einträgt: In Supabase links **Table Editor → scores** öffnen, die Zeile anklicken und löschen.

Hinweis: Weil das Spiel komplett im Browser läuft, könnte ein technisch versierter Spieler theoretisch einen erfundenen Score direkt an die Datenbank schicken. Für ein Spiel unter Freunden ist das in der Regel kein Problem, und du kannst solche Einträge jederzeit löschen.

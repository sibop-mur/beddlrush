// BeddlRush Offline-Modus: Spieldateien zwischenspeichern, Rangliste immer live laden.
// Neue Datei im Spiel? Unten und in index.html eintragen. Bei jeder Änderung die Versionsnummer erhöhen.
const CACHE = 'beddlrush-v31';
const FILES = [
  './',
  'index.html',
  'css/style.css',
  'fonts/baloo2-latin.woff2',
  'fonts/baloo2-latin-ext.woff2',
  'config.js',
  'produkte.js',
  'produkte-de.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'js/start.js',
  'js/kern/dom.js',
  'js/kern/effekte.js',
  'js/kern/farben.js',
  'js/kern/helfer.js',
  'js/kern/leinwand.js',
  'js/kern/speicher.js',
  'js/kern/zugang.js',
  'js/kern/zustand.js',
  'js/ton/musik.js',
  'js/ton/hupe.js',
  'js/ton/menumusik.js',
  'js/ton/ton.js',
  'js/ton/wecker.js',
  'js/fortschritt/profil.js',
  'js/fortschritt/shop.js',
  'js/fortschritt/maerkli.js',
  'js/fortschritt/talente.js',
  'js/rangliste/anzeige.js',
  'js/rangliste/claude.js',
  'js/rangliste/eintragen.js',
  'js/rangliste/gemeinsam.js',
  'js/rangliste/geraet.js',
  'js/rangliste/namen.js',
  'js/rangliste/supabase.js',
  'js/rangliste/verbinden.js',
  'js/zeichnen/artikel.js',
  'js/zeichnen/buehne.js',
  'js/zeichnen/chleber.js',
  'js/zeichnen/wagenseite.js',
  'js/waegelirase/modelle.js',
  'js/waegelirase/wirkung.js',
  'js/zeichnen/powerups.js',
  'js/zeichnen/einkauf.js',
  'js/zeichnen/figuren.js',
  'js/zeichnen/formen.js',
  'js/zeichnen/kistenfiguren.js',
  'js/zeichnen/huete.js',
  'js/zeichnen/muenzen.js',
  'js/zeichnen/outfit.js',
  'js/zeichnen/spur.js',
  'js/bandgumper/baender.js',
  'js/bandgumper/bild.js',
  'js/bandgumper/spiel.js',
  'js/bandgumper/welten.js',
  'js/waegelirase/bild.js',
  'js/waegelirase/boden.js',
  'js/waegelirase/detektiv.js',
  'js/waegelirase/hindernisse.js',
  'js/waegelirase/kamera.js',
  'js/waegelirase/namensschilder.js',
  'js/waegelirase/regeln.js',
  'js/waegelirase/sammeln.js',
  'js/waegelirase/spiel.js',
  'js/waegelirase/strecke.js',
  'js/waegelirase/ueberraschung.js',
  'js/waegelirase/regale.js',
  'js/waegelirase/umgebung.js',
  'js/waegelirase/ware.js',
  'js/waegelirase/wagen.js',
  'js/waegelirase/welten.js',
  'js/priisduell/auswahl.js',
  'js/priisduell/bildchen.js',
  'js/priisduell/etiketten.js',
  'js/priisduell/laender.js',
  'js/priisduell/packungen.js',
  'js/priisduell/spiel.js',
  'js/battle/arena.js',
  'js/battle/aufgaben.js',
  'js/battle/bandrennen.js',
  'js/battle/beat.js',
  'js/battle/bilanz.js',
  'js/battle/bild.js',
  'js/battle/bitzeli.js',
  'js/battle/blitz.js',
  'js/battle/bomber.js',
  'js/battle/curling.js',
  'js/battle/duo.js',
  'js/battle/durchgang.js',
  'js/battle/fangen.js',
  'js/battle/gemein.js',
  'js/battle/greifarm.js',
  'js/battle/hockey.js',
  'js/battle/karren.js',
  'js/battle/kasse.js',
  'js/battle/kunst.js',
  'js/battle/laden.js',
  'js/battle/leitung.js',
  'js/battle/milchflut.js',
  'js/battle/muesterli.js',
  'js/battle/paerli.js',
  'js/battle/pannen.js',
  'js/battle/partie.js',
  'js/battle/priis.js',
  'js/battle/putschauto.js',
  'js/battle/rad.js',
  'js/battle/raum.js',
  'js/battle/requisiten.js',
  'js/battle/ritter.js',
  'js/battle/runde.js',
  'js/battle/schlange.js',
  'js/battle/schnaeppli.js',
  'js/battle/spiel.js',
  'js/battle/spiele.js',
  'js/battle/szenen.js',
  'js/battle/taschenlampe.js',
  'js/battle/theke.js',
  'js/battle/turm.js',
  'js/battle/turmteile.js',
  'js/battle/undercover.js',
  'js/battle/vorlagen.js',
  'js/battle/wagenrennen.js',
  'js/battle/wcpapier.js',
  'js/kiste/ablauf.js',
  'js/kiste/auftritt.js',
  'js/kiste/bild.js',
  'js/kiste/inhalt.js',
  'js/kiste/kiste.js',
  'js/kiste/klang.js',
  'js/intro/ablauf.js',
  'js/intro/bild.js',
  'js/ui/auswahl.js',
  'js/ui/battlefenster.js',
  'js/ui/eingabe.js',
  'js/ui/fenster.js',
  'js/ui/figurenwahl.js',
  'js/ui/forderung.js',
  'js/ui/infofenster.js',
  'js/ui/kopfzeile.js',
  'js/ui/laenderwahl.js',
  'js/ui/maerklikarte.js',
  'js/ui/namensfeld.js',
  'js/ui/neuigkeiten.js',
  'js/ui/shopfenster.js',
  'js/ui/teilen.js',
  'js/ui/vorschau.js',
];

// Alle Dateien frisch vom Server holen, nicht aus dem Browser-Zwischenspeicher: so passen sie immer zusammen
self.addEventListener('install', e => {
  const fresh = FILES.map(f => new Request(f, { cache: 'reload' }));
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(fresh))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Netz zuerst (damit Updates sofort ankommen), sonst aus dem Zwischenspeicher
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const r = await fetch(request, { cache: 'no-cache' });
    if (r.ok) cache.put(request, r.clone());
    return r;
  } catch (e) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    if (request.mode === 'navigate') return cache.match('index.html');
    throw e;
  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Rangliste direkt aus dem Netz
  e.respondWith(networkFirst(e.request));
});

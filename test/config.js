// Testseite für das Duell: gemeinsame Rangliste aus, eigener Spielstand
window.BEDDL_CONFIG = {
  supabaseUrl: 'https://rgpsroescedsvzzzaoyo.supabase.co',
  supabaseKey: 'sb_publishable_-qhV2fLfuX3OSWqd0N2QnA_V0G_hNYE',
  ohneRangliste: true,
  introImmer: true, // Intro bei jedem Öffnen statt einmal pro Tag
  probeKiste: true, // Knöpfe im Märkli-Fenster, mit denen man jede Kiste ausprobieren kann
  einzeltest: true, // Knopf im Menü, mit dem man jedes Mini-Spiel von BeddlBattle einzeln starten kann
  // Beispiele für die Namensschilder im Wägelirase, weil die gemeinsame Rangliste hier aus ist
  probeSchilder: [{ n: 'Anna', b: 1600, c: 'mand' }, { n: 'Beat', b: 900, c: 'avo' }, { n: 'Cleo', b: 420, c: 'chri' }, { n: 'Dora', b: 150, c: 'nuss' }],
};

// Gleiche Adresse wie das richtige Spiel: Rekorde und Rappen von dort bleiben unberührt.
// Nur der Musik-Knopf gilt überall gleich: Wer die Musik im richtigen Spiel ausschaltet, will sie auch hier nicht hören
const MUSIC = 'beddlrush-music';
try {
  // früher hatte die Testseite ihren eigenen Musik-Knopf
  if (localStorage.getItem('test-' + MUSIC) === '0') localStorage.setItem(MUSIC, '0');
  localStorage.removeItem('test-' + MUSIC);
} catch (e) {} // Speicher gesperrt
for (const f of ['getItem', 'setItem', 'removeItem']) {
  const original = Storage.prototype[f];
  Storage.prototype[f] = function (key, ...rest) {
    return original.call(this, key === MUSIC ? key : 'test-' + key, ...rest);
  };
}

// Zum Ausprobieren: alle Figuren mit einem Ziel offen und genug Rappen für den ganzen Shop
if (!localStorage.getItem('beddlrush-stats')) {
  const open = { bestPts: 500, bestBand: 50, bestCombo: 12, bestRunCoins: 100, bestDuel: 15, bestDuelSerie: 10 };
  localStorage.setItem('beddlrush-stats', JSON.stringify({ ...open, coins: 150, bonus: 60000 }));
}

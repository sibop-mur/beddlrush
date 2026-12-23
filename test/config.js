// Testseite für das Duell: gemeinsame Rangliste aus, eigener Spielstand
window.BEDDL_CONFIG = {
  supabaseUrl: 'https://rgpsroescedsvzzzaoyo.supabase.co',
  supabaseKey: 'sb_publishable_-qhV2fLfuX3OSWqd0N2QnA_V0G_hNYE',
  ohneRangliste: true,
  introImmer: true, // Intro bei jedem Öffnen statt einmal pro Tag
};

// Gleiche Adresse wie das richtige Spiel: Rekorde und Rappen von dort bleiben unberührt
for (const f of ['getItem', 'setItem', 'removeItem']) {
  const original = Storage.prototype[f];
  Storage.prototype[f] = function (key, ...rest) {
    return original.call(this, 'test-' + key, ...rest);
  };
}

// Zum Ausprobieren: alle Figuren offen und genug Rappen für den ganzen Shop
if (!localStorage.getItem('beddlrush-stats')) {
  const open = { bestPts: 500, bestBand: 50, bestCombo: 12, bestRunCoins: 100, bestDuel: 15, bestDuelSerie: 10 };
  localStorage.setItem('beddlrush-stats', JSON.stringify({ ...open, coins: 150, bonus: 60000 }));
}

// Seite nur für BeddlBattle: jedes Mini-Spiel einzeln, gegen den Computer oder mit jemandem am anderen Handy.
// Derselbe öffentliche Zugang wie im Spiel selber. NIE den Secret key (sb_secret_…) oder service_role eintragen.
window.BEDDL_CONFIG = {
  supabaseUrl: 'https://rgpsroescedsvzzzaoyo.supabase.co',
  supabaseKey: 'sb_publishable_-qhV2fLfuX3OSWqd0N2QnA_V0G_hNYE',
  ohneRangliste: true,
  nurBattle: true, // Startbild mit allen Mini-Spielen statt der Spielauswahl
};

// Gleiche Adresse wie das richtige Spiel: Dessen Spielstand bleibt unberührt. Name und Aussehen der Figur kommen von dort,
// und der Musik-Knopf gilt überall gleich: Wer die Musik im richtigen Spiel ausschaltet, will sie auch hier nicht hören
(() => {
  const read = key => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null; // Speicher gesperrt
    }
  };
  const music = 'beddlrush-music';
  try {
    // früher hatte diese Seite ihren eigenen Musik-Knopf
    if (read('battle-' + music) === '0') localStorage.setItem(music, '0');
    localStorage.removeItem('battle-' + music);
  } catch (e) {} // Speicher gesperrt
  const [name, stats] = ['beddlrush-name', 'beddlrush-stats'].map(read);
  for (const f of ['getItem', 'setItem', 'removeItem']) {
    const original = Storage.prototype[f];
    Storage.prototype[f] = function (key, ...rest) {
      return original.call(this, key === music ? key : 'battle-' + key, ...rest);
    };
  }
  if (name && !read('beddlrush-name')) localStorage.setItem('beddlrush-name', name);
  if (stats) localStorage.setItem('beddlrush-stats', stats);
})();

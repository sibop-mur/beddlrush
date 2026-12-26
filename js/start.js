// Startpunkt: Spiele anmelden, Spielstand laden, Bildschleife
import { $ } from './kern/dom.js';
import { load } from './kern/speicher.js';
import { mode, band, setBand, setBattle, setMode, games } from './kern/zustand.js';
import { resize, watchSize, watchQuality } from './kern/leinwand.js';
import { musicTick } from './ton/musik.js';
import { isUnlocked } from './fortschritt/profil.js';
import { connectBoards } from './rangliste/verbinden.js';
import { continueBelts, newBandState } from './bandgumper/baender.js';
import { bandOver, bandGame, bandHud } from './bandgumper/spiel.js';
import { runGame } from './waegelirase/spiel.js';
import { duelGame } from './priisduell/spiel.js';
import { battleGame } from './battle/spiel.js';
import { playIntro, closeIntro, introCovers } from './intro/ablauf.js';
import { crateOpen } from './kiste/ablauf.js';
import { NEWS_VERSION, showNews } from './ui/neuigkeiten.js';
import { drawModePreviews } from './ui/vorschau.js';
import { setModeUI, showModes } from './ui/auswahl.js';
import { openInvite } from './ui/battlefenster.js';
import { openChallenge, watchGoal } from './ui/forderung.js';
import { buildPick, setChar } from './ui/figurenwahl.js';
import { pause, bindInput } from './ui/eingabe.js';
import { trackNow, updateTop } from './ui/kopfzeile.js';

// Einstellungen aus config.js: einzeltest = Testseite, nurBattle = Seite nur für BeddlBattle. Beides liegt in js/einzeltest
const { einzeltest, nurBattle } = window.BEDDL_CONFIG || {};

let lastFrame = 0;

function loop(t) {
  watchQuality((t - lastFrame) / 1000);
  const dt = Math.min(0.05, (t - lastFrame) / 1000 || 0);
  lastFrame = t;
  updateTop();
  if (!introCovers() && !crateOpen()) {
    const g = games[mode];
    g.update(dt);
    watchGoal();
    g.draw();
  }
  requestAnimationFrame(loop);
}

function boot(data) {
  setBand(newBandState('nuss'));
  setBattle({ phase: 'menu' });
  if (data && data.S && data.S.p && data.S.belts && data.S.belts.length) {
    const keep = data.S;
    setBand(Object.assign(newBandState(keep.char), keep));
    continueBelts();
    if (typeof data.name === 'string') $('name').value = data.name;
  }
  if (!isUnlocked(band.char)) band.char = 'nuss';
  buildPick();
  setChar(band.char);
  if (band.phase === 'play' || band.phase === 'pause') {
    band.phase = 'play';
    pause();
  } else if (band.phase === 'dead' || band.phase === 'over') {
    band.phase = 'dead';
    band.deadT = 1;
    bandOver();
  } else {
    setBand(newBandState(band.char));
    $('ov').hidden = true;
  }
  if (nurBattle) setMode('battle');
  setModeUI();
  bandHud();
  resize();
  requestAnimationFrame(loop);
  connectBoards();
  if (nurBattle) {
    // öffnet seine eigene Auswahl. Bis es so weit ist, verdeckt das Intro alles
    import('./einzeltest/seite.js').catch(showModes).finally(closeIntro);
  } else if (band.phase === 'menu') {
    showModes();
    const invited = openInvite() || openChallenge();
    if (!invited && load('beddlrush-news') !== NEWS_VERSION) showNews();
    // wer über einen Link von Freunden kommt oder schon mittendrin war, will gleich weiter
    if (invited || data?.S) closeIntro();
    else playIntro();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!$('modes').hidden) drawModePreviews();
      });
    }
  } else closeIntro();
}

Object.assign(games, { band: bandGame, wagen: runGame, duell: duelGame, battle: battleGame });
bindInput();
watchSize();
setInterval(() => musicTick(trackNow()), 40);

// Offline-Modus auf der eigenen Website (nicht bei Claude)
try {
  if (
    'serviceWorker' in navigator &&
    location.protocol === 'https:' &&
    window.top === window &&
    !/claude/.test(location.hostname)
  ) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
} catch (e) {}

// Claude lädt die Seite nach einer Änderung neu: Spielstand mitgeben und danach weiterspielen
window.claude?.hot?.snapshot?.(() => ({ S: band, name: $('name').value }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});

// Nur auf der Testseite: Auswahl, mit der man jedes Mini-Spiel einzeln starten kann
if (einzeltest) import('./einzeltest/start.js');

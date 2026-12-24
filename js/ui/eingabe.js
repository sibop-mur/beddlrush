// Knöpfe, Tasten und Wischen
import { $, stage } from '../kern/dom.js';
import { mode, games } from '../kern/zustand.js';
import { unlockAudio, arpeggio } from '../ton/ton.js';
import { musicOn, setMusic } from '../ton/musik.js';
import { profile, saveProfile, spend } from '../fortschritt/profil.js';
import { START_SHIELD_PRICE, MAX_SHIELDS } from '../fortschritt/shop.js';
import { clearLastEntry } from '../rangliste/geraet.js';
import { setView } from '../rangliste/anzeige.js';
import { endChance } from '../waegelirase/spiel.js';
import { answer } from '../priisduell/spiel.js';
import { chooseItem } from '../chassechampf/spiel.js';
import { bindName } from './namensfeld.js';
import { showNews, closeNews } from './neuigkeiten.js';
import { CLOSE, goBack } from './kopfzeile.js';
import { showModes, pickMode } from './auswahl.js';
import { openShop, closeShop, renderShop } from './shopfenster.js';
import { INFO_WINDOWS, openInfo, closeInfo } from './infofenster.js';
import { bindStamps } from './maerklikarte.js';
import { bindCountries } from './laenderwahl.js';
import { bindDuelWindow } from './duellfenster.js';
import { openChallenge } from './forderung.js';
import { shareScore, copyShareText, closeShareWindow } from './teilen.js';

export function pause() {
  games[mode].pause();
}

const onClick = (id, fn) => $(id).addEventListener('click', fn);

// Knöpfe, die auch gleich den Ton freischalten (das erlauben Browser erst nach einem Tippen)
const onTap = (id, fn) =>
  onClick(id, () => {
    unlockAudio();
    fn();
  });

function bindRanking() {
  onClick('tAll', () => setView('all'));
  onClick('tDev', () => setView('dev'));
  bindName();
}

function bindMenu() {
  onTap('go', () => {
    const g = games[mode];
    if (g.paused()) g.resume();
    else {
      clearLastEntry();
      g.start();
    }
  });
  onTap('music', () => setMusic(!musicOn));
  onClick('pause', pause);
  // Runde aus der Pause heraus beenden: Punkte zählen, ohne Punkte geht es gleich zur Auswahl
  onTap('quit', () => {
    const g = games[mode];
    if (!g.paused()) return;
    if (g.result().s > 0) g.quit();
    else showModes();
  });
  onTap('back', goBack);
  onClick('newsLink', showNews);
  onTap('newsOk', closeNews);
  document.querySelectorAll('#mgrid .mode[data-m]').forEach(b =>
    b.addEventListener('click', () => {
      pickMode(b.dataset.m);
    }),
  );
}

function bindShop() {
  onTap('shopB', openShop);
  onTap('shopOk', closeShop);
  onClick('sShB', () => {
    if (profile.startShield < MAX_SHIELDS && spend(START_SHIELD_PRICE)) {
      profile.startShield++;
      saveProfile();
      arpeggio([523, 784, 1047], 70);
    }
    renderShop();
  });
}

function bindInfo() {
  onClick('rankB', () => openInfo('rankW'));
  onClick('endR', () => openInfo('rankW'));
  onClick('helpB', () => openInfo('helpW'));
  onClick('figB', () => openInfo('figW'));
  for (const id of INFO_WINDOWS) {
    const ok = $(id).querySelector('.ok');
    ok.addEventListener('click', () => closeInfo(id));
  }
}

function bindShare() {
  onClick('share', shareScore);
  addEventListener('hashchange', openChallenge);
  onClick('shCopy', copyShareText);
  onClick('shOk', closeShareWindow);
}

function bindDuel() {
  onClick('dA', () => answer('A'));
  onClick('dB', () => answer('B'));
}

function bindChamp() {
  [...$('chHand').children].forEach((b, i) =>
    b.addEventListener('click', () => {
      chooseItem(i);
      b.blur(); // sonst drückt die Leertaste den Knopf, statt zu werfen
    }),
  );
}

// Ziehen auf dem Spielfeld (Spiele mit drag): nur der erste Finger zählt
function bindDrag() {
  let finger = null;
  const at = e => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  stage.addEventListener('pointerdown', e => {
    const { drag } = games[mode];
    if (!drag || finger !== null || e.target.closest(OVER_STAGE)) return;
    e.preventDefault();
    finger = e.pointerId;
    try {
      stage.setPointerCapture(finger); // weiterziehen, auch wenn der Finger das Feld verlässt
    } catch (err) {}
    drag.down(...at(e));
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId === finger) games[mode].drag?.move(...at(e));
  });
  const end = what => e => {
    if (e.pointerId !== finger) return;
    finger = null;
    games[mode].drag?.[what]();
  };
  stage.addEventListener('pointerup', end('up'));
  stage.addEventListener('pointercancel', end('cancel'));
}

// Fenster und Knöpfe über dem Spielfeld
const OVER_STAGE = '#ov,#modes,#news,#shop,#shareW,#chance,.info,#chHand,#chSay';

// Tippen und Wischen auf dem Spielfeld
function bindTouch() {
  let swipeStart = null; // angefangene Wischbewegung
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest(OVER_STAGE)) return;
    unlockAudio();
    const g = games[mode];
    if (!g.tap) return;
    e.preventDefault();
    if (g.swipes) swipeStart = { x: e.clientX, y: e.clientY, done: false };
    else g.tap();
  });
  stage.addEventListener('pointermove', e => {
    if (!swipeStart || swipeStart.done || !games[mode].swipes) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    if (Math.hypot(dx, dy) <= 26) return;
    swipeStart.done = true;
    if (Math.abs(dx) > Math.abs(dy)) games[mode].swipe(dx > 0 ? 'r' : 'l');
    else games[mode].swipe(dy > 0 ? 'd' : 'u');
  });
  stage.addEventListener('pointerup', () => {
    if (swipeStart && !swipeStart.done && games[mode].swipes) games[mode].tap();
    swipeStart = null;
  });
  stage.addEventListener('pointercancel', () => {
    swipeStart = null;
  });
}

function bindKeys() {
  const drive = () => endChance(true);
  const giveUp = () => endChance(false);
  // ein offenes Fenster bekommt die Tasten vor dem Spiel
  const windowKeys = {
    ...Object.fromEntries(Object.entries(CLOSE).map(([id, close]) => [id, { Escape: close }])),
    chance: { Escape: giveUp, n: giveUp, Enter: drive, ' ': drive },
  };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const open = Object.keys(windowKeys).find(id => !$(id).hidden);
    if (open) {
      const action = windowKeys[open][e.key];
      if (action) {
        e.preventDefault();
        action();
      }
      return;
    }
    games[mode].key(e);
    if (e.key === 'Escape' || e.key === 'p') pause();
  });
}

export function bindInput() {
  bindRanking();
  bindMenu();
  bindShop();
  bindInfo();
  bindCountries();
  bindStamps();
  bindShare();
  onTap('chYes', () => endChance(true));
  onTap('chNo', () => endChance(false));
  bindDuel();
  bindChamp();
  bindDuelWindow();
  bindTouch();
  bindDrag();
  bindKeys();
  // Menümusik: der erste Tipp irgendwo schaltet den Ton frei. Ist sie aus, stört das Menü keine andere Musik auf dem Handy
  addEventListener('pointerup', () => musicOn && unlockAudio());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
}

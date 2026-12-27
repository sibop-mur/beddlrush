// BeddlBattle: Verbindung zum Rest des Spiels. Reicht Bild, Finger und Tasten an das weiter, was in der Partie gerade läuft
import { battle, setBattle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { drawConfetti, shakeCanvas, updateFx } from '../kern/effekte.js';
import { totalWins } from './bilanz.js';
import { RED, drawPill, drawScore } from './bild.js';
import { WINS, game, openReceipt, updateMatch } from './partie.js';
import { net, roomView } from './raum.js';
import { drawSunny, drawWheel, wheelSound } from './rad.js';
import { drawCountdown, drawEnd, drawGo, drawRoundResult } from './szenen.js';
import { COUNT, GAMES } from './spiele.js';

const live = () => battle.phase === 'spiel';
const onField = () => ['los', 'spiel', 'fazit'].includes(battle.phase);

function update(dt) {
  if (battle.phase === 'menu') return;
  updateMatch(dt);
  if (battle.phase === 'rad') wheelSound(dt);
  if (battle.phase === 'spiel' || battle.phase === 'fazit') {
    game().update(dt * battle.speed);
    if (game().ownFx) return; // bewegt Konfetti und Schleifen selber
  }
  updateFx(dt);
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (battle.phase === 'menu') {
    drawSunny(W / 2, H * 0.4);
    return;
  }
  if (battle.phase === 'ende') drawEnd();
  else {
    if (onField()) {
      shakeCanvas();
      game().draw();
    } else if (GAMES[battle.key]) drawWheel();
    else drawSunny(W / 2, H * 0.4); // gibt es nicht auf dem Glücksrad
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (battle.phase === 'los') drawCountdown();
    if (battle.phase === 'spiel') drawGo(battle.t);
    if (battle.phase === 'fazit') drawRoundResult();
    if (onField() && game().drawTop) game().drawTop();
    else drawScore();
    drawHint();
  }
  drawConfetti();
}

// Warum es gerade nicht weitergeht
function drawHint() {
  const { foe, lost, away, waitT } = battle;
  const txt = lost ? 'Verbindung stockt …' : away ? `${foe.n} ist kurz weg …` : waitT > 1 ? `Warte auf ${foe.n} …` : '';
  if (txt) drawPill(txt, H * 0.5, { size: 20, bg: lost ? RED : undefined });
}

const wins = n => `${n} ${n === 1 ? 'Sieg' : 'Siege'}`;

export const battleGame = {
  name: 'BeddlBattle',
  intro: `${COUNT} Mini-Spiele gegen Freunde, live übers Handy.`,
  help: [
    [
      'So geht es',
      [
        'Schick den Link oder den Code. Die andere Person braucht kein Konto',
        `Das Glücksrad lost jede Runde eines der ${COUNT} Spiele aus`,
        'Veto: Einmal pro Partie darf jede Person ein Spiel ablehnen, dann dreht das Rad nochmals',
        `Wer zuerst ${WINS} Runden gewinnt, gewinnt die Partie`,
        'Ab Runde 2 gibt es oft eine Sonderregel, im Finale läuft alles schneller',
      ],
    ],
    ['Die Spiele', Object.values(GAMES).map(g => `${g.name}: ${g.goal}`)],
    [
      'Gemeinheiten',
      [
        'In der Wägelirase und im Bandgumper liegen rosa Säckli',
        'Sie schicken der anderen Person Joghurt, einen Karton oder machen das Licht aus',
        'In der Wägelirase gibt es auch Seifenboden (man rutscht eine Spur zu weit) und Grosseinkauf (lenkt schwer, springt kaum)',
        'Im Müsterli verrätst du die andere Person mit «Psst!» dem Detektiv',
        'Im Kassen-Beat fliegt ihr ein Joghurt vors Gesicht, wenn dir eine lange Serie gelingt',
      ],
    ],
    [
      'Wägelirase zu zweit',
      [
        'Nach einem Unfall klemmt kurz ein Rad und zieht zur Seite: Lenk dagegen',
        'Auf dem Seifenboden sofort zurücklenken, dann bleibst du in der Spur',
        'Wer hinten liegt, findet mehr Säckli und fährt im Windschatten schneller',
      ],
    ],
    [
      'Belohnung',
      [
        '1 Märkli pro gewonnene Runde und 1 für den Sieg',
        'Dein Handy merkt sich, wie es gegen jeden Namen steht',
        'Die Eigenschaften der Figuren sind aus, damit es fair ist',
      ],
    ],
  ],
  best: () => (totalWins() ? wins(totalWins()) : ''),
  before: '',
  after: '',
  open: () => roomView().open?.(), // Warteraum statt Startfenster
  reset() {
    if (!net) setBattle({ phase: 'menu' });
  },
  start() {},
  update,
  draw,
  playing: () => battle.phase !== 'menu' && !battle.shown,
  paused: () => false,
  // Anhalten geht zu zweit nicht: Es öffnet sich nur ein kleines Fenster zum Aufgeben
  pause() {
    if (!document.hidden && battleGame.playing() && battle.phase !== 'ende') roomView().menu?.(true);
  },
  resume() {},
  quit() {},
  result: () => ({ s: 0, b: 0 }),
  // das Wischen braucht nur, wer es braucht: Sonst zählt schon das Berühren
  get swipes() {
    return live() && !!game().swipes;
  },
  swipe: dir => live() && game().swipe?.(dir),
  tap() {
    if (battle.phase === 'ende' && battle.t > 1) openReceipt();
    else if (live()) game().tap?.();
  },
  touch: {
    down: (x, y, id) => live() && game().down?.(x, y, id),
    move: (x, y, id) => live() && game().move?.(x, y, id),
    up: id => onField() && game().up?.(id),
  },
  key(e) {
    if (live()) game().key?.(e);
    else if (battle.phase === 'ende' && (e.key === ' ' || e.key === 'Enter')) openReceipt();
  },
  keyUp: e => onField() && game().keyUp?.(e),
  track: () => (onField() && game().track?.()) || 'battle',
  musicLevel: () => (onField() && game().musicLevel?.()) || (battle.phase === 'ende' ? 4 : 2),
};

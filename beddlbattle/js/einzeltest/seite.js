// Seite nur für BeddlBattle: Statt der Spielauswahl kommen gleich alle Mini-Spiele. js/start.js lädt diese Datei nur,
// wenn in config.js nurBattle: true steht. Shop, Rekorde, Kisten und Neuigkeiten gibt es hier nicht, dafür alle Figuren.
import { $ } from '../kern/dom.js';
import { band } from '../kern/zustand.js';
import { CHARS, unlockChar } from '../fortschritt/profil.js';
import { CODE_LENGTH } from '../battle/raum.js';
import { lineAvailable } from '../battle/leitung.js';
import { battleGame } from '../battle/spiel.js';
import { setModeUI, showModes } from '../ui/auswahl.js';
import { joinRoom, openInvite, readCode } from '../ui/battlefenster.js';
import { buildPick } from '../ui/figurenwahl.js';
import { openInfo } from '../ui/infofenster.js';
import { drawCharIcon } from '../zeichnen/figuren.js';
import { WHOLE, button, el, grid, icon, titleOf } from './bausteine.js';
import { openGame } from './fenster.js';

// Beitreten mit einem Code, den man per Telefon oder am Tisch bekommen hat
function codeForm() {
  const input = el('input#etCode', {
    placeholder: 'Code',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: false,
    enterKeyHint: 'go',
  });
  const go = el('button', { textContent: 'Los', disabled: true });
  const label = el('label', { textContent: 'Code bekommen?', htmlFor: 'etCode' });
  const form = el('form.modetest#etJoin', {}, label, input, go);
  const show = code => {
    input.value = code.toUpperCase();
    go.disabled = code.length < CODE_LENGTH;
  };
  input.addEventListener('input', () => show(readCode(input.value)));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const code = readCode(input.value);
    if (code.length < CODE_LENGTH) return;
    input.blur();
    show('');
    joinRoom(code);
  });
  form.hidden = !lineAvailable();
  return form;
}

function wholeMatch() {
  const b = button('.modetest.etwhole', '', () => openGame(WHOLE));
  const text = el('span', {}, el('b', { textContent: titleOf(WHOLE) }), 'Das Glücksrad lost aus. Drei Siege gewinnen.');
  b.append(icon(WHOLE, 76), text);
  return b;
}

// Knopf in der Kopfzeile, wo sonst der Shop ist: die eigene Figur
function figureButton() {
  const canvas = el('canvas', { width: 104, height: 104 });
  const name = el('b');
  const b = el('button.modetest#etFig', { type: 'button', onclick: () => openInfo('figW') }, canvas, name);
  const show = () => {
    drawCharIcon(canvas, band.char, false);
    name.textContent = CHARS[band.char].n;
    b.setAttribute('aria-label', `Figur wechseln, gewählt: ${CHARS[band.char].n}`);
  };
  // gewählt wird im Fenster figW, auch vom Warteraum aus
  const watch = new MutationObserver(show);
  for (const id of ['modes', 'figW']) watch.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  $('shopB').before(b);
  show();
}

const HELP = [
  'Tipp auf ein Spiel, dann auf «Gegen Computer» oder «Freund einladen»',
  'Freund einladen: Du bekommst einen Link und einen Code, ein Konto braucht es nicht',
  'Nach der Runde geht es mit «Nochmal» oder «Anderes Spiel» weiter, ihr bleibt verbunden',
  'Das Häkchen zeigt, was du auf diesem Handy schon gespielt hast',
];
battleGame.help = [
  ['Einzelne Spiele', HELP],
  ...battleGame.help
    .filter(([title]) => title !== 'Belohnung') // Märkli gibt es hier nicht
    .map(([title, lines]) => [title === 'So geht es' ? 'Ganze Partie' : title, lines]),
];
setModeUI();

for (const k of Object.keys(CHARS)) unlockChar(k);
buildPick();
document.body.classList.add('etseite');
figureButton();
$('mgrid').replaceChildren();
$('mgrid').before(wholeMatch(), codeForm(), el('h3.modetest', { textContent: 'Oder ein einzelnes Spiel' }));
$('mgrid').after(grid(openGame));
showModes();
openInvite();

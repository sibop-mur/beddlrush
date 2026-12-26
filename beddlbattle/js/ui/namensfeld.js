// Rundenende: Name eingeben oder anzeigen, unter welchem Namen automatisch eingetragen wurde
import { $, focusSoon } from '../kern/dom.js';
import { nameProblem } from '../rangliste/namen.js';
import { alreadyEntered, enterResult, knownName, renameResult, savedName } from '../rangliste/eintragen.js';

let editing = false; // Name eines schon gespeicherten Eintrags ändern

export function hideName() {
  $('nameF').hidden = $('nameH').hidden = $('nameA').hidden = true;
}

function hint(txt, bad) {
  $('nameH').textContent = txt;
  $('nameH').className = bad ? 'bad' : '';
  $('nameH').hidden = !txt;
}

function showEntered(n) {
  hideName();
  $('nameAs').textContent = n;
  $('nameA').hidden = false;
}

function askName() {
  editing = false;
  $('name').value = savedName();
  $('nameF').querySelector('button').textContent = 'Eintragen';
  $('nameF').hidden = false;
  hint('Nächstes Mal trägt dich das Spiel automatisch ein.');
  focusSoon('name');
}

// nach einer Runde, die für die Rangliste reicht
export function offerEntry() {
  if (alreadyEntered()) return;
  const n = knownName();
  if (!n) {
    askName();
    return;
  }
  enterResult(n);
  showEntered(n);
}

export function bindName() {
  $('name').value = savedName();
  $('name').addEventListener('input', () => {
    if ($('nameH').className) hint('');
  });
  $('nameF').addEventListener('submit', e => {
    e.preventDefault();
    const n = $('name').value.trim();
    const problem = nameProblem(n);
    if (problem) {
      hint(problem, true);
      focusSoon('name');
      return;
    }
    (editing ? renameResult : enterResult)(n);
    showEntered(n);
  });
  $('nameE').addEventListener('click', () => {
    editing = true;
    $('nameA').hidden = true;
    $('name').value = $('nameAs').textContent;
    $('nameF').querySelector('button').textContent = 'Ändern';
    $('nameF').hidden = false;
    focusSoon('name');
  });
}

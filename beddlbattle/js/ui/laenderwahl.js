// Priis-Duell: Land wählen (Schweiz oder Deutschland)
import { $ } from '../kern/dom.js';
import { games, mode } from '../kern/zustand.js';
import { beep } from '../ton/ton.js';
import { canChoose, countryKey, setCountry } from '../priisduell/laender.js';

const buttons = () => [...$('land').querySelectorAll('button')];

// nur im Start- und Schlussfenster vom Priis-Duell
export function showCountries(on) {
  $('land').hidden = !on || !games[mode].hasCountries || !canChoose();
  for (const b of buttons()) b.setAttribute('aria-pressed', String(b.dataset.land === countryKey));
}

export function bindCountries() {
  for (const b of buttons()) {
    b.onclick = () => {
      setCountry(b.dataset.land);
      showCountries(true);
      beep(660, 0.06, 'triangle', 0.04);
    };
  }
}

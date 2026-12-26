// Was jede Figur besonders macht: Eigenschaft im Bandgumper und Wägelirase, Stimme und Spur beim Springen.
// Im BeddlBattle sind die Eigenschaften aus, damit es für beide gleich ist.
import { band, mode } from '../kern/zustand.js';
import { SPUR } from '../zeichnen/spur.js';
import { profile } from './profil.js';

// voice = Tonhöhe der Stimme (1 = normal), bits = Farben der Teilchen beim Springen
export const TALENTS = {
  nuss: {
    n: 'Harte Schale',
    band: 'Das Schutzschild rettet zweimal',
    wagen: 'Das Schutzschild hält 5 Sekunden länger',
    voice: 1,
    bits: ['#d9a866', '#bf8a4c', '#9c6b32'],
  },
  mand: {
    n: 'Flinke Hände',
    band: 'Springt schneller',
    wagen: 'Wechselt die Spur schneller',
    voice: 1.14,
    bits: ['#ff9f1c', '#ffbf69', '#ff8c1a'],
  },
  baum: {
    n: 'Dicker Schädel',
    band: 'Der erste Artikel im Weg fliegt vom Band',
    wagen: 'Rammt einmal pro Runde ein niedriges Hindernis weg',
    voice: 0.7,
    bits: ['#a06d39', '#6e4520', '#d2a56d'],
  },
  zitr: {
    n: 'Sauer',
    band: 'Mehr Zeit für Combos',
    wagen: 'Der Detektiv gibt schneller auf',
    voice: 1.26,
    bits: ['#ffe14d', '#fff3a6', '#f0c928'],
  },
  rueb: {
    n: 'Gute Augen',
    band: 'Findet mehr Power-ups',
    wagen: 'Findet mehr Power-ups',
    voice: 0.9,
    bits: ['#f77f00', '#55a63a', '#8a5226'],
  },
  chri: {
    n: 'Zwillinge',
    band: 'Jeder fünfte Rappen zählt doppelt',
    wagen: 'Jeder fünfte Rappen zählt doppelt',
    voice: 1.36,
    bits: ['#d7263d', '#ff6b81', '#3f9b45'],
  },
  brok: {
    n: 'Gesund',
    band: 'Lupe, Sanduhr und Magnet wirken länger',
    wagen: 'Magnet, x2, Federn und Rakete wirken länger',
    voice: 0.62,
    bits: ['#55a63a', '#7fc45f', '#2f7a2a'],
  },
  avo: {
    n: 'Zäher Kern',
    band: 'Steht einmal pro Runde wieder auf, danach gibt es halbe Punkte',
    wagen: 'Steht einmal pro Runde wieder auf, danach gibt es nur ein Viertel der Punkte',
    voice: 0.8,
    bits: ['#7fb03a', '#dbe88f', '#8a5226'],
  },
  zett: {
    n: 'Treuepunkte',
    band: 'Kommt schneller zu Märkli',
    wagen: 'Kommt schneller zu Märkli',
    voice: 1.08,
    bits: ['#fffdf6', '#d5dae4', '#ff8c1a'],
  },
  gipf: {
    n: 'Luftig',
    band: 'Das Band trägt es weniger weit mit',
    wagen: 'Segelt beim Springen länger',
    voice: 1.2,
    bits: ['#e2923a', '#f6b955', '#8a4a12'],
  },
  fond: {
    n: 'Chäsfäde',
    band: 'Zieht Rappen aus der Nähe an',
    wagen: 'Zieht Rappen in jeder Höhe und knapp daneben an',
    voice: 0.66,
    bits: ['#ffd447', '#ffe88f', '#d3242d'],
  },
  chil: {
    n: 'Scharf',
    band: 'Combos zählen schon ab 3 Sprüngen',
    wagen: 'Startet jede Runde mit der Rakete',
    voice: 1.3,
    bits: ['#ff3b1f', '#ff9a1f', '#ffe45c'],
  },
  eili: {
    n: 'Goldigi Schale',
    band: 'Alle 10 Rappen gibt es ein Schutzschild',
    wagen: 'Alle 50 Rappen gibt es ein Schutzschild',
    voice: 1.45,
    bits: ['#ffd23f', '#fff3a6', '#eda80a'],
  },
};

export const TWIN_COIN = 5; // Chriesi: so oft zählt ein Rappen doppelt
export const talentOf = k => TALENTS[k] || TALENTS.nuss;
export const talentNote = (k, mode) => `${talentOf(k).n}. ${talentOf(k)[mode]}`;
export const playsAs = k => band.char === k && mode !== 'battle';

export const EGG_COINS = { band: 10, wagen: 50 }; // Goldigs Eili: so viele Rappen für ein Schutzschild

// Stimme und Teilchen beim Springen; eine Sprungspur aus der Kiste ersetzt die Farben der Figur
export function jumpLook() {
  const { voice, bits } = talentOf(band.char);
  const spur = SPUR[profile.spur];
  return { voice, cols: spur ? spur.cols : bits, shape: spur ? profile.spur : '' };
}

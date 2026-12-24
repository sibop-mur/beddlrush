// Was jede Figur besonders macht: Eigenschaft im Bandgumper und Wägelirase, Stimme und Spur beim Springen.
// Im Chassechampf haben die Figuren ihre eigenen Eigenschaften (TRAITS), die Namen sind dieselben.
import { band } from '../kern/zustand.js';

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
    band: 'Sammelt pro Runde ein Märkli mehr',
    wagen: 'Sammelt pro Runde ein Märkli mehr',
    voice: 1.08,
    bits: ['#fffdf6', '#d5dae4', '#ff8c1a'],
  },
};

export const TWIN_COIN = 5; // Chriesi: so oft zählt ein Rappen doppelt
export const talentOf = k => TALENTS[k] || TALENTS.nuss;
export const talentNote = (k, mode) => `${talentOf(k).n}. ${talentOf(k)[mode]}`;
export const playsAs = k => band.char === k;

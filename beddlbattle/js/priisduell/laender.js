// Priis-Duell: Länder mit eigener Produktliste, Währung und Quellenangabe
import { load, store } from '../kern/speicher.js';

const KEY = 'beddlrush-land';

const prepare = list =>
  (Array.isArray(list) ? list : []).filter(p => p && p.n && +p.p > 0).map(p => ({ ...p, p: +p.p, g: p.g || '' }));

export const COUNTRIES = {
  ch: {
    name: 'Schweiz',
    products: prepare(window.BEDDL_PRODUKTE),
    price: v => 'Fr. ' + v.toFixed(2),
    note: 'Richtpreise Schweiz, Stand Dezember 2026. Keine offiziellen Preise eines Ladens.',
    help: ['Schweiz: Richtpreise vom Dezember 2026, keine offiziellen Preise eines Ladens'],
  },
  de: {
    name: 'Deutschland',
    products: prepare(window.BEDDL_PRODUKTE_DE),
    price: v => v.toFixed(2).replace('.', ',') + ' €',
    note: 'Preise Deutschland, Juli bis Dezember 2026. Keine offiziellen Preise eines Ladens. Quelle: Open Prices (ODbL)',
    help: [
      'Deutschland: Normalpreise von Kassenzetteln und Preisschildern, gesehen Juli bis Dezember 2026. Keine offiziellen Preise eines Ladens',
      {
        text: 'Quelle Deutschland: Open Prices von Open Food Facts, Lizenz ODbL',
        href: 'https://prices.openfoodfacts.org',
      },
    ],
  },
};

const usable = k => Object.hasOwn(COUNTRIES, k) && COUNTRIES[k].products.length > 0;

export const canChoose = () => Object.keys(COUNTRIES).every(usable);

const saved = load(KEY);
export let countryKey = usable(saved) ? saved : 'ch';

export const country = () => COUNTRIES[countryKey];

export function setCountry(k) {
  if (!usable(k)) return;
  countryKey = k;
  store(KEY, k);
}

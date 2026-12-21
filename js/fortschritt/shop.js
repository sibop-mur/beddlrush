// Sortiment im Rappen-Shop
import { profile, wallet } from './profil.js';

// Rappen-Shop: Guthaben = alle je gesammelten Rappen plus Belohnungen minus die ausgegebenen
export const SHOP = {
  cart: [
    { k: 'orange', n: 'Orange', p: 0, c: ['#ffa53a', '#e8730a', '#ff8c1a'] },
    { k: 'blau', n: 'Blau', p: 80, c: ['#6cb4ff', '#1f6fd1', '#3a86ff'] },
    { k: 'gruen', n: 'Grün', p: 80, c: ['#74d982', '#2e9b4a', '#3fb35a'] },
    { k: 'pink', n: 'Pink', p: 120, c: ['#ff9acb', '#e0448f', '#f06aa8'] },
    { k: 'schwarz', n: 'Schwarz', p: 150, c: ['#5b6473', '#1f2937', '#3b4451'] },
    { k: 'gold', n: 'Gold', p: 300, c: ['#ffe58a', '#d4a017', '#f2c230'] },
  ],
  hat: [
    { k: '', n: 'Kein Hut', p: 0 },
    { k: 'cap', n: 'Cap', p: 150 },
    { k: 'zipfel', n: 'Zipfelmütze', p: 200 },
    { k: 'krone', n: 'Krone', p: 400 },
    { k: 'party', n: 'Partyhut', p: -1 },
    { k: 'koch', n: 'Kochmütze', p: -1 },
  ],
};

export const START_SHIELD_PRICE = 30;
export const CHANCE_PRICE = 50;

// nächstes Ziel im Shop für die Fortschrittsanzeige nach der Runde
export function shopGoal() {
  const own = profile.own || [];
  const items = [
    ...SHOP.cart.map(x => ({ ...x, id: 'cart:' + x.k })),
    ...SHOP.hat.map(x => ({ ...x, id: 'hat:' + x.k })),
  ]
    .filter(x => x.p > 0 && !own.includes(x.id))
    .sort((a, b) => a.p - b.p);
  if (!items.length) return null;
  const w = wallet();
  const can = items.filter(x => x.p <= w);
  return can.length
    ? `Im Shop kannst du dir jetzt etwas leisten: ${can[can.length - 1].n} (${can[can.length - 1].p} Rp)!`
    : `Noch ${items[0].p - w} Rp bis: ${items[0].n}`;
}

export const cartColors = () => (SHOP.cart.find(x => x.k === profile.cart) || SHOP.cart[0]).c;

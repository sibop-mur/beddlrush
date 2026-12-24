// Shop-Fenster: oben die Anprobe, darunter die Abteilungen
import { $ } from '../kern/dom.js';
import { band } from '../kern/zustand.js';
import { confetti } from '../kern/effekte.js';
import { arpeggio } from '../ton/ton.js';
import { CHARS, profile, saveProfile, wallet, spend } from '../fortschritt/profil.js';
import { SHOP, START_SHIELD_PRICE, MAX_SHIELDS, rappen, owns, myLook, cartColors } from '../fortschritt/shop.js';
import { talentOf } from '../fortschritt/talente.js';
import { circle, roundRect, linearGradient, drawTextOn } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { BODY } from '../zeichnen/outfit.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { SPUR, drawBit } from '../zeichnen/spur.js';
import { buildPick, setChar } from './figurenwahl.js';

const TABS = {
  hat: 'Hüte',
  wear: 'Kleider',
  face: 'Gesicht',
  gem: 'Schmuck',
  skin: 'Haut',
  cart: 'Wägeli',
  spur: 'Sprungspur',
  stick: 'Chläber',
};
// was man nicht kaufen kann, nach Preis in shop.js
const ONLY = {
  [-1]: ['Mystery-Box', 'in der Mystery-Box oder in der Kiste'],
  [-2]: ['Nur in der Kiste', 'in der Kiste'],
};
let tab = 'hat';
let trying = null; // gerade anprobiert, aber noch nicht gekauft

const myChar = () => (band ? band.char : 'nuss');

export function shopLabel() {
  $('shopN').textContent = rappen(wallet());
  $('shopB').setAttribute('aria-label', `Shop, ${rappen(wallet())} Rappen`);
}

export function openShop() {
  trying = null;
  renderShop();
  $('shop').hidden = false;
  setTimeout(() => {
    try {
      $('shop').scrollTop = 0;
      $('shopOk').focus({ preventScroll: true });
    } catch (_) {}
  }, 30);
}

export function closeShop() {
  $('shop').hidden = true;
  shopLabel();
  buildPick();
  setChar(band.char);
}

function drawFigure(c, w, h, look, k, midY = 0.3) {
  c.save();
  c.translate(w / 2 - BODY[myChar()].x * k, h / 2 - midY * k);
  c.scale(k, k);
  drawChar(c, myChar(), false, look);
  c.restore();
}

// Ausschnitt je Abteilung: Vergrösserung und wohin man schaut, gemessen ab den Augen
const CLOSE_UP = { hat: [36, -0.45], wear: [40, 0.6], face: [62, 0.08], gem: [46, 0.42], skin: [36, 0.35] };

function drawCart(c, s, col, stick) {
  c.save();
  c.translate(s / 2, s / 2);
  c.scale(s / 100, s / 100);
  c.strokeStyle = '#a9b2c0';
  c.lineWidth = 4;
  c.strokeRect(-30, -30, 60, 44);
  for (let x = -18; x < 30; x += 12) {
    c.beginPath();
    c.moveTo(x, -30);
    c.lineTo(x, 14);
    c.stroke();
  }
  c.strokeStyle = col[2];
  c.lineWidth = 8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-38, -38);
  c.lineTo(38, -38);
  c.stroke();
  c.fillStyle = linearGradient(c, 0, -6, 0, 22, [
    [0, col[0]],
    [1, col[1]],
  ]);
  roundRect(c, -24, -6, 48, 28, 6);
  c.fill();
  if (stick) drawChleber(c, stick, 0, 8, 17);
  else drawTextOn(c, 'BR', 0, 9, 18, '#fff');
  c.fillStyle = '#2b2f36';
  circle(c, -22, 30, 6);
  circle(c, 22, 30, 6);
  c.restore();
}

// Figur mitten im Sprung, darunter fliegt die Spur
const HOP = [
  [-0.95, 0.5, 0.2],
  [-0.5, 1.12, 0.26],
  [0.05, 0.98, 0.2],
  [0.55, 1.2, 0.25],
  [1, 0.6, 0.19],
];

function drawJump(c, w, h, k, spur) {
  const { cols, bits } = { ...SPUR[spur], ...talentOf(myChar()) };
  HOP.forEach(([x, y, r], i) => {
    c.save();
    c.translate(w / 2 + x * k, h / 2 + (y - 0.35) * k);
    c.rotate((i - 2) * 0.3);
    if (spur) drawBit(c, spur, cols[i % cols.length], r * k);
    else {
      c.fillStyle = bits[i % bits.length];
      c.fillRect(-r * k * 0.7, -r * k * 0.4, r * k * 1.4, r * k * 0.8);
    }
    c.restore();
  });
  drawFigure(c, w, h - k * 0.8, myLook(), k * 0.72);
}

// Anprobe: eigene Figur mit allem, was sie trägt, plus das angetippte Stück
function renderTry() {
  const cv = $('sTryC');
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  const wish = trying ? trying.k : profile[tab];
  if (tab === 'cart' || tab === 'stick') {
    c.translate((cv.width - cv.height) / 2, 0);
    drawCart(c, cv.height, trying?.c || cartColors(), tab === 'stick' ? wish : profile.stick);
  } else if (tab === 'spur') drawJump(c, cv.width, cv.height, 78, wish);
  else drawFigure(c, cv.width, cv.height, trying ? { ...myLook(), [tab]: trying.k } : myLook(), 82, -0.4);
  const only = trying && ONLY[trying.p];
  const missing = trying ? trying.p - wallet() : 0;
  $('sTryN').textContent = !trying
    ? CHARS[myChar()].n
    : only
      ? `${trying.n}: gibt es nur ${only[1]}`
      : missing > 0
        ? `${trying.n}: dir fehlen noch ${rappen(missing)} Rp`
        : `${trying.n}: nochmals antippen zum Kaufen`;
}

function choose(it) {
  if (owns(tab, it)) {
    profile[tab] = it.k;
    trying = null;
    saveProfile();
  } else if (trying !== it) trying = it;
  else if (it.p > 0 && spend(it.p)) {
    profile.own = (profile.own || []).concat(`${tab}:${it.k}`);
    profile[tab] = it.k;
    trying = null;
    saveProfile();
    arpeggio([523, 659, 784, 1047], 60);
    confetti();
  }
  renderShop();
}

function shopItem(it) {
  const on = (profile[tab] || '') === it.k;
  const own = owns(tab, it);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = trying === it ? 'si arm' : 'si';
  b.setAttribute('aria-pressed', on);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 112;
  const c = cv.getContext('2d');
  if (tab === 'cart') drawCart(c, 112, it.c);
  else if (tab === 'stick') {
    if (it.k) drawChleber(c, it.k, 56, 56, 44);
    else drawTextOn(c, 'BR', 56, 60, 44, '#14213d');
  } else if (tab === 'spur') drawJump(c, 112, 112, 40, it.k);
  else {
    const [k, y] = CLOSE_UP[tab];
    drawFigure(c, 112, 112, { [tab]: it.k }, k, BODY[myChar()].fy + y);
  }
  const n = document.createElement('span');
  n.textContent = it.n;
  const sm = document.createElement('small');
  const can = it.p > 0 && wallet() >= it.p;
  if (on) sm.textContent = 'Gewählt';
  else if (own) sm.textContent = 'Wählen';
  else if (ONLY[it.p]) sm.textContent = ONLY[it.p][0];
  else if (trying === it && can) sm.textContent = 'Kaufen?';
  else sm.textContent = rappen(it.p) + ' Rp';
  if (!own && !can) sm.className = 'no';
  b.append(cv, n, sm);
  b.addEventListener('click', () => choose(it));
  return b;
}

function renderTabs() {
  const el = $('sTabs');
  el.textContent = '';
  for (const [k, n] of Object.entries(TABS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = n;
    b.setAttribute('aria-pressed', k === tab);
    b.addEventListener('click', () => {
      tab = k;
      trying = null;
      renderShop();
    });
    el.append(b);
  }
}

export function renderShop() {
  $('wal').textContent = rappen(wallet());
  shopLabel();
  renderTry();
  renderTabs();
  // Fokus behalten, wenn mit der Tastatur eingekauft wird
  const at = [...$('sGrid').children].indexOf(document.activeElement);
  $('sGrid').replaceChildren(...SHOP[tab].map(shopItem));
  $('sGrid').children[at]?.focus({ preventScroll: true });
  const c = $('sShC').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 88, 88);
  c.translate(44, 44);
  c.scale(150, 150);
  drawPickup(c, 'schild', 0);
  $('sShN').textContent = profile.startShield
    ? `Du hast ${profile.startShield}. Wird beim nächsten Start automatisch eingesetzt.`
    : 'Startest du mit Schild, rettet er dich in den ersten 10 Sekunden.';
  $('sShB').disabled = profile.startShield >= MAX_SHIELDS || wallet() < START_SHIELD_PRICE;
}

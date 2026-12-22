// Shop-Fenster: oben die Anprobe, darunter die Abteilungen
import { $ } from '../kern/dom.js';
import { band } from '../kern/zustand.js';
import { confetti } from '../kern/effekte.js';
import { arpeggio } from '../ton/ton.js';
import { CHARS, profile, saveProfile, wallet, spend } from '../fortschritt/profil.js';
import { SHOP, START_SHIELD_PRICE, rappen, owns, myLook, cartColors } from '../fortschritt/shop.js';
import { circle, roundRect, linearGradient, drawTextOn } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { BODY } from '../zeichnen/outfit.js';
import { buildPick, setChar } from './figurenwahl.js';

const TABS = { hat: 'Hüte', wear: 'Kleider', face: 'Gesicht', gem: 'Schmuck', skin: 'Haut', cart: 'Wägeli' };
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

function drawCart(c, s, col) {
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
  drawTextOn(c, 'BR', 0, 9, 18, '#fff');
  c.fillStyle = '#2b2f36';
  circle(c, -22, 30, 6);
  circle(c, 22, 30, 6);
  c.restore();
}

// Anprobe: eigene Figur mit allem, was sie trägt, plus das angetippte Stück
function renderTry() {
  const cv = $('sTryC');
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  if (tab === 'cart') {
    c.translate((cv.width - cv.height) / 2, 0);
    drawCart(c, cv.height, trying ? trying.c : cartColors());
  } else drawFigure(c, cv.width, cv.height, trying ? { ...myLook(), [tab]: trying.k } : myLook(), 82, -0.4);
  const missing = trying ? trying.p - wallet() : 0;
  $('sTryN').textContent = !trying
    ? CHARS[myChar()].n
    : trying.p < 0
      ? `${trying.n}: gibt es nur in der Mystery-Box`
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
  else if (it.p < 0) sm.textContent = 'Mystery-Box';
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
  $('sShB').disabled = profile.startShield >= 5 || wallet() < START_SHIELD_PRICE;
}

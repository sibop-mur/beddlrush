// Shop-Fenster
import { $ } from '../kern/dom.js';
import { band } from '../kern/zustand.js';
import { confetti } from '../kern/effekte.js';
import { arpeggio } from '../ton/ton.js';
import { profile, saveProfile, wallet, spend } from '../fortschritt/profil.js';
import { SHOP, START_SHIELD_PRICE } from '../fortschritt/shop.js';
import { circle, roundRect, linearGradient, drawTextOn } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { buildPick, setChar } from './figurenwahl.js';

export function shopLabel() {
  $('shopN').textContent = wallet();
  $('shopB').setAttribute('aria-label', `Shop, ${wallet()} Rappen`);
}

export function openShop() {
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

function shopItem(kind, it, draw) {
  const id = kind + ':' + it.k;
  const own = it.p === 0 || (profile.own || []).includes(id);
  const on = profile[kind] === it.k;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'si';
  b.setAttribute('aria-pressed', on);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 112;
  draw(cv.getContext('2d'), 112);
  const n = document.createElement('span');
  n.textContent = it.n;
  const sm = document.createElement('small');
  sm.textContent = on ? 'Gewählt' : own ? 'Wählen' : it.p < 0 ? 'Mystery-Box' : it.p + ' Rp';
  b.append(cv, n, sm);
  if (!own && (it.p < 0 || wallet() < it.p)) b.disabled = true;
  b.addEventListener('click', () => {
    if (own) {
      profile[kind] = it.k;
      saveProfile();
      renderShop();
      return;
    }
    if (!b.classList.contains('arm')) {
      document.querySelectorAll('.si.arm').forEach(x => {
        x.classList.remove('arm');
        x.lastChild.textContent = x.dataset.p + ' Rp';
      });
      b.classList.add('arm');
      sm.textContent = 'Kaufen?';
      return;
    }
    if (spend(it.p)) {
      profile.own = (profile.own || []).concat(id);
      profile[kind] = it.k;
      saveProfile();
      arpeggio([523, 659, 784, 1047], 60);
      confetti();
    }
    renderShop();
  });
  b.dataset.p = it.p;
  return b;
}

export function renderShop() {
  $('wal').textContent = wallet();
  shopLabel();
  const cs = $('sCart');
  const hs = $('sHat');
  cs.textContent = '';
  hs.textContent = '';
  for (const it of SHOP.cart) {
    cs.append(
      shopItem('cart', it, (c, s) => {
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
        c.strokeStyle = it.c[2];
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-38, -38);
        c.lineTo(38, -38);
        c.stroke();
        c.fillStyle = linearGradient(c, 0, -6, 0, 22, [
          [0, it.c[0]],
          [1, it.c[1]],
        ]);
        roundRect(c, -24, -6, 48, 28, 6);
        c.fill();
        drawTextOn(c, 'BR', 0, 9, 18, '#fff');
        c.fillStyle = '#2b2f36';
        circle(c, -22, 30, 6);
        circle(c, 22, 30, 6);
        c.restore();
      }),
    );
  }
  for (const it of SHOP.hat) {
    hs.append(
      shopItem('hat', it, (c, s) => {
        c.save();
        c.translate(s / 2, s / 2 + s * 0.12);
        c.scale(s * 0.3, s * 0.3);
        drawChar(c, band ? band.char : 'nuss', false, it.k);
        c.restore();
      }),
    );
  }
  {
    const c = $('sShC').getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 88, 88);
    c.translate(44, 44);
    c.scale(150, 150);
    drawPickup(c, 'schild', 0);
  }
  $('sShN').textContent = profile.startShield
    ? `Du hast ${profile.startShield}. Wird beim nächsten Start automatisch eingesetzt.`
    : 'Startest du mit Schild, rettet er dich in den ersten 10 Sekunden.';
  $('sShB').disabled = profile.startShield >= 5 || wallet() < START_SHIELD_PRICE;
}

// Ablauf beim Auspacken: hereinfahren, dreimal tippen, aufspringen, Auftritt, Kassenzettel
import { $, REDUCED_MOTION, buzz } from '../kern/dom.js';
import { randomOf } from '../kern/helfer.js';
import { dpr } from '../kern/leinwand.js';
import { unlockAudio } from '../ton/ton.js';
import { profile, saveProfile } from '../fortschritt/profil.js';
import { TALENTS } from '../fortschritt/talente.js';
import { CARD_SIZE } from '../fortschritt/maerkli.js';
import { MAX_SHIELDS } from '../fortschritt/shop.js';
import { TRAITS } from '../chassechampf/regeln.js';
import { setChar, buildPick } from '../ui/figurenwahl.js';
import { ARRIVE, BUILD_UP, HOLD, INNER_HOP, INNER_TIME, drawScene, slotY, viewFor } from './bild.js';
import { ENTRANCES } from './auftritt.js';
import { INNER_LEVEL, LEVELS, TOP, crateCount, giftName, takeCrate } from './inhalt.js';
import { fanfare, knock, levelUp, play } from './klang.js';

const TAPS = 3;
const box = $('haW');
const canvas = box.querySelector('canvas');
const c = canvas.getContext('2d');

let st = null; // null = nichts offen
let onDone = null;

export const crateOpen = () => !!st;

// Bei welchen Schlägen das Licht eine Stufe höher springt
function climbs(level) {
  const steps = Array.from({ length: TAPS }, (_, i) => i < level);
  return steps.sort(() => Math.random() - 0.5);
}

// from = Stufe, mit der das Licht beginnt; inner = die Kiste kam aus einer anderen und steht schon da
function newState(gift, from = gift.golden ? TOP : 0, inner = false) {
  return {
    gift,
    look: gift.golden ? 'gold' : inner ? 'violett' : '',
    level: from,
    climbs: climbs(gift.level - from),
    phase: REDUCED_MOTION || inner ? 'warten' : 'herein',
    calm: REDUCED_MOTION, // ohne Wackeln, Strahlen drehen sich nicht
    t: 0, // Zeit in dieser Phase
    clock: 0,
    since: 9, // Zeit seit dem letzten Schlag
    hits: 0,
    upgraded: false,
    shake: 0,
    flash: 0,
    bits: [],
    rings: [],
    heard: 0,
  };
}

const enter = phase => {
  st.phase = phase;
  st.t = 0;
  st.heard = 0;
};

const shakeBy = a => {
  if (!st.calm) st.shake = Math.max(st.shake, a);
};

function spray(kind, n, make) {
  if (st.calm) return;
  for (let k = 0; k < n; k++) st.bits.push({ kind, age: 0, life: 1.6, r: Math.random() * 6, ...make(k) });
}

const outward = (speed, up) => ({
  vx: (Math.random() - 0.5) * speed * 2,
  vy: -up * (0.4 + Math.random() * 0.8),
  vr: (Math.random() - 0.5) * 16,
});

const CHIPS = {
  '': ['#e9b877', '#cf9450', '#7c4d20'],
  gold: ['#ffe58a', '#f2c230', '#c98a00'],
  violett: ['#d9a8ff', '#a865ea', '#6d35b0'],
};

function hit() {
  st.hits++;
  st.since = 0;
  st.upgraded = st.climbs[st.hits - 1];
  if (st.upgraded) {
    st.level++;
    st.flash = 0.35;
    st.rings.push({ age: 0, col: LEVELS[st.level].col });
    levelUp(st.level);
  }
  knock(st.hits);
  buzz(st.upgraded ? 45 : 20);
  shakeBy(0.18 + st.hits * 0.1);
  spray('span', 9, () => ({
    x: (Math.random() - 0.5) * 3,
    y: -Math.random() * 2.3,
    size: 0.12 + Math.random() * 0.2,
    col: randomOf(CHIPS[st.look]),
    ...outward(5, 7),
  }));
  if (st.hits >= TAPS || st.calm) {
    st.level = st.gift.level;
    enter('auf');
    play('aufbau');
  }
}

function burst() {
  const { look, gift } = st;
  st.flash = 1;
  shakeBy(0.8);
  buzz(80);
  play('auf');
  const col = LEVELS[gift.level].col;
  st.rings.push({ age: 0, col }, { age: -0.12, col: '#ffffff' });
  spray('deckel', 1, () => ({ x: 0, y: -2.4, vx: 2.4, vy: -15, vr: 7, r: 0, look, life: 2.4 }));
  spray('latte', 9, k => ({
    x: ((k % 3) - 1) * 1.1,
    y: -0.3 - Math.floor(k / 3) * 0.8,
    size: 1 + Math.random() * 1.2,
    look,
    seed: k,
    ...outward(9, 12),
    vx: ((k % 3) - 1) * (5 + Math.random() * 5) + (Math.random() - 0.5) * 4,
  }));
  if (gift.type === 'figur') enter('schatten');
  else if (gift.type === 'kiste') {
    enter('kiste');
    levelUp(2);
  } else reveal();
}

function reveal() {
  const { gift } = st;
  enter('da');
  st.flash = gift.type === 'figur' ? 1 : st.flash;
  fanfare(gift.level);
  if (gift.type === 'figur') shakeBy(0.4);
  const own = gift.type === 'figur' ? TALENTS[gift.k].bits : ['#ffd23f', '#ff8c1a', '#3a86ff', '#e63946', '#06d6a0'];
  spray('papier', 26 + gift.level * 14, () => ({
    x: (Math.random() - 0.5) * 2,
    y: -1.6,
    size: 0.07 + Math.random() * 0.08,
    col: randomOf([...own, LEVELS[gift.level].col, '#ffffff']),
    life: 2.6,
    ...outward(8, 13),
  }));
  showReceipt();
}

// ---------- Kassenzettel ----------

const NEW = { cart: 'Neues Wägeli in deiner Garage', spur: 'Neue Sprungspur', stick: 'Neuer Chläber fürs Wägeli' };
const VALUE = { [-1]: 'unverkäuflich', [-2]: 'gibt es nur in der Kiste' };

function describe({ type, k, slot, it, n, level }) {
  if (type === 'figur') {
    const t = TALENTS[k];
    return [
      t.n,
      [
        ['Bandgumper', t.band],
        ['Wägelirase', t.wagen],
        ['Chassechampf', TRAITS[k].info],
      ],
    ];
  }
  if (type === 'ware') {
    return [NEW[slot] || 'Neu in deinem Schrank', [['Wert im Shop', VALUE[it.p] || `${it.p} Rp`]]];
  }
  if (type === 'maerkli') {
    return ['Klebt schon auf deiner Karte', [['Märkli-Karte', `${profile.maerkli} von ${CARD_SIZE}`]]];
  }
  if (type === 'schild') {
    return ['Schützt dich am Anfang der nächsten Runde', [['Du hast', `${profile.startShield} von ${MAX_SHIELDS}`]]];
  }
  if (type === 'nomol') return ['Da steht grad noch eine!', [['Kisten', '+1']]];
  return [level ? 'Hier hast du schon alles, darum gibt es Rappen' : 'Direkt aufs Guthaben', [['Rückgeld', `${n} Rp`]]];
}

function showReceipt() {
  const { gift } = st;
  const [info, lines] = describe(gift);
  $('haN').textContent = giftName(gift);
  $('haI').textContent = info;
  const dl = $('haD');
  dl.textContent = '';
  for (const [a, b] of lines) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = a;
    dd.textContent = b;
    dl.append(dt, dd);
  }
  const use = { figur: 'Auswählen', ware: NEW[gift.slot] ? 'Benutzen' : 'Anziehen' }[gift.type];
  $('haUse').hidden = !use;
  $('haUse').textContent = use || '';
  $('haUse').disabled = false;
  const left = crateCount();
  $('haOk').textContent = left ? `Nächste Kiste (${left})` : 'Fertig';
  $('haX').hidden = !left;
  box.classList.add('zettel');
  $('haP').hidden = false;
}

function wearGift() {
  const { type, k, slot, it } = st.gift;
  if (type === 'figur') {
    buildPick();
    setChar(k);
  } else profile[slot] = it.k;
  saveProfile();
}

// ---------- Uhr ----------

function step(dt) {
  st.clock += dt;
  st.t += dt;
  st.since += dt;
  st.shake = Math.max(0, st.shake - dt * 1.7);
  st.flash = Math.max(0, st.flash - dt * 3.2);
  for (const b of st.bits) {
    b.age += dt;
    b.vy += 26 * dt;
    if (b.kind === 'papier') {
      b.vx *= 0.985 ** (dt * 60);
      b.vy = Math.min(b.vy, 4.5);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.r += b.vr * dt;
  }
  st.bits = st.bits.filter(b => b.age < b.life);
  for (const r of st.rings) r.age += dt;
  st.rings = st.rings.filter(r => r.age < 0.6);

  if (st.phase === 'herein') {
    if (!st.heard && st.t > ARRIVE - 0.2) {
      st.heard = 1;
      play('stopp');
      shakeBy(0.12);
    }
    if (st.t >= ARRIVE) {
      enter('warten');
      st.since = 0.35;
    }
  } else if (st.phase === 'auf') {
    if (!st.heard && st.t > 0.3) {
      st.heard = 1;
      play('piep');
    }
    if (st.t >= BUILD_UP) burst();
  } else if (st.phase === 'schatten') {
    const act = ENTRANCES[st.gift.k];
    const u = st.t / act.time;
    while (st.heard < act.sounds.length && u >= act.sounds[st.heard][0]) {
      play(act.sounds[st.heard][1]);
      if (act.shake && act.sounds[st.heard][1] === 'donner') shakeBy(act.shake);
      st.heard++;
    }
    if (st.t >= act.time + HOLD) reveal();
  } else if (st.phase === 'kiste') {
    if (!st.heard && st.t > INNER_HOP) {
      st.heard = 1;
      play('stopp');
      shakeBy(0.15);
    }
    if (st.t >= INNER_TIME) openInner();
  }
}

// Die Kiste aus der Kiste steht da und will auch noch aufgeklopft werden
function openInner() {
  const { bits, rings, clock } = st;
  st = { ...newState(st.gift.inner, INNER_LEVEL, true), bits, rings, clock };
}

function paint() {
  const r = box.getBoundingClientRect();
  const w = Math.round(r.width * dpr);
  const h = Math.round(r.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    box.style.setProperty('--slot', slotY(viewFor(r.width, r.height)) + 'px');
  }
  drawScene(c, r.width, r.height, dpr, st);
}

let last = 0;

function frame(now) {
  if (!st) return;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  try {
    step(dt);
    paint();
  } catch (e) {
    console.error(e);
    close(); // der Inhalt ist schon gutgeschrieben, das Spiel darf nie hängen bleiben
    return;
  }
  requestAnimationFrame(frame);
}

function tap() {
  if (!st) return;
  unlockAudio();
  if (st.phase === 'herein') st.t = Math.max(st.t, ARRIVE - 0.2);
  else if (st.phase === 'warten' && st.since > 0.16) hit();
}

function next() {
  box.classList.remove('zettel');
  $('haP').hidden = true;
  const gift = takeCrate();
  if (!gift) {
    close();
    return;
  }
  st = newState(gift);
  if (!st.calm) play('herein');
}

function close() {
  st = null;
  box.hidden = true;
  removeEventListener('keydown', onKey, true);
  onDone?.();
}

function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
  const press = e.key === 'Enter' || e.key === ' ';
  if (st.phase === 'da') {
    if (press && e.target.closest?.('#haP')) return; // der Knopf macht das selbst
    e.stopImmediatePropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
    return;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  if (press && !e.repeat) tap();
}

// Öffnet alle vorhandenen Kisten nacheinander, done = danach
export function openCrates(done) {
  if (st || !crateCount()) return;
  unlockAudio();
  onDone = done;
  last = 0;
  box.hidden = false;
  addEventListener('keydown', onKey, true);
  next();
  if (st) requestAnimationFrame(frame);
}

box.addEventListener('pointerdown', e => {
  if (e.target.closest('#haP')) return;
  e.preventDefault();
  tap();
});
$('haOk').addEventListener('click', next);
$('haX').addEventListener('click', close);
$('haUse').addEventListener('click', () => {
  wearGift();
  $('haUse').textContent = st.gift.type === 'figur' ? 'Ausgewählt' : 'Sitzt!';
  $('haUse').disabled = true;
});

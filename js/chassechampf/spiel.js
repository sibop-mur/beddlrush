// Chassechampf: Ablauf. Zwei Figuren werfen abwechselnd mit Einkäufen, bis einer im Einkaufswagen landet.
import { $, buzz } from '../kern/dom.js';
import { randomOf } from '../kern/helfer.js';
import { band, champ, setChamp } from '../kern/zustand.js';
import { W, H } from '../kern/leinwand.js';
import { clearFx, updateFx, showBanner, confetti, shakeBy } from '../kern/effekte.js';
import { audio, unlockAudio, beep, arpeggio, noiseHit } from '../ton/ton.js';
import { CHARS, profile, saveProfile, openChars } from '../fortschritt/profil.js';
import { taskProgress } from '../fortschritt/aufgaben.js';
import { endRound, showPause } from '../ui/fenster.js';
import {
  ITEMS,
  FULL_HP,
  TURN_TIME,
  BURN_DAMAGE,
  HAND_SIZE,
  LOAD_THROW,
  LOAD_HIT,
  GRAB_PERFECT,
  GRAB_GOOD,
  GRAB_LOCK,
  RALLY_SHRINK,
  RETOUR_POINTS,
  COUPONS,
  COUPON_R,
  COUPON_HEAL,
  kindOf,
  retourKind,
  xxlKind,
  rivalAt,
  winPoints,
} from './regeln.js';
import {
  STEP,
  BOX,
  COUNTER,
  slingAt,
  beltAt,
  rollAt,
  newShot,
  advance,
  bounceOff,
  pierced,
  damageAt,
  smash,
  settle,
  wallAt,
  timeToGrab,
} from './physik.js';
import { THINK_TIME, planThrow, decideGrab, aimRetour } from './computer.js';
import { viewOf } from './buehne.js';
import { drawChamp, wareOf } from './bild.js';
import { drawWare } from './ware.js';

const LIVE = ['start', 'aim', 'denkt', 'flug', 'ruhe', 'ko'];
const MIN_POWER = 0.12;
const KO_TIME = 2.4;

// zufälliges Produkt, das noch nicht in der Hand ist
function drawItemFor(hand, not) {
  const ids = Object.keys(ITEMS).filter(id => !hand.includes(id) && id !== not);
  let r = Math.random() * ids.reduce((sum, id) => sum + ITEMS[id].w, 0);
  for (const id of ids) {
    r -= ITEMS[id].w;
    if (r <= 0) return id;
  }
  return ids[0];
}

function newFighter(by, char, hp, hat, rival = null) {
  const hand = [];
  while (hand.length < HAND_SIZE) hand.push(drawItemFor(hand));
  return {
    char,
    hat,
    rival,
    hp,
    max: hp,
    x: by ? 8.7 : 1.2,
    home: by ? 8.7 : 1.2,
    y: rival?.roll ? 1.1 : 0.86, // auf dem Rolli steht man höher
    r: 0.76,
    dx: 0,
    hand,
    load: 0,
    burn: 0,
    blind: 0,
    blindCol: '#fff',
    wrap: false,
    guarantee: false, // Gutschein: nächster Treffer schadet nicht
    bag: 0, // Einkaufstasche zum Fangen gerade ausgestreckt
    lock: 0,
    misses: 0,
    hurt: 0,
    hop: 0,
  };
}

// Kartons und Kisten auf der Kasse: drei Stapel, jedes Mal etwas anders
function newBlocks() {
  const blocks = [];
  const heights = randomOf([
    [2, 3, 2],
    [1, 3, 2],
    [2, 3, 1],
    [3, 2, 2],
    [2, 2, 3],
    [2, 4, 2],
  ]);
  heights.forEach((n, col) => {
    for (let k = 0; k < n; k++) {
      const kind = Math.random() < 0.35 ? 'kiste' : 'karton';
      const hp = kind === 'kiste' ? 28 : 14;
      const x = COUNTER.x + (col - 1) * (BOX + 0.04);
      blocks.push({ kind, x, y: COUNTER.h + k * BOX, w: BOX, h: BOX, hp, hp0: hp, vy: 0, belt: true });
    }
  });
  return blocks;
}

function newRival(wins) {
  const r = rivalAt(wins);
  const char = randomOf(Object.keys(CHARS).filter(k => k !== band.char));
  return newFighter(1, char, r.hp, r.hat, r);
}

export function newChampState() {
  return {
    phase: 'menu',
    prev: '',
    t: 0,
    acc: 0,
    wait: 0,
    ko: 0,
    wins: 0,
    pts: 0,
    coins: 0,
    f: [newFighter(0, band.char, FULL_HP, profile.hat), newRival(0)],
    blocks: newBlocks(),
    shots: [],
    queue: [], // weitere Würfe derselben Attacke: { at: Zeit, shot }
    turn: 0,
    tl: TURN_TIME,
    beep: 0,
    learn: true, // erster Wurf der Runde: ohne Zeitdruck
    sel: '',
    pull: null, // gespannte Schleuder: { angle, power }
    drag: null,
    plan: null,
    hits: [0, 0], // Schaden in diesem Wurf, je Werfer
    rally: 0, // Retouren im laufenden Ballwechsel
    retours: 0, // eigene Retouren in dieser Runde
    bestRally: 0,
    slow: 1, // Zeitlupe, kurz bevor man fangen muss
    near: Infinity, // Sekunden, bis etwas beim Spieler ankommt
    beltT: 0,
    rollT: 0,
    coupons: [],
    last: [], // Spur des letzten eigenen Wurfs
    fx: [],
    texts: [],
    unl0: [],
  };
}

// ---------- Anzeige ----------

let handKey = '';

function champHud() {
  $('pts').textContent = champ.pts;
  $('score').textContent = champ.wins;
  $('coins').textContent = champ.coins;
  champ.f.forEach((f, i) => {
    const el = $(i ? 'chR' : 'chL');
    el.querySelector('b').textContent = f.rival ? f.rival.n : 'Du';
    el.querySelector('span').textContent = Math.max(0, f.hp);
    const bar = el.querySelector('i');
    bar.style.width = (100 * Math.max(0, f.hp)) / f.max + '%';
    bar.className = f.hp <= f.max * 0.3 ? 'low' : '';
    el.classList.toggle('on', champ.turn === i && champ.phase !== 'start');
  });
  renderHand();
}

function renderHand() {
  const f = champ.f[0];
  const mine = champ.phase === 'aim';
  const key = [f.hand, f.char, champ.sel, f.load, mine, champ.phase, champ.learn].join();
  if (key === handKey) return;
  handKey = key;
  $('chHand').classList.toggle('off', !mine);
  [...$('chHand').children].forEach((b, i) => {
    const id = [...f.hand, 'spezial'][i];
    const kind = kindOf(id, f.char);
    const full = id !== 'spezial' || f.load >= 100;
    b.disabled = !mine || !full;
    b.setAttribute('aria-pressed', mine && champ.sel === id);
    b.setAttribute('aria-label', full ? `${kind.n}: ${kind.info}` : `${kind.n}, lädt noch: ${f.load} Prozent`);
    b.querySelector('span').textContent = kind.n;
    const art = wareOf(id, f.char);
    if (b.dataset.art !== art) {
      b.dataset.art = art;
      const cv = b.querySelector('canvas');
      cv.width = cv.height = 120;
      const c = cv.getContext('2d');
      const r = { rueb: 27, nuss: 40, chili: 34, melone: 46 }[art] || 42;
      drawWare(c, art, art === 'rueb' ? 56 : 60, art === 'nuss' ? 58 : 60, r);
    }
    if (id === 'spezial') b.style.setProperty('--load', f.load + '%');
  });
  const el = $('chInfo');
  if (mine && champ.learn) el.textContent = 'Irgendwo zurückziehen, zielen, loslassen!';
  else if (mine) el.textContent = kindOf(champ.sel, f.char).info;
  else if (champ.phase === 'start') el.textContent = champ.f[1].rival.note || '';
  else if (champ.phase === 'denkt') el.textContent = `${champ.f[1].rival.n} zielt …`;
  else if (champ.phase === 'flug' && champ.turn === 1) el.textContent = 'Tipp im richtigen Moment zum Fangen!';
  else el.textContent = '';
}

function renderTimer() {
  const n = champ.phase === 'aim' && !champ.learn ? Math.ceil(champ.tl) : '';
  const el = $('chT');
  if (el.textContent === String(n)) return;
  el.textContent = n;
  el.className = n && n <= 3 ? 'warn' : '';
}

function say(txt, f, col, big) {
  champ.texts.push({ txt, x: f.x, y: 2.3 + champ.texts.length * 0.35, col, size: big ? 30 : 22, age: 0 });
}

function sparks(x, y, col, n, speed, box) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    champ.fx.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + speed * 0.35,
      r: 0.06 + Math.random() * 0.12,
      col,
      box: box ? 4 + Math.random() * 8 : 0,
      age: 0,
      life: 0.5 + Math.random() * 0.5,
    });
  }
}

function thud(freq, v = 0.16, d = 0.16) {
  if (!audio) return;
  try {
    noiseHit(audio.currentTime, freq, d, v, 'lowpass');
  } catch (e) {}
}

// ---------- Gutscheine ----------

// zu Beginn jedes eigenen Zugs: höchstens zwei schweben über der Kasse
function addCoupon() {
  if (champ.coupons.length > 1 || Math.random() < (champ.coupons.length ? 0.7 : 0.25)) return;
  const free = Object.keys(COUPONS).filter(id => !champ.coupons.some(c => c.id === id));
  const x = 3.7 + Math.random() * 2.6;
  champ.coupons.push({
    id: randomOf(free),
    home: x,
    x,
    y: 0,
    base: 4 + Math.random() * 1.9,
    t: Math.random() * 6,
    age: 0,
  });
}

function moveCoupons(dt) {
  for (const c of champ.coupons) {
    c.age += dt;
    c.t += dt;
    c.x = c.home + Math.sin(c.t * 0.7) * 0.7;
    c.y = c.base + Math.sin(c.t * 1.6) * 0.35;
  }
}

// Geschoss fliegt durch einen Gutschein: einlösen. Gibt die Geschosse zurück, die weiterfliegen.
function redeem(s) {
  const c = champ.coupons.find(o => Math.hypot(o.x - s.x, o.y - s.y) < COUPON_R + s.r);
  if (!c) return [s];
  champ.coupons = champ.coupons.filter(o => o !== c);
  const f = champ.f[s.by];
  const { n, col } = COUPONS[c.id];
  champ.texts.push({ txt: n + '!', x: c.x, y: c.y + 0.5, col: '#ffffff', size: 26, age: 0 });
  sparks(c.x, c.y, col, 22, 4.5, true);
  arpeggio([880, 1175, 1568], 55, 0.05);
  if (c.id === 'zwei') return [s, { ...s, vx: s.vx * 0.86, vy: s.vy + 1 }];
  if (c.id === 'xxl') return [{ ...s, kind: xxlKind(s.kind), r: s.r * 1.6 }];
  if (c.id === 'gratis') {
    const plus = Math.min(COUPON_HEAL, f.max - f.hp);
    f.hp += plus;
    say('+' + plus, f, '#8dea6c', true);
  } else f.guarantee = true;
  champHud();
  return [s];
}

// ---------- Fangen und Retouren ----------

// tippen, während etwas angeflogen kommt
function grab() {
  const f = champ.f[0];
  if (champ.phase !== 'flug' || f.lock > 0 || f.wrap) return;
  const coming = champ.shots.filter(s => s.by === 1);
  if (!coming.length) return;
  f.bag = 0.3;
  const times = coming.map(s => timeToGrab(champ, s));
  const t = Math.min(...times);
  const s = coming[times.indexOf(t)];
  const win = (s.kind.win ?? 1) * RALLY_SHRINK ** champ.rally;
  if (t <= GRAB_PERFECT * win) caught(s, true);
  else if (t <= GRAB_GOOD * win) caught(s, false);
  else {
    f.lock = GRAB_LOCK;
    say('Zu früh!', f, '#ffb35c');
    beep(200, 0.12, 'square', 0.03, 140);
  }
}

// s wurde vom Gegenüber gefangen: perfekt fliegt es zurück, sonst ist es einfach weg
function caught(s, perfect) {
  const by = 1 - s.by;
  const f = champ.f[by];
  champ.shots = champ.shots.filter(o => o !== s);
  f.bag = 0.3;
  f.hop = 0.25;
  f.load = Math.min(100, f.load + LOAD_HIT);
  if (!perfect) {
    say('Gefangen!', f, '#ffffff');
    thud(1200, 0.12, 0.09);
    // nur knapp erwischt: Chili brennt trotzdem, Joghurt und Zitrone spritzen
    if (s.kind.burn) f.burn = 1;
    if (s.kind.blind) blindness(f, 1, s.kind.col);
    champHud();
    return;
  }
  champ.rally++;
  const n = champ.rally;
  champ.bestRally = Math.max(champ.bestRally, n);
  if (by === 0) {
    champ.retours++;
    champ.pts += RETOUR_POINTS * n;
  }
  const kind = retourKind(s.kind, n);
  const from = { x: f.x + (by ? -0.3 : 0.3), y: f.y + 1.1 };
  const { angle, power } = aimRetour(champ, kind, by, from);
  champ.shots.push({ ...newShot(kind, by, from, angle, power), r: s.r, art: s.art, split: true, retour: n });
  say(n > 1 ? `Retour ×${n}!` : 'Retour!', f, '#ffd23f', true);
  sparks(from.x, from.y, '#ffd23f', 16, 4);
  champ.fx.push({ x: f.x, y: f.y, vx: 0, vy: 0, r: 0, ring: 1.7, col: '#ffd23f', age: 0, life: 0.3 });
  const up = 1.12 ** Math.min(8, n);
  arpeggio([520 * up, 780 * up], 50, 0.07);
  thud(1600, 0.16, 0.08);
  shakeBy(0.12);
  champHud();
}

// Computer fängt vielleicht, kurz bevor es bei ihm ankommt
function rivalGrab(s) {
  if (s.by !== 0 || s.judged) return false;
  if (timeToGrab(champ, s) > 0.05) return false;
  s.judged = true;
  const how = decideGrab(champ.f[1], s, champ.rally);
  if (how) caught(s, how === 'perfekt');
  return !!how;
}

function blindness(f, n, col) {
  f.blind = Math.max(f.blind, n);
  f.blindCol = col;
}

// ---------- Kampf ----------

function startFight() {
  champ.phase = 'start';
  champ.wait = 1.7;
  champ.turn = 0;
  champ.pull = champ.drag = champ.plan = null;
  champ.last = [];
  champ.f[1].dx = 4.5;
  champ.beltT = champ.rollT = 0;
  champ.coupons = [];
  showBanner(champ.f[1].rival.n + '!');
  arpeggio([392, 523, 659], 110, 0.05);
  champHud();
}

function startChamp() {
  setChamp(newChampState());
  champ.unl0 = openChars();
  taskProgress('rr', 1);
  clearFx();
  $('ov').hidden = true;
  $('champ').hidden = false;
  $('champ').classList.remove('blur');
  startFight();
}

function beginTurn() {
  champ.pull = champ.drag = null;
  if (champ.turn === 0) {
    champ.phase = 'aim';
    champ.tl = TURN_TIME;
    champ.beep = 0;
    if (!champ.f[0].hand.includes(champ.sel)) champ.sel = champ.f[0].hand[0];
    addCoupon();
  } else {
    champ.phase = 'denkt';
    champ.wait = THINK_TIME;
    champ.plan = planThrow(champ, 1);
    champ.sel = champ.plan.id;
  }
  champHud();
}

function nextTurn() {
  const prev = champ.f[champ.turn];
  prev.wrap = false;
  prev.blind = Math.max(0, prev.blind - 1);
  champ.turn = 1 - champ.turn;
  const f = champ.f[champ.turn];
  if (f.burn) {
    f.burn--;
    say('Heiss!', f, '#ffb35c');
    hurt(1 - champ.turn, BURN_DAMAGE);
    if (f.hp <= 0) {
      startKo();
      return;
    }
  }
  if (f.wrap) {
    say('Eingewickelt!', f, '#fffdf6');
    champ.phase = 'ruhe';
    champ.wait = 1.3;
    champHud();
    return;
  }
  beginTurn();
}

// Schaden am Gegner von "by"
function hurt(by, dmg, direct) {
  const f = champ.f[1 - by];
  if (f.guarantee) {
    f.guarantee = false;
    say('Garantie!', f, '#9fd0ff', true);
    beep(700, 0.2, 'sine', 0.08, 1100);
    return;
  }
  const real = Math.min(dmg, Math.max(0, f.hp));
  f.hp -= dmg;
  f.hurt = 0.6;
  champ.hits[by] += dmg;
  if (by === 0) {
    champ.pts += real;
    if (direct) {
      champ.coins++;
      profile.coins++;
    }
  } else buzz(60);
  say('-' + dmg, f, direct ? '#ffd23f' : '#ffffff', direct);
}

function throwItem(by, id, angle, power) {
  const f = champ.f[by];
  const kind = kindOf(id, f.char);
  if (id === 'spezial') {
    f.load = 0;
    showBanner(kind.n + '!');
  } else {
    f.load = Math.min(100, f.load + LOAD_THROW);
    f.hand[f.hand.indexOf(id)] = drawItemFor(f.hand, id);
  }
  champ.hits = [0, 0];
  champ.rally = 0;
  champ.near = Infinity;
  champ.pull = champ.drag = null;
  if (by === 0) {
    champ.learn = false;
    champ.last = [];
  }
  if (kind.heal) {
    const n = Math.min(kind.heal, f.max - f.hp);
    f.hp += n;
    f.hop = 0.7;
    say('+' + n, f, '#8dea6c', true);
    sparks(f.x, 1.2, kind.col, 26, 4);
    arpeggio([523, 659, 784, 1047], 70, 0.05);
    champ.phase = 'ruhe';
    champ.wait = 1.1;
  } else {
    const make = () => ({ ...newShot(kind, by, slingAt(f, by), angle, power), art: wareOf(id, f.char) });
    champ.shots = [make()];
    champ.queue = Array.from({ length: (kind.burst || 1) - 1 }, (_, k) => ({ at: (k + 1) * 0.22, shot: make() }));
    champ.phase = 'flug';
    champ.wall = !!kind.wall;
    beep(240, 0.22, 'sine', 0.12, 760);
  }
  champHud();
}

// am höchsten Punkt in mehrere Teile aufteilen
function splitShot(s) {
  const n = s.kind.split;
  beep(900, 0.06, 'triangle', 0.05);
  return Array.from({ length: n }, (_, k) => ({
    ...s,
    split: true,
    vx: s.vx * (1 + (k - (n - 1) / 2) * s.kind.spread),
    r: s.r * 0.75,
    art: s.art === 'eier' ? 'ei' : s.art,
  }));
}

function dropBlocks(gone) {
  if (!gone.length) return;
  champ.blocks = champ.blocks.filter(b => !gone.includes(b));
  for (const b of gone) {
    sparks(
      b.x + (b.belt ? beltAt(champ) : 0),
      b.y + b.h / 2,
      { karton: '#c98f55', kiste: '#8d5c2c', wc: '#ffffff' }[b.kind],
      9,
      4.5,
      true,
    );
  }
  thud(420, 0.2, 0.18);
}

// Aufprall; gibt true zurück, wenn das Geschoss weg ist
function impact(s, hit) {
  const kind = s.kind;
  if (hit.what === 'weg') return true;
  if (kind.pierce && hit.what === 'block') {
    hit.block.hp = 0;
    dropBlocks([hit.block]);
    pierced(s);
    return false;
  }
  if (hit.what !== 'gegner' && s.bounced < (kind.bounce || 0)) {
    bounceOff(s, hit);
    if (hit.block) dropBlocks(smash(champ.blocks, { wumm: kind.wumm, splash: 0.01 }, hit, s.x, s.y, beltAt(champ)));
    beep(330, 0.09, 'sine', 0.1, 200);
    return false;
  }
  const foe = champ.f[1 - s.by];
  const dmg = damageAt(kind, hit, s.x, s.y, foe);
  dropBlocks(smash(champ.blocks, kind, hit, s.x, s.y, beltAt(champ)));
  if (kind.wall && hit.what !== 'gegner') {
    champ.blocks.push(...wallAt(s.x, Math.max(0, s.y - s.r), kind.wall, champ.f).map(b => ({ ...b, hp0: b.hp })));
    thud(900, 0.1);
  }
  sparks(s.x, s.y, kind.col, Math.round(8 + kind.dmg * 0.6), 2.5 + kind.splash * 1.6);
  champ.fx.push({ x: s.x, y: s.y, vx: 0, vy: 0, r: 0, ring: kind.splash, col: kind.col, age: 0, life: 0.35 });
  thud(hit.what === 'gegner' ? 700 : 260, 0.22);
  if (dmg > 0) {
    const direct = hit.what === 'gegner';
    hurt(s.by, dmg, direct);
    champ.f[s.by].load = Math.min(100, champ.f[s.by].load + LOAD_HIT);
    if (kind.burn) foe.burn = kind.burn;
    if (kind.wrap) foe.wrap = true;
    if (kind.blind) blindness(foe, kind.blind, kind.col);
    shakeBy(direct ? 0.2 + kind.dmg / 90 : 0.12);
    beep(direct ? 180 : 230, 0.18, 'sawtooth', 0.06, 80);
    champHud();
  }
  return true;
}

function flyStep() {
  for (const q of champ.queue) q.at -= STEP;
  for (const q of champ.queue.filter(x => x.at <= 0)) {
    champ.shots.push(q.shot);
    beep(300, 0.16, 'sine', 0.09, 800);
  }
  champ.queue = champ.queue.filter(q => q.at > 0);
  moveWorld(STEP, champ.turn === 0);
  const list = champ.shots;
  champ.shots = [];
  list.forEach((s, i) => {
    const hit = advance(s, champ.f[1 - s.by], champ.blocks, beltAt(champ));
    if (hit && impact(s, hit)) return;
    if (s.by === 0 && !s.retour && i === 0 && Math.round(s.age / STEP) % 7 === 0) champ.last.push([s.x, s.y]);
    if (s.kind.split && !s.split && s.vy <= 0) champ.shots.push(...splitShot(s));
    else champ.shots.push(...redeem(s));
  });
  for (const s of [...champ.shots]) rivalGrab(s);
}

// Kassenband und Rolli bewegen; der Gegner steht still, solange er selbst zielt
function moveWorld(dt, roll) {
  champ.beltT += dt;
  if (roll) champ.rollT += dt;
  champ.f[1].x = rollAt(champ);
}

function startKo() {
  champ.phase = 'ko';
  champ.ko = 0;
  champ.pull = null;
  const won = champ.f[1].hp <= 0;
  const winner = champ.f[won ? 0 : 1];
  winner.hop = KO_TIME;
  winner.burn = winner.blind = 0;
  winner.wrap = false;
  champ.coupons = [];
  if (won) {
    const gain = winPoints(champ.wins + 1, champ.f[0].hp);
    champ.wins++;
    champ.pts += gain;
    champ.coins += 5;
    profile.coins += 5;
    say(`Sieg! +${gain}`, champ.f[0], '#ffd23f', true);
    showBanner('Ab ins Wägeli!');
    confetti();
    arpeggio([523, 659, 784, 1047, 1319], 90, 0.06);
  } else {
    showBanner('Du bist raus!');
    arpeggio([392, 330, 262, 196], 140, 0.06);
    buzz(120);
  }
  saveProfile();
  champHud();
}

function afterKo() {
  if (champ.f[0].hp <= 0) {
    champOver();
    return;
  }
  // nächster Gegner, wieder mit voller Energie und neuen Kisten. Die Ladung der Spezialattacke bleibt.
  const { load } = champ.f[0];
  champ.f = [newFighter(0, champ.f[0].char, FULL_HP, profile.hat), newRival(champ.wins)];
  champ.f[0].load = load;
  champ.blocks = newBlocks();
  startFight();
}

function champOver() {
  champ.phase = 'over';
  const best = profile.bestKampf || 0;
  const record = champ.wins > best;
  profile.bestKampf = Math.max(best, champ.wins);
  saveProfile();
  const wins = n => `${n} ${n === 1 ? 'Sieg' : 'Siege'}`;
  endRound({
    title: 'Ab ins Wägeli!',
    pts: champ.pts,
    detail: wins(champ.wins),
    before: champ.unl0,
    record,
    text: `Der ${champ.f[1].rival.n} hat dich weggeräumt. Du hast ${champ.pts} Punkte geholt (${wins(champ.wins)}, ${champ.coins} Rp).`,
    goal:
      !champ.wins && !best
        ? ''
        : record
          ? `Neuer Rekord: ${wins(champ.wins)}!`
          : `Noch ${wins(best - champ.wins + 1)} bis zu einem neuen Rekord (bisher ${best})`,
  });
}

function timeUp() {
  if (champ.pull && champ.pull.power >= MIN_POWER) {
    throwItem(0, champ.sel, champ.pull.angle, champ.pull.power);
    return;
  }
  say('Zeit um!', champ.f[0], '#ffb35c');
  beep(220, 0.3, 'sawtooth', 0.05, 110);
  champ.pull = champ.drag = null;
  champ.phase = 'ruhe';
  champ.wait = 0.9;
  champHud();
}

function updateFlight(dt) {
  // Zeitlupe, bevor etwas beim Spieler ankommt
  champ.near = Math.min(Infinity, ...champ.shots.filter(s => s.by === 1).map(s => timeToGrab(champ, s)));
  const goal = champ.near < 0.42 ? champ.f[1].rival.slow : 1;
  champ.slow += (goal - champ.slow) * Math.min(1, dt * 14);
  dt *= champ.slow;
  champ.f[0].lock = Math.max(0, champ.f[0].lock - dt);
  champ.acc += dt;
  while (champ.acc >= STEP) {
    champ.acc -= STEP;
    flyStep();
  }
  const falling = settle(champ.blocks, dt);
  if (champ.shots.length || champ.queue.length || falling) return;
  const f = champ.f[champ.turn];
  if (!champ.wall) f.misses = champ.hits[champ.turn] ? 0 : f.misses + 1;
  champ.phase = 'ruhe';
  champ.wait = champ.hits[0] + champ.hits[1] ? 0.9 : 0.5;
  champ.slow = 1;
  champ.near = Infinity;
}

const PHASES = {
  start(dt) {
    champ.f[1].dx = Math.max(0, champ.f[1].dx - dt * 4.2);
    champ.wait -= dt;
    if (champ.wait <= 0) beginTurn();
  },
  aim(dt) {
    moveWorld(dt, true);
    if (champ.learn) return;
    champ.tl -= dt;
    const n = Math.ceil(champ.tl);
    if (n <= 3 && n > 0 && n !== champ.beep) {
      champ.beep = n;
      beep(880, 0.05, 'square', 0.02);
    }
    if (champ.tl <= 0) timeUp();
  },
  denkt(dt) {
    moveWorld(dt, false);
    champ.wait -= dt;
    // Schleuder sichtbar spannen und etwas nachzielen
    const k = Math.min(1, Math.max(0, (1.2 - champ.wait) / 0.7));
    const { id, angle, power } = champ.plan;
    champ.pull = k > 0 ? { angle: angle + (1 - k) * 0.5, power: power * k } : null;
    if (champ.wait <= 0) throwItem(1, id, angle, power);
  },
  flug: updateFlight,
  ruhe(dt) {
    moveWorld(dt, false);
    settle(champ.blocks, dt);
    champ.wait -= dt;
    if (champ.wait > 0) return;
    if (champ.f.some(f => f.hp <= 0)) startKo();
    else nextTurn();
  },
  ko(dt) {
    champ.ko += dt;
    if (champ.ko >= KO_TIME) afterKo();
  },
};

function updateChamp(dt) {
  if (champ.phase === 'pause') return;
  updateFx(dt);
  champ.t += dt;
  for (const f of champ.f) {
    f.hurt = Math.max(0, f.hurt - dt);
    f.hop = Math.max(0, f.hop - dt);
    f.bag = Math.max(0, f.bag - dt);
  }
  for (const p of champ.fx) {
    p.age += dt;
    p.vy -= 9 * dt;
    p.x += p.vx * dt;
    p.y = Math.max(0.05, p.y + p.vy * dt);
  }
  champ.fx = champ.fx.filter(p => p.age < p.life);
  for (const p of champ.texts) p.age += dt;
  champ.texts = champ.texts.filter(p => p.age < 1.3);
  moveCoupons(dt * champ.slow);
  PHASES[champ.phase]?.(dt);
  renderTimer();
}

// ---------- Bedienung ----------

export function chooseItem(i) {
  if (champ?.phase !== 'aim') return;
  const f = champ.f[0];
  const id = [...f.hand, 'spezial'][i];
  if (!id || (id === 'spezial' && f.load < 100)) return;
  unlockAudio();
  champ.sel = id;
  beep(600, 0.05, 'triangle', 0.04);
  champHud();
}

// Finger irgendwo aufsetzen und zurückziehen, wie bei einer Steinschleuder
const drag = {
  down(x, y) {
    if (champ.phase === 'aim') champ.drag = { x, y };
    else grab();
  },
  move(x, y) {
    if (champ.phase !== 'aim' || !champ.drag) return;
    const dx = champ.drag.x - x;
    const dy = y - champ.drag.y;
    const power = Math.min(1, Math.hypot(dx, dy) / Math.min(130, viewOf(W, H).s * 2.9));
    champ.pull = power >= MIN_POWER ? { angle: Math.atan2(dy, dx), power } : null;
  },
  up() {
    if (champ.phase !== 'aim' || !champ.drag) return;
    champ.drag = null;
    if (champ.pull) throwItem(0, champ.sel, champ.pull.angle, champ.pull.power);
  },
  cancel() {
    champ.drag = null;
    if (champ.phase === 'aim') champ.pull = null;
  },
};

function champKey(e) {
  if (champ.phase === 'flug' && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) grab();
    return;
  }
  if (champ.phase !== 'aim') return;
  if ('1234'.includes(e.key)) {
    chooseItem(e.key - 1);
    return;
  }
  const steps = { ArrowUp: [0.03, 0], ArrowDown: [-0.03, 0], ArrowRight: [0, 0.02], ArrowLeft: [0, -0.02] };
  const p = champ.pull || { angle: 1, power: 0.75 };
  if (steps[e.key]) {
    const [a, w] = steps[e.key];
    champ.pull = { angle: p.angle + a, power: Math.min(1, Math.max(MIN_POWER, p.power + w)) };
  } else if (e.key === ' ' || e.key === 'Enter') throwItem(0, champ.sel, p.angle, p.power);
  else return;
  e.preventDefault();
}

function pauseChamp() {
  if (!champ || !LIVE.includes(champ.phase)) return;
  champ.prev = champ.phase;
  if (champ.phase === 'aim') drag.cancel();
  champ.phase = 'pause';
  $('champ').classList.add('blur');
  showPause('Dein Gegner wartet.');
}

function resumeChamp() {
  champ.phase = champ.prev;
  $('champ').classList.remove('blur');
  $('ov').hidden = true;
  champHud();
}

export const champGame = {
  name: 'Chassechampf',
  intro: 'Wirf Einkäufe über die Kasse. Kommt etwas geflogen: fangen und zurück damit!',
  help: [
    [
      'So geht es',
      [
        'Wähl unten ein Produkt',
        'Zieh irgendwo auf dem Feld mit dem Finger zurück wie bei einer Steinschleuder, ziele und lass los',
        'Zurück zum Startpunkt ziehen bricht den Wurf ab',
        'Wirft der Gegner, tippst du im richtigen Moment, um zu fangen',
        'Du hast 10 Sekunden pro Wurf, beim allerersten so lange du willst',
        'Am Computer: Pfeiltasten zielen, Leertaste wirft und fängt, 1 bis 4 wählt',
      ],
    ],
    [
      'Fangen und Retouren',
      [
        'Ein Ring zieht sich um deine Figur zusammen: Tipp, wenn er orange ist',
        'Perfekt: Das Produkt fliegt sofort zurück, schneller und mit mehr Schaden',
        'Fast perfekt: Du fängst es und nimmst keinen Schaden',
        'Zu früh: Du kannst einen Moment lang nicht mehr fangen',
        'Auch der Gegner kann fangen. Jede weitere Retoure macht es schwieriger',
      ],
    ],
    ['Gutscheine', ['Wirf genau hindurch, um sie einzulösen', ...Object.values(COUPONS).map(k => `${k.n}: ${k.info}`)]],
    ['Produkte', Object.values(ITEMS).map(k => `${k.n}: ${k.info}`)],
    [
      'Spezialattacke',
      [
        'Jede Figur hat ihre eigene',
        'Sie lädt sich mit jedem Wurf und jedem Treffer auf und steht rechts unten bereit',
      ],
    ],
    [
      'Gegner',
      [
        'Zuerst der Lehrling, dann der Filialleiter und der Chef',
        'Ab dem Filialleiter läuft das Kassenband, der Chef rollt herum',
        'Danach kommen Konzernchefs, die immer besser zielen und fangen',
      ],
    ],
    [
      'Punkte',
      [
        'Jeder Schaden gibt gleich viele Punkte',
        'Eine Retoure gibt 10 Punkte, die zweite im selben Ballwechsel 20, die dritte 30 …',
        'Ein Sieg gibt 50 Punkte mal die Nummer des Kampfs plus deine übrige Energie',
        '1 Rp pro Volltreffer, 5 Rp pro Sieg',
      ],
    ],
  ],
  before: 'Siege ',
  after: '',
  watchFps: true,
  reset() {
    setChamp(newChampState());
    champHud();
  },
  start: startChamp,
  update: updateChamp,
  draw: () => drawChamp(champ),
  pause: pauseChamp,
  resume: resumeChamp,
  playing: () => !!champ && LIVE.includes(champ.phase),
  paused: () => !!champ && champ.phase === 'pause',
  key: champKey,
  drag,
  toast: showBanner,
  track: () => 'kampf',
  musicLevel: () => Math.min(6, champ.wins * 1.5),
  result: () => ({ s: champ.pts, b: champ.wins }),
};

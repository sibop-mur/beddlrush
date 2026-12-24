// Bandgumper: Spiellogik
import { $, buzz } from '../kern/dom.js';
import { randomOf, mod, clamp } from '../kern/helfer.js';
import { band, setBand } from '../kern/zustand.js';
import { U, H } from '../kern/leinwand.js';
import { clearFx, updateFx, confetti, showBanner, shakeBy, burst, popAt } from '../kern/effekte.js';
import { jumpSound, beep, arpeggio } from '../ton/ton.js';
import { profile, saveProfile } from '../fortschritt/profil.js';
import { EGG_COINS, TWIN_COIN, jumpLook, playsAs, talentNote } from '../fortschritt/talente.js';
import {
  comboMin,
  beltGrip,
  coinReach,
  BELT_W,
  PITCH,
  PLAYER_R,
  BELT_PAD,
  BELT_LEN,
  ZONE_BELTS,
  comboTime,
  jumpTime,
  boostTime,
  shieldHits,
  newBandState,
  beltAt,
  beltSpeed,
  freeRanges,
} from './baender.js';
import { THEMES } from './welten.js';
import { drawBand, beltY } from './bild.js';
import { endRound, showPause } from '../ui/fenster.js';

export function bandText(txt, col, x, y) {
  band.fx.push({ kind: 'txt', txt, col, x, y, age: 0 });
}

function startBand() {
  const c = band.char;
  setBand(newBandState(c));
  band.phase = 'play';
  band.recBase = profile.bestPts;
  band.recBand = profile.bestBand || 0;
  if (profile.startShield > 0) {
    profile.startShield--;
    saveProfile();
    band.shield = shieldHits();
    bandText('Start-Schild!', '#1f9d55', BELT_W / 2, 1.2);
  }
  clearFx();
  $('ov').hidden = true;
  bandHud();
}

function jump() {
  if (!band || band.phase !== 'play' || band.p.jt >= 0) return;
  band.p.jt = 0;
  const { voice, cols, shape } = jumpLook();
  jumpSound(voice);
  burst(band.p.x * U, beltY(band.p.i) + U * 0.2, cols, shape ? 10 : 7, shape);
}

const HYPE = [
  ['Nice!', 'Läuft!', 'Sauber!', 'Guet gmacht!', 'Nöd schlächt!'],
  ['Mega!', 'Voll krass!', 'Huere guet!', "Ab gaht's!", 'Kassen-Ninja!'],
  ['Unaufhaltbar!', 'Wie en Profi!', "Nöd z'bremse!", 'Bänder-König!', 'Krass schnell!'],
  ['Legendär!', 'Gottmodus!', 'Was gaht ab?!', 'Unglaublich!', 'Rekordverdächtig!'],
];

let lastHype = '';

function hypeTier(c) {
  if (c === 4) return 0;
  if (c === 8) return 1;
  if (c === 12) return 2;
  if (c > 12 && c % 8 === 0) return 3;
  return -1;
}

function hype(c, x, y) {
  const t = hypeTier(c);
  if (t < 0) return;
  const opts = HYPE[t].filter(h => h !== lastHype);
  const h = randomOf(opts);
  lastHype = h;
  band.fx.push({ kind: 'hype', txt: h, x, y, age: 0 });
}

// nach dem Aufstehen (Avocädeli) gibt es halbe Punkte
function addPoints(n) {
  if (band.half) n = Math.ceil(n / 2);
  band.pts += n;
  return n;
}

function collectCoin(cx, bi) {
  const n = playsAs('chri') && band.coins % (TWIN_COIN + 1) === TWIN_COIN - 1 ? 2 : 1;
  const points = addPoints(5 * n);
  band.coins += n;
  if (playsAs('eili') && band.coins % EGG_COINS.band === 0 && !band.shield) {
    band.shield = 1;
    bandText('Goldigi Schale!', '#c48a00', band.p.x, band.p.i + 0.6);
    arpeggio([523, 784, 1047], 70);
  }
  profile.coins += n;
  saveProfile();
  bandHud();
  bandText(n > 1 ? `Zwilling! +${points}` : `+${points}`, n > 1 ? '#d7263d' : '#c48a00', cx, bi + 0.2);
  if (Math.abs(cx - band.p.x) > 0.5) band.fx.push({ kind: 'coinfly', x: cx, y: bi, age: 0 });
  beep(1320, 0.05, 'square', 0.035);
  setTimeout(() => beep(1760, 0.09, 'square', 0.035), 50);
}

// Artikel k fliegt vom Band
function knockOff(b, k) {
  const it = b.items.splice(k, 1)[0];
  const l = mod(it.p + b.off, BELT_LEN) - BELT_PAD;
  it.k.forEach((t, j) =>
    band.fx.push({
      kind: 'fly',
      k: t,
      div: it.div,
      x: l + 0.36 + j * 0.72,
      y: band.p.i,
      vx: (Math.random() - 0.5) * 6,
      vy: 3 + Math.random() * 2,
      r: 0,
      age: 0,
    }),
  );
}

// Münzen und Power-ups einsammeln
function collectPickups(p, b) {
  for (let k = b.pk.length - 1; k >= 0; k--) {
    const pk = b.pk[k];
    const cx = mod(pk.p + b.off, BELT_LEN) - BELT_PAD;
    if (Math.abs(cx - p.x) < (pk.t !== 'coin' ? 0.5 : band.magnet > 0 ? 2.2 : coinReach())) {
      b.pk.splice(k, 1);
      if (pk.t !== 'coin') popAt(cx * U, beltY(p.i), U * 0.95, pk.t);
      if (pk.t === 'coin') collectCoin(cx, p.i);
      else if (pk.t === 'magnet') {
        band.magnet = boostTime('magnet');
        bandText('Magnet!', '#d62828', cx, p.i + 0.2);
        arpeggio([440, 660, 880], 60);
      } else if (pk.t === 'schild') {
        band.shield = shieldHits();
        bandText('Schutzschild!', '#1f9d55', cx, p.i + 0.2);
        arpeggio([523, 784, 1047], 70);
      } else if (pk.t === 'lupe') {
        band.lupe = boostTime('lupe');
        bandText('Lupe!', '#1d7fa8', cx, p.i + 0.2);
        arpeggio([660, 880, 1320], 60);
      } else {
        band.slow = boostTime('uhr');
        bandText('Zeitlupe!', '#7b4fd0', cx, p.i + 0.2);
        arpeggio([1320, 990, 660], 80);
      }
    }
  }
}

// Freeze gibt es nur mit Combo: alle 4 sauberen, schnellen Band-Sprünge in Folge = 1 Freeze (erster also beim Combo-Start)
function earnFreeze(p) {
  band.streak++;
  if (band.streak % 4 === 0 && band.combo >= comboMin() && band.freeze < 3) {
    band.freeze++;
    bandText('Freeze +1', '#2f9fe0', p.x, p.i);
    arpeggio([880, 1175, 1568]);
  }
}

// Kassenpiepser, auf dem Boden ein dumpfer Tritt
function landSound(b) {
  if (b.floor) beep(200, 0.07, 'sine', 0.08);
  else {
    beep(1850, 0.06, 'square', 0.03);
    setTimeout(() => beep(1850, 0.05, 'square', 0.02), 70);
  }
}

function land() {
  const p = band.p;
  p.i++;
  p.jt = -1;
  const b = beltAt(p.i);
  let hit = -1; // Artikel, auf dem die Figur gelandet ist
  b.items.forEach((it, k) => {
    if (it.div) return;
    const l = mod(it.p + b.off, BELT_LEN) - BELT_PAD;
    if (p.x + PLAYER_R * 0.8 > l && p.x - PLAYER_R * 0.8 < l + it.w) hit = k;
  });
  if (band.race) {
    if (hit >= 0) dieBand('hit');
    else landSound(b);
    return;
  }
  if (hit >= 0) {
    if (band.ram) {
      band.ram = false;
      shakeBy(0.3);
      knockOff(b, hit);
      bandText('Dicker Schädel!', '#6e4520', p.x, p.i);
      beep(130, 0.2, 'square', 0.07, 70);
      buzz(60);
    } else if (band.shield) {
      band.shield--;
      shakeBy(0.2);
      knockOff(b, hit);
      bandText('Schild!', '#1f9d55', p.x, p.i);
      beep(520, 0.2, 'triangle', 0.07, 1040);
      buzz(40);
    } else if (band.freeze > 0) {
      band.freeze--;
      band.streak = 0;
      band.combo = 0;
      shakeBy(0.25);
      knockOff(b, hit);
      bandText('Freeze!', '#2f9fe0', p.x, p.i);
      beep(1200, 0.25, 'triangle', 0.06, 300);
      buzz(40);
    } else {
      dieBand('hit');
      return;
    }
  } else landSound(b);
  if (b.pk) collectPickups(p, b);
  band.combo++;
  band.comboT = comboTime();
  if (band.combo > profile.bestCombo) profile.bestCombo = band.combo;
  if (hit < 0 && !b.floor) earnFreeze(p);
  const bonus = band.combo >= comboMin() ? Math.min(band.combo - comboMin() + 1, 5) : 0;
  addPoints(10 + bonus);
  if (bonus) {
    hype(band.combo, p.x, p.i + 0.95);
    bandText(`Combo +${bonus}`, '#f06a0a', p.x, p.i + 0.35);
    beep(500 + bonus * 60, 0.08, 'square', 0.03);
  }
  if (!band.rec && band.recBase > 0 && band.pts > band.recBase) {
    band.rec = true;
    confetti();
    showBanner('Neuer Rekord!');
    arpeggio([784, 988, 1175, 1568], 90, 0.06);
  }
  band.score = Math.max(band.score, p.i);
  bandHud();
  while (band.belts.length > 1 && band.belts[0].i < p.i - 6) band.belts.shift();
}

function dieBand(kind) {
  band.phase = 'dead';
  band.dead = kind;
  band.deadT = 0;
  shakeBy(0.4);
  beep(kind === 'hit' ? 160 : 300, 0.45, 'sawtooth', 0.06, 60);
  buzz(120);
}

// Avocädeli: der zähe Kern steht einmal pro Runde wieder auf
function getUp() {
  const p = band.p;
  const b = beltAt(p.i);
  band.phase = 'play';
  band.dead = '';
  band.core = false;
  band.half = true;
  p.x = clamp(p.x, 1.2, BELT_W - 1.2);
  // Platz schaffen, wo er steht
  for (let k = b.items.length - 1; k >= 0; k--) {
    const l = mod(b.items[k].p + b.off, BELT_LEN) - BELT_PAD;
    if (!b.items[k].div && p.x + PLAYER_R > l && p.x - PLAYER_R < l + b.items[k].w) knockOff(b, k);
  }
  band.score = Math.max(band.score, p.i);
  showBanner('Zäher Kern!');
  bandText('Ab jetzt halbe Punkte', '#4d7a1f', BELT_W / 2, p.i + 0.9);
  arpeggio([392, 523, 659, 784], 70, 0.06);
  bandHud();
}

const RACE_FALL = 3; // im Rennen zu zweit kostet ein Fehler so viele Bänder

function fallBack() {
  const p = band.p;
  p.i = Math.max(0, p.i - RACE_FALL);
  const mid = BELT_W / 2;
  // freie Stelle möglichst nahe bei der Mitte
  const spots = freeRanges(beltAt(p.i)).map(([a, b]) => (b - a < 0.9 ? (a + b) / 2 : clamp(mid, a + 0.4, b - 0.4)));
  p.x = spots.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0] ?? mid;
  band.phase = 'play';
  band.dead = '';
  beep(300, 0.15, 'triangle', 0.05, 600);
}

const bands = n => `${n} ${n === 1 ? 'Band' : 'Bänder'}`;

export function bandOver() {
  band.phase = 'over';
  profile.bestPts = Math.max(profile.bestPts, band.pts);
  profile.bestBand = Math.max(profile.bestBand, band.score);
  saveProfile();
  const more = band.recBand - band.score;
  const record = band.score > band.recBand;
  endRound({
    title: { hit: 'Autsch!', '': 'Feierabend!' }[band.dead] || 'Vom Band gefallen!',
    pts: band.pts,
    detail: bands(band.score),
    coins: band.coins,
    record,
    goal:
      !band.score && !band.recBand
        ? ''
        : record
          ? `Neuer Rekord: ${bands(band.score)}!`
          : `Noch ${bands(more)} bis zu deinem Rekord (${band.recBand})`,
  });
}

function pauseBand() {
  if (band && band.phase === 'play') {
    band.phase = 'pause';
    showPause('Deine Figur wartet auf dem Band.');
  }
}

function updateBand(dt) {
  band.t += dt;
  for (const f of band.fx) {
    f.age += dt;
    if (f.kind === 'fly') {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy -= 9 * dt;
      f.r += dt * 8;
    }
  }
  band.fx = band.fx.filter(f => f.age < 1.3);
  updateFx(dt);
  if (band.phase === 'pause') return;
  beltAt(band.p.i + Math.ceil(H / U / PITCH) + 3);
  for (const b of band.belts) b.off += beltSpeed(b) * dt;
  const p = band.p;
  if (band.phase === 'play') {
    band.lupe = Math.max(0, band.lupe - dt);
    band.slow = Math.max(0, band.slow - dt);
    band.magnet = Math.max(0, band.magnet - dt);
    if ((band.magnet > 0 || playsAs('fond')) && p.jt < 0) {
      const reach = band.magnet > 0 ? 1.6 : 1;
      for (const bi of [p.i, p.i + 1]) {
        const b = beltAt(bi);
        if (!b.pk) continue;
        for (let k = b.pk.length - 1; k >= 0; k--) {
          const pk = b.pk[k];
          if (pk.t !== 'coin') continue;
          const cx = mod(pk.p + b.off, BELT_LEN) - BELT_PAD;
          if (Math.abs(cx - p.x) < reach) {
            b.pk.splice(k, 1);
            collectCoin(cx, bi);
          }
        }
      }
    }
    if (p.jt >= 0) {
      p.jt += dt / jumpTime();
      if (p.jt >= 1) land();
    } else {
      p.x += beltSpeed(beltAt(p.i)) * beltGrip() * dt;
      if (p.x < 0.15 || p.x > BELT_W - 0.15) {
        if (band.shield) {
          band.shield--;
          p.x = clamp(p.x, 1.2, BELT_W - 1.2);
          shakeBy(0.2);
          bandText('Schild!', '#1f9d55', p.x, p.i);
          beep(520, 0.2, 'triangle', 0.07, 1040);
        } else dieBand('fall');
      }
      if (band.combo > 0) {
        band.comboT -= dt;
        if (band.comboT <= 0) {
          if (band.combo >= comboMin()) bandText('Combo weg', '#6b7280', p.x, p.i);
          band.combo = 0;
          band.comboT = 0;
          band.streak = 0;
        }
      }
    }
    const z = Math.floor(p.i / ZONE_BELTS);
    if (z !== band.zone && !band.race) {
      band.zone = z;
      showBanner(z % 4 === 0 ? 'Zurück im Laden' : THEMES[z % 4].n);
      arpeggio([523, 659, 784], 90, 0.04);
    }
  } else if (band.phase === 'dead') {
    if (band.dead === 'fall') p.x += beltSpeed(beltAt(p.i)) * dt;
    band.deadT += dt;
    if (band.race) {
      if (band.deadT > 0.9) fallBack();
    } else if (band.core && band.deadT > 0.8) getUp();
    else if (band.deadT > 1) bandOver();
  }
  const target = (p.i + (p.jt >= 0 ? p.jt : 0)) * PITCH;
  band.cam += (target - band.cam) * Math.min(1, dt * 7);
  const tz = band.race ? band.theme : Math.max(0, (band.cam / PITCH - 1) / ZONE_BELTS);
  band.themeF += (Math.floor(tz) - band.themeF) * Math.min(1, dt * 2.5);
}

export const bandGame = {
  name: 'Bandgumper',
  intro: 'Hüpf von Band zu Band auf freie Stellen.',
  help: [
    [
      'Steuerung',
      [
        'Tippen, Leertaste oder Pfeil hoch: springen',
        'Lande nur auf freien Stellen und fahr nicht übers Bandende hinaus',
      ],
    ],
    ['Punkte', ['Rappen: +5 Punkte', 'Ab 4 schnellen Sprüngen in Folge: Combo', 'Gelbe Linie: dein Rekord-Band']],
    ['Freeze', ['Jede Combo bringt einen Freeze', 'Danach gibt es alle 4 sauberen Sprünge wieder einen, höchstens 3']],
    [
      'Hilfen',
      [
        'Lupe: zeigt freie Stellen',
        'Sanduhr: bremst alle Bänder',
        'Magnet: zieht Rappen an',
        'Schutzschild: rettet dich einmal',
        'Warentrenner (BM): sicher landen',
      ],
    ],
  ],
  best: () => (profile.bestBand ? bands(profile.bestBand) : ''),
  before: 'Band ',
  after: '',
  showsFreeze: true,
  watchFps: true,
  reset() {
    setBand(newBandState(band.char));
    bandHud();
  },
  start: startBand,
  update: updateBand,
  draw: drawBand,
  pause: pauseBand,
  quit: bandOver,
  playing: () => !!band && band.phase === 'play',
  paused: () => band.phase === 'pause',
  resume() {
    band.phase = 'play';
    $('ov').hidden = true;
  },
  tap: jump,
  key(e) {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
      e.preventDefault();
      if (band.phase === 'play') jump();
    }
  },
  toast(txt) {
    bandText(txt, '#1f9d55', clamp(band.p.x, 2, BELT_W - 2), band.p.i + 1.1);
  },
  charNote: k => talentNote(k, 'band'),
  track: () => 'gang',
  musicLevel: () => clamp(band.combo - comboMin() + 1, 0, 8),
  result: () => ({ s: band.pts, b: band.score }),
};

// Oberfläche
export function bandHud() {
  $('score').textContent = band.score;
  $('pts').textContent = band.pts;
  $('coins').textContent = band.coins;
  [...$('frz').children].forEach((e, i) => (e.className = i < band.freeze ? 'on' : ''));
  $('streak').textContent = band.freeze >= 3 ? 'max' : (band.streak % 4) + '/4';
}

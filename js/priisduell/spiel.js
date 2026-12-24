// Priis-Duell: Ablauf und Anzeige
import { $, buzz } from '../kern/dom.js';
import { randomOf } from '../kern/helfer.js';
import { band, duel, setDuel } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { clearConfetti, updateConfetti, drawConfetti, confetti } from '../kern/effekte.js';
import { unlockAudio, beep, arpeggio } from '../ton/ton.js';
import { profile, saveProfile, openChars } from '../fortschritt/profil.js';
import { roundRect } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { LEVELS, levelAt, pickRival } from './auswahl.js';
import { COUNTRIES, country } from './laender.js';
import { packIcon } from './packungen.js';
import { endRound, showPause } from '../ui/fenster.js';

const price = v => country().price(v);
const rightAnswers = n => `${n} richtige ${n === 1 ? 'Antwort' : 'Antworten'}`;
let bannerTimer = 0;

function newDuelState() {
  return {
    phase: 'menu',
    n: 0,
    pts: 0,
    coins: 0,
    hearts: 3,
    serie: 0,
    used: new Set(),
    A: null,
    B: null,
    tl: 10,
    tm: 10,
    rv: 0,
    ok: null,
    pick: '',
    wait: 0,
    tick: 0,
    beep: 0,
    t: 0,
    cheer: 0,
    sad: 0,
    prev: '',
    recBase: 0,
    recHit: false,
    unl0: [],
  };
}

// Serie: ab 5 richtigen zählt es doppelt, ab 10 dreifach
const streakFactor = () => (duel.serie >= 10 ? 3 : duel.serie >= 5 ? 2 : 1);

function duelHud() {
  if (!duel) return;
  $('pts').textContent = duel.pts;
  $('score').textContent = duel.n;
  $('coins').textContent = duel.coins;
  [...$('dHearts').children].forEach((e, i) => (e.className = i < duel.hearts ? '' : 'off'));
  $('dHearts').setAttribute('aria-label', duel.hearts + ' Leben');
  $('dStufe').textContent = 'Stufe ' + (levelAt(duel.n) + 1);
  const mul = streakFactor();
  $('dSerie').textContent = duel.serie >= 2 ? `Serie ${duel.serie}` + (mul > 1 ? ` · ×${mul}` : '') : '';
}

function renderCard(id, p, show, anim) {
  const el = $(id);
  el.className = 'dc';
  void el.offsetWidth;
  el.className = 'dc' + (show ? '' : ' q') + (anim ? ' ' + anim : '');
  el.querySelector('.dn').textContent = p.n;
  el.querySelector('.dg').textContent = p.g;
  el.querySelector('.dp').textContent = show ? price(p.p) : '?';
  el.setAttribute(
    'aria-label',
    `${id === 'dA' ? 'Links' : 'Rechts'}: ${p.n}, ${p.g}, ${show ? price(p.p) : 'Preis unbekannt'}`,
  );
  packIcon(el.querySelector('canvas'), p);
}

function showPair(first) {
  renderCard('dA', duel.A, true, first ? '' : 'shift');
  renderCard('dB', duel.B, false, 'in');
  $('dFb').textContent = '';
  $('dFb').className = '';
  $('dTime').style.width = '100%';
  $('dTime').className = '';
}

function showDuelBanner(t) {
  const el = $('dBan');
  el.hidden = true;
  void el.offsetWidth;
  el.textContent = t;
  el.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    el.hidden = true;
  }, 1900);
}

function startDuel() {
  setDuel(newDuelState());
  duel.phase = 'play';
  duel.recBase = profile.bestDuel || 0;
  duel.unl0 = openChars();
  const { products, note } = country();
  $('dNote').textContent = note;
  const mid = products.filter(p => p.p >= 2 && p.p <= 12);
  duel.A = randomOf(mid.length ? mid : products);
  duel.used.add(duel.A);
  duel.B = pickRival(duel.A);
  duel.used.add(duel.B);
  duel.tm = duel.tl = LEVELS[0].t;
  clearConfetti();
  $('ov').hidden = true;
  $('duel').hidden = false;
  $('duel').classList.remove('blur');
  showPair(true);
  duelHud();
}

export function answer(side) {
  if (!duel || duel.phase !== 'play') return;
  unlockAudio();
  duel.pick = side;
  duel.ok = side === (duel.B.p > duel.A.p ? 'B' : 'A');
  duel.phase = 'rev';
  duel.rv = 0;
  duel.wait = 0;
  duel.tick = 0;
  $('d' + side).classList.add('picked');
  beep(660, 0.06, 'triangle', 0.04);
}

// Preis fertig hochgezählt: auswerten
function showResult() {
  const A = duel.A;
  const B = duel.B;
  const exp = B.p > A.p ? 'B' : 'A';
  const diff = Math.abs(B.p - A.p);
  const fb = $('dFb');
  $('dB').querySelector('.dp').textContent = price(B.p);
  $('dB').classList.remove('q');
  $('d' + exp).classList.add('win');
  if (duel.ok) {
    const st0 = levelAt(duel.n);
    duel.n++;
    duel.serie++;
    profile.bestDuelSerie = Math.max(profile.bestDuelSerie || 0, duel.serie);
    const mul = streakFactor();
    const gain = (10 + Math.round((5 * duel.tl) / duel.tm)) * mul;
    duel.pts += gain;
    duel.coins++;
    profile.coins++;
    let txt = `Richtig! +${gain} Punkte`;
    if (duel.serie % 10 === 0) {
      duel.coins += 5;
      profile.coins += 5;
      txt = `${duel.serie}er-Serie! +5 Rp`;
      confetti();
    }
    saveProfile();
    fb.className = 'ok';
    fb.textContent = txt;
    arpeggio([660, 880, 1175], 60, 0.05);
    duel.cheer = 1;
    const st1 = levelAt(duel.n);
    if (!duel.recHit && duel.recBase > 0 && duel.n > duel.recBase) {
      duel.recHit = true;
      confetti();
      showDuelBanner('Neuer Rekord!');
      arpeggio([784, 988, 1175, 1568], 90, 0.06);
    } else if (st1 > st0) {
      showDuelBanner(LEVELS[st1].ban);
      arpeggio([523, 659, 784, 1047], 80, 0.05);
    }
  } else {
    duel.serie = 0;
    duel.hearts--;
    if (duel.pick) $('d' + duel.pick).classList.add('lose');
    fb.className = 'bad';
    fb.textContent =
      (duel.pick ? 'Falsch! ' : 'Zeit abgelaufen! ') +
      (exp === 'A' ? 'Links' : 'Rechts') +
      ` ist ${price(diff)} teurer`;
    beep(220, 0.35, 'sawtooth', 0.05, 90);
    duel.sad = 1.6;
    buzz(90);
  }
  duelHud();
}

function nextPair() {
  if (duel.hearts <= 0) {
    duelOver(false);
    return;
  }
  const nb = pickRival(duel.B);
  if (!nb) {
    duelOver(true);
    return;
  }
  duel.A = duel.B;
  duel.B = nb;
  duel.used.add(nb);
  duel.tm = duel.tl = LEVELS[levelAt(duel.n)].t;
  duel.phase = 'play';
  duel.ok = null;
  duel.pick = '';
  duel.beep = 0;
  showPair(false);
}

function pauseDuel() {
  if (duel && (duel.phase === 'play' || duel.phase === 'rev')) {
    duel.prev = duel.phase;
    duel.phase = 'pause';
    $('duel').classList.add('blur');
    showPause('Die Preise warten auf dich.');
  }
}

function resumeDuel() {
  duel.phase = duel.prev || 'play';
  $('duel').classList.remove('blur');
  $('ov').hidden = true;
}

function duelOver(all) {
  duel.phase = 'over';
  const best = profile.bestDuel || 0;
  const record = duel.n > best;
  profile.bestDuel = Math.max(best, duel.n);
  saveProfile();
  endRound({
    title: all ? 'Alles ausverkauft!' : duel.hearts > 0 ? 'Feierabend!' : 'Keine Herzen mehr!',
    pts: duel.pts,
    detail: rightAnswers(duel.n),
    before: duel.unl0,
    record,
    text:
      (all ? 'Du hast alle Produkte geschafft! ' : '') +
      `Du hast ${duel.pts} Punkte geholt (${duel.n} richtig, Stufe ${levelAt(duel.n) + 1}, ${duel.coins} Rp).`,
    goal:
      !duel.n && !best
        ? ''
        : record
          ? `Neuer Rekord: ${rightAnswers(duel.n)}!`
          : `Noch ${rightAnswers(best - duel.n)} bis zu deinem Rekord (${best})`,
  });
}

function updateDuel(dt) {
  updateConfetti(dt);
  duel.t += dt;
  duel.cheer = Math.max(0, duel.cheer - dt * 1.6);
  duel.sad = Math.max(0, duel.sad - dt);
  if (duel.phase === 'play') {
    duel.tl = Math.max(0, duel.tl - dt);
    const bar = $('dTime');
    bar.style.width = (100 * duel.tl) / duel.tm + '%';
    bar.className = duel.tl < 3 ? 'warn' : '';
    if (duel.tl < 3 && duel.tl > 0 && Math.ceil(duel.tl) !== duel.beep) {
      duel.beep = Math.ceil(duel.tl);
      beep(880, 0.05, 'square', 0.02);
    }
    if (duel.tl <= 0) {
      duel.pick = '';
      duel.ok = false;
      duel.phase = 'rev';
      duel.rv = 0;
      duel.wait = 0;
      duel.tick = 0;
    }
  } else if (duel.phase === 'rev') {
    if (duel.rv < 1) {
      duel.rv = Math.min(1, duel.rv + dt / 0.75);
      $('dB').querySelector('.dp').textContent = price(duel.B.p * (1 - Math.pow(1 - duel.rv, 3)));
      duel.tick -= dt;
      if (duel.tick <= 0) {
        duel.tick = 0.07;
        beep(1300 + duel.rv * 700, 0.02, 'square', 0.012);
      }
      if (duel.rv >= 1) showResult();
    } else {
      duel.wait += dt;
      if (duel.wait > (duel.ok ? 1.1 : 2.2)) nextPair();
    }
  }
}

function drawDuel() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff6e8');
  g.addColorStop(1, '#ffdcae');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Preisschilder im Hintergrund
  ctx.fillStyle = 'rgba(255,140,26,.09)';
  for (let y = -10, j = 0; y < H + 40; y += 74, j++) {
    for (let x = (j % 2) * 48 - 24; x < W + 40; x += 96) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.25);
      roundRect(ctx, -24, -12, 48, 24, 6);
      ctx.fill();
      ctx.restore();
    }
  }
  drawConfetti();
  // Figur freut sich oder ärgert sich
  const cc = $('dChar');
  if (cc.offsetParent === null) return;
  const k = Math.round(84 * Math.min(3, window.devicePixelRatio || 1));
  if (cc.width !== k) {
    cc.width = cc.height = k;
  }
  const c = cc.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, k, k);
  const hop = Math.sin(duel.cheer * Math.PI) * 0.22;
  const wob = duel.sad > 0 ? Math.sin(duel.t * 28) * 0.05 * Math.min(1, duel.sad) : 0;
  c.translate(k * (0.5 + wob), k * (0.6 - hop * 0.4));
  c.scale(k * 0.3, k * 0.3);
  drawChar(c, band.char, duel.sad > 0);
}

const DUEL_KEYS = { ArrowLeft: 'A', a: 'A', 1: 'A', ArrowRight: 'B', d: 'B', 2: 'B' };

export const duelGame = {
  name: 'Priis-Duell',
  intro: 'Zwei Produkte: Tipp auf das teurere!',
  help: [
    [
      'So geht es',
      [
        'Tipp auf das teurere Produkt (oder Pfeil links/rechts)',
        'Du hast 3 Herzen: jeder Fehler und jede abgelaufene Zeit kostet eins',
      ],
    ],
    [
      'Punkte',
      [
        'Richtige Antwort: 10 Punkte plus bis zu 5 Zeitbonus',
        'Ab 5 richtigen in Folge doppelt, ab 10 dreifach',
        '1 Rp pro richtige Antwort, jede 10er-Serie 5 Rp extra',
      ],
    ],
    [
      'Stufen',
      [
        'Stufe 1: mindestens doppelt so teuer',
        'Stufe 2: 50 bis 100 % Unterschied',
        'Stufe 3: gleiche Abteilung, 25 bis 50 %',
        'Stufe 4: gleiche Sorte, 12 bis 25 %',
        'Stufe 5: 5 bis 12 %',
        'Die Zeit sinkt von 10 auf 6 Sekunden',
      ],
    ],
    ['Preise', Object.values(COUNTRIES).flatMap(c => c.help)],
  ],
  before: 'Richtig ',
  after: '',
  available: () => country().products.length > 0,
  hasCountries: true,
  reset() {
    setDuel(newDuelState());
    duelHud();
  },
  start: startDuel,
  update: updateDuel,
  draw: drawDuel,
  pause: pauseDuel,
  quit: () => duelOver(false),
  resume: resumeDuel,
  playing: () => !!duel && (duel.phase === 'play' || duel.phase === 'rev'),
  paused: () => !!duel && duel.phase === 'pause',
  key(e) {
    const k = DUEL_KEYS[e.key];
    if (k && duel && duel.phase === 'play') {
      e.preventDefault();
      answer(k);
    }
  },
  banner: showDuelBanner,
  track: () => 'duell',
  musicLevel: () => levelAt(duel.n) * 2,
  result: () => ({ s: duel.pts, b: duel.n }),
};

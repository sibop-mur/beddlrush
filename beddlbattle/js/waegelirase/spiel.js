// Wägelirase: Spiellogik
import { $, focusSoon, buzz, REDUCED_MOTION } from '../kern/dom.js';
import { randomOf, clamp } from '../kern/helfer.js';
import { run, setRun } from '../kern/zustand.js';
import { quality } from '../kern/leinwand.js';
import { clearFx, updateFx, confetti, showBanner, shakeBy, burst, popAt } from '../kern/effekte.js';
import { audio, uiii, beep, arpeggio, noiseHit, whistle } from '../ton/ton.js';
import { honk } from '../ton/hupe.js';
import { profile, saveProfile, wallet, spend } from '../fortschritt/profil.js';
import { EGG_COINS, TWIN_COIN, jumpLook, playsAs, talentNote, talentOf } from '../fortschritt/talente.js';
import { SHOP, MAX_SHIELDS, myCart, rappen } from '../fortschritt/shop.js';
import { localTops } from '../rangliste/geraet.js';
import {
  LANE_W,
  CAM_DIST,
  DEATH_TEXTS,
  CLEAR_HEIGHT,
  TALL_TYPES,
  obstacleX,
  ROOF_H,
  FLY_H,
  chancePrice,
  chaseTime,
  POWERUPS,
  powerupTime,
  newRunState,
  rideSpeed,
  DOUBLE_FROM,
} from './regeln.js';
import { project } from './kamera.js';
import { nameSigns } from './namensschilder.js';
import { STAGES, segmentAt, stageAt } from './welten.js';
import { drawRun } from './bild.js';
import { updateFlying, updateWaves } from './wirkung.js';
import { extendTrack, addAirCoins, shopperLane } from './strecke.js';
import { EVENTS, WARN_TIME, eventAt, finishEvent } from './ueberraschung.js';
import { endRound, showPause } from '../ui/fenster.js';

export function runText(txt, col) {
  run.fx.push({ txt, col, age: 0 });
}

// Teilchen beim Wägeli, y = Höhe in Metern
function burstAt(y, cols, n, shape) {
  const at = project(run.x, run.y + y, 0.3);
  if (at) burst(at[0], at[1], cols, n, shape);
}

// Mit Sprungfedern gibt es beim Abheben und Landen eine Druckwelle
function springWave() {
  if (run.feder > 0) run.waves.push({ x: run.x, y: run.gnd, z: run.dist, age: 0 });
}

function startRun() {
  setRun(newRunState());
  run.phase = 'play';
  // zum Start schaut kurz der Detektiv vorbei (zählt noch nicht)
  run.intro = 2.3;
  run.det = -1.2;
  run.detX = 0.98;
  run.halt = 1.1;
  if (!profile.bestWDist && localTops.wagen.list.length) {
    profile.bestWDist = Math.max(0, ...localTops.wagen.list.map(e => e.b || 0));
  }
  run.recD = profile.bestWDist || 0;
  run.signs = nameSigns(run.recD);
  if (profile.startShield > 0) {
    profile.startShield--;
    saveProfile();
    run.shield = powerupTime('schild');
    runText('Start-Schild!', '#1f9d55');
  }
  extendTrack();
  clearFx();
  honk(myCart().m);
  if (playsAs('chil')) usePowerup('rakete');
  $('ov').hidden = true;
  runHud();
}

// Zweite Chance: einmal pro Runde mit Rappen weiterfahren (5 Sekunden Bedenkzeit)
function offerChance() {
  run.phase = 'chance';
  run.chT = 5;
  $('chM').textContent = Math.floor(run.dist);
  $('chP').textContent = rappen(chancePrice(run.dist));
  $('chW').textContent = rappen(wallet());
  $('chBar').style.width = '100%';
  $('chance').hidden = false;
  focusSoon('chYes', 30, { preventScroll: true });
}

export function endChance(yes) {
  if (!run || run.phase !== 'chance') return;
  $('chance').hidden = true;
  if (!yes || !spend(chancePrice(run.dist))) {
    runOver();
    return;
  }
  run.used2 = true;
  driveOn();
  runText("Weiter geht's!", '#1f9d55');
  arpeggio([523, 659, 784, 1047], 70);
}

// Avocädeli: der zähe Kern steht einmal pro Runde wieder auf
function getUp() {
  run.core = false;
  run.tired = true;
  driveOn();
  showBanner('Zäher Kern!');
  runText('Ab jetzt weniger Punkte', '#4d7a1f');
  arpeggio([392, 523, 659, 784], 70, 0.06);
}

// nach einem Unfall weiterfahren, der Weg ist frei
function driveOn() {
  run.phase = 'play';
  run.dead = '';
  run.deadT = 0;
  run.chase = 0;
  run.stum = 0;
  run.stT = 0;
  run.wob = 0;
  run.halt = 0;
  run.grace = 2.2;
  run.y = run.gnd = 0;
  run.vy = 0;
  run.duck = 0;
  run.rakete = 0;
  for (const o of run.obs) if (o.z < run.dist + 28 && o.z + o.len > run.dist - 3) o.gone = true;
  runHud();
}

function runHud() {
  $('pts').textContent = run.pts;
  $('score').textContent = Math.floor(run.dist);
  $('coins').textContent = run.coins;
}

function pauseRun() {
  if (run && run.phase === 'play') {
    run.phase = 'pause';
    saveProfile();
    showPause('Dein Wägeli wartet im Gang.');
  }
}

// Boden unter dem Wägeli in Spur l: Rampe oder Dach einer Wägeli-Schlange (nur wenn man schon hoch genug ist)
function groundAt(l, y) {
  let g = 0;
  for (const o of run.obs) {
    if (o.gone || o.l !== l) continue;
    const zr = o.z - run.dist;
    if (o.t === 'rampe') {
      if (zr <= 0 && zr + o.len >= 0) g = Math.max(g, ROOF_H * clamp(-zr / o.len, 0, 1));
    } else if (o.t === 'wagen') {
      if (zr < 0.3 && zr + o.len > -0.3 && y >= ROOF_H - 0.3) g = Math.max(g, ROOF_H);
    }
  }
  return g;
}

// steht in Spur l gerade etwas Hohes neben dem Wägeli?
function laneBlocked(l) {
  for (const o of run.obs) {
    if (o.gone || o.l !== l) continue;
    const zr = o.z - run.dist;
    if (o.t === 'rampe') {
      if (zr <= 0 && zr + o.len >= 0 && ROOF_H * (-zr / o.len) > run.y + 0.35) return true;
      continue;
    }
    if (!TALL_TYPES.has(o.t)) continue;
    if (zr < 0.55 && zr + o.len > -0.55 && run.y < (o.t === 'wagen' ? ROOF_H - 0.3 : 1.95)) return true;
  }
  return false;
}

// Stolpern: beim ersten Mal jagt dich der Detektiv, stolperst du wieder bevor er aufgibt, bist du erwischt
function stumble(t) {
  if (run.stT > 0) return false;
  if (run.pflaster > 0) {
    run.pflaster = 0;
    run.stT = 0.6;
    run.wob = 0.3;
    runText('Pflaster hilft!', '#e0559a');
    beep(520, 0.15, 'triangle', 0.05, 780);
    return false;
  }
  run.stT = 0.6;
  run.stum = 0.5;
  run.wob = 0.5;
  shakeBy(0.2);
  beep(300, 0.12, 'square', 0.05, 140);
  setTimeout(() => beep(180, 0.12, 'square', 0.04, 110), 90);
  buzz(50);
  if (run.race) {
    runText(t, '#e63946');
    return false;
  }
  if (run.chase > 0) {
    if (run.shield > 0) {
      run.shield = 0;
      run.chase = 0;
      runText('Schild!', '#1f9d55');
      beep(520, 0.2, 'triangle', 0.07, 1040);
      return false;
    }
    crash('erwischt');
    return true;
  }
  run.chase = chaseTime();
  run.halt = 1.3;
  run.intro = 0;
  whistle();
  runText(t, '#e63946');
  return false;
}

function swipe(d) {
  if (!run || run.phase !== 'play') return;
  if (d === 'l' || d === 'r') {
    const nl = clamp(run.lane + (d === 'l' ? -1 : 1), 0, 2);
    if (nl === run.lane) {
      shakeBy(0.08);
      return;
    }
    if (run.rakete <= 0 && laneBlocked(nl)) {
      stumble('Gestolpert!');
      return;
    }
    run.lane = nl;
    beep(520, 0.06, 'triangle', 0.04, 880);
  } else if (d === 'u') {
    if (run.rakete <= 0 && run.y <= run.gnd + 0.001) {
      run.vy = run.feder > 0 ? 11.5 : run.heavy > 0 ? 7.3 : 8.2;
      springWave();
      run.y += 0.001;
      run.duck = 0;
      const { voice, cols, shape } = jumpLook();
      uiii(voice);
      burstAt(0.1, cols, shape ? 12 : 9, shape);
    }
  } else if (d === 'd') {
    run.duck = 0.7;
    if (run.y > run.gnd && run.rakete <= 0) run.vy = Math.min(run.vy, -14);
    beep(320, 0.08, 'sine', 0.06, 150);
  }
}

function crash(t) {
  run.phase = 'dead';
  run.v = 0;
  run.dead = t;
  run.deadT = 0;
  shakeBy(0.45);
  beep(160, 0.45, 'sawtooth', 0.06, 60);
  if (t === 'erwischt') whistle();
  buzz(120);
}

function runOver() {
  run.phase = 'over';
  const m = Math.floor(run.dist);
  const best = run.recD;
  const record = m > best;
  const missing = run.dead && !run.used2 ? chancePrice(m) - wallet() : 0;
  profile.bestRunCoins = Math.max(profile.bestRunCoins || 0, run.coins);
  profile.bestWDist = Math.max(profile.bestWDist || 0, m);
  saveProfile();
  endRound({
    title: run.dead ? DEATH_TEXTS[run.dead] || 'Autsch!' : 'Feierabend!',
    pts: run.pts,
    detail: `${m} Meter`,
    coins: run.coins,
    money: missing > 0 ? `Für die zweite Chance fehlten dir ${rappen(missing)} Rp` : undefined,
    record,
    goal: !best
      ? m >= 50
        ? `Erster Rekord: ${m} m. Den knackst du!`
        : ''
      : record
        ? `Neuer Rekord: ${m} m!`
        : `Noch ${best - m} m bis zu deinem Rekord (${best} m)`,
  });
}

function usePowerup(t) {
  if (t === 'box') {
    openMysteryBox();
    return;
  }
  if (t === 'pflaster') {
    if (run.chase > 0) {
      run.chase = 0;
      runText('Pflaster! Detektiv gibt auf', '#e0559a');
    } else {
      run.pflaster = 1;
      runText('Pflaster!', '#e0559a');
    }
    arpeggio([659, 880, 1319], 70);
    return;
  }
  const u = POWERUPS[t];
  const time = powerupTime(t);
  runText(u.n, u.col);
  if (t === 'magnet') {
    run.magnet = time;
    arpeggio([440, 660, 880], 60);
  } else if (t === 'schild') {
    run.shield = time;
    arpeggio([523, 784, 1047], 70);
  } else if (t === 'x2') {
    run.x2 = time;
    arpeggio([660, 880, 1320], 60);
  } else if (t === 'feder') {
    run.feder = time;
    arpeggio([392, 587, 784, 1175], 55);
  } else {
    run.rakete = time;
    run.chase = 0;
    run.vy = 0;
    run.duck = 0;
    addAirCoins(time);
    beep(160, 0.8, 'sawtooth', 0.05, 880);
    arpeggio([523, 659, 784, 1047], 80);
  }
}

// Mystery-Box: meist Rappen, manchmal ein Start-Schild, selten ein Hut, den es nur hier gibt
function openMysteryBox() {
  const r = Math.random();
  const hats = SHOP.hat.filter(h => h.p === -1 && !(profile.own || []).includes('hat:' + h.k));
  let msg;
  if (r < 0.1 && hats.length) {
    const h = randomOf(hats);
    profile.own.push('hat:' + h.k);
    msg = `Seltener Hut: ${h.n}!`;
    arpeggio([523, 659, 784, 1047, 1319, 1568], 80, 0.06);
  } else if (r < 0.3 && (profile.startShield || 0) < MAX_SHIELDS) {
    profile.startShield = (profile.startShield || 0) + 1;
    msg = 'Start-Schild für die nächste Runde!';
    arpeggio([523, 784, 1047], 70);
  } else if (r < 0.42) {
    profile.bonus = (profile.bonus || 0) + 75;
    msg = 'Jackpot: +75 Rp!';
    arpeggio([784, 988, 1175, 1568, 1976], 60, 0.06);
  } else {
    const n = 15 + Math.floor(Math.random() * 16);
    profile.bonus = (profile.bonus || 0) + n;
    msg = `+${n} Rp`;
    arpeggio([659, 880, 1175], 60);
  }
  saveProfile();
  showBanner('Mystery-Box: ' + msg);
  confetti();
  runText('Mystery-Box!', '#8f50d9');
}

// Parfumwolke: Hatschi! Kurzer ungewollter Hüpfer, das Bild wird kurz rosa
function sneeze() {
  runText('Hatschi!', '#e0559a');
  run.sneeze = 0.8;
  run.wob = Math.max(run.wob, 0.3);
  if (run.rakete <= 0 && run.y <= run.gnd + 0.01) {
    run.vy = 6;
    run.y += 0.001;
    run.duck = 0;
  }
  try {
    if (audio) {
      noiseHit(audio.currentTime + 0.01, 1500, 0.22, 0.09, 'bandpass');
      beep(600, 0.18, 'sine', 0.04, 250);
    }
  } catch (_) {}
}

// Rappen-Regen als Belohnung: ab so vielen Rappen am Stück, Dauer (s), Mindestabstand (m)
const RAIN_STREAK = 35;
const RAIN_TIME = 5;
const RAIN_GAP = 1000;

function startCoinRain() {
  run.rain = RAIN_TIME;
  run.rainT = 0;
  run.cStr = 0;
  run.lastRain = run.dist;
  run.magnet = Math.max(run.magnet, RAIN_TIME + 0.5);
  showBanner('Rappen-Regen!');
  confetti();
  arpeggio([1047, 1319, 1568, 2093], 60, 0.05);
}

// Detektiv neben dem Wägeli: kommt nah, solange er jagt, sonst fällt er zurück
function moveDetective(dt) {
  if (run.lane === 0) run.detSide = 1;
  else if (run.lane === 2) run.detSide = -1;
  const caught = run.dead === 'erwischt' && run.phase !== 'play';
  const near = caught || ((run.chase > 0 || run.intro > 0) && run.rakete <= 0);
  const tz = caught ? 0.15 : near ? -0.45 : -6;
  run.det += (tz - run.det) * Math.min(1, dt * (tz > run.det ? 2.6 : 1.1));
  run.detX += (run.x + run.detSide * (caught ? 0.75 : 0.98) - run.detX) * Math.min(1, dt * 5);
  run.halt = Math.max(0, run.halt - dt);
}

// Nach dem Start fährt die Kamera nah ans Wägeli, beim Unfall wieder zurück in die weite Ansicht
function moveCameraIn(dt) {
  const near = (run.phase === 'play' || run.phase === 'pause') && run.t > 1.5;
  run.cam += ((near ? 1 : 0) - run.cam) * Math.min(1, dt * (near ? 1.7 : 2.4));
}

const RACE_CRASH_TIME = 0.9; // s, im Rennen zu zweit geht es nach einem Unfall gleich weiter

function updateCrash(dt) {
  run.deadT += dt;
  if (run.race) {
    if (run.deadT > RACE_CRASH_TIME && !run.ally) driveOn();
    return;
  }
  moveDetective(dt);
  if (run.deadT <= 1.3) return;
  if (run.core) getUp();
  else if (!run.used2 && wallet() >= chancePrice(run.dist)) offerChance();
  else runOver();
}

function updateChance(dt) {
  run.chT -= dt;
  $('chBar').style.width = clamp(run.chT / 5, 0, 1) * 100 + '%';
  if (run.chT <= 0) endChance(false);
}

// Zeiten, die während der Fahrt ablaufen
const COUNTDOWNS = [
  'stum',
  'wob',
  'stT',
  'intro',
  'chase',
  'magnet',
  'x2',
  'feder',
  'grace',
  'shield',
  'rain',
  'sneeze',
  'lightsOff',
  'heavy',
];

const pointFactor = () => (run.x2 > 0 ? 2 : 1) * (run.tired ? 0.25 : 1);

function driveForward(dt) {
  run.v = rideSpeed(run.dist + run.from) * run.pace * (1 - (0.35 * run.stum) / 0.5);
  const step = run.v * dt;
  run.dist += step;
  run.ptsF += step * pointFactor() * (run.dist > DOUBLE_FROM ? 2 : 1);
  run.pts = Math.floor(run.ptsF);
}

// Beim Wechsel in eine neue Welt gibt es eine Begrüssung
function enterStage(stage, nr) {
  run.stI = nr;
  showBanner(STAGES[stage].welcome);
  arpeggio([659, 784, 988, 1319], 90, 0.05);
  if (stage === 'drogerie') run.stamps = 0;
}

// Überraschung: zuerst eine Vorwarnung, dann beginnt sie, am Schluss eine kurze Meldung
function updateEvent() {
  const { ev } = run;
  if (!ev) return;
  if (!ev.warned && run.dist > ev.s - run.v * WARN_TIME) {
    ev.warned = true;
    ev.at = run.t;
    showBanner(EVENTS[ev.k].n);
    announce(ev.k);
  }
  if (!ev.on && run.dist >= ev.s) {
    ev.on = true;
    ev.onAt = run.t;
    if (ev.k === 'rabatt') confetti();
  }
  if (run.dist >= ev.e) {
    runText(EVENTS[ev.k].end, '#1f9d55');
    arpeggio([523, 659, 784], 80, 0.05);
    finishEvent(run);
  }
}

// Töne zur Vorwarnung: Gong zum Ausverkauf und zum Ladenschluss, die Putzmaschine piepst
function announce(k) {
  buzz(40);
  if (k === 'rabatt') arpeggio([784, 659, 523, 1047], 170, 0.06);
  else if (k === 'putz') for (const i of [0, 1, 2]) setTimeout(() => beep(980, 0.16, 'square', 0.03), i * 320);
  else arpeggio([1047, 784, 659, 523], 230, 0.06);
}

function checkDistance() {
  if (run.dist >= run.tkD) {
    run.tkD += 50;
  }
  if (!run.recHit && run.recD >= 50 && run.dist > run.recD) {
    run.recHit = true;
    confetti();
    showBanner('Neuer Rekord!');
    arpeggio([784, 988, 1175, 1568], 90, 0.06);
  }
  const sign = run.signs[run.signNr];
  if (sign && run.dist > sign.b) {
    run.signNr++;
    runText(`${sign.n} überholt!`, '#1f6fd1');
    arpeggio([784, 1047], 80, 0.05);
  }
}

function dropRainCoins(dt) {
  run.rainT -= dt;
  while (run.rainT <= 0) {
    run.rainT += 0.12;
    run.cns.push({
      z: run.dist + 14 + Math.random() * 6,
      l: Math.floor(Math.random() * 3),
      y: 0.6 + Math.random() * 1.2,
      rain: 1,
    });
  }
}

// Licht, Kälte und Schnee gehen beim Weltwechsel sanft über
function updateWeather(dt, stage) {
  const ease = (k, on, speed) => (run[k] += ((on ? 1 : 0) - run[k]) * Math.min(1, dt * speed));
  ease('dark', run.lightsOff > 0 || stageAt(run, run.dist + 6) === 'nacht', run.lightsOff > 0 ? 7 : 1.2);
  ease('cold', stage === 'kuehl', 1.5);
  ease('snow', stage === 'kuehl' || stage === 'xmas', 1);
  if (run.cold > 0.6 && quality > 1) {
    run.brT -= dt;
    if (run.brT <= 0) {
      run.brT = 0.9;
      run.br.push({ a: 0 });
    }
  }
  for (const b of run.br) b.a += dt;
  run.br = run.br.filter(b => b.a < 1.2);
}

// Spurwechsel: in der Kühlecke und auf nassem Boden schlittert das Wägeli nach
function steer(dt, stage) {
  const target = (run.lane - 1) * LANE_W + run.drift;
  const wet = eventAt(run, run.dist) === 'putz' || (run.soap && run.dist > run.soap.s && run.dist < run.soap.e);
  if (stage === 'kuehl' || wet) {
    const [pull, grip] = playsAs('mand') ? [110, 10.5] : [70, 7.5];
    run.vx += ((target - run.x) * pull - run.vx * grip) * dt;
    run.x += run.vx * dt;
  } else {
    const quick = (playsAs('mand') ? 26 : 15) * (run.heavy > 0 ? 0.34 : 1);
    run.x += (target - run.x) * Math.min(1, dt * quick);
    run.vx = 0;
  }
  run.camX += (run.x * 0.55 - run.camX) * Math.min(1, dt * 6);
}

// Melonen rollen quer durch den Gang und prallen an den Regalen ab
function rollMelon(o, dt) {
  o.x += o.vx * dt;
  if (o.x > LANE_W) {
    o.x = LANE_W;
    o.vx = -Math.abs(o.vx);
  } else if (o.x < -LANE_W) {
    o.x = -LANE_W;
    o.vx = Math.abs(o.vx);
  }
  o.rot += (o.vx * dt) / 0.38;
  o.l = Math.round(o.x / LANE_W) + 1;
}

// Kunden fahren in die gleiche Richtung und wechseln manchmal mit Vorwarnung die Spur
function moveShopper(o, dt) {
  const zr = o.z - run.dist;
  if (zr > 30) return;
  o.z += 1.3 * dt;
  o.wk += dt;
  if (!o.sw && zr < 24) {
    o.sw = true;
    const to = o.to ?? shopperLane(o);
    if (to >= 0) {
      o.tl = to;
      o.warn = 0.7;
    }
  }
  if (o.warn > 0) {
    o.warn -= dt;
    if (o.warn <= 0) o.l = o.tl;
  }
  o.x += ((o.l - 1) * LANE_W - o.x) * Math.min(1, dt * 3.5);
}

function moveObstacles(dt) {
  for (const o of run.obs) {
    if (o.gone) continue;
    if (o.t === 'melone') rollMelon(o, dt);
    else if (o.t === 'kunde') moveShopper(o, dt);
  }
}

// Auf Dächern, bei hohen Sprüngen und mit der Rakete schaut man etwas von weiter oben
function moveCameraUp(dt, ground) {
  const camUp = run.rakete > 0 ? 1 : clamp(ground * 0.4 + Math.max(0, run.y - 1.6) * 0.5, 0, 0.8);
  run.camUp += (camUp - run.camUp) * Math.min(1, dt * 4);
}

// Höhe: Rakete, Sprung, Rampe und Wägeli-Dach
function updateHeight(dt) {
  if (run.rakete > 0) {
    run.rakete = Math.max(0, run.rakete - dt);
    if (run.rakete === 0) {
      run.grace = 1.2;
      beep(700, 0.4, 'sawtooth', 0.04, 200);
    }
  }
  const ground = groundAt(run.lane, run.y);
  run.gnd = ground;
  if (run.rakete > 0) {
    run.y += (FLY_H - run.y) * Math.min(1, dt * 4);
    run.vy = 0;
  } else if (run.vy > 0 || run.y > ground + 0.002) {
    // Gipfeli segelt auf dem Weg nach unten
    run.vy -= (playsAs('gipf') && run.vy < 0 ? 15 : 26) * dt;
    run.y += run.vy * dt;
    if (run.y <= ground) {
      run.y = ground;
      run.vy = 0;
      springWave();
      beep(170, 0.07, 'sine', 0.07);
    }
  } else {
    run.y = ground;
    run.vy = 0;
  }
  moveCameraUp(dt, ground);
  run.duck = Math.max(0, run.duck - dt);
  run.dk += ((run.duck > 0 ? 1 : 0) - run.dk) * Math.min(1, dt * 22);
}

// Stösst das Wägeli in dieser Höhe an?
function touches(o) {
  // unter dem Rollgitter kommt man nur geduckt durch, darüber geht es nicht
  if (o.t === 'gitter') return run.y + (run.duck > 0 ? 0.9 : 1.45) > 1.18;
  if (o.t === 'banner') return run.y < 1.9 && run.y + (run.duck > 0 ? 0.9 : 1.45) > 1.18;
  if (o.t === 'wagen') return run.y < ROOF_H - 0.3;
  return run.y < (CLEAR_HEIGHT[o.t] || 1.95);
}

// Zusammenstoss mit Hindernissen, true = die Fahrt ist zu Ende
function hitObstacle() {
  for (const o of run.obs) {
    if (o.gone || o.t === 'rampe') continue;
    const zr = o.z - run.dist;
    if (zr > 0.45 || zr + o.len < -0.45) continue;
    if (!o.wide && Math.abs(run.x - obstacleX(o)) > LANE_W * 0.6) continue;
    if (o.t === 'pfuetze' || o.t === 'shampoo') {
      if (run.y < 0.1 && !o.slip) {
        o.slip = true;
        if (stumble('Ausgerutscht!')) return true;
      }
      continue;
    }
    if (!touches(o)) continue;
    if (run.ram && CLEAR_HEIGHT[o.t]) {
      run.ram = false;
      o.gone = true;
      shakeBy(0.3);
      runText('Dicker Schädel!', '#6e4520');
      beep(130, 0.2, 'square', 0.07, 70);
      burstAt(0.5, talentOf('baum').bits, 16);
      buzz(60);
      continue;
    }
    if (run.shield > 0) {
      run.shield = 0;
      o.gone = true;
      shakeBy(0.25);
      runText('Schild!', '#1f9d55');
      beep(520, 0.2, 'triangle', 0.07, 1040);
      continue;
    }
    crash(o.t);
    return true;
  }
  return false;
}

function earnCoins(n, points) {
  const shells = Math.floor(run.coins / EGG_COINS.wagen);
  run.coins += n;
  if (playsAs('eili') && Math.floor(run.coins / EGG_COINS.wagen) > shells) {
    run.shield = Math.max(run.shield, powerupTime('schild'));
    runText('Goldigi Schale!', '#c48a00');
    arpeggio([523, 784, 1047], 70);
  }
  if (!run.race) profile.coins += n;
  run.ptsF += points * pointFactor();
}

// Rappen am Stück: Meldung bei 20 und 30, ab RAIN_STREAK ein Rappen-Regen
function countStreak() {
  if (run.t - run.cLast > 2) run.cStr = 0;
  run.cStr++;
  run.cLast = run.t;
  if (run.cStr === 20 || run.cStr === 30) runText(`Serie ${run.cStr}!`, '#c48a00');
  if (run.cStr >= RAIN_STREAK && run.dist - run.lastRain > RAIN_GAP) startCoinRain();
}

// Treuekarte in der Drogerie: 5 Stempel = 15 Rappen
function collectStamp() {
  run.stamps++;
  if (run.stamps >= 5) {
    run.stamps = 0;
    earnCoins(15, 75);
    runText('Treuekarte voll! +15 Rp', '#2fb38a');
    confetti();
    arpeggio([784, 988, 1175, 1568, 1976], 60, 0.06);
  } else {
    runText(`Stempel ${run.stamps}/5`, '#e0559a');
    arpeggio([880, 1175], 60, 0.04);
  }
}

// k.b: '' Rappen, 's' Stempel, 'h' Harçlık-Umschlag, sonst Grittibänz
function collectCoin(k) {
  k.got = true;
  let n = k.b && k.b !== 's' ? 5 : 1;
  if (n === 1 && playsAs('chri') && ++run.twin % TWIN_COIN === 0) {
    n = 2;
    runText('Zwilling! +2 Rp', '#d7263d');
  }
  earnCoins(n, 5 * n);
  if (!k.rain && run.rain <= 0) countStreak();
  if (k.b === 's') collectStamp();
  else if (k.b) {
    if (k.b === 'h') runText('Bayram-Harçlık +5 Rp', '#c8102e');
    else runText('Grittibänz +5 Rp', '#a0521b');
    arpeggio([784, 988, 1175, 1568], 60, 0.05);
  } else {
    beep(1320, 0.05, 'square', 0.03);
    setTimeout(() => beep(1760, 0.08, 'square', 0.03), 45);
  }
}

// Ist das Wägeli bei diesem Ding? dz/dx: Reichweite längs und quer, dy: Abstand in der Höhe
const reaches = (k, dz, dx) => {
  const zr = k.z - run.dist;
  return zr < dz && zr > -dz && Math.abs(run.x - (k.l - 1) * LANE_W) < LANE_W * dx;
};

function collectThings() {
  for (const k of run.cns) {
    if (k.got) continue;
    const zr = k.z - run.dist;
    if (zr < -0.8 || zr > 7) continue;
    const pulled = run.magnet > 0 && zr < 6;
    const [wide, high] = playsAs('fond') ? [0.95, 3] : [0.55, 0.75];
    if (pulled || (reaches(k, 0.55, wide) && Math.abs(run.y + 0.6 - k.y) < high)) {
      if (pulled && zr > 0.6 && !REDUCED_MOTION) run.fly.push({ l: k.l, y: k.y, w: k.w, zr, age: 0 });
      collectCoin(k);
    }
  }
  for (const k of run.clouds) {
    // darunter ducken oder darüber springen hilft
    if (!k.hit && reaches(k, 0.5, 0.6) && run.y < 1.6 && run.duck <= 0) {
      k.hit = true;
      sneeze();
    }
  }
  for (const k of run.pks) {
    if (!k.got && reaches(k, 0.6, 0.6) && Math.abs(run.y + 0.7 - (k.y || 0.7)) < 0.9) {
      k.got = true;
      const at = project(run.x, run.y + 1, 0.2);
      if (at) popAt(at[0], at[1], at[2] * 0.68, k.t);
      usePowerup(k.t);
    }
  }
}

// alles hinter der Kamera wegräumen
function removePassed() {
  const keep = z => z - run.dist > -CAM_DIST;
  run.clouds = run.clouds.filter(k => keep(k.z));
  run.obs = run.obs.filter(o => keep(o.z + o.len));
  run.cns = run.cns.filter(k => !k.got && keep(k.z));
  run.pks = run.pks.filter(k => !k.got && keep(k.z));
}

function updateRide(dt) {
  moveDetective(dt);
  for (const k of COUNTDOWNS) run[k] = Math.max(0, run[k] - dt);
  driveForward(dt);
  const { k: stage, i: stageNr } = segmentAt(run, run.dist);
  if (stageNr !== run.stI) enterStage(stage, stageNr);
  checkDistance();
  updateEvent();
  if (run.rain > 0) dropRainCoins(dt);
  updateWeather(dt, stage);
  steer(dt, stage);
  moveObstacles(dt);
  updateHeight(dt);
  extendTrack();
  // mit der Rakete in der Luft und kurz nach der Landung passiert nichts
  if (run.rakete <= 0 && run.grace <= 0 && hitObstacle()) return;
  collectThings();
  removePassed();
  run.pts = Math.floor(run.ptsF);
  // alle 500 m ein kleiner Meter-Hinweis (das grosse Banner gehört der Begrüssung der neuen Welt)
  if (run.dist >= run.mile) {
    if (run.mile === DOUBLE_FROM && !run.race) {
      runText('2 Punkte pro Meter!', '#ff8c1a');
      arpeggio([784, 988, 1175, 1568], 70, 0.05);
    } else runText(run.mile + ' m!', '#ff8c1a');
    run.mile += 500;
  }
  runHud();
}

// was sich immer bewegt: Texte, Effekte und Kamera
function updateScene(dt) {
  updateFx(dt);
  run.t += dt;
  for (const f of run.fx) f.age += dt;
  run.fx = run.fx.filter(f => f.age < 1);
  run.fly = updateFlying(run.fly, dt);
  run.waves = updateWaves(run.waves, dt);
  moveCameraIn(dt);
}

// Zuschauen: Das Wägeli bewegt battle/duo.js, hier kommt nur dazu, was darum herum passiert
export function watchRide(dt) {
  updateScene(dt);
  const { k: stage, i: stageNr } = segmentAt(run, run.dist);
  if (stageNr !== run.stI) enterStage(stage, stageNr);
  updateWeather(dt, stage);
  moveObstacles(dt);
  run.camX += (run.x * 0.55 - run.camX) * Math.min(1, dt * 6);
  moveCameraUp(dt, run.gnd);
  for (const k of [...run.cns, ...run.pks]) {
    const near = run.magnet > 0 && k.t === undefined ? k.z - run.dist < 6 : reaches(k, 0.6, 0.6);
    if (near && k.z - run.dist > -0.8 && Math.abs(run.y + 0.6 - k.y) < 1) k.got = true;
  }
  // Sie fährt noch, also hat das Schild geholfen oder das Hindernis ist gerade noch geschafft
  for (const o of run.obs) {
    const inside = o.z < run.dist - 0.3 && o.z + o.len > run.dist + 0.3;
    if (inside && o.l === run.lane && run.y < 0.3 && run.phase === 'play' && TALL_TYPES.has(o.t)) o.gone = true;
  }
  removePassed();
}

function updateRun(dt) {
  updateScene(dt);
  if (run.phase === 'dead') updateCrash(dt);
  else if (run.phase === 'chance') updateChance(dt);
  else if (run.phase === 'play') updateRide(dt);
}

const RUN_KEYS = {
  ArrowLeft: 'l',
  a: 'l',
  ArrowRight: 'r',
  d: 'r',
  ArrowUp: 'u',
  w: 'u',
  ' ': 'u',
  ArrowDown: 'd',
  s: 'd',
};

export const runGame = {
  name: 'Wägelirase',
  intro: 'Wisch zum Ausweichen, Springen und Ducken.',
  help: [
    [
      'Steuerung',
      [
        'Links oder rechts wischen: Spur wechseln',
        'Nach oben wischen oder tippen: springen',
        'Nach unten wischen: ducken',
        'Am Computer: Pfeiltasten',
      ],
    ],
    [
      'Hindernisse',
      [
        'Über Kartons springen, unter Aktions-Schildern ducken',
        'Regalen und Wägeli ausweichen',
        'Gelbe Rampen führen aufs Dach der Wägeli-Schlangen',
      ],
    ],
    [
      'Ladendetektiv',
      [
        'Wer ein Hindernis streift oder ausrutscht, stolpert und wird gejagt',
        'Nochmals stolpern, bevor er aufgibt: erwischt!',
      ],
    ],
    [
      'Punkte',
      [
        'Jeder Meter 1 Punkt, ab 2500 m sogar 2, jeder Rappen 5',
        '35 Rappen am Stück: Rappen-Regen',
        'Gelbes Banner: dein Rekord',
        'Weisses Schild: So weit kam jemand aus der Rangliste',
      ],
    ],
    [
      'Power-ups',
      [
        'Magnet: zieht Rappen an',
        'Schutzschild: rettet dich einmal, hält 10 Sekunden',
        'x2: doppelte Punkte',
        'Sprungfedern: springen sogar über Regale',
        'Rakete: fliegt über alles',
        'Mystery-Box: Rappen, Start-Schild oder ein seltener Hut',
      ],
    ],
    [
      'Themenbereiche',
      [
        'Der erste kommt nach 350 m',
        'Kühlecke: rutschig',
        'Night Shopping: du siehst nur, was dein Scheinwerfer zeigt',
        'Gemüse-Markt: rollende Melonen',
        'Aktionstag: Kunden wechseln die Spur',
        'Bayram-Basar: Harçlık-Umschläge (+5 Rp)',
        'Drogerie: unter Parfumwolken ducken; Pflaster helfen gegen den Detektiv, 5 Treue-Stempel geben 15 Rp',
      ],
    ],
    [
      'Überraschungen',
      [
        'Ab 1500 m, sie dauern etwa 12 Sekunden und kündigen sich an',
        'Ladenschluss: Unter den Rollgittern ducken, über die Absperrbänder springen',
        'Ausverkauf: viele Kunden, viele Rappen',
        'Frisch geputzt: Der Boden ist rutschig',
      ],
    ],
    [
      'Zusammen fahren',
      [
        'Lad jemanden mit einem Link oder Code ein, ihr fahrt gleichzeitig dieselbe Strecke',
        'Jede Person hat ein Leben. Wer einen Unfall baut, schaut zu und kann anfeuern',
        'Es zählt, wie weit ihr zusammen kommt. Rappen behält jede Person für sich',
      ],
    ],
    [
      'Nach einem Unfall',
      [
        'Einmal pro Runde kannst du mit Rappen weiterfahren',
        'Je weiter du bist, desto teurer: 15 Rp pro 100 m, mindestens 50 Rp',
      ],
    ],
  ],
  best: () => (profile.bestWDist ? `${profile.bestWDist} m` : ''),
  before: '',
  after: ' m',
  watchFps: true,
  swipes: true,
  reset() {
    setRun(newRunState());
    run.nextZ = 22;
    extendTrack();
    runHud();
  },
  start: startRun,
  update: updateRun,
  draw: drawRun,
  pause: pauseRun,
  quit: runOver,
  playing: () => !!run && run.phase === 'play',
  paused: () => !!run && run.phase === 'pause',
  resume() {
    run.phase = 'play';
    $('ov').hidden = true;
  },
  tap: () => swipe('u'),
  swipe,
  // go: was mit der Richtung geschieht, im Rennen zu zweit reden die Pannen mit
  key(e, go = swipe) {
    const k = RUN_KEYS[e.key];
    if (k && run && run.phase === 'play') {
      e.preventDefault();
      go(k);
    }
  },
  toast(txt) {
    run.fx.push({ txt, col: '#1f9d55', age: -0.4, dy: -1.1 });
  },
  charNote: k => talentNote(k, 'wagen'),
  track: () => (run.ev?.on && EVENTS[run.ev.k].music) || stageAt(run, run.dist),
  musicLevel: () => clamp(Math.floor((run.v - 9) / 1.1), 0, 8),
  // b geht in die gemeinsame Rangliste und muss dort zwischen 1 und den Punkten liegen
  result: () => ({
    s: run.pts,
    b: Math.floor(run.dist),
    onlineB: Math.max(1, Math.min(run.pts, Math.floor(run.dist))),
  }),
};

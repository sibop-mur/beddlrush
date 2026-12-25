// BeddlBattle: WC-Papier. Tauziehen um das letzte Päckli: schnell tippen, aber nur auf der grünen Hälfte.
// Beide zählen ihre eigenen Züge. Der Gastgeber vergleicht sie zur gleichen Spielzeit und gibt bekannt, wer das Päckli hat.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { confetti, shakeBy } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { ellipse, linearGradient, roundRect, drawText } from '../zeichnen/formen.js';
import { GREEN, NAVY, PINK, RED, TOP, drawFigure, drawMummy, drawRibbon, fitText, inside, shopView } from './bild.js';
import { drawDrop, drawFinger, drawPackage, drawPaper, drawRoll } from './requisiten.js';
import { decide, isHost, quick, round2, send } from './runde.js';

const PACKS = 2; // so viele Päckli gewinnen
const LINE = 10; // so viele Züge Vorsprung braucht es
const WRONG = 2; // so viele Züge kostet die falsche Hälfte
const PAUSE = 2; // s zwischen zwei Päckli
const MAX_TIME = 20; // s, danach bekommt das Päckli, wer gerade vorne liegt
// ab dieser Zeit (s) zählt jeder Zug mehr, damit es nicht ewig geht
const WEIGHTS = [
  [10, 4],
  [5, 2],
  [0, 1],
];

const SIGNS = ['letztes Päckli!', 'doch noch eins!', 'jetzt aber das letzte!'];

let s = null;

const weight = () => WEIGHTS.find(([t]) => s.t >= t)[1];

// Ampel für jedes Päckli: Zeitpunkte, an denen die gute Hälfte die Seite wechselt
function plan() {
  return {
    first: Array.from({ length: 2 * PACKS - 1 }, () => +(Math.random() < 0.5)),
    lights: Array.from({ length: 2 * PACKS - 1 }, () => {
      const list = [];
      for (let t = 1.4 + Math.random() * 1.6; t < 40; t += 1.2 + Math.random() * 1.8) list.push(round2(t));
      return list;
    }),
  };
}

function start() {
  s = {
    nr: 0, // Päckli
    t: 0,
    state: 'zieht', // zieht, pause
    wait: 0,
    mine: 0, // meine Züge
    log: [[0, 0]], // [Zeit, Züge]: beim Gastgeber zum Vergleichen
    foe: 0,
    heard: 0,
    packs: [0, 0],
    last: 0, // wer das letzte Päckli geholt hat: 0 = ich
    pos: 0, // gezeichnete Lage, 1 = ganz bei mir
    pull: [9, 9], // seit dem letzten Zug
    down: [9, 9], // seit dem letzten Tipp links und rechts
    wrong: 9,
    side: -1,
    told: 0,
    tellT: 0,
  };
}

// gute Hälfte: 0 = links, 1 = rechts
const goodSide = () => (battle.plan.lights[s.nr].filter(t => t <= s.t).length + battle.plan.first[s.nr]) % 2;

function pull(side) {
  if (battle.phase !== 'spiel' || s.state !== 'zieht') return;
  s.down[side] = 0;
  const ok = side === goodSide();
  s.mine += ok ? weight() : -WRONG * weight();
  s.log.push([s.t, s.mine]);
  if (ok) {
    s.pull[0] = 0;
    beep(300 + Math.min(300, s.mine * 9), 0.05, 'triangle', 0.06);
  } else {
    s.wrong = 0;
    beep(150, 0.14, 'sawtooth', 0.05, 80);
    buzz(50);
  }
}

// so viele Züge hatte ich zur Zeit t
function mineAt(t) {
  let n = 0;
  for (const [at, m] of s.log) {
    if (at > t) break;
    n = m;
  }
  return n;
}

function endPack(won) {
  s.packs[won ? 0 : 1]++;
  s.last = won ? 0 : 1;
  s.state = 'pause';
  s.wait = PAUSE;
  s.pos = won ? 1 : -1;
  if (won) {
    arpeggio([523, 659, 784, 1047], 80, 0.06);
    if (!REDUCED_MOTION) confetti();
  } else {
    beep(260, 0.4, 'sawtooth', 0.05, 80);
    shakeBy(0.3);
  }
  if (isHost() && s.packs[s.last] >= PACKS) decide(won, { n: s.packs[0] }, { n: s.packs[1] });
}

function update(dt) {
  s.t += dt;
  s.heard += dt;
  s.wrong += dt;
  for (const list of [s.pull, s.down]) list.forEach((t, i) => (list[i] = t + dt));
  if (s.state === 'zieht') s.pos += (clamp((s.mine - s.foe) / LINE, -1, 1) - s.pos) * Math.min(1, dt * 9);
  if (battle.phase !== 'spiel') return;
  if (s.state === 'pause') {
    s.wait -= dt;
    if (s.wait <= 0 && s.packs[s.last] < PACKS) {
      Object.assign(s, {
        nr: s.nr + 1,
        t: 0,
        state: 'zieht',
        mine: 0,
        foe: 0,
        log: [[0, 0]],
        pos: 0,
        told: 0,
        tellT: 0,
        heard: 0,
        side: -1,
      });
    }
    return;
  }
  // die gute Hälfte wechselt: kurzer Ton
  const side = goodSide();
  if (s.side >= 0 && side !== s.side) beep(side ? 740 : 620, 0.07, 'square', 0.04);
  s.side = side;
  s.tellT -= dt;
  if (s.tellT <= 0 && (s.mine !== s.told || s.tellT < -0.25)) {
    s.told = s.mine;
    s.tellT = 0.18;
    quick({ o: [s.nr, s.mine, round2(s.t)] });
  }
}

function receive({ o, p }) {
  if (p) {
    if (p[0] === s.nr && s.state === 'zieht') endPack(!!p[1]);
    return;
  }
  if (!o || o[0] !== s.nr || s.state !== 'zieht') return;
  const [, n, at] = o.map(Number);
  s.heard = 0;
  if (n > s.foe) s.pull[1] = 0;
  s.foe = n;
  if (!isHost()) return;
  const ahead = mineAt(at) - n || Math.random() - 0.5;
  if (Math.abs(ahead) < LINE && at < MAX_TIME) return;
  send({ p: [s.nr, +(ahead < 0)] });
  endPack(ahead > 0);
}

// ---------- Zeichnen ----------

let back = null; // leergekaufte Regale, einmal vorgezeichnet
let backKey = '';

function paintEmptyShop(c, { k, gy }) {
  c.fillStyle = linearGradient(c, 0, 0, 0, gy, [
    [0, '#ffd9a0'],
    [1, '#ffecd0'],
  ]);
  c.fillRect(0, 0, W, gy);
  const inner = 55 * k;
  for (let y = gy - 68 * k; y > -60 * k; y -= 68 * k) {
    for (const [x, w] of [
      [0, W / 2 - inner],
      [W / 2 + inner, W / 2 - inner],
    ]) {
      c.fillStyle = '#f0cfa0';
      c.fillRect(x, y - 56 * k, w, 56 * k);
      c.fillStyle = 'rgba(120,70,10,.12)';
      c.fillRect(x, y - 56 * k, w, 9 * k);
      c.fillStyle = '#d3a771';
      c.fillRect(x, y, w, 7 * k);
      c.fillStyle = '#fffaf0';
      for (let q = x + 16 * k; q < x + w - 24 * k; q += 44 * k) c.fillRect(q, y + k, 22 * k, 6 * k);
    }
  }
  c.fillStyle = linearGradient(c, 0, gy, 0, H, [
    [0, '#d9dde6'],
    [1, '#b8c0ce'],
  ]);
  c.fillRect(0, gy, W, H - gy);
  c.strokeStyle = 'rgba(255,255,255,.6)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let q = -9; q <= 9; q++) {
    c.moveTo(W / 2 + q * 42 * k, gy);
    c.lineTo(W / 2 + q * 84 * k, H);
  }
  for (const f of [0.14, 0.38, 0.72]) {
    c.moveTo(0, gy + (H - gy) * f);
    c.lineTo(W, gy + (H - gy) * f);
  }
  c.stroke();
  c.fillStyle = '#8a93a5';
  c.fillRect(0, gy - 5 * k, W, 5 * k);
}

function drawBack(view) {
  const key = [W, H, dpr].join();
  if (key !== backKey) {
    backKey = key;
    back = document.createElement('canvas');
    back.width = Math.round(W * dpr);
    back.height = Math.round(H * dpr);
    const c = back.getContext('2d');
    c.scale(dpr, dpr);
    paintEmptyShop(c, view);
  }
  ctx.drawImage(back, 0, 0, W, H);
}

function drawTilted(txt, x, y, w, k, turn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = RED;
  roundRect(ctx, -w / 2, -15 * k, w, 30 * k, 7 * k);
  ctx.fill();
  fitText(txt, 0, 2, 18 * k, w - 10 * k, '#ffffff');
  ctx.restore();
}

const buttons = () => {
  const { k, gy } = shopView();
  const w = Math.min(W - 20, 520);
  const x = (W - w) / 2;
  const y = gy + 50 * k;
  const h = Math.min(H - y - 14, 124 * k);
  return [0, 1].map(i => ({ x: x + (i * (w + 10)) / 2, y, w: (w - 10) / 2, h }));
};

function drawHalf(i, r, k) {
  const good = goodSide() === i;
  const red = battle.rule === 'verkehrt';
  const down = s.down[i] < 0.09;
  const live = battle.phase === 'spiel' && s.state === 'zieht';
  const [light, dark] = good === red ? ['#ff6b74', '#c81d2b'] : ['#39c983', GREEN];
  ctx.globalAlpha = live ? 1 : 0.45;
  const dy = down ? 4 : 0;
  ctx.fillStyle = 'rgba(20,33,61,.35)';
  roundRect(ctx, r.x, r.y + 6, r.w, r.h, 24 * k);
  ctx.fill();
  ctx.fillStyle = linearGradient(ctx, 0, r.y, 0, r.y + r.h, [
    [0, light],
    [1, dark],
  ]);
  roundRect(ctx, r.x, r.y + dy, r.w, r.h, 24 * k);
  ctx.fill();
  if (good) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 5;
    roundRect(ctx, r.x + 3, r.y + 3 + dy, r.w - 6, r.h - 6, 21 * k);
    ctx.stroke();
    drawText('Tipp!', r.x + r.w * 0.36, r.y + r.h / 2 + dy, 34 * k, '#ffffff');
    drawFinger(ctx, r.x + r.w * 0.76, r.y + r.h * 0.36 + dy + Math.sin(battle.t * 14) * 3, 30 * k, true);
  } else {
    drawText('Finger', r.x + r.w / 2, r.y + r.h / 2 - 15 * k, 26 * k, 'rgba(255,255,255,.75)');
    drawText('weg!', r.x + r.w / 2, r.y + r.h / 2 + 15 * k, 26 * k, 'rgba(255,255,255,.75)');
  }
  ctx.globalAlpha = 1;
}

function drawTug(view) {
  const { k, gy } = view;
  const x = u => W / 2 + (u - 195) * k;
  // Ziellinien am Boden
  ctx.save();
  ctx.lineCap = 'round';
  for (const [u, col] of [
    [96, GREEN],
    [294, PINK],
  ]) {
    for (const [c, w] of [
      ['#ffffff', 11],
      [col, 6],
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      ctx.moveTo(x(195 + (u - 195) * 1.02), gy + 6 * k);
      ctx.lineTo(x(195 + (u - 195) * 1.12), gy + 36 * k);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Päckli und Figuren rutschen zu der Seite, die stärker zieht
  const shift = -s.pos * 96;
  const pack = [195 + shift, 376 - 424];
  const tug = i => (REDUCED_MOTION ? 0 : Math.max(0, 1 - s.pull[i] / 0.16));
  const bodies = [
    [clamp(74 + shift * 0.55, 34, 150), -0.26 - 0.14 * tug(0)],
    [clamp(316 + shift * 0.55, 240, 356), 0.26 + 0.14 * tug(1)],
  ];
  const hold = i => [x(bodies[i][0] + (i ? -24 : 24)), gy - 36 * k];
  // am Schluss ist eingewickelt, wer verloren hat
  const wrapped = battle.phase === 'fazit' ? +battle.won : -1;
  bodies.forEach(([u, turn], i) => {
    if (i === wrapped) {
      drawMummy(i, x(u), gy - 44 * k, 42 * k, Math.sin(battle.t * 9) * 0.08);
      return;
    }
    const slip = s.wrong < 0.35 && i === 0 ? 0.5 : 0;
    drawFigure(i, x(u) + (i ? 5 : -5) * tug(i) * k, gy - 44 * k, 42 * k, {
      turn: turn + slip,
      sad: (i ? s.pos > 0.72 : s.pos < -0.72) || slip > 0,
      shadow: gy + 12 * k,
    });
  });
  const [px, py] = [x(pack[0]), gy + pack[1] * k];
  drawPaper(ctx, [hold(0), [(hold(0)[0] + px) / 2, py + 22 * k], [px - 48 * k, py + 2 * k]], 16 * k);
  drawPaper(ctx, [[px + 48 * k, py + 2 * k], [(hold(1)[0] + px) / 2, py + 22 * k], hold(1)], 16 * k);
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, px, gy + 12 * k, 56 * k, 11 * k);
  ctx.fill();
  drawPackage(ctx, px, py, k, 0.1 * Math.sin(battle.t * 9) * (s.state === 'zieht' ? 1 : 0) + shift * 0.0012);
  // Schweiss, je knapper desto mehr
  bodies.forEach(([u], i) => {
    if (s.pull[i] > 0.5) return;
    for (let q = 0; q < 3; q++) {
      const a = (battle.t * 1.7 + q / 3) % 1;
      ctx.globalAlpha = 1 - a;
      drawDrop(ctx, x(u + (i ? 1 : -1) * (q * 13 - 20)), gy - (108 + a * 26 + q * 5) * k, 4.4 * k);
    }
  });
  ctx.globalAlpha = 1;
}

function draw() {
  const view = shopView();
  const { k, gy } = view;
  drawBack(view);
  const x = u => W / 2 + (u - 195) * k;
  drawTilted('Ausverkauft', x(66), gy - 190 * k, 120 * k, k, -0.07);
  drawTilted('Ausverkauft', x(326), gy - 184 * k, 118 * k, k, 0.06);
  // Schild an der Decke
  const y = TOP + 50;
  ctx.fillStyle = '#8a93a5';
  for (const u of [150, 237]) ctx.fillRect(x(u), 0, 3 * k, y + 12);
  ctx.fillStyle = NAVY;
  roundRect(ctx, x(195) - 91 * k, y, 182 * k, 58 * k, 14 * k);
  ctx.fill();
  drawText('WC-Papier', W / 2, y + 19 * k, 23 * k, '#ffffff');
  const extra = weight() > 1 && s.state === 'zieht';
  drawText(
    extra ? `Jeder Zug zählt ${weight()}×` : SIGNS[s.nr],
    W / 2,
    y + 42 * k,
    19 * k,
    extra ? '#ffd23f' : '#ffb35c',
  );
  // geholte Päckli
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  roundRect(ctx, W / 2 - 104, TOP + 4, 208, 38, 14);
  ctx.fill();
  for (const i of [0, 1]) {
    for (let n = 0; n < PACKS; n++) {
      ctx.globalAlpha = n < s.packs[i] ? 1 : 0.25;
      drawRoll(ctx, W / 2 + (i ? 1 : -1) * (84 - n * 30), TOP + 23, 12);
    }
  }
  ctx.globalAlpha = 1;
  drawText(`${s.packs[0]} : ${s.packs[1]}`, W / 2, TOP + 24, 22, NAVY);
  drawTug(view);
  // Pfeile zeigen, wer gerade vorne liegt
  if (s.state === 'zieht' && Math.abs(s.pos) > 0.12) {
    const dir = s.pos > 0 ? -1 : 1;
    for (let n = 0; n < 3; n++) {
      ctx.globalAlpha = 0.4 + 0.3 * Math.abs(Math.sin(battle.t * 5 - n * 0.7));
      drawText(
        dir < 0 ? '‹' : '›',
        W / 2 + dir * (n * 24 - 4) * k,
        gy - 158 * k,
        54 * k,
        dir < 0 ? GREEN : PINK,
        '#ffffff',
      );
    }
    ctx.globalAlpha = 1;
  }
  buttons().forEach((r, i) => drawHalf(i, r, k));
  if (s.state === 'pause') {
    const txt = s.last ? `Päckli für ${battle.foe.n}!` : 'Päckli für dich!';
    drawRibbon(txt, gy - 236 * k, s.last ? RED : GREEN, { size: 28 * k, age: PAUSE - s.wait });
  } else if (s.wrong < 0.5) drawRibbon('Falsche Hälfte!', gy - 236 * k, RED, { size: 26 * k, age: s.wrong });
}

export const wcpapier = {
  name: 'WC-Papier',
  goal: 'Wer zieht zuerst 2 Päckli zu sich?',
  how: ['Tippe so schnell du kannst auf Grün', 'Rot kostet dich zwei Züge', 'Grün und Rot tauschen die Seite'],
  rules: {
    verkehrt: {
      n: 'Verkehrte Welt',
      t: 'Jetzt nur auf Rot tippen',
      how: ['Tippe so schnell du kannst auf Rot', 'Grün kostet dich zwei Züge', 'Grün und Rot tauschen die Seite'],
    },
  },
  icon: c => drawRoll(c, 0, 0, 27),
  plan,
  start,
  update,
  draw,
  receive,
  down(x, y) {
    const i = buttons().findIndex(r => inside(r, x, y));
    if (i >= 0) pull(i);
  },
  key(e) {
    const i = { ArrowLeft: 0, a: 0, ArrowRight: 1, d: 1 }[e.key];
    if (i === undefined) return;
    e.preventDefault();
    if (!e.repeat) pull(i);
  },
  waiting: () => s.state === 'zieht' && s.heard > 2.5,
  peek: () => ({ s }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: d => `${d.n} Päckli`,
  brief: d => d.n,
  track: () => 'battle',
  musicLevel: () => clamp(2 + Math.floor(s.t / 3), 2, 8),
};

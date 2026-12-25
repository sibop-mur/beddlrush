// BeddlBattle, Blitz-Stress: die kleinen Aufgaben. Jede spielt auf einer Fläche von 390 × 300 Einheiten.
// txt = was zu tun ist, begin(r) = Anfangsstand (r = drei ausgeloste Zahlen von 0 bis 1), dazu kommen t = Sekunden und T = Zeit insgesamt.
// down/move/up/step rufen end(true) auf, wenn es geschafft ist, und end(false), wenn es schiefgeht. calm = geschafft, wenn nichts passiert,
// even = geht für beide gleich lang, also ist niemand schneller, time = braucht mehr oder weniger Zeit, one = ein Tipp irgendwo reicht (Leertaste), show = eine Hand zeigt am Anfang, wie es geht.
// hand(st, t) = so macht man es: [x, y, gedrückt]. Der Computergegner spielt so, und mit show sieht man es am Anfang als Hinweis.
import { clamp, hash } from '../kern/helfer.js';
import { audio, beep, noiseHit } from '../ton/ton.js';
import { paintItem } from '../zeichnen/artikel.js';
import { drawChar } from '../zeichnen/figuren.js';
import {
  circle,
  drawSignText,
  drawTextOn,
  ellipse,
  linearGradient,
  poly,
  radialGradient,
  roundRect,
} from '../zeichnen/formen.js';
import { drawDrop, drawSpeech, drawStar } from './requisiten.js';

const NAVY = '#14213d';
const GOLD = '#ffd23f';
const near = (x, y, px, py, r) => Math.hypot(x - px, y - py) < r;
const click = () => beep(700, 0.05, 'square', 0.05);
const swoosh = f => audio && noiseHit(audio.currentTime + 0.003, f, 0.12, 0.14, 'bandpass');

function item(c, type, x, y, size, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  paintItem(c, type);
  c.restore();
}

// ---------- Knopf ----------

const inButton = (x, y) => Math.abs(x - 195) < 110 && y > 74 && y < 262;

function drawBigButton(c, st, sign, at) {
  const deep = st.pressed ? 26 : 0;
  c.fillStyle = 'rgba(20,33,61,.3)';
  ellipse(c, 195, 262, 142, 24);
  c.fill();
  c.fillStyle = '#23262d';
  roundRect(c, 66, 200, 258, 60, 20);
  c.fill();
  c.save();
  roundRect(c, 66, 200, 258, 60, 20);
  c.clip();
  c.fillStyle = GOLD;
  for (let q = 40; q < 360; q += 44) {
    poly(c, [
      [q, 260],
      [q + 22, 260],
      [q + 50, 200],
      [q + 28, 200],
    ]);
    c.fill();
  }
  c.restore();
  c.fillStyle = '#39445a';
  ellipse(c, 195, 202, 116, 30);
  c.fill();
  c.fillStyle = '#9d1424';
  ellipse(c, 195, 186, 94, 27);
  c.fill();
  c.fillRect(101, 134 + deep, 188, 52 - deep);
  c.fillStyle = radialGradient(
    c,
    170,
    114 + deep,
    8,
    110,
    [
      [0, '#ff9aa0'],
      [0.5, '#f0404d'],
      [1, '#d21f30'],
    ],
    195,
    134 + deep,
  );
  ellipse(c, 195, 132 + deep, 94, 30);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.5)';
  ellipse(c, 158, 121 + deep, 30, 8, -0.15);
  c.fill();
  drawSpeech(c, sign, at, 28, 19, 178, 104, NAVY, at < 195 ? 0.7 : 0.3);
}

const button = {
  begin: () => ({ pressed: false }),
  down(st, x, y, end) {
    if (!inButton(x, y)) return;
    st.pressed = true;
    beep(200, 0.12, 'square', 0.07, 120);
    end(!this.calm);
  },
};

// ---------- Rückgeld ----------

const COINS = [
  [5, 78, 88],
  [2, 195, 70],
  [1, 306, 96],
  [2, 128, 208],
  [1, 262, 214],
];
const RADIUS = { 5: 46, 2: 38, 1: 32 };

function drawCoin(c, value, x, y, used) {
  const r = RADIUS[value];
  c.globalAlpha = used ? 0.25 : 1;
  c.fillStyle = 'rgba(20,33,61,.3)';
  circle(c, x + 2, y + 6, r);
  c.fillStyle = '#7f8aa0';
  circle(c, x, y, r);
  c.fillStyle = radialGradient(c, x - r * 0.3, y - r * 0.4, r * 0.1, r * 1.1, [
    [0, '#ffffff'],
    [1, '#b9c3d3'],
  ]);
  circle(c, x, y, r * 0.88);
  drawSignText(c, String(value), x, y - r * 0.08, r * 0.72, r, '#39445a');
  drawSignText(c, 'FR.', x, y + r * 0.56, r * 0.2, r, '#5b6475');
  c.globalAlpha = 1;
}

// welche Münze passt noch?
function nextCoin(st) {
  const list = COINS.map(([v], i) => [v, i]).filter(([v, i]) => !st.used[i] && v <= st.want - st.sum);
  return list.sort((a, b) => b[0] - a[0])[0]?.[1] ?? 0;
}

// ---------- Einpacken ----------

const GOODS = ['apfel', 'milch', 'brot', 'kaese', 'banane', 'joghurt', 'kaffee', 'ruebli'];
const PLACES = [
  [58, 80],
  [152, 58],
  [248, 62],
  [336, 88],
];

const FRUITS = ['nuss', 'mand', 'avo', 'zitr'];
const SEATS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [54 + (i % 4) * 94, 78 + Math.floor(i / 4) * 138]);

const flyAt = st => [
  195 + 130 * Math.sin(st.t * 2.1 + st.a) * Math.cos(st.t * 0.7),
  148 + 84 * Math.sin(st.t * 3.3 + st.a * 2),
];
const needleAt = st => 45 + 300 * (0.5 - 0.5 * Math.cos((st.t * 2.6 * 3) / st.T + st.a));

const FLOOR = 244; // hier landet das Ei
const eggAt = st => -20 + (FLOOR + 20) * clamp((st.t - 0.1 * st.T) / (0.76 * st.T), 0, 2) ** 1.6;

export const TASKS = {
  nicht: {
    ...button,
    time: 0.62,
    even: true,
    txt: () => 'Nicht drücken!',
    calm: true,
    draw: (c, st) => drawBigButton(c, st, 'Gratis Schoggi!', 104),
    hand: () => null,
  },

  druck: {
    ...button,
    time: 0.8,
    one: true,
    txt: () => 'Drücken!',
    draw: (c, st) => drawBigButton(c, st, 'Finger weg!', 286),
    hand: (st, t) => [195, 150, t % 1 < 0.2],
  },

  schuettel: {
    txt: () => 'Schütteln!',
    show: true,
    begin: () => ({ x: 195, dir: 0, far: 195, n: 0, on: false }),
    down: (st, x) => Object.assign(st, { on: true, far: x, dir: 0, off: st.x - x }),
    move(st, x, y, end) {
      if (!st.on) return;
      st.x = clamp(x + st.off, 70, 320);
      const way = x - st.far;
      if (st.dir * way > 0 || !st.dir) {
        if (Math.abs(way) < 24) return;
        st.dir ||= Math.sign(way);
        st.far = x;
      } else if (Math.abs(way) > 24) {
        Object.assign(st, { dir: -st.dir, far: x });
        st.n++;
        swoosh(1400 + st.n * 200);
        if (st.n >= 6) end(true);
      }
    },
    up: st => (st.on = false),
    key(st, k, end) {
      const dir = { ArrowLeft: -1, ArrowRight: 1 }[k];
      if (!dir || dir === st.dir) return;
      Object.assign(st, { dir, x: 195 + dir * 50 });
      if (++st.n >= 7) end(true);
    },
    draw(c, st) {
      const u = Math.min(1, st.n / 6);
      c.save();
      c.translate(st.x, 170);
      c.rotate((st.x - 195) * 0.004);
      if (st.won) {
        for (let k = 0; k < 9; k++) {
          c.fillStyle = '#ffffff';
          circle(c, (k - 4) * 15 + Math.sin(st.t * 9 + k) * 6, -136 - (hash(k, 3) % 40), 13 + (hash(k, 4) % 10));
        }
      }
      // Flasche mit Schaum, der steigt
      const shape = () => {
        c.beginPath();
        c.moveTo(-16, -128);
        c.lineTo(16, -128);
        c.lineTo(16, -92);
        c.quadraticCurveTo(46, -72, 46, -34);
        c.lineTo(46, 92);
        c.quadraticCurveTo(46, 106, 32, 106);
        c.lineTo(-32, 106);
        c.quadraticCurveTo(-46, 106, -46, 92);
        c.lineTo(-46, -34);
        c.quadraticCurveTo(-46, -72, -16, -92);
        c.closePath();
      };
      c.fillStyle = '#d6f0ff';
      shape();
      c.fill();
      c.save();
      shape();
      c.clip();
      c.fillStyle = '#ff9a2e';
      c.fillRect(-60, -46, 120, 160);
      c.fillStyle = '#fff4dc';
      c.fillRect(-60, -46 - 82 * u, 120, 14 + 82 * u);
      c.fillStyle = 'rgba(255,255,255,.7)';
      for (let k = 0; k < 14; k++) {
        circle(c, (hash(k, 1) % 84) - 42, 90 - ((hash(k, 2) + st.t * 60) % 130), 3 + (k % 3));
      }
      c.restore();
      c.fillStyle = '#1f6b2c';
      c.fillRect(-46, 0, 92, 48);
      drawSignText(c, 'BLÖTERLI', 0, 24, 15, 82, '#ffffff');
      c.strokeStyle = NAVY;
      c.lineWidth = 4;
      shape();
      c.stroke();
      if (!st.won) {
        c.fillStyle = '#e63946';
        roundRect(c, -21, -146, 42, 22, 5);
        c.fill();
        c.stroke();
      }
      c.restore();
    },
    hand: (st, t) => [195 + 62 * Math.sin(t * 13), 190, true],
  },

  abreissen: {
    txt: () => 'Abreissen!',
    show: true,
    begin: () => ({ from: null, pull: 0 }),
    down(st, x, y) {
      if (Math.abs(x - 195) < 90) st.from = y;
    },
    move(st, x, y, end) {
      if (st.from === null) return;
      st.pull = Math.max(0, y - st.from);
      if (st.pull < 105) return;
      swoosh(2600);
      end(true);
    },
    up: st => Object.assign(st, { from: null, pull: 0 }),
    key: (st, k, end) => k === 'ArrowDown' && end(true),
    draw(c, st) {
      const drop = st.won ? 105 + st.since * 520 : Math.min(st.pull, 105) * 0.34;
      c.save();
      c.translate(195, 56 + drop);
      if (st.won) c.rotate(st.since * 0.9);
      c.fillStyle = 'rgba(20,33,61,.25)';
      c.fillRect(-52, 6, 116, 176);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-58, -20);
      c.lineTo(58, -20);
      c.lineTo(58, 172);
      for (let x = 58; x > -58; x -= 14.5) {
        c.lineTo(x - 7.25, 182);
        c.lineTo(x - 14.5, 172);
      }
      c.closePath();
      c.fill();
      drawSignText(c, 'QUITTUNG', 0, 34, 12, 96, NAVY);
      c.fillStyle = '#aab4c4';
      for (let k = 0; k < 5; k++) {
        c.fillRect(-42, 56 + k * 15, 44 + (hash(k, 8) % 14), 5);
        c.fillRect(24, 56 + k * 15, 18, 5);
      }
      drawSignText(c, 'TOTAL 7.40', 0, 144, 11, 92, NAVY);
      c.restore();
      if (st.won) {
        c.fillStyle = '#ffffff';
        c.fillRect(137, 50, 116, 14);
      }
      // Drucker
      c.fillStyle = '#39445a';
      roundRect(c, 88, 2, 214, 56, 14);
      c.fill();
      c.fillStyle = '#23262d';
      roundRect(c, 122, 42, 146, 12, 6);
      c.fill();
      c.fillStyle = '#5dff9b';
      circle(c, 276, 22, 6);
      // Zacken zum Abreissen
      c.fillStyle = '#c3cad6';
      for (let x = 126; x < 262; x += 9) {
        poly(c, [
          [x, 54],
          [x + 9, 54],
          [x + 4.5, 61],
        ]);
        c.fill();
      }
    },
    hand: (st, t) => [195, 110 + Math.min(1, (t % 0.9) / 0.35) * 125, t % 0.9 < 0.6],
  },

  auffangen: {
    txt: () => 'Auffangen!',
    time: 0.8,
    even: true,
    begin: r => ({ x: 195, egg: 55 + 280 * r[0], done: false }),
    down: (st, x) => (st.x = clamp(x, 50, 340)),
    move: (st, x) => (st.x = clamp(x, 50, 340)),
    key(st, k) {
      st.x = clamp(st.x + ({ ArrowLeft: -45, ArrowRight: 45 }[k] || 0), 50, 340);
    },
    step(st, dt, end) {
      if (st.done || eggAt(st) < FLOOR - 16) return;
      st.done = true;
      const good = Math.abs(st.x - st.egg) < 47;
      if (!good) swoosh(500);
      end(good);
    },
    draw(c, st) {
      const y = Math.min(eggAt(st), FLOOR);
      const lost = st.done && !st.won;
      if (st.won) {
        c.save();
        c.translate(st.x, 226);
      }
      const [ex, ey] = st.won ? [0, 0] : [st.egg, y];
      if (lost) {
        c.fillStyle = '#ffffff';
        ellipse(c, ex, 268, 46, 12);
        c.fill();
        c.fillStyle = '#ffb703';
        ellipse(c, ex, 264, 17, 9);
        c.fill();
      } else {
        c.fillStyle = '#fff6e6';
        ellipse(c, ex, ey, 20, 26, st.won ? 0 : st.t * 5);
        c.fill();
        c.strokeStyle = '#b98f5a';
        c.lineWidth = 3;
        c.stroke();
      }
      if (st.won) c.restore();
      // Korb
      c.save();
      c.translate(st.x, 250);
      c.fillStyle = '#e63946';
      poly(c, [
        [-58, -20],
        [58, -20],
        [44, 34],
        [-44, 34],
      ]);
      c.fill();
      c.fillStyle = '#a51f2b';
      for (let k = -2; k < 3; k++) (roundRect(c, k * 19 - 5, -8, 10, 28, 4), c.fill());
      c.strokeStyle = NAVY;
      c.lineWidth = 4;
      roundRect(c, -62, -26, 124, 12, 6);
      c.fillStyle = '#ff6b72';
      c.fill();
      c.stroke();
      c.restore();
    },
    hand: st => [st.egg, 240, true],
  },

  schaelen: {
    txt: () => 'Schälen!',
    show: true,
    begin: () => ({ n: 0, top: null }),
    down: (st, x, y) => (st.top = y),
    move(st, x, y, end) {
      if (st.top === null) return;
      if (y < st.top) st.top = y;
      if (y - st.top < 74) return;
      st.top = null;
      swoosh(900 + st.n * 300);
      if (++st.n >= 3) end(true);
    },
    up: st => (st.top = null),
    key: (st, k, end) => k === 'ArrowDown' && ++st.n >= 3 && end(true),
    draw(c, st) {
      c.save();
      c.translate(195, 150);
      // Frucht
      c.fillStyle = '#fff3cf';
      ellipse(c, 0, 0, 38, 124);
      c.fill();
      c.strokeStyle = '#d9b45a';
      c.lineWidth = 3;
      c.stroke();
      // Schalenstreifen, die nach unten klappen
      [0, 2, 1].forEach((which, k) => {
        const open = k < st.n;
        const x = (which - 1) * 27;
        c.fillStyle = ['#f2b90f', '#ffd23f', '#e0a400'][which];
        c.strokeStyle = '#8a5a00';
        c.lineWidth = 3.5;
        c.beginPath();
        if (open) {
          const out = (which - 1 || 0.15) * 96;
          c.moveTo(x - 14, 62);
          c.quadraticCurveTo(x + out * 0.6, 40, x + out, 108);
          c.quadraticCurveTo(x + out * 0.6, 92, x + 14, 120);
        } else {
          c.moveTo(x * 0.3, -132);
          c.quadraticCurveTo(x * 1.9 - 20, 0, x * 0.5 - 8, 128);
          c.lineTo(x * 0.5 + 8, 128);
          c.quadraticCurveTo(x * 1.9 + 20, 0, x * 0.3, -132);
        }
        c.closePath();
        c.fill();
        c.stroke();
      });
      c.fillStyle = '#6b4a12';
      roundRect(c, -9, 118, 18, 22, 5);
      c.fill();
      c.restore();
    },
    hand: (st, t) => [195, 70 + Math.min(1, (t % 0.42) / 0.26) * 130, t % 0.42 < 0.3],
  },

  stopp: {
    txt: () => 'Stopp bei Grün!',
    one: true,
    begin: r => ({ from: 60 + 200 * r[0], a: r[1] * 6, at: null }),
    down(st, x, y, end) {
      st.at = needleAt(st);
      const good = st.at > st.from - 5 && st.at < st.from + 77;
      beep(good ? 1000 : 180, 0.12, 'square', 0.06);
      end(good);
    },
    draw(c, st) {
      c.fillStyle = 'rgba(20,33,61,.3)';
      roundRect(c, 32, 96, 330, 116, 26);
      c.fill();
      c.fillStyle = NAVY;
      roundRect(c, 28, 88, 334, 116, 26);
      c.fill();
      c.fillStyle = '#e63946';
      roundRect(c, 45, 118, 300, 56, 10);
      c.fill();
      c.fillStyle = '#ffb52e';
      c.fillRect(Math.max(45, st.from - 24), 118, 120, 56);
      c.fillStyle = '#2fcf6d';
      c.fillRect(st.from, 118, 72, 56);
      const x = st.at ?? needleAt(st);
      c.fillStyle = '#ffffff';
      poly(c, [
        [x, 124],
        [x - 17, 96],
        [x + 17, 96],
      ]);
      c.fill();
      c.fillRect(x - 3, 110, 6, 78);
      c.strokeStyle = NAVY;
      c.lineWidth = 3;
      poly(c, [
        [x, 124],
        [x - 17, 96],
        [x + 17, 96],
      ]);
      c.stroke();
      drawTextOn(c, 'Tipp irgendwo', 195, 244, 20, '#ffffff', NAVY);
    },
    hand: st => [195, 150, needleAt(st) > st.from + 14 && needleAt(st) < st.from + 58],
  },

  scannen: {
    txt: () => 'Scannen!',
    show: true,
    begin: r => ({ x: 76, y: 156, on: false, type: GOODS[Math.floor(r[0] * GOODS.length)] }),
    down(st, x, y) {
      if (near(x, y, st.x, st.y, 74)) Object.assign(st, { on: true, dx: st.x - x, dy: st.y - y });
    },
    move(st, x, y, end) {
      if (!st.on) return;
      Object.assign(st, { x: clamp(x + st.dx, 30, 360), y: clamp(y + st.dy, 40, 260) });
      if (st.x < 292) return;
      beep(1760, 0.12, 'square', 0.06);
      end(true);
    },
    up: st => (st.on = false),
    key(st, k, end) {
      if (k === 'ArrowRight' && (st.x += 75) > 292) end(true);
    },
    draw(c, st) {
      c.fillStyle = '#39445a';
      roundRect(c, 238, 34, 128, 236, 20);
      c.fill();
      c.fillStyle = '#0d1526';
      roundRect(c, 252, 50, 100, 204, 12);
      c.fill();
      const lit = st.won ? '#5dff9b' : '#ff3b4e';
      c.fillStyle = lit;
      c.globalAlpha = 0.3;
      c.fillRect(286, 56, 32, 192);
      c.globalAlpha = 1;
      c.fillRect(299, 56, 6, 192);
      item(c, st.type, st.x, st.y, 190, st.on ? 0.06 : 0);
      // Strichcode
      c.save();
      c.translate(st.x + 4, st.y + 34);
      c.fillStyle = '#ffffff';
      roundRect(c, -30, -17, 60, 34, 4);
      c.fill();
      c.fillStyle = '#14213d';
      for (let k = 0; k < 13; k++) c.fillRect(-25 + k * 4, -13, 1 + (hash(k, 6) % 3), 26);
      c.restore();
    },
    hand: (st, t) => [Math.min(330, 76 + (t % 1.1) * 520), 156, t % 1.1 < 0.8],
  },

  fliege: {
    txt: () => 'Klatsch die Fliege!',
    time: 1.1,
    begin: r => ({ a: r[0] * 6, hits: [] }),
    down(st, x, y, end) {
      const [fx, fy] = flyAt(st);
      st.hits.push([x, y, st.t]);
      swoosh(1800);
      if (near(x, y, fx, fy, 44)) end(true);
    },
    draw(c, st) {
      item(c, 'kaese', 195, 162, 330);
      if (st.won) {
        const [x, y] = st.hits.at(-1);
        drawStar(c, x, y, 58, 11, '#ffffff', 0.6, 0.2);
        drawStar(c, x, y, 42, 11, GOLD, 0.6, 0.4);
        drawTextOn(c, 'KLATSCH', x, y, 21, '#e63946');
        return;
      }
      const [x, y] = flyAt(st);
      const flap = Math.sin(st.t * 70);
      c.save();
      c.translate(x, y);
      c.rotate(Math.sin(st.t * 5) * 0.4);
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.strokeStyle = 'rgba(20,33,61,.6)';
      c.lineWidth = 1.5;
      for (const d of [-1, 1]) {
        ellipse(c, d * 17, -9, 17, 8 + 3 * flap, d * 0.5);
        c.fill();
        c.stroke();
      }
      c.fillStyle = '#23262d';
      ellipse(c, 0, 3, 11, 16);
      c.fill();
      c.fillStyle = '#e63946';
      circle(c, -6, -11, 5.5);
      circle(c, 6, -11, 5.5);
      c.restore();
      for (const [hx, hy, t] of st.hits) {
        const age = st.t - t;
        if (age > 0.25) continue;
        c.strokeStyle = `rgba(255,255,255,${1 - age * 4})`;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(hx, hy, 20 + age * 90, 0, 7);
        c.stroke();
      }
    },
    hand: (st, t) => [...flyAt(st), t % 0.35 < 0.1],
  },

  rueckgeld: {
    txt: st => `${st.want} Franken zurück!`,
    time: 1.35,
    begin: r => ({ want: [3, 4, 6, 7, 8, 9][Math.floor(r[0] * 6)], sum: 0, used: [] }),
    down(st, x, y, end) {
      const i = COINS.findIndex(([v, cx, cy], k) => !st.used[k] && near(x, y, cx, cy, RADIUS[v] + 7));
      if (i < 0) return;
      st.used[i] = true;
      st.sum += COINS[i][0];
      beep(900 + st.sum * 70, 0.09, 'triangle', 0.08);
      if (st.sum >= st.want) end(st.sum === st.want);
    },
    draw(c, st) {
      COINS.forEach(([v, x, y], i) => drawCoin(c, v, x, y, st.used[i]));
      c.fillStyle = NAVY;
      roundRect(c, 140, 262, 110, 34, 12);
      c.fill();
      drawTextOn(c, `${st.sum} Fr.`, 195, 280, 21, st.sum > st.want ? '#ff6b75' : '#5dff9b');
    },
    hand(st, t) {
      const [, x, y] = COINS[nextCoin(st)];
      return [x, y, t % 0.45 < 0.12];
    },
  },

  schlecht: {
    txt: () => 'Wem ist schlecht?',
    begin: r => ({ who: FRUITS[Math.floor(r[0] * FRUITS.length)], sick: Math.floor(r[1] * 8), tap: -1 }),
    down(st, x, y, end) {
      const i = SEATS.findIndex(([sx, sy]) => Math.abs(x - sx) < 47 && Math.abs(y - sy) < 66);
      if (i < 0) return;
      st.tap = i;
      end(i === st.sick);
    },
    draw(c, st) {
      SEATS.forEach(([x, y], i) => {
        const hop = Math.abs(Math.sin(st.t * 5 + i * 1.7)) * 7;
        c.fillStyle = 'rgba(20,33,61,.22)';
        ellipse(c, x, y + 50, 32, 7);
        c.fill();
        if (st.tap === i) {
          c.strokeStyle = i === st.sick ? '#5dff9b' : '#ffffff';
          c.lineWidth = 6;
          c.beginPath();
          c.arc(x, y, 52, 0, 7);
          c.stroke();
        }
        c.save();
        c.translate(x, y - (i === st.sick ? 0 : hop));
        c.scale(38, 38);
        drawChar(c, st.who, i === st.sick, {});
        c.restore();
      });
    },
    hand: (st, t) => [...SEATS[st.sick], t % 0.5 < 0.12],
  },

  einpacken: {
    txt: () => 'Alles einpacken!',
    begin: r => {
      const first = Math.floor(r[0] * GOODS.length);
      return { list: PLACES.map(([x, y], i) => ({ x, y, type: GOODS[(first + i * 3) % GOODS.length], at: -1 })) };
    },
    down(st, x, y, end) {
      const hit = st.list.find(q => q.at < 0 && near(x, y, q.x, q.y, 50));
      if (!hit) return;
      hit.at = st.t;
      click();
      if (st.list.every(q => q.at >= 0)) end(true);
    },
    draw(c, st) {
      const inside = st.list.filter(q => q.at >= 0 && st.t + (st.since || 0) - q.at > 0.22).length;
      for (const q of st.list) {
        const u = q.at < 0 ? 0 : clamp((st.t + (st.since || 0) - q.at) / 0.22, 0, 1);
        if (u >= 1) continue;
        item(
          c,
          q.type,
          q.x + (195 - q.x) * u,
          q.y + (190 - q.y) * u - Math.sin(u * 3.14) * 50,
          118 * (1 - 0.4 * u),
          u * 2,
        );
      }
      // Papiersack
      const fat = inside * 4;
      c.fillStyle = 'rgba(20,33,61,.25)';
      ellipse(c, 195, 288, 74, 10);
      c.fill();
      c.fillStyle = '#c98f54';
      poly(c, [
        [136 - fat, 170],
        [254 + fat, 170],
        [246 + fat, 288],
        [144 - fat, 288],
      ]);
      c.fill();
      c.fillStyle = '#8d5a28';
      c.fillRect(142 - fat, 170, 106 + 2 * fat, 13);
      c.strokeStyle = '#6b431c';
      c.lineWidth = 4;
      poly(c, [
        [136 - fat, 170],
        [254 + fat, 170],
        [246 + fat, 288],
        [144 - fat, 288],
      ]);
      c.stroke();
      drawSignText(c, `${inside}/4`, 195, 234, 26, 80, '#fff3dc');
    },
    hand(st, t) {
      const q = st.list.find(z => z.at < 0) || st.list[0];
      return [q.x, q.y, t % 0.4 < 0.12];
    },
  },

  pumpen: {
    txt: () => 'Aufpumpen!',
    one: true,
    show: true,
    begin: () => ({ n: 0, last: -1 }),
    down(st, x, y, end) {
      st.n++;
      st.last = st.t;
      beep(220 + st.n * 45, 0.09, 'triangle', 0.09, 280 + st.n * 55);
      if (st.n >= 9) end(true);
    },
    draw(c, st) {
      const kick = Math.max(0, 1 - (st.t - st.last) / 0.12);
      const r = 26 + Math.min(st.n, 9) * 9 + (st.last < 0 ? 0 : kick * 6);
      const lift = st.won ? st.since * 60 : 0;
      c.strokeStyle = '#5b6475';
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(195, 262);
      c.quadraticCurveTo(195, 232, 195, 250 - lift);
      c.stroke();
      // Pumpe
      c.fillStyle = NAVY;
      roundRect(c, 118, 262, 154, 26, 10);
      c.fill();
      c.fillStyle = GOLD;
      roundRect(c, 138, 250 + kick * 9, 114, 16, 7);
      c.fill();
      // Ballon mit Gesicht
      const y = 238 - r - lift;
      c.fillStyle = radialGradient(c, 195 - r * 0.35, y - r * 0.4, r * 0.1, r * 1.1, [
        [0, '#ffc2dd'],
        [1, '#e0448f'],
      ]);
      ellipse(c, 195, y, r * 0.94, r);
      c.fill();
      c.strokeStyle = '#8d1450';
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = '#ffffff';
      for (const d of [-1, 1]) circle(c, 195 + d * r * 0.32, y - r * 0.1, r * 0.2);
      c.fillStyle = NAVY;
      for (const d of [-1, 1]) circle(c, 195 + d * r * 0.3, y - r * 0.08, r * 0.1);
      c.beginPath();
      if (st.won) c.arc(195, y + r * 0.22, r * 0.3, 0, Math.PI);
      else ellipse(c, 195, y + r * 0.36, r * 0.1, r * 0.13);
      c.fill();
    },
    hand: (st, t) => [195, 200, t % 0.15 < 0.08],
  },

  wischen: {
    txt: () => 'Abwischen!',
    time: 1.15,
    show: true,
    begin: r => ({
      spots: Array.from({ length: 15 }, (_, k) => {
        const a = k * 2.4 + r[0] * 6;
        const d = 24 * Math.sqrt(k);
        return { x: 195 + Math.cos(a) * d * 1.45, y: 150 + Math.sin(a) * d, r: 23 + (hash(k, 9) % 13) };
      }),
      at: null,
    }),
    down(st, x, y, end) {
      st.at = [x, y];
      this.move(st, x, y, end);
    },
    move(st, x, y, end) {
      if (!st.at) return;
      st.at = [x, y];
      const left = st.spots.filter(q => !near(x, y, q.x, q.y, 40));
      if (left.length < st.spots.length) swoosh(700);
      st.spots = left;
      if (!left.length) end(true);
    },
    up: st => (st.at = null),
    draw(c, st) {
      // Teller mit Ketchup
      c.fillStyle = 'rgba(20,33,61,.25)';
      ellipse(c, 195, 164, 178, 132);
      c.fill();
      c.fillStyle = '#ffffff';
      ellipse(c, 195, 152, 178, 132);
      c.fill();
      c.strokeStyle = '#cfe0f5';
      c.lineWidth = 9;
      ellipse(c, 195, 152, 142, 102);
      c.stroke();
      c.fillStyle = '#d62839';
      for (const q of st.spots) circle(c, q.x, q.y, q.r);
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (const q of st.spots) circle(c, q.x - q.r * 0.3, q.y - q.r * 0.35, q.r * 0.24);
      if (st.won) {
        for (const [x, y] of [
          [120, 100],
          [262, 120],
          [170, 206],
        ]) {
          drawStar(c, x, y, 20, 4, GOLD, 0.3, 0);
        }
      }
      if (!st.at) return;
      // Schwamm
      c.save();
      c.translate(...st.at);
      c.rotate(-0.2);
      c.fillStyle = '#1f9d55';
      roundRect(c, -38, -4, 76, 26, 8);
      c.fill();
      c.fillStyle = GOLD;
      roundRect(c, -38, -26, 76, 30, 8);
      c.fill();
      c.strokeStyle = NAVY;
      c.lineWidth = 3;
      roundRect(c, -38, -26, 76, 48, 8);
      c.stroke();
      c.restore();
    },
    hand(st) {
      const [x, y] = st.at || [195, 150];
      const q = st.spots.reduce(
        (a, b) => (!a || Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a),
        null,
      );
      return q ? [q.x, q.y, true] : [x, y, false];
    },
  },

  zudrehen: {
    txt: () => 'Hahnen zudrehen!',
    time: 1.1,
    show: true,
    begin: () => ({ a: null, sum: 0, turn: 0 }),
    down: (st, x, y) => (st.a = Math.atan2(y - 112, x - 195)),
    move(st, x, y, end) {
      if (st.a === null) return;
      const a = Math.atan2(y - 112, x - 195);
      let d = a - st.a;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      Object.assign(st, { a, sum: st.sum + d, turn: st.turn + d });
      if (Math.abs(st.sum) < 9) return;
      beep(300, 0.15, 'triangle', 0.1, 180);
      end(true);
    },
    up: st => (st.a = null),
    key(st, k, end) {
      if (k !== 'ArrowRight' && k !== 'ArrowLeft') return;
      st.turn += 1.5;
      st.sum += 1.5;
      if (st.sum >= 9) end(true);
    },
    draw(c, st) {
      const left = 1 - Math.min(1, Math.abs(st.sum) / 9);
      // Rohr und Wasser
      c.fillStyle = '#8a93a5';
      c.fillRect(-20, 96, 200, 34);
      c.fillStyle = linearGradient(c, 0, 96, 0, 130, [
        [0, '#eef2f8'],
        [1, '#a9b4c6'],
      ]);
      roundRect(c, 150, 92, 150, 42, 20);
      c.fill();
      c.fillRect(262, 112, 38, 56);
      if (left > 0 && !st.won) {
        c.fillStyle = '#4da3ff';
        const w = 26 * left + 3;
        c.fillRect(281 - w / 2, 166, w, 134);
        c.fillStyle = 'rgba(255,255,255,.7)';
        for (let k = 0; k < 4; k++) c.fillRect(281 - w * 0.2, 166 + ((st.t * 300 + k * 34) % 124), w * 0.22, 12);
      } else drawDrop(c, 281, 190 + ((st.t * 90) % 90), 7);
      // Rad
      c.save();
      c.translate(195, 112);
      c.rotate(st.turn);
      c.strokeStyle = '#a51f2b';
      c.lineWidth = 30;
      c.beginPath();
      c.arc(0, 0, 74, 0, 7);
      c.stroke();
      c.strokeStyle = '#e63946';
      c.lineWidth = 21;
      c.beginPath();
      c.arc(0, 0, 74, 0, 7);
      c.stroke();
      c.lineWidth = 17;
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos((k * Math.PI) / 2) * 70, Math.sin((k * Math.PI) / 2) * 70);
        c.stroke();
      }
      c.fillStyle = GOLD;
      circle(c, 0, 0, 19);
      c.fillStyle = '#ffffff';
      circle(c, 74, 0, 8);
      c.restore();
    },
    hand: (st, t) => [195 + 74 * Math.cos(t * 8), 112 + 74 * Math.sin(t * 8), true],
  },
};

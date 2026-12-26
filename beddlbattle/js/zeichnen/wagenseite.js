// Das eigene Wägeli von der Seite: im Shop, im Intro und in der Kiste
// Es fährt nach rechts, der Boden ist bei 0. front = der Teil vor der Figur
import { profile } from '../fortschritt/profil.js';
import { drawCart } from './buehne.js';
import * as F from './formen.js';
import * as K from './chleber.js';
import { shade } from '../kern/farben.js';

const { circle, ellipse, glow, linearGradient, poly, roundPoly, roundRect } = F;

// Nach links fahrende Wägeli werden gespiegelt gezeichnet, ihre Schrift und die Chläber sollen aber lesbar bleiben
let mirrored = false;
function readable(c, x, draw) {
  c.save();
  c.translate(x, 0);
  if (mirrored) c.scale(-1, 1);
  draw();
  c.restore();
}
const drawSignText = (c, txt, x, y, capH, maxW, col) =>
  readable(c, x, () => F.drawSignText(c, txt, 0, y, capH, maxW, col));
const drawChleber = (c, k, x, y, r) => readable(c, x, () => K.drawChleber(c, k, 0, y, r));

// Schild auf dem normalen Wägeli
function basketPlate(c, [light, dark], stick, txt = 'BR') {
  c.fillStyle = linearGradient(c, 0, -1.14, 0, -0.72, [
    [0, light],
    [1, dark],
  ]);
  roundRect(c, -0.4, -1.16, 0.82, 0.46, 0.08);
  c.fill();
  if (stick) drawChleber(c, stick, 0.01, -0.93, 0.3);
  else drawSignText(c, txt, 0.01, -0.925, 0.2, 0.66, '#fff');
}

function wheel(c, x, r, turn, rim = '#c9d0da', spokes = 5) {
  c.fillStyle = '#1d2026';
  circle(c, x, -r, r);
  c.fillStyle = rim;
  circle(c, x, -r, r * 0.62);
  c.strokeStyle = '#3a3f4a';
  c.lineWidth = r * 0.13;
  c.beginPath();
  for (let k = 0; k < spokes; k++) {
    const a = turn + (k * Math.PI * 2) / spokes;
    c.moveTo(x, -r);
    c.lineTo(x + Math.cos(a) * r * 0.55, -r + Math.sin(a) * r * 0.55);
  }
  c.stroke();
  c.fillStyle = '#3a3f4a';
  circle(c, x, -r, r * 0.16);
}

function shadow(c, w = 1.35) {
  c.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(c, 0, 0.05, w, 0.13);
  c.fill();
}

// Stange mit Griff hinten links
function handle(c, x, y, col) {
  c.lineCap = 'round';
  c.strokeStyle = '#5b6475';
  c.lineWidth = 0.08;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(-1.42, -1.55);
  c.stroke();
  c.strokeStyle = col;
  c.lineWidth = 0.13;
  c.beginPath();
  c.moveTo(-1.54, -1.57);
  c.lineTo(-1.3, -1.57);
  c.stroke();
}

function flames(c, x, y, t) {
  const f = 0.75 + 0.25 * Math.sin(t * 31);
  for (const [col, m] of [
    ['#ff6b1a', 1],
    ['#ffe25a', 0.55],
  ]) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - 0.06 * m);
    c.quadraticCurveTo(x - 0.24 * m, y - 0.08 * m, x - 0.42 * m * f, y);
    c.quadraticCurveTo(x - 0.24 * m, y + 0.08 * m, x, y + 0.06 * m);
    c.fill();
  }
}

// ---------- Autos ----------

// Umriss von hinten unten über das Heck und die Haube bis vorne unten; r = Radius der Ecken
const BODIES = {
  rund: {
    r: 0.2,
    pts: [
      [-1.36, -0.2],
      [-1.44, -0.62],
      [-1.12, -0.92],
      [0.52, -0.94],
      [1.1, -0.84],
      [1.5, -0.56],
      [1.48, -0.2],
    ],
  },
  kante: {
    r: 0.09,
    pts: [
      [-1.4, -0.2],
      [-1.42, -0.98],
      [0.72, -0.98],
      [0.82, -0.86],
      [1.4, -0.78],
      [1.46, -0.2],
    ],
  },
  keil: {
    r: 0.04,
    pts: [
      [-1.36, -0.2],
      [-1.48, -0.76],
      [-1.1, -0.96],
      [0.42, -0.94],
      [1.58, -0.4],
      [1.56, -0.2],
    ],
  },
};

function car({
  form,
  col,
  grip,
  r = 0.24,
  wheels = [-0.88, 0.95],
  wing,
  under,
  decor,
  burn,
  over,
  roof,
  shape,
  rims = wheel,
}) {
  const { pts, r: corner } = BODIES[form] || {};
  const [light, dark] = col;
  return {
    far(c, t) {
      if (under) {
        c.save();
        c.scale(1, 0.3);
        glow(c, 0, 0, 1.9, under, 0.8);
        c.restore();
      } else shadow(c, shape ? 1.6 : 1.35);
      if (!roof) {
        // Scheibe
        c.fillStyle = 'rgba(190,228,245,.75)';
        poly(c, [
          [0.72, -0.9],
          [0.34, -1.4],
          [0.24, -1.4],
          [0.42, -0.9],
        ]);
        c.fill();
        c.strokeStyle = '#2a2e38';
        c.lineWidth = 0.05;
        c.stroke();
      }
      if (!wing && !roof) handle(c, -1.2, -0.85, grip);
      over?.(c, t);
      c.fillStyle = shade(dark, 0.55);
      roundRect(c, -1.1, roof ? -0.84 : -1, 1.8, 0.4, 0.05);
      c.fill();
    },
    near(c, turn, stick, t) {
      if (burn) flames(c, -1.42, -0.27, t);
      if (wing) {
        c.fillStyle = wing[0];
        poly(c, [
          [-1.2, -0.85],
          [-1.05, -0.85],
          [-1.2, -1.22],
          [-1.32, -1.22],
        ]);
        c.fill();
        roundRect(c, -1.62, -1.3, 0.66, 0.1, 0.04);
        c.fill();
        c.fillStyle = wing[1];
        roundRect(c, -1.62, -1.36, 0.36, 0.22, 0.05);
        c.fill();
      }
      roof?.(c);
      if (shape) shape(c);
      else roundPoly(c, pts, corner);
      c.fillStyle = linearGradient(c, 0, -0.98, 0, -0.2, [
        [0, light],
        [0.45, dark],
        [1, shade(dark, 0.75)],
      ]);
      c.fill();
      c.save();
      c.clip();
      decor(c, t);
      c.restore();
      if (!shape) {
        // Türe und Glanz
        c.strokeStyle = 'rgba(20,28,44,.35)';
        c.lineWidth = 0.025;
        roundRect(c, -0.48, -0.88, 0.94, 0.62, 0.07);
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.65)';
        c.lineWidth = 0.035;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-1, -0.9);
        c.lineTo(0.4, -0.9);
        c.stroke();
      }
      if (stick) drawChleber(c, stick, -0.01, -0.56, 0.24);
      // Radkästen und Räder
      for (const x of wheels) {
        c.fillStyle = 'rgba(15,18,26,.9)';
        c.beginPath();
        c.arc(x, -r, r * 1.22, Math.PI, 0);
        c.lineTo(x + r * 1.22, -0.18);
        c.lineTo(x - r * 1.22, -0.18);
        c.fill();
        rims(c, x, r, turn);
      }
    },
  };
}

// silberne Felge mit fünf breiten Speichen, dahinter die rote Bremse
function sportWheel(c, x, r, turn) {
  c.fillStyle = '#1d2026';
  circle(c, x, -r, r);
  c.fillStyle = '#33373f';
  circle(c, x, -r, r * 0.74);
  c.strokeStyle = '#e0202e';
  c.lineWidth = r * 0.16;
  c.beginPath();
  c.arc(x, -r, r * 0.46, -0.7, 0.7);
  c.stroke();
  c.save();
  c.translate(x, -r);
  c.rotate(turn);
  c.fillStyle = '#e6eaf0';
  for (let k = 0; k < 5; k++) {
    c.rotate((Math.PI * 2) / 5);
    c.beginPath();
    c.moveTo(-r * 0.1, 0);
    c.quadraticCurveTo(-r * 0.16, -r * 0.4, -r * 0.3, -r * 0.72);
    c.lineTo(r * 0.16, -r * 0.74);
    c.quadraticCurveTo(r * 0.06, -r * 0.4, r * 0.14, 0);
    c.fill();
  }
  c.restore();
  c.strokeStyle = '#f7f9fb';
  c.lineWidth = r * 0.09;
  c.beginPath();
  c.arc(x, -r, r * 0.74, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#aab2be';
  circle(c, x, -r, r * 0.17);
}

// Umriss des Elfers: flache Haube, runde Kotflügel, das Heck fällt sanft ab
function elferShape(c) {
  c.beginPath();
  c.moveTo(-1.42, -0.2);
  c.quadraticCurveTo(-1.64, -0.3, -1.6, -0.52);
  c.quadraticCurveTo(-1.56, -0.72, -1.36, -0.78);
  c.quadraticCurveTo(-1.04, -0.88, -0.66, -0.8);
  c.lineTo(0.7, -0.8);
  c.quadraticCurveTo(1.04, -0.86, 1.3, -0.72);
  c.quadraticCurveTo(1.62, -0.56, 1.66, -0.36);
  c.quadraticCurveTo(1.66, -0.2, 1.54, -0.2);
  c.closePath();
}

// flaches Dach mit Fenstern und Heckflügel: Die Figur schaut oben heraus
function elferRoof(c) {
  const cabin = () => {
    c.moveTo(1, -0.74);
    c.quadraticCurveTo(0.62, -1.14, 0.38, -1.24);
    c.quadraticCurveTo(0.1, -1.35, -0.26, -1.29);
    c.quadraticCurveTo(-0.8, -1.18, -1.44, -0.72);
    c.closePath();
  };
  const windows = () => {
    c.moveTo(0.76, -0.81);
    c.quadraticCurveTo(0.5, -1.08, 0.32, -1.16);
    c.quadraticCurveTo(0.12, -1.23, -0.1, -1.23);
    c.lineTo(-0.16, -0.81);
    c.closePath();
    c.moveTo(-0.24, -0.81);
    c.lineTo(-0.18, -1.23);
    c.quadraticCurveTo(-0.5, -1.18, -0.84, -0.92);
    c.quadraticCurveTo(-0.92, -0.81, -0.8, -0.81);
    c.closePath();
  };
  // Fenster zuerst, dahinter sieht man die Figur
  c.fillStyle = 'rgba(170,205,222,.38)';
  c.beginPath();
  windows();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)';
  poly(c, [
    [0.32, -1.16],
    [0.2, -1.2],
    [0.06, -0.81],
    [0.24, -0.81],
  ]);
  c.fill();
  // Flügel: Sockel und geschwungenes Blatt
  c.fillStyle = '#4d0e1a';
  poly(c, [
    [-0.98, -0.98],
    [-1.56, -1.04],
    [-1.46, -0.72],
    [-1.02, -0.8],
  ]);
  c.fill();
  c.fillStyle = '#a62c40';
  c.beginPath();
  c.moveTo(-0.86, -1.03);
  c.quadraticCurveTo(-1.36, -1.03, -1.68, -1.18);
  c.lineTo(-1.72, -1.05);
  c.quadraticCurveTo(-1.4, -0.93, -0.98, -0.93);
  c.closePath();
  c.fill();
  c.strokeStyle = '#1b1d23';
  c.lineWidth = 0.05;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-1.69, -1.19);
  c.lineTo(-1.73, -1.04);
  c.stroke();
  c.fillStyle = linearGradient(c, 0, -1.32, 0, -0.74, [
    [0, '#c04458'],
    [0.4, '#8d2235'],
    [1, '#8d2235'],
  ]);
  c.beginPath();
  cabin();
  windows();
  c.fill('evenodd');
  c.strokeStyle = 'rgba(20,10,14,.7)';
  c.lineWidth = 0.025;
  c.beginPath();
  windows();
  c.stroke();
}

const rearLight = (c, x, y, w, h, col = '#ff2d3d') => {
  c.fillStyle = col;
  roundRect(c, x, y, w, h, 0.03);
  c.fill();
};
const headLight = (c, x, y, rx, ry) => {
  c.fillStyle = '#fff6cf';
  ellipse(c, x, y, rx, ry);
  c.fill();
  c.strokeStyle = 'rgba(20,28,44,.35)';
  c.lineWidth = 0.02;
  c.stroke();
};

function checks(c, x0, x1, y, h, dark, light) {
  c.fillStyle = light;
  c.fillRect(x0, y, x1 - x0, h);
  c.fillStyle = dark;
  const s = h / 2;
  for (let i = 0; x0 + i * s < x1; i++) c.fillRect(x0 + i * s, y + (i % 2 ? s : 0), s, s);
}

// ---------- Badewanne, Rennwagen, Traktor, UFO ----------

const foam = (c, list) => {
  for (const [col, dy] of [
    ['#dceffa', 0.035],
    ['#ffffff', 0],
  ]) {
    c.fillStyle = col;
    for (const [x, y, r] of list) circle(c, x, y + dy, r);
  }
};

export const SPRINKLES = ['#ff5a8a', '#4da3ff', '#7ed957', '#ffd23f'];

// Quietscheentli
export function duck(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.fillStyle = '#ffd23f';
  ellipse(c, 0, 0, 1, 0.66);
  c.fill();
  poly(c, [
    [-0.7, -0.1],
    [-1.25, -0.6],
    [-0.4, -0.45],
  ]);
  c.fill();
  circle(c, 0.5, -0.85, 0.55);
  c.fillStyle = '#ff8c1a';
  ellipse(c, 1.1, -0.75, 0.32, 0.16);
  c.fill();
  c.fillStyle = '#14213d';
  circle(c, 0.68, -1, 0.1);
  c.restore();
}

function puffs(c, x, y, t, col) {
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.8 + k / 3) % 1;
    c.globalAlpha = 0.6 * (1 - u);
    c.fillStyle = col;
    circle(c, x - u * 0.45, y - u * 0.5, 0.07 + 0.12 * u);
  }
  c.globalAlpha = 1;
}

const LAMPS = ['#ff5ad1', '#ffe14d', '#5affc3', '#5ab8ff'];

const SIDES = {
  porschti: car({
    col: ['#a62c40', '#6a1626'],
    r: 0.28,
    wheels: [-0.98, 1.02],
    shape: elferShape,
    roof: elferRoof,
    rims: sportWheel,
    decor(c) {
      // Glanz auf Kotflügeln und Türe, dunkler Schweller
      c.fillStyle = 'rgba(255,175,185,.3)';
      ellipse(c, 1.02, -0.75, 0.32, 0.045);
      c.fill();
      ellipse(c, -1.02, -0.74, 0.36, 0.045);
      c.fill();
      c.fillRect(-0.62, -0.75, 1.2, 0.022);
      c.fillStyle = 'rgba(20,6,10,.55)';
      c.fillRect(-1.7, -0.27, 3.4, 0.1);
      c.strokeStyle = 'rgba(20,6,10,.45)';
      c.lineWidth = 0.022;
      c.beginPath();
      c.moveTo(0.62, -0.8);
      c.quadraticCurveTo(0.66, -0.5, 0.56, -0.3);
      c.lineTo(-0.42, -0.3);
      c.quadraticCurveTo(-0.28, -0.5, -0.2, -0.8);
      c.stroke();
      c.fillStyle = '#1b1d23';
      roundRect(c, -0.12, -0.66, 0.16, 0.035, 0.015);
      c.fill();
      rearLight(c, -1.68, -0.62, 0.32, 0.11, '#e0142c');
      rearLight(c, -1.42, -0.62, 0.07, 0.05, '#ffb35c');
      c.save();
      c.translate(1.4, -0.6);
      c.rotate(0.6);
      headLight(c, 0, 0, 0.13, 0.075);
      c.restore();
      c.fillStyle = '#ffb35c';
      roundRect(c, 1.52, -0.39, 0.16, 0.05, 0.025);
      c.fill();
      drawSignText(c, 'PORSCHTI', 0.1, -0.4, 0.11, 0.7, '#f3d9dd');
    },
  }),
  rapperari: car({
    form: 'rund',
    col: ['#ff5a52', '#c81220'],
    wing: ['#23262d', '#ffd23f'],
    burn: true,
    decor(c) {
      c.fillStyle = 'rgba(40,0,6,.55)';
      poly(c, [
        [-0.58, -0.72],
        [-0.86, -0.78],
        [-0.8, -0.52],
        [-0.58, -0.5],
      ]);
      c.fill();
      rearLight(c, -1.48, -0.74, 0.16, 0.12);
      headLight(c, 1.26, -0.66, 0.13, 0.06);
      c.fillStyle = '#b07d00';
      circle(c, -0.01, -0.56, 0.2);
      c.fillStyle = '#ffd54a';
      circle(c, -0.01, -0.56, 0.17);
      drawSignText(c, 'R', -0.01, -0.56, 0.17, 0.2, '#8a5a00');
    },
  }),
  lambo: car({
    form: 'keil',
    col: ['#e4ff4a', '#8fd400'],
    wing: ['#15171c', '#b14dff'],
    under: '#b14dff',
    burn: true,
    decor(c) {
      c.fillStyle = 'rgba(16,24,0,.75)';
      poly(c, [
        [-0.55, -0.66],
        [-0.98, -0.78],
        [-0.72, -0.44],
      ]);
      c.fill();
      c.fillRect(-1.5, -0.3, 3.2, 0.12);
      rearLight(c, -1.5, -0.7, 0.22, 0.06);
      c.fillStyle = '#fff6cf';
      poly(c, [
        [1.08, -0.6],
        [1.42, -0.45],
        [1.12, -0.5],
      ]);
      c.fill();
      drawSignText(c, 'GRÜEZI', 0, -0.52, 0.14, 0.8, '#24330a');
    },
  }),
  taxi: car({
    form: 'kante',
    col: ['#ffd640', '#f0ac00'],
    grip: '#23262d',
    over(c) {
      c.fillStyle = '#23262d';
      roundRect(c, -1.36, -1.26, 0.62, 0.3, 0.07);
      c.fill();
      c.fillStyle = '#fffbe3';
      roundRect(c, -1.32, -1.22, 0.54, 0.22, 0.05);
      c.fill();
      drawSignText(c, 'TAXI', -1.05, -1.11, 0.12, 0.42, '#23262d');
    },
    decor(c) {
      checks(c, -1.5, 1.5, -0.7, 0.2, '#23262d', '#ffffff');
      rearLight(c, -1.46, -0.86, 0.12, 0.12);
      headLight(c, 1.34, -0.62, 0.09, 0.09);
      drawSignText(c, 'BR 222', 0, -0.38, 0.11, 0.7, '#23262d');
    },
  }),
  poschti: car({
    form: 'kante',
    col: ['#ffde33', '#f5b800'],
    grip: '#d6202e',
    r: 0.25,
    decor(c) {
      c.fillStyle = '#d6202e';
      c.fillRect(-1.5, -0.76, 3.1, 0.09);
      rearLight(c, -1.46, -0.6, 0.1, 0.16);
      headLight(c, 1.34, -0.58, 0.1, 0.1);
      drawSignText(c, 'POSCHTI', 0, -0.52, 0.15, 0.82, '#23262d');
    },
  }),
  blaulicht: car({
    form: 'kante',
    col: ['#ffffff', '#dfe5ec'],
    grip: '#1c4fc4',
    over(c, t) {
      const on = Math.sin(t * 11) > 0;
      glow(c, on ? -1.21 : -0.93, -1.08, 0.6, '#2f7bff', 0.8);
      for (const [x, lit] of [
        [-1.35, on],
        [-1.06, !on],
      ]) {
        c.fillStyle = lit ? '#8fc0ff' : '#1c4fc4';
        roundRect(c, x, -1.18, 0.27, 0.2, 0.07);
        c.fill();
      }
    },
    decor(c) {
      checks(c, -1.5, 1.5, -0.74, 0.18, '#1c4fc4', '#ff7a1a');
      rearLight(c, -1.46, -0.5, 0.1, 0.12);
      headLight(c, 1.34, -0.46, 0.09, 0.09);
      drawSignText(c, 'POLIZEI', 0, -0.42, 0.13, 0.8, '#1c3f94');
    },
  }),

  turbo: {
    far(c, t) {
      c.save();
      c.scale(1, 0.3);
      glow(c, 0, 0, 1.6, '#ff3b30', 0.7);
      c.restore();
      flames(c, -0.92, -0.33, t);
      drawCart(c, 0, false, 0, '#e0202e');
    },
    near(c, turn, stick, t, item) {
      drawCart(c, 0, true, turn, '#e0202e');
      c.fillStyle = '#23262d';
      poly(c, [
        [-0.92, -1.26],
        [0.98, -1.26],
        [0.8, -0.56],
        [-0.72, -0.56],
      ]);
      c.fill();
      c.fillStyle = '#e0202e';
      for (const x of [0.52, 0.72]) {
        poly(c, [
          [x, -1.26],
          [x + 0.11, -1.26],
          [x - 0.05, -0.56],
          [x - 0.16, -0.56],
        ]);
        c.fill();
      }
      basketPlate(c, item.c, stick);
      // Auspuff
      c.fillStyle = '#c9d0da';
      roundRect(c, -0.94, -0.4, 0.7, 0.13, 0.05);
      c.fill();
      for (const x of [-0.5, 0.6]) wheel(c, x, 0.22, turn, '#e0202e');
      c.fillStyle = '#23262d';
      roundRect(c, -1.7, -1.78, 0.6, 0.1, 0.04);
      c.fill();
      c.fillStyle = '#e0202e';
      roundRect(c, -1.7, -1.86, 0.3, 0.24, 0.05);
      c.fill();
    },
  },

  rost: {
    far(c, t) {
      puffs(c, -0.9, -0.3, t, '#8b8079');
      drawCart(c, 0, false, 0, '#a8703f');
    },
    near(c, turn, stick, t, item) {
      drawCart(c, 0, true, turn, '#a8703f');
      // alles ist verrostet
      c.strokeStyle = 'rgba(158,84,36,.85)';
      c.lineWidth = 0.09;
      c.lineCap = 'round';
      poly(c, [
        [-0.95, -1.35],
        [1.0, -1.35],
        [0.78, -0.5],
        [-0.7, -0.5],
      ]);
      c.fillStyle = 'rgba(176,102,48,.42)';
      c.fill();
      c.stroke();
      c.save();
      c.translate(0.01, -0.93);
      c.rotate(0.09);
      c.translate(-0.01, 0.93);
      basketPlate(c, item.c, stick, 'MFK 1998');
      c.restore();
      c.fillStyle = 'rgba(122,56,18,.8)';
      for (const [x, y, r] of [
        [0.62, -0.72, 0.09],
        [-0.55, -0.66, 0.07],
        [0.5, -1.2, 0.06],
      ]) {
        ellipse(c, x, y, r, r * 0.6, 0.5);
        c.fill();
      }
      c.save();
      c.translate(0.82, -1.28);
      c.rotate(0.6);
      c.fillStyle = '#f1c7a3';
      roundRect(c, -0.22, -0.08, 0.44, 0.16, 0.08);
      c.fill();
      c.fillStyle = '#fbe3cf';
      c.fillRect(-0.07, -0.07, 0.14, 0.14);
      c.restore();
      c.save();
      c.translate(-0.8, -1.3);
      c.rotate(-0.5);
      c.fillStyle = '#c7ccd4';
      c.fillRect(-0.24, -0.07, 0.48, 0.14);
      c.restore();
    },
  },

  wanne: {
    far(c) {
      shadow(c, 1.2);
      handle(c, -1, -1, '#d4a017');
      c.strokeStyle = '#d4a017';
      c.lineWidth = 0.09;
      c.beginPath();
      c.moveTo(1.02, -1.1);
      c.lineTo(1.02, -1.62);
      c.quadraticCurveTo(1.02, -1.86, 0.78, -1.84);
      c.stroke();
      foam(c, [
        [-0.75, -1.2, 0.2],
        [-0.45, -1.28, 0.2],
        [0.45, -1.28, 0.2],
        [0.72, -1.2, 0.18],
      ]);
    },
    near(c, turn, stick, t) {
      foam(c, [
        [-0.9, -1.14, 0.15],
        [-0.68, -1.18, 0.17],
        [-0.42, -1.12, 0.14],
        [-0.16, -1.12, 0.12],
        [0.14, -1.13, 0.13],
        [0.4, -1.14, 0.15],
      ]);
      duck(c, 0.72, -1.26, 0.19);
      c.fillStyle = '#d4a017';
      for (const x of [-0.62, 0.68]) {
        ellipse(c, x, -0.32, 0.17, 0.13);
        c.fill();
      }
      for (const x of [-0.62, 0.68]) wheel(c, x, 0.13, turn);
      roundPoly(
        c,
        [
          [-1.18, -1.04],
          [1.2, -1.04],
          [1.04, -0.42],
          [0.7, -0.3],
          [-0.64, -0.3],
          [-0.98, -0.42],
        ],
        0.24,
      );
      c.fillStyle = linearGradient(c, 0, -1.04, 0, -0.3, [
        [0, '#ffffff'],
        [1, '#bccddb'],
      ]);
      c.fill();
      c.fillStyle = '#ffffff';
      c.strokeStyle = 'rgba(120,150,175,.55)';
      c.lineWidth = 0.025;
      roundRect(c, -1.26, -1.12, 2.54, 0.15, 0.075);
      c.fill();
      c.stroke();
      if (stick) drawChleber(c, stick, 0, -0.65, 0.25);
      else drawSignText(c, 'BLUBB', 0, -0.65, 0.17, 0.9, '#2f9fe0');
      c.strokeStyle = 'rgba(255,255,255,.95)';
      c.fillStyle = 'rgba(190,230,250,.5)';
      for (let k = 0; k < 4; k++) {
        const u = (t * 0.35 + k * 0.27) % 1;
        c.globalAlpha = 1 - u;
        c.beginPath();
        c.arc(-1.05 + k * 0.72 + Math.sin(t * 2 + k) * 0.06, -1.35 - u * 0.75, 0.06 + 0.03 * (k % 2), 0, 7);
        c.fill();
        c.stroke();
      }
      c.globalAlpha = 1;
    },
  },

  formel: {
    far(c) {
      shadow(c, 1.5);
      c.fillStyle = '#23262d';
      poly(c, [
        [-1.2, -0.6],
        [-1.05, -0.6],
        [-1.2, -1.2],
        [-1.34, -1.2],
      ]);
      c.fill();
    },
    near(c, turn, stick) {
      // Glacekugeln als Motor
      for (const [x, col] of [
        [-0.98, '#8fe8cd'],
        [-0.72, '#fff3d6'],
      ]) {
        c.fillStyle = col;
        circle(c, x, -0.92, 0.22);
        for (let k = 0; k < 5; k++) {
          c.fillStyle = SPRINKLES[k % 4];
          c.fillRect(x - 0.13 + (k % 3) * 0.1, -1.05 + (k % 2) * 0.12 + k * 0.01, 0.07, 0.03);
        }
      }
      c.fillStyle = '#d6123a';
      circle(c, -0.86, -1.16, 0.08);
      // Nase aus Waffel, Rumpf
      c.fillStyle = '#e2a553';
      poly(c, [
        [0.55, -0.84],
        [1.72, -0.34],
        [0.55, -0.26],
      ]);
      c.fill();
      c.save();
      c.clip();
      c.strokeStyle = '#b87a2c';
      c.lineWidth = 0.025;
      c.beginPath();
      for (let k = 0; k < 9; k++) {
        c.moveTo(0.4 + k * 0.16, -0.2);
        c.lineTo(0.8 + k * 0.16, -0.9);
        c.moveTo(0.4 + k * 0.16, -0.9);
        c.lineTo(0.8 + k * 0.16, -0.2);
      }
      c.stroke();
      c.restore();
      roundPoly(
        c,
        [
          [-1.3, -0.24],
          [-1.34, -0.72],
          [-0.6, -0.98],
          [0.6, -0.92],
          [0.72, -0.24],
        ],
        0.1,
      );
      c.fillStyle = linearGradient(c, 0, -0.98, 0, -0.24, [
        [0, '#ffc2d8'],
        [1, '#e2568b'],
      ]);
      c.fill();
      if (stick) drawChleber(c, stick, 0.02, -0.6, 0.24);
      else drawSignText(c, 'FORMEL EIS', 0.05, -0.58, 0.13, 0.95, '#ffffff');
      c.fillStyle = '#ff7fb0';
      roundRect(c, -1.72, -1.32, 0.74, 0.14, 0.05);
      c.fill();
      c.fillStyle = '#7fe3c4';
      roundRect(c, -1.72, -1.42, 0.34, 0.3, 0.05);
      c.fill();
      c.fillStyle = '#7fe3c4';
      roundRect(c, 1.3, -0.24, 0.5, 0.08, 0.03);
      c.fill();
      wheel(c, -0.95, 0.31, turn, '#7fe3c4');
      wheel(c, 1.08, 0.27, turn, '#7fe3c4');
    },
  },

  traktor: {
    far(c, t) {
      shadow(c);
      puffs(c, 1, -1.72, t, '#5d6573');
      c.fillStyle = '#3a3f4a';
      c.fillRect(0.94, -1.68, 0.11, 0.8);
      handle(c, -1, -0.95, '#ffd23f');
    },
    near(c, turn, stick) {
      c.fillStyle = linearGradient(c, 0, -1, 0, -0.3, [
        [0, '#4fc267'],
        [1, '#1d6b2c'],
      ]);
      roundRect(c, 0.35, -0.96, 1.15, 0.58, 0.1);
      c.fill();
      roundRect(c, -1.15, -1.02, 1.6, 0.62, 0.08);
      c.fill();
      c.strokeStyle = 'rgba(10,40,16,.55)';
      c.lineWidth = 0.04;
      c.beginPath();
      for (let k = 0; k < 4; k++) {
        c.moveTo(1.14 + k * 0.08, -0.84);
        c.lineTo(1.14 + k * 0.08, -0.54);
      }
      c.stroke();
      headLight(c, 1.46, -0.76, 0.06, 0.09);
      if (stick) drawChleber(c, stick, 0.36, -0.7, 0.22);
      else drawSignText(c, 'MUUH', 0.5, -0.7, 0.15, 0.5, '#ffffff');
      wheel(c, -0.62, 0.5, turn, '#ffd23f', 6);
      wheel(c, 1.02, 0.26, turn, '#ffd23f', 6);
      c.strokeStyle = '#43b35a';
      c.lineWidth = 0.1;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(-0.62, -0.5, 0.58, Math.PI * 1.05, Math.PI * 1.8);
      c.stroke();
    },
  },

  ufo: {
    far(c, t) {
      const y = -0.62 + Math.sin(t * 3) * 0.04;
      c.save();
      c.scale(1, 0.3);
      glow(c, 0, 0, 1.3, '#5affa8', 0.9);
      c.restore();
      c.fillStyle = linearGradient(c, 0, y, 0, 0, [
        [0, 'rgba(90,255,168,.6)'],
        [1, 'rgba(90,255,168,.08)'],
      ]);
      poly(c, [
        [-0.42, y],
        [0.42, y],
        [0.95, 0.02],
        [-0.95, 0.02],
      ]);
      c.fill();
      handle(c, -1.1, y - 0.2, '#5affc3');
      c.fillStyle = '#39415a';
      ellipse(c, 0, y - 0.28, 0.86, 0.16);
      c.fill();
    },
    near(c, turn, stick, t) {
      const y = -0.62 + Math.sin(t * 3) * 0.04;
      c.fillStyle = '#4a5266';
      ellipse(c, 0, y + 0.06, 0.62, 0.2);
      c.fill();
      // Teller: oben offen, damit die Figur herausschaut
      c.fillStyle = linearGradient(c, -1.45, 0, 1.45, 0, [
        [0, '#8f9ab5'],
        [0.35, '#f6f9ff'],
        [0.7, '#b9c3da'],
        [1, '#7b86a3'],
      ]);
      c.beginPath();
      c.moveTo(-1.45, y - 0.08);
      c.quadraticCurveTo(-0.95, y - 0.3, -0.86, y - 0.3);
      c.quadraticCurveTo(0, y - 0.08, 0.86, y - 0.3);
      c.quadraticCurveTo(0.95, y - 0.3, 1.45, y - 0.08);
      c.quadraticCurveTo(0.9, y + 0.2, 0, y + 0.2);
      c.quadraticCurveTo(-0.9, y + 0.2, -1.45, y - 0.08);
      c.fill();
      for (let k = 0; k < 7; k++) {
        const u = (k - 3) / 3;
        const col = LAMPS[(k + Math.floor(t * 7)) % 4];
        const x = u * 1.12;
        const ly = y + 0.07 - u * u * 0.13;
        glow(c, x, ly, 0.17, col, 0.8);
        c.fillStyle = col;
        circle(c, x, ly, 0.06);
      }
      if (stick) drawChleber(c, stick, 0, y - 0.03, 0.17);
      // Glaskuppel
      c.fillStyle = 'rgba(150,235,255,.16)';
      c.strokeStyle = 'rgba(170,225,240,.9)';
      c.lineWidth = 0.04;
      c.beginPath();
      c.ellipse(0, y - 0.28, 0.86, 1.48, 0, Math.PI, 0);
      c.quadraticCurveTo(0, y - 0.06, -0.86, y - 0.28);
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.85)';
      c.lineWidth = 0.06;
      c.beginPath();
      c.ellipse(0, y - 0.28, 0.72, 1.3, 0, 3.6, 4.2);
      c.stroke();
    },
  },
};

// Figuren mit dem Gesicht weit unten sitzen höher, sonst verdeckt der Korbrand den Mund
export const SEAT = { mand: 0.2, baum: 0.18, zitr: 0.24, chri: 0.26, brok: 0.42, gipf: 0.1, fond: 0.4, eili: 0.18 };

// turn: Drehung der Räder, t: Zeit für alles, was blinkt oder raucht, mirror: die Zeichenfläche ist gespiegelt
export function drawSideCart(c, item, front, { turn = 0, t = 0, stick = profile.stick, mirror = false } = {}) {
  const side = SIDES[item.m];
  mirrored = mirror;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (side) front ? side.near(c, turn, stick, t, item) : side.far(c, t);
  else {
    drawCart(c, 0, front, turn, item.c[2]);
    if (front) basketPlate(c, item.c, stick);
  }
  c.restore();
  mirrored = false;
}

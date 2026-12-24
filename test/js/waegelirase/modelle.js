// Wägelirase: die besonderen Wägeli von hinten (Autos, Badewanne, UFO …)
// far malt alles hinter der Figur, near alles davor. grab: wie weit aussen die Hände greifen
import { mod } from '../kern/helfer.js';
import {
  circle,
  ellipse,
  glow,
  linearGradient,
  poly,
  radialGradient,
  roundPoly,
  roundRect,
  drawSignText,
} from '../zeichnen/formen.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { duck, SPRINKLES } from '../zeichnen/wagenseite.js';
import { shade } from '../kern/farben.js';
import { quad } from './kamera.js';

const TAU = Math.PI * 2;
const both = fn => [-1, 1].forEach(fn);

// Fläche quer zur Fahrt: Danach zählt 1 = 1 Meter, y nach oben ist negativ
function upright(c, cart, z, paint) {
  const q = cart.p(0, 0, z);
  c.save();
  c.translate(q[0], q[1]);
  c.scale(q[2], q[2]);
  paint();
  c.restore();
}

const patch = (c, cart, pts, fill) =>
  quad(
    c,
    pts.map(q => cart.p(...q)),
    fill,
  );

// Kreis, der flach in der Höhe y liegt
function disc(c, cart, y, r, fill, z = 0) {
  const q = cart.p(0, y, z);
  const near = cart.p(0, y, z - r);
  const far = cart.p(0, y, z + r);
  c.fillStyle = fill;
  ellipse(c, q[0], (near[1] + far[1]) / 2, r * q[2], Math.abs(near[1] - far[1]) / 2);
  c.fill();
}

// Licht auf dem Boden unter dem Wägeli
function underglow(c, cart, col, r) {
  const q = cart.ground;
  if (!q) return;
  c.save();
  c.translate(q[0], q[1]);
  c.scale(q[2], q[2] * 0.42);
  glow(c, 0, 0, r, col, 0.62 + 0.18 * Math.sin(cart.t * 5));
  c.restore();
}

// Reifen von hinten
function tyre(c, x, r, w) {
  c.fillStyle = '#1d2026';
  roundRect(c, x - w / 2, -2 * r, w, 2 * r, Math.min(w, r) * 0.32);
  c.fill();
  c.strokeStyle = '#3c424d';
  c.lineWidth = w * 0.09;
  c.beginPath();
  for (const k of [-0.2, 0.2]) {
    c.moveTo(x + k * w, -1.9 * r);
    c.lineTo(x + k * w, -0.1 * r);
  }
  c.stroke();
}

function lamp(c, x, y, rx, ry, col = '#ff2d3d') {
  glow(c, x, y, Math.max(rx, ry) * 2.4, col, 0.55);
  c.fillStyle = col;
  ellipse(c, x, y, rx, ry);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)';
  ellipse(c, x - rx * 0.25, y - ry * 0.3, rx * 0.4, ry * 0.3);
  c.fill();
}

// Nummernschild, oder der Chläber, wenn einer aufgeklebt ist
function plate(c, { stick }, y, txt, { w = 0.36, h = 0.13, bg = '#f7f8fa', ink = '#14213d' } = {}) {
  if (stick) {
    drawChleber(c, stick, 0, y, 0.125);
    return;
  }
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, -w / 2 - 0.012, y - h / 2 - 0.012, w + 0.024, h + 0.024, 0.03);
  c.fill();
  c.fillStyle = bg;
  roundRect(c, -w / 2, y - h / 2, w, h, 0.022);
  c.fill();
  drawSignText(c, txt, 0, y, h * 0.56, w * 0.86, ink);
}

function pipe(c, x, y, r) {
  c.fillStyle = '#c9d0da';
  circle(c, x, y, r);
  c.fillStyle = '#17191e';
  circle(c, x, y, r * 0.7);
}

// Flämmchen aus dem Auspuff
function backfire(c, t, x, y, k = 1) {
  const f = Math.max(0, Math.sin(t * 7 + x * 9)) * k;
  if (f < 0.15) return;
  for (const [col, m] of [
    ['rgba(255,110,20,.85)', 1],
    ['rgba(255,226,90,.95)', 0.55],
  ]) {
    c.fillStyle = col;
    ellipse(c, x, y + 0.03 * m, 0.045 * m * (1 + f * 0.4), (0.05 + 0.08 * f) * m);
    c.fill();
  }
}

// Rauchwölkchen, die nach hinten ziehen
function smoke(c, cart, [x, y, z], col, n = 4) {
  for (let k = 0; k < n; k++) {
    const u = mod(cart.t * 0.9 + k / n, 1);
    const q = cart.p(x + Math.sin(k * 4 + u * 3) * 0.06, y + u * 0.45, z - u * 0.35);
    c.fillStyle = col;
    c.globalAlpha = 0.5 * (1 - u);
    circle(c, q[0], q[1], q[2] * (0.04 + 0.09 * u));
    c.globalAlpha = 1;
  }
}

// ---------- Autos ----------

// Umriss des Hecks je Bauart: halbe Breite und Höhe, von unten nach oben
const TAILS = {
  rund: [
    [0.47, 0.2],
    [0.57, 0.4],
    [0.57, 0.66],
    [0.42, 0.86],
  ],
  kante: [
    [0.5, 0.2],
    [0.54, 0.36],
    [0.54, 0.84],
    [0.5, 0.9],
  ],
  elfer: [
    [0.5, 0.19],
    [0.63, 0.36],
    [0.62, 0.62],
    [0.46, 0.85],
  ],
  keil: [
    [0.44, 0.2],
    [0.6, 0.42],
    [0.6, 0.66],
    [0.46, 0.82],
  ],
};
const CORNER = { rund: 0.12, elfer: 0.14, kante: 0.05, keil: 0.025 };

// Motorhaube: von der Scheibe bis zur Nase; die Kante ist kantiger und kürzer
const HOODS = {
  rund: [0.5, 0.8, 0.42, 0.66, 1.12],
  elfer: [0.53, 0.8, 0.45, 0.64, 1.14],
  kante: [0.5, 0.88, 0.48, 0.82, 1],
  keil: [0.52, 0.78, 0.38, 0.54, 1.2],
};

function car({
  form,
  col,
  tail,
  hood,
  over,
  roof,
  glass = 'rgba(190,228,245,.5)',
  under,
  wheel = 0.17,
  screen = 0.27,
  ...rest
}) {
  const [w, h, wn, hn, zn] = HOODS[form];
  const [light, dark] = col;
  return {
    grab: 0.43,
    mount: [0.4, h, -0.42],
    ...rest,
    far(c, cart) {
      if (under) underglow(c, cart, under, 1);
      upright(c, cart, zn - 0.36, () => both(s => tyre(c, s * (w - 0.02), wheel * 0.92, 0.17)));
      // Seiten
      both(s =>
        patch(
          c,
          cart,
          [
            [s * w, h, -0.5],
            [s * w, h, 0.2],
            [s * wn, hn, zn],
            [s * wn, 0.2, zn],
            [s * w, 0.2, -0.5],
          ],
          shade(dark, 0.82),
        ),
      );
      // Haube
      const top = [
        [-w, h, 0.1],
        [-w * 0.97, h - (h - hn) * 0.25, 0.45],
        [-wn, hn, zn - 0.08],
        [-wn * 0.7, hn - 0.02, zn],
        [wn * 0.7, hn - 0.02, zn],
        [wn, hn, zn - 0.08],
        [w * 0.97, h - (h - hn) * 0.25, 0.45],
        [w, h, 0.1],
      ].map(q => cart.p(...q));
      roundPoly(c, top, cart.s0 * CORNER[form]);
      c.fillStyle = linearGradient(c, 0, top[3][1], 0, top[0][1], [
        [0, light],
        [1, dark],
      ]);
      c.fill();
      hood?.(c, cart);
      both(s => {
        const q = cart.p(s * wn * 0.78, hn, zn - 0.1);
        c.fillStyle = '#fff6cf';
        ellipse(c, q[0], q[1], q[2] * 0.075, q[2] * 0.035);
        c.fill();
      });
      // Scheibe und Innenraum
      patch(
        c,
        cart,
        [
          [-w * 0.9, h, 0.16],
          [-w * 0.72, h + screen, 0.04],
          [w * 0.72, h + screen, 0.04],
          [w * 0.9, h, 0.16],
        ],
        glass,
      );
      c.strokeStyle = 'rgba(30,36,48,.75)';
      c.lineWidth = cart.lw(0.02);
      c.stroke();
      patch(
        c,
        cart,
        [
          [-w * 0.86, h, 0.14],
          [w * 0.86, h, 0.14],
          [w * 0.86, h, -0.42],
          [-w * 0.86, h, -0.42],
        ],
        '#2a2e38',
      );
      over?.(c, cart);
    },
    near(c, cart) {
      roof?.(c, cart);
      // Heckdeckel, dann das Heck mit Reifen, Lichtern und Schild
      patch(
        c,
        cart,
        [
          [-w * 0.94, h, -0.32],
          [w * 0.94, h, -0.32],
          [w * 0.9, h - 0.02, -0.5],
          [-w * 0.9, h - 0.02, -0.5],
        ],
        light,
      );
      upright(c, cart, -0.5, () => {
        both(s => tyre(c, s * 0.46, wheel, 0.2));
        const pts = TAILS[form];
        roundPoly(c, [...pts.map(([x, y]) => [-x, -y]), ...pts.map(([x, y]) => [x, -y]).reverse()], CORNER[form]);
        c.fillStyle = linearGradient(c, 0, -0.9, 0, -0.2, [
          [0, light],
          [0.35, dark],
          [1, shade(dark, 0.7)],
        ]);
        c.fill();
        tail(c, cart);
      });
    },
  };
}

// Streifen längs über die Haube
function stripes(c, cart, form, xs, width, fill) {
  const [, h, , hn, zn] = HOODS[form];
  for (const x of xs) {
    patch(
      c,
      cart,
      [
        [x - width, h + 0.004, 0.12],
        [x - width * 0.85, hn, zn - 0.02],
        [x + width * 0.85, hn, zn - 0.02],
        [x + width, h + 0.004, 0.12],
      ],
      fill,
    );
  }
}

// Karos: n Felder in zwei Reihen
function checks(c, x, y, w, h, n, dark, light) {
  c.fillStyle = light;
  c.fillRect(x, y, w, h);
  c.fillStyle = dark;
  for (let i = 0; i < n; i++) c.fillRect(x + (i * w) / n, y + (i % 2 ? h / 2 : 0), w / n, h / 2);
}

const blink = (t, s) => Math.sin(t * 11) * s > 0;

// Fläche mit Ausschnitt, zum Beispiel ein Dach mit Fenster
function framed(c, cart, outer, inner, fill) {
  c.beginPath();
  for (const pts of [outer, inner]) {
    pts.forEach((q, i) => {
      const [x, y] = cart.p(...q);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.closePath();
  }
  c.fillStyle = fill;
  c.fill('evenodd');
}

// weinroter Turbo mit rundem Dach: Die Figur schaut oben aus dem Schiebedach
const porschti = car({
  form: 'elfer',
  col: ['#a62c40', '#6a1626'],
  wing: ['#8d2235', '#1b1d23'],
  tray: '#4d0e1a',
  screen: 0.18,
  mount: [0.36, 0.82, -0.4],
  hood(c, cart) {
    // gewölbte Kotflügel
    both(s =>
      patch(
        c,
        cart,
        [
          [s * 0.32, 0.815, 0.18],
          [s * 0.31, 0.68, 1.02],
          [s * 0.4, 0.68, 1.02],
          [s * 0.47, 0.815, 0.18],
        ],
        'rgba(255,170,180,.22)',
      ),
    );
  },
  over(c, cart) {
    // vorderer Rand des Schiebedachs
    patch(
      c,
      cart,
      [
        [-0.39, 0.98, 0.05],
        [0.39, 0.98, 0.05],
        [0.38, 1.01, -0.03],
        [-0.38, 1.01, -0.03],
      ],
      '#8d2235',
    );
  },
  roof(c, cart) {
    const inner = [
      [-0.32, 0.98, -0.2],
      [0.32, 0.98, -0.2],
      [0.42, 0.83, -0.44],
      [-0.42, 0.83, -0.44],
    ];
    const top = cart.p(0, 1.01, -0.14)[1];
    const low = cart.p(0, 0.82, -0.46)[1];
    // Heckscheibe, dahinter sieht man die Figur
    patch(c, cart, inner, 'rgba(46,58,76,.42)');
    patch(
      c,
      cart,
      [
        [-0.24, 0.98, -0.2],
        [-0.12, 0.98, -0.2],
        [-0.25, 0.83, -0.44],
        [-0.39, 0.83, -0.44],
      ],
      'rgba(255,255,255,.2)',
    );
    framed(
      c,
      cart,
      [
        [-0.4, 0.98, -0.02],
        [-0.36, 1.01, -0.14],
        [0.36, 1.01, -0.14],
        [0.4, 0.98, -0.02],
        [0.52, 0.8, -0.47],
        [-0.52, 0.8, -0.47],
      ],
      inner,
      linearGradient(c, 0, top, 0, low, [
        [0, '#c04458'],
        [0.5, '#8d2235'],
        [1, '#6a1626'],
      ]),
    );
  },
  tail(c, cart) {
    // durchgehendes rotes Leuchtband mit dem Schriftzug
    c.save();
    c.translate(0, -0.66);
    c.scale(1, 0.24);
    glow(c, 0, 0, 0.62, '#ff2d3d', 0.55);
    c.restore();
    c.fillStyle = '#3a0610';
    roundRect(c, -0.57, -0.725, 1.14, 0.135, 0.06);
    c.fill();
    c.fillStyle = '#c3102a';
    roundRect(c, -0.55, -0.71, 1.1, 0.105, 0.05);
    c.fill();
    both(s => {
      c.fillStyle = '#ff3b4b';
      roundRect(c, s * 0.43 - 0.11, -0.705, 0.22, 0.095, 0.045);
      c.fill();
      c.fillStyle = '#ffb35c';
      roundRect(c, s * 0.49 - 0.045, -0.7, 0.09, 0.04, 0.02);
      c.fill();
    });
    drawSignText(c, 'PORSCHTI', 0, -0.656, 0.068, 0.56, '#ffe3e6');
    c.strokeStyle = 'rgba(255,190,200,.45)';
    c.lineWidth = 0.014;
    c.beginPath();
    c.moveTo(-0.5, -0.755);
    c.lineTo(0.5, -0.755);
    c.stroke();
    plate(c, cart, -0.49, 'BR 911');
    c.fillStyle = '#1b1d23';
    roundRect(c, -0.5, -0.33, 1, 0.12, 0.05);
    c.fill();
    both(s => {
      c.fillStyle = '#c9d0da';
      ellipse(c, s * 0.31, -0.255, 0.085, 0.05);
      c.fill();
      c.fillStyle = '#17191e';
      ellipse(c, s * 0.31, -0.255, 0.062, 0.033);
      c.fill();
    });
  },
});

const rapperari = car({
  form: 'rund',
  col: ['#ff4b45', '#c10f1c'],
  wing: ['#23262d', '#ffd23f'],
  hood(c, cart) {
    both(s =>
      patch(
        c,
        cart,
        [
          [s * 0.12, 0.79, 0.3],
          [s * 0.16, 0.73, 0.62],
          [s * 0.26, 0.73, 0.58],
          [s * 0.28, 0.79, 0.3],
        ],
        '#5e0710',
      ),
    );
  },
  tail(c, cart) {
    c.fillStyle = '#1d1013';
    roundRect(c, -0.52, -0.78, 1.04, 0.2, 0.08);
    c.fill();
    both(s => {
      lamp(c, s * 0.4, -0.68, 0.068, 0.068);
      lamp(c, s * 0.24, -0.68, 0.055, 0.055, '#ff7a2e');
    });
    // Rappen statt Pferd
    c.fillStyle = '#b07d00';
    circle(c, 0, -0.68, 0.085);
    c.fillStyle = '#ffd54a';
    circle(c, 0, -0.68, 0.07);
    drawSignText(c, 'R', 0, -0.68, 0.07, 0.1, '#8a5a00');
    plate(c, cart, -0.5, 'RAPPERARI', { w: 0.46, bg: '#ffd23f' });
    c.fillStyle = '#1d1013';
    roundRect(c, -0.44, -0.41, 0.88, 0.16, 0.03);
    c.fill();
    for (const x of [-0.3, -0.18, 0.18, 0.3]) {
      pipe(c, x, -0.34, 0.05);
      backfire(c, cart.t, x, -0.33);
    }
  },
});

const lambo = car({
  form: 'keil',
  col: ['#e4ff4a', '#8fd400'],
  wing: ['#15171c', '#b14dff'],
  under: '#b14dff',
  hood(c, cart) {
    both(s =>
      patch(
        c,
        cart,
        [
          [s * 0.08, 0.76, 0.2],
          [s * 0.05, 0.56, 0.86],
          [s * 0.2, 0.56, 0.84],
          [s * 0.4, 0.75, 0.24],
        ],
        'rgba(20,30,0,.28)',
      ),
    );
  },
  tail(c, cart) {
    c.fillStyle = '#15171c';
    poly(c, [
      [-0.56, -0.74],
      [0.56, -0.74],
      [0.44, -0.57],
      [-0.44, -0.57],
    ]);
    c.fill();
    // Lichter wie ein Y
    glow(c, -0.38, -0.66, 0.16, '#ff2d3d', 0.5);
    glow(c, 0.38, -0.66, 0.16, '#ff2d3d', 0.5);
    c.strokeStyle = '#ff4a57';
    c.lineWidth = 0.028;
    c.lineCap = 'round';
    c.beginPath();
    both(s => {
      c.moveTo(s * 0.24, -0.66);
      c.lineTo(s * 0.36, -0.66);
      c.lineTo(s * 0.46, -0.71);
      c.moveTo(s * 0.36, -0.66);
      c.lineTo(s * 0.42, -0.6);
    });
    c.stroke();
    drawSignText(c, 'BR', 0, -0.655, 0.07, 0.2, '#e4ff4a');
    plate(c, cart, -0.49, 'GRÜEZI', { bg: '#15171c', ink: '#e4ff4a' });
    c.fillStyle = '#15171c';
    poly(c, [
      [-0.46, -0.4],
      [0.46, -0.4],
      [0.38, -0.18],
      [-0.38, -0.18],
    ]);
    c.fill();
    both(s => {
      pipe(c, s * 0.1, -0.33, 0.055);
      backfire(c, cart.t, s * 0.1, -0.32, 1.3);
    });
  },
});

const taxi = car({
  form: 'kante',
  col: ['#ffd640', '#f0ac00'],
  hood: (c, cart) => stripes(c, cart, 'kante', [0], 0.05, '#23262d'),
  tail(c, cart) {
    checks(c, -0.53, -0.67, 1.06, 0.1, 12, '#23262d', '#ffffff');
    both(s => lamp(c, s * 0.43, -0.78, 0.06, 0.055));
    // leuchtendes Dachschild
    glow(c, 0, -0.785, 0.3, '#fff3b0', 0.8);
    c.fillStyle = '#23262d';
    roundRect(c, -0.22, -0.87, 0.44, 0.17, 0.05);
    c.fill();
    c.fillStyle = '#fffbe3';
    roundRect(c, -0.2, -0.85, 0.4, 0.13, 0.035);
    c.fill();
    drawSignText(c, 'TAXI', 0, -0.785, 0.085, 0.32, '#23262d');
    plate(c, cart, -0.49, 'BR 222');
    c.fillStyle = '#3a3f4a';
    roundRect(c, -0.53, -0.31, 1.06, 0.09, 0.03);
    c.fill();
    pipe(c, 0.34, -0.2, 0.035);
  },
});

const poschti = car({
  form: 'kante',
  col: ['#ffde33', '#f5b800'],
  wheel: 0.19,
  hood: (c, cart) => stripes(c, cart, 'kante', [-0.44, 0.44], 0.03, '#d6202e'),
  tail(c, cart) {
    // Heckscheibe und roter Streifen wie bei einem Bus
    c.fillStyle = '#2f4a5e';
    roundRect(c, -0.42, -0.88, 0.84, 0.12, 0.035);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)';
    poly(c, [
      [-0.3, -0.88],
      [-0.16, -0.88],
      [-0.22, -0.76],
      [-0.36, -0.76],
    ]);
    c.fill();
    c.fillStyle = '#d6202e';
    c.fillRect(-0.54, -0.725, 1.08, 0.045);
    both(s => {
      lamp(c, s * 0.45, -0.61, 0.04, 0.055);
      lamp(c, s * 0.46, -0.49, 0.035, 0.035, '#ffb02e');
    });
    drawSignText(c, 'POSCHTI', 0, -0.62, 0.075, 0.56, '#23262d');
    plate(c, cart, -0.495, 'BR 1291');
    c.fillStyle = '#3a3f4a';
    roundRect(c, -0.53, -0.28, 1.06, 0.08, 0.03);
    c.fill();
  },
});

const blaulicht = car({
  form: 'kante',
  col: ['#ffffff', '#d5dce5'],
  hood: (c, cart) => stripes(c, cart, 'kante', [-0.3, 0.3], 0.05, '#ff7a1a'),
  // Lichtbalken quer hinter der Figur, die Enden schauen links und rechts hervor
  over(c, cart) {
    upright(c, cart, 0.02, () => {
      both(s => {
        const on = blink(cart.t, s);
        if (on) glow(c, s * 0.5, -1.3, 0.55, '#2f7bff', 0.85);
        c.fillStyle = on ? '#7db4ff' : '#1c4fc4';
        roundRect(c, s * 0.5 - 0.14, -1.37, 0.28, 0.14, 0.05);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.65)';
        roundRect(c, s * 0.5 - 0.1, -1.35, 0.2, 0.03, 0.015);
        c.fill();
      });
      c.fillStyle = '#3a3f4a';
      c.fillRect(-0.56, -1.235, 1.12, 0.035);
    });
  },
  tail(c, cart) {
    checks(c, -0.53, -0.84, 1.06, 0.11, 10, '#1c4fc4', '#ff7a1a');
    drawSignText(c, 'POLIZEI', 0, -0.645, 0.085, 0.6, '#1c3f94');
    both(s => lamp(c, s * 0.44, -0.645, 0.05, 0.05, blink(cart.t, -s) ? '#4d92ff' : '#ff2d3d'));
    plate(c, cart, -0.5, 'BR 117');
    c.fillStyle = '#3a3f4a';
    roundRect(c, -0.53, -0.3, 1.06, 0.09, 0.03);
    c.fill();
  },
});

// ---------- was kein Auto ist ----------

function scoop(c, x, y, r, col) {
  c.fillStyle = radialGradient(c, x - r * 0.3, y - r * 0.4, r * 0.1, r * 1.3, [
    [0, shade(col, 1.12)],
    [1, shade(col, 0.82)],
  ]);
  circle(c, x, y, r);
  for (const k of [-0.7, -0.25, 0.25, 0.7]) circle(c, x + k * r, y + r * 0.72, r * 0.32);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const d = r * (0.25 + 0.09 * k);
    c.save();
    c.translate(x + Math.cos(a) * d, y - r * 0.2 + Math.sin(a) * d * 0.7);
    c.rotate(a * 1.7);
    c.fillStyle = SPRINKLES[k % SPRINKLES.length];
    c.fillRect(-r * 0.13, -r * 0.035, r * 0.26, r * 0.07);
    c.restore();
  }
}

// Rennwagen aus der Gelateria
const formel = {
  grab: 0.43,
  mount: [0.3, 0.72, -0.44],
  wing: ['#ff7fb0', '#7fe3c4'],
  far(c, cart) {
    upright(c, cart, 0.66, () => {
      both(s => tyre(c, s * 0.5, 0.17, 0.19));
      c.strokeStyle = '#5b6475';
      c.lineWidth = 0.03;
      c.beginPath();
      c.moveTo(-0.45, -0.2);
      c.lineTo(0.45, -0.2);
      c.stroke();
    });
    // Nase aus Waffel
    const cone = [
      [-0.3, 0.7, 0.18],
      [-0.07, 0.42, 1.08],
      [0.07, 0.42, 1.08],
      [0.3, 0.7, 0.18],
    ];
    patch(c, cart, cone, '#e2a553');
    c.save();
    c.clip();
    c.strokeStyle = '#b87a2c';
    c.lineWidth = cart.lw(0.016);
    c.beginPath();
    for (let k = -3; k < 7; k++) {
      both(s => {
        const a = cart.p(-0.32 * s, 0.7 - k * 0.045, 0.18 + k * 0.15);
        const b = cart.p(0.32 * s, 0.7 - (k + 3) * 0.045, 0.18 + (k + 3) * 0.15);
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
      });
    }
    c.stroke();
    c.restore();
    patch(
      c,
      cart,
      [
        [-0.36, 0.72, 0.24],
        [0.36, 0.72, 0.24],
        [0.42, 0.7, -0.42],
        [-0.42, 0.7, -0.42],
      ],
      '#ffc2d8',
    );
    patch(
      c,
      cart,
      [
        [-0.28, 0.73, 0.16],
        [0.28, 0.73, 0.16],
        [0.32, 0.72, -0.36],
        [-0.32, 0.72, -0.36],
      ],
      '#3a2430',
    );
  },
  near(c, cart) {
    upright(c, cart, -0.5, () => {
      both(s => tyre(c, s * 0.5, 0.24, 0.24));
      c.fillStyle = '#5b6475';
      c.fillRect(-0.42, -0.27, 0.84, 0.05);
      scoop(c, -0.2, -0.72, 0.16, '#8fe8cd');
      scoop(c, 0.2, -0.72, 0.16, '#ff9cc0');
      scoop(c, 0, -0.77, 0.16, '#fff3d6');
      c.fillStyle = '#d6123a';
      circle(c, 0, -0.94, 0.05);
      c.fillStyle = linearGradient(c, 0, -0.63, 0, -0.2, [
        [0, '#ff9cc0'],
        [1, '#d9487d'],
      ]);
      roundPoly(
        c,
        [
          [-0.37, -0.63],
          [0.37, -0.63],
          [0.24, -0.2],
          [-0.24, -0.2],
        ],
        0.05,
      );
      c.fill();
      plate(c, cart, -0.52, 'FORMEL EIS', { w: 0.44, h: 0.12 });
      // Rücklicht wie im Regenrennen
      const on = Math.sin(cart.t * 14) > 0;
      if (on) glow(c, 0, -0.385, 0.16, '#ff2d3d', 0.8);
      c.fillStyle = on ? '#ff4a57' : '#7d1420';
      roundRect(c, -0.05, -0.42, 0.1, 0.07, 0.015);
      c.fill();
    });
  },
};

// Schaumblasen, die aus der Wanne steigen
function bubbles(c, cart) {
  for (let k = 0; k < 7; k++) {
    const u = mod(cart.t * 0.55 + k * 0.37, 1);
    const q = cart.p(Math.sin(k * 2.3 + u * 4) * 0.5, 0.95 + u * 0.8, 0.1 - u * 0.7);
    const r = q[2] * (0.025 + 0.012 * (k % 3));
    c.globalAlpha = Math.min(1, (1 - u) * 1.6);
    c.fillStyle = 'rgba(214,240,255,.45)';
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = Math.max(1, r * 0.2);
    c.beginPath();
    c.arc(q[0], q[1], r, 0, TAU);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
  }
}

function foam(c, list) {
  c.fillStyle = '#dceffa';
  for (const [x, y, r] of list) circle(c, x, y + 0.025, r);
  c.fillStyle = '#ffffff';
  for (const [x, y, r] of list) circle(c, x, y, r);
}

const wanne = {
  grab: 0.4,
  mount: [0.42, 0.86, -0.46],
  far(c, cart) {
    upright(c, cart, 0.42, () => both(s => tyre(c, s * 0.36, 0.09, 0.09)));
    // vorderer Rand mit Hahn
    const rim = [
      [-0.54, 0.92, -0.3],
      [-0.54, 0.92, 0.35],
      [-0.4, 0.92, 0.62],
      [0.4, 0.92, 0.62],
      [0.54, 0.92, 0.35],
      [0.54, 0.92, -0.3],
    ];
    both(s =>
      patch(
        c,
        cart,
        [
          [s * 0.54, 0.92, -0.5],
          [s * 0.54, 0.92, 0.4],
          [s * 0.34, 0.2, 0.36],
          [s * 0.34, 0.2, -0.44],
        ],
        '#d3dee8',
      ),
    );
    roundPoly(
      c,
      rim.map(q => cart.p(...q)),
      cart.s0 * 0.16,
    );
    c.fillStyle = '#ffffff';
    c.fill();
    roundPoly(
      c,
      rim.map(([x, y, z]) => cart.p(x * 0.88, y - 0.01, z * 0.9)),
      cart.s0 * 0.14,
    );
    c.fillStyle = '#7cc9ec';
    c.fill();
    upright(c, cart, 0.5, () => {
      c.strokeStyle = '#d4a017';
      c.lineWidth = 0.05;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0.3, -0.92);
      c.lineTo(0.3, -1.2);
      c.quadraticCurveTo(0.3, -1.32, 0.18, -1.3);
      c.stroke();
      foam(c, [
        [-0.42, -0.94, 0.12],
        [-0.26, -1, 0.13],
        [-0.08, -1.02, 0.12],
        [0.1, -0.98, 0.12],
        [0.42, -0.94, 0.1],
      ]);
    });
  },
  near(c, cart) {
    upright(c, cart, -0.36, () => {
      foam(c, [
        [-0.44, -0.9, 0.11],
        [-0.28, -0.93, 0.12],
        [-0.1, -0.88, 0.1],
        [0.08, -0.9, 0.11],
        [0.27, -0.92, 0.12],
        [0.44, -0.9, 0.11],
      ]);
      duck(c, 0.33, -1.02 - 0.02 * Math.sin(cart.t * 5), 0.11);
    });
    upright(c, cart, -0.5, () => {
      both(s => {
        tyre(c, s * 0.34, 0.09, 0.1);
        // goldene Löwenfüsse
        c.fillStyle = '#d4a017';
        ellipse(c, s * 0.34, -0.22, 0.09, 0.07);
        c.fill();
      });
      c.fillStyle = linearGradient(c, 0, -0.9, 0, -0.2, [
        [0, '#ffffff'],
        [1, '#c3d2df'],
      ]);
      roundPoly(
        c,
        [
          [-0.53, -0.86],
          [0.53, -0.86],
          [0.42, -0.36],
          [0.24, -0.18],
          [-0.24, -0.18],
          [-0.42, -0.36],
        ],
        0.12,
      );
      c.fill();
      c.fillStyle = '#ffffff';
      roundRect(c, -0.57, -0.9, 1.14, 0.08, 0.04);
      c.fill();
      c.strokeStyle = 'rgba(120,150,175,.45)';
      c.lineWidth = 0.012;
      c.stroke();
      plate(c, cart, -0.55, 'BLUBB', { bg: '#2f9fe0', ink: '#ffffff' });
      c.strokeStyle = 'rgba(255,255,255,.9)';
      c.lineWidth = 0.03;
      c.beginPath();
      c.moveTo(-0.42, -0.72);
      c.quadraticCurveTo(-0.4, -0.5, -0.32, -0.4);
      c.stroke();
    });
    bubbles(c, cart);
  },
};

const traktor = {
  grab: 0.4,
  mount: [0.3, 0.86, -0.42],
  far(c, cart) {
    upright(c, cart, 0.72, () => both(s => tyre(c, s * 0.32, 0.17, 0.15)));
    // lange, schmale Haube mit Auspuffrohr
    both(s =>
      patch(
        c,
        cart,
        [
          [s * 0.22, 0.92, 0.1],
          [s * 0.18, 0.88, 0.92],
          [s * 0.18, 0.34, 0.92],
          [s * 0.22, 0.34, 0.1],
        ],
        '#1d6b2c',
      ),
    );
    patch(
      c,
      cart,
      [
        [-0.22, 0.92, 0.1],
        [-0.18, 0.88, 0.92],
        [0.18, 0.88, 0.92],
        [0.22, 0.92, 0.1],
      ],
      '#43b35a',
    );
    const a = cart.p(0.3, 0.84, 0.5);
    const b = cart.p(0.3, 1.62, 0.5);
    c.strokeStyle = '#3a3f4a';
    c.lineCap = 'butt';
    c.lineWidth = cart.lw(0.06);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
    smoke(c, cart, [0.3, 1.66, 0.5], '#5d6573');
    patch(
      c,
      cart,
      [
        [-0.34, 0.86, 0.1],
        [0.34, 0.86, 0.1],
        [0.36, 0.86, -0.42],
        [-0.36, 0.86, -0.42],
      ],
      '#2a3b2d',
    );
  },
  near(c, cart) {
    upright(c, cart, -0.46, () => {
      both(s => {
        tyre(c, s * 0.5, 0.4, 0.26);
        // Stollen
        c.strokeStyle = '#444b57';
        c.lineWidth = 0.028;
        c.beginPath();
        const roll = mod(cart.t * 2.2, 1) * 0.13;
        for (let y = -0.74 + roll; y < -0.04; y += 0.13) {
          c.moveTo(s * 0.5 - 0.11, y + 0.04);
          c.lineTo(s * 0.5, y);
          c.lineTo(s * 0.5 + 0.11, y + 0.04);
        }
        c.stroke();
        c.fillStyle = '#43b35a';
        roundRect(c, s * 0.5 - 0.15, -0.88, 0.3, 0.11, 0.05);
        c.fill();
        lamp(c, s * 0.5, -0.83, 0.035, 0.03);
      });
      c.fillStyle = linearGradient(c, 0, -0.88, 0, -0.24, [
        [0, '#43b35a'],
        [1, '#1d6b2c'],
      ]);
      roundRect(c, -0.35, -0.88, 0.7, 0.62, 0.05);
      c.fill();
      // oranges Dreieck für langsame Fahrzeuge
      c.fillStyle = '#d6202e';
      poly(c, [
        [0, -0.86],
        [0.16, -0.59],
        [-0.16, -0.59],
      ]);
      c.fill();
      c.fillStyle = '#ff9a2e';
      poly(c, [
        [0, -0.79],
        [0.105, -0.62],
        [-0.105, -0.62],
      ]);
      c.fill();
      plate(c, cart, -0.495, 'MUUH 1');
      c.fillStyle = '#ffd23f';
      c.fillRect(-0.05, -0.27, 0.1, 0.09);
    });
  },
};

const UFO_LAMPS = ['#ff5ad1', '#ffe14d', '#5affc3', '#5ab8ff'];

const ufo = {
  grab: 0.4,
  hover: 0.1,
  mount: [0.4, 0.62, -0.5],
  far(c, cart) {
    underglow(c, cart, '#5affa8', 1.25);
    // Lichtstrahl bis zum Boden
    const q = cart.ground;
    const top = cart.p(0, 0.34, 0);
    c.fillStyle = linearGradient(c, 0, top[1], 0, q[1], [
      [0, 'rgba(120,255,190,.5)'],
      [1, 'rgba(120,255,190,.05)'],
    ]);
    poly(c, [
      [top[0] - top[2] * 0.3, top[1]],
      [top[0] + top[2] * 0.3, top[1]],
      [q[0] + q[2] * 0.62, q[1]],
      [q[0] - q[2] * 0.62, q[1]],
    ]);
    c.fill();
    disc(c, cart, 0.3, 0.42, '#4a5266');
    disc(c, cart, 0.46, 0.76, '#6d7690');
    const edge = cart.p(0, 0.54, 0);
    disc(
      c,
      cart,
      0.54,
      0.76,
      linearGradient(c, edge[0] - edge[2] * 0.76, 0, edge[0] + edge[2] * 0.76, 0, [
        [0, '#8f9ab5'],
        [0.35, '#f2f6ff'],
        [0.7, '#b9c3da'],
        [1, '#7b86a3'],
      ]),
    );
    this.lamps(c, cart, false);
    disc(c, cart, 0.57, 0.5, '#8893b0', 0.03);
    disc(c, cart, 0.6, 0.42, '#39415a', 0.05);
  },
  // Lämpchen rundum: front = die vordere Hälfte, vor der Figur
  lamps(c, cart, front) {
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + 0.13;
      if (Math.sin(a) < 0 !== front) continue;
      const q = cart.p(Math.cos(a) * 0.66, 0.55, Math.sin(a) * 0.66);
      const col = UFO_LAMPS[mod(k + Math.floor(cart.t * 7), UFO_LAMPS.length)];
      glow(c, q[0], q[1], q[2] * 0.12, col, 0.7);
      c.fillStyle = col;
      circle(c, q[0], q[1], q[2] * 0.04);
    }
  },
  near(c, cart) {
    this.lamps(c, cart, true);
    upright(c, cart, -0.52, () => plate(c, cart, -0.53, 'BR 51', { w: 0.3, h: 0.11, bg: '#1d2440', ink: '#5affc3' }));
    // Glaskuppel
    const q = cart.p(0, 0.62, 0);
    const r = q[2];
    c.fillStyle = 'rgba(150,235,255,.13)';
    c.strokeStyle = 'rgba(205,247,255,.75)';
    c.lineWidth = cart.lw(0.02);
    c.beginPath();
    c.ellipse(q[0], q[1], r * 0.52, r * 1.02, 0, Math.PI, 0);
    c.quadraticCurveTo(q[0], q[1] + r * 0.32, q[0] - r * 0.52, q[1]);
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.8)';
    c.lineWidth = cart.lw(0.035);
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(q[0], q[1], r * 0.43, r * 0.9, 0, 3.5, 4.1);
    c.stroke();
  },
};

// ---------- Gitterwägeli mit Extras ----------

// steel: Farben von Gitter und Gestell; under und after malen vor bzw. nach dem normalen Wägeli
const turbo = {
  steel: {
    mesh: 'rgba(28,32,40,.85)',
    wall: 'rgba(70,78,92,.55)',
    rim: '#e0202e',
    leg: '#3a414d',
    floor: 'rgba(24,28,36,.75)',
  },
  wing: ['#23262d', '#e0202e'],
  under(c, cart) {
    underglow(c, cart, '#ff3b30', 0.85);
    upright(c, cart, 0.42, () => both(s => tyre(c, s * 0.4, 0.13, 0.15)));
  },
  after(c, cart) {
    upright(c, cart, -0.45, () => {
      both(s => {
        tyre(c, s * 0.44, 0.17, 0.2);
        pipe(c, s * 0.16, -0.41, 0.055);
        backfire(c, cart.t, s * 0.16, -0.4, 1.4);
        lamp(c, s * 0.33, -0.86, 0.045, 0.035);
      });
      c.fillStyle = '#23262d';
      roundRect(c, -0.34, -0.31, 0.68, 0.06, 0.02);
      c.fill();
    });
  },
};

const rost = {
  steel: {
    mesh: 'rgba(122,66,30,.85)',
    wall: 'rgba(176,112,64,.5)',
    rim: '#9a5a32',
    leg: '#7d4a2a',
    floor: 'rgba(110,62,32,.6)',
  },
  sign: 'MFK 1998',
  under(c, cart) {
    smoke(c, cart, [-0.3, 0.12, -0.3], '#6f665f', 5);
  },
  after(c, cart) {
    // Klebeband und Pflaster halten alles zusammen
    upright(c, cart, 0.5, () => {
      c.save();
      c.translate(-0.38, -0.99);
      c.rotate(-0.6);
      c.fillStyle = '#c7ccd4';
      c.fillRect(-0.15, -0.05, 0.3, 0.1);
      c.fillStyle = 'rgba(255,255,255,.45)';
      c.fillRect(-0.15, -0.05, 0.3, 0.028);
      c.restore();
    });
    upright(c, cart, 0, () => {
      c.save();
      c.translate(0.45, -1);
      c.rotate(1.2);
      c.fillStyle = '#f1c7a3';
      roundRect(c, -0.15, -0.05, 0.3, 0.1, 0.05);
      c.fill();
      c.fillStyle = '#fbe3cf';
      c.fillRect(-0.05, -0.045, 0.1, 0.09);
      c.restore();
    });
    upright(c, cart, -0.47, () => {
      // Rostflecken
      c.fillStyle = 'rgba(150,72,24,.85)';
      for (const [x, y, r] of [
        [-0.2, -0.56, 0.05],
        [0.22, -0.72, 0.04],
        [0.14, -0.5, 0.06],
      ]) {
        ellipse(c, x, y, r, r * 0.6, x * 3);
        c.fill();
      }
      // das linke Rad eiert
      c.save();
      c.translate(-0.36, -0.1);
      c.rotate(Math.sin(cart.t * 13) * 0.35);
      c.fillStyle = '#4a3a30';
      ellipse(c, 0, 0, 0.055, 0.1);
      c.fill();
      c.restore();
    });
  },
};

export const MODELS = {
  turbo,
  rost,
  porschti,
  rapperari,
  lambo,
  taxi,
  poschti,
  blaulicht,
  formel,
  wanne,
  traktor,
  ufo,
};

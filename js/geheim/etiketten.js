// Geheimes Spiel: Etiketten auf den Packungen
import { shade, mixColor, luminance } from '../kern/farben.js';
import { circle, ellipse, poly, roundRect } from '../zeichnen/formen.js';
import { artOf, drawArt } from './bildchen.js';

// typische Farben, eigene Schrift, lustig veränderte Namen, keine Logos
// m in produkte.js: [Stil, Name, Zusatz, Grundfarbe, Zweitfarbe, Schriftfarbe Name, Schriftfarbe Zusatz, Schrift, Bildchen]
// Stile: a schräges Band, b gerades Band, c Streifen unten, e Oval, f Welle unten, g schräg geteilt, h unten andere Farbe, x Rahmen, m Dose mit vier Feldern
const LABEL_FONTS = {
  b: '800 @px "Baloo 2",system-ui,sans-serif',
  s: 'italic 700 @px Georgia,"Times New Roman",serif',
  r: '700 @px Georgia,"Times New Roman",serif',
  h: '800 @px Arial,Helvetica,sans-serif',
  i: 'italic 800 @px Arial,Helvetica,sans-serif',
};

function labelText(c, t, x, y, w, sz, col, f, mw, ro) {
  if (!t) return;
  c.save();
  c.translate(x, y);
  if (ro) c.rotate(ro);
  c.scale(0.01 * w, 0.01 * w);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const F = v => LABEL_FONTS[f || 'b'].replace('@', v.toFixed(1));
  c.font = F(100);
  const L = t.split('|');
  const br = Math.max(...L.map(z => c.measureText(z).width));
  const px = Math.min(sz * (L.length > 1 ? 80 : 100), ((mw * 100) / br) * 100);
  c.font = F(px);
  c.fillStyle = col;
  L.forEach((z, i) => c.fillText(z, 0, (i - (L.length - 1) / 2) * px * 0.92));
  c.restore();
}

// Hintergrund je Stil. tilt: Name schräg, ground: Farbe unten (für die Menge), textBase: Farbe hinter dem Zusatz
function paintLabelStyle(c, style, b, d, { X, Y, R, x, y, w, h, yn, bh, hoch, bild }) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(b, 1.06));
  g.addColorStop(1, shade(b, 0.92));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  if (style === 'a') {
    c.fillStyle = d;
    poly(c, [
      [X(0), Y(yn - bh / 2) + 0.035 * w],
      [X(1), Y(yn - bh / 2) - 0.035 * w],
      [X(1), Y(yn + bh / 2) - 0.035 * w],
      [X(0), Y(yn + bh / 2) + 0.035 * w],
    ]);
    c.fill();
  } else if (style === 'b') {
    R(d, 0, yn - bh / 2, 1, bh);
  } else if (style === 'c') {
    R(d, 0, 0.9, 1, 0.1);
    R(d, 0, 0, 1, 0.035);
  } else if (style === 'e') {
    c.fillStyle = d;
    ellipse(c, X(0.5), Y(yn), 0.46 * w, bh * 0.55 * h);
    c.fill();
  } else if (style === 'f') {
    c.fillStyle = d;
    c.beginPath();
    const y0 = hoch ? 0.53 : 0.66;
    c.moveTo(X(0), Y(y0 + 0.05));
    c.bezierCurveTo(X(0.35), Y(y0 - 0.12), X(0.65), Y(y0 + 0.16), X(1), Y(y0 - 0.03));
    c.lineTo(X(1), Y(1));
    c.lineTo(X(0), Y(1));
    c.closePath();
    c.fill();
  } else if (style === 'g') {
    c.fillStyle = d;
    poly(c, [
      [X(1), Y(hoch ? 0.38 : 0.3)],
      [X(1), Y(1)],
      [X(0), Y(1)],
      [X(0), Y(hoch ? 0.78 : 0.85)],
    ]);
    c.fill();
  } else if (style === 'h') {
    R(d, 0, hoch ? 0.52 : 0.62, 1, 0.5);
  } else if (style === 'x') {
    c.strokeStyle = d;
    c.lineWidth = 0.022 * w;
    c.strokeRect(X(0.05), Y((0.05 * w) / h), w * 0.9, h - 0.1 * w);
  }
  return {
    tilt: style === 'a' ? -0.07 : 0,
    ground: 'fgh'.includes(style) ? d : b,
    textBase: style === 'f' && !hoch && !bild ? d : b,
  };
}

function paintLabel(c, p, x, y, w, h, o = {}) {
  const [st, name, sub, b, d, i, j0, fo, ar] = p.m;
  const X = v => x + v * w;
  const Y = v => y + v * h;
  const q = h / w;
  const hoch = q > 1.05;
  const art = ar === '-' ? '' : ar || artOf(p);
  const bild = !o.ohne && art;
  const fit = v => (luminance(v) > 0.62 ? '#14213d' : '#ffffff');
  const R = (v, x0, y0, w0, h0) => {
    c.fillStyle = v;
    c.fillRect(X(x0), Y(y0), w0 * w, h0 * h);
  };
  const yn = hoch ? 0.21 : bild ? 0.27 : 0.36;
  const ys = hoch ? 0.42 : bild ? 0.58 : 0.77;
  const nh = hoch ? 0.25 : Math.min(0.24, q * 0.42);
  const bh = Math.min(0.5, (nh * (hoch ? 1.15 : 1.08)) / q);
  const ya = hoch ? 0.68 : 0.79;
  const mw = o.mw || 0.86;
  const dx = o.dx || 0;
  const { tilt, ground, textBase } = paintLabelStyle(c, st, b, d, { X, Y, R, x, y, w, h, yn, bh, hoch, bild });
  const j = j0 || fit(textBase);
  labelText(c, name, X(0.5 + dx), Y(yn), w, nh, i, fo, mw, tilt);
  labelText(c, sub, X(0.5 + dx), Y(ys), w, hoch ? 0.13 : Math.min(0.115, q * 0.24), j, 'b', mw * 0.94);
  if (bild) drawArt(c, art, X(hoch ? 0.5 : 0.74), Y(ya), (hoch ? Math.min(0.21, 0.2 * q) : 0.155) * w);
  if (!o.ohneG) {
    labelText(
      c,
      p.g,
      X(hoch || !bild ? 0.5 : 0.3),
      Y(hoch ? 0.935 : 0.86),
      w,
      w < 0.45 ? 0.11 : 0.08,
      fit(st === 'c' && hoch ? d : ground),
      'b',
      0.45,
    );
  }
}

export const OWN_SHAPES = { stift: 1, dreieck: 1, tube: 1, tiegel: 1, rolle: 1 };

// Wo das Etikett je Packungsform sitzt
const LABELS = {
  glas({ place, rect }) {
    place(rect(-0.27, -0.17, 0.54, 0.42), -0.27, -0.17, 0.54, 0.42, 1, { ohneG: 1 });
  },

  dose({ c, place }) {
    place(
      () => {
        c.beginPath();
        c.moveTo(-0.25, -0.32);
        c.bezierCurveTo(-0.25, -0.235, 0.25, -0.235, 0.25, -0.32);
        c.lineTo(0.25, 0.36);
        c.bezierCurveTo(0.25, 0.44, -0.25, 0.44, -0.25, 0.36);
        c.closePath();
      },
      -0.25,
      -0.28,
      0.5,
      0.68,
      1,
    );
  },

  rohr({ c, place }) {
    place(
      () => {
        c.beginPath();
        c.moveTo(-0.19, -0.36);
        c.lineTo(0.19, -0.36);
        c.lineTo(0.19, 0.4);
        c.bezierCurveTo(0.19, 0.46, -0.19, 0.46, -0.19, 0.4);
        c.closePath();
      },
      -0.19,
      -0.36,
      0.38,
      0.8,
      1,
    );
  },

  flasche({ place, rect, nameOnly }) {
    place(rect(-0.2, -0.06, 0.4, 0.34), -0.2, -0.06, 0.4, 0.34, 1, nameOnly);
  },

  sixpack({ c, place, rect, nameOnly }) {
    for (const x of [-0.23, -0.03, 0.17]) {
      c.save();
      c.translate(x, 0.04);
      c.scale(0.6, 0.8);
      place(rect(-0.2, -0.05, 0.4, 0.33), -0.2, -0.05, 0.4, 0.33, 1, {
        ...nameOnly,
        mw: x < 0.1 ? 0.74 : 0.86,
        dx: x < 0.1 ? -0.08 : 0,
      });
      c.restore();
    }
  },

  can({ c, p, shadeRound }) {
    for (const [x, s] of /^4/.test(p.g)
      ? [
          [-0.27, 0.82],
          [-0.09, 0.88],
          [0.27, 0.82],
          [0.1, 1],
        ]
      : [[0, 1.08]]) {
      c.save();
      c.translate(x, 0);
      c.scale(s, s);
      c.beginPath();
      c.rect(-0.12, -0.31, 0.24, 0.65);
      c.clip();
      const [, n, , b, d, i] = p.m;
      const w = n.split(' ');
      c.fillStyle = b;
      c.fillRect(-0.12, -0.31, 0.24, 0.65);
      c.fillStyle = d;
      poly(c, [
        [-0.12, -0.31],
        [0.03, -0.31],
        [-0.03, 0.015],
        [-0.12, 0.015],
      ]);
      c.fill();
      poly(c, [
        [0.03, 0.015],
        [0.12, 0.015],
        [0.12, 0.34],
        [-0.03, 0.34],
      ]);
      c.fill();
      c.fillStyle = '#ffffff';
      roundRect(c, -0.105, -0.225, 0.21, 0.1, 0.02);
      c.fill();
      roundRect(c, -0.105, 0.12, 0.21, 0.1, 0.02);
      c.fill();
      c.fillStyle = '#ffd23f';
      circle(c, 0, 0.0, 0.05);
      labelText(c, w[0], 0, -0.173, 0.24, 0.34, i, 'b', 0.8);
      labelText(c, w[1], 0, 0.172, 0.24, 0.34, i, 'b', 0.8);
      shadeRound(-0.12, 0.12, -0.31, 0.65);
      c.restore();
    }
  },

  beutel({ c, place }) {
    place(
      () => {
        c.beginPath();
        c.moveTo(-0.28, -0.32);
        c.lineTo(0.28, -0.32);
        c.quadraticCurveTo(0.35, 0, 0.28, 0.36);
        c.lineTo(-0.28, 0.36);
        c.quadraticCurveTo(-0.35, 0, -0.28, -0.32);
        c.closePath();
      },
      -0.315,
      -0.32,
      0.63,
      0.68,
      1,
    );
    c.strokeStyle = 'rgba(0,0,0,.13)';
    c.lineWidth = 0.008;
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      c.moveTo(-0.26 + k * 0.065, -0.345);
      c.lineTo(-0.26 + k * 0.065, -0.325);
      c.moveTo(-0.26 + k * 0.065, 0.365);
      c.lineTo(-0.26 + k * 0.065, 0.39);
      c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = 0.016;
    c.beginPath();
    c.moveTo(-0.25, -0.27);
    c.quadraticCurveTo(-0.2, -0.2, -0.24, -0.1);
    c.moveTo(0.24, 0.3);
    c.quadraticCurveTo(0.2, 0.24, 0.25, 0.12);
    c.stroke();
  },

  kanister({ place, rect }) {
    place(rect(-0.28, -0.27, 0.56, 0.68, 0.08), -0.28, -0.27, 0.56, 0.68, 1);
  },

  becher({ place, polygon }) {
    place(
      polygon([
        [-0.295, -0.18],
        [0.295, -0.18],
        [0.24, 0.4],
        [-0.24, 0.4],
      ]),
      -0.28,
      -0.18,
      0.56,
      0.58,
      1,
    );
  },

  kapseln({ place, rect }) {
    place(rect(-0.36, -0.14, 0.66, 0.56), -0.36, -0.14, 0.66, 0.56, 0);
  },

  pizza({ c, p, shadeFlat, rect }) {
    c.save();
    rect(-0.38, -0.12, 0.72, 0.44)();
    c.clip();
    paintLabel(c, { ...p, g: '' }, -0.38, -0.12, 0.37, 0.44, { ohne: 1 });
    c.fillStyle = p.m[3];
    c.fillRect(0.05, -0.12, 0.3, 0.44);
    c.fillStyle = '#d9a066';
    circle(c, 0.17, 0.1, 0.2);
    c.fillStyle = '#f4c06a';
    circle(c, 0.17, 0.1, 0.182);
    c.fillStyle = '#e0452f';
    circle(c, 0.17, 0.1, 0.158);
    const sal = /Salame/.test(p.n);
    c.fillStyle = '#fff3c4';
    for (const [x, y] of [
      [0.1, 0.03],
      [0.23, 0.02],
      [0.13, 0.18],
      [0.26, 0.13],
      [0.18, 0.09],
    ]) {
      ellipse(c, x, y, 0.042, 0.034, x * 9);
      c.fill();
    }
    if (sal) {
      for (const [x, y] of [
        [0.17, 0.0],
        [0.08, 0.11],
        [0.2, 0.2],
        [0.28, 0.08],
      ]) {
        c.fillStyle = '#8e1b1b';
        circle(c, x, y, 0.032);
        c.fillStyle = '#b83232';
        circle(c, x, y, 0.026);
      }
    }
    c.fillStyle = '#2e9b4a';
    for (const [x, y] of [
      [0.15, 0.05],
      [0.22, 0.15],
      [0.08, 0.16],
    ]) {
      ellipse(c, x, y, 0.024, 0.012, 0.6);
      c.fill();
    }
    shadeFlat(-0.38, -0.12, 0.72, 0.44);
    c.restore();
  },

  tetra({ place, rect }) {
    place(rect(-0.22, -0.26, 0.38, 0.68), -0.22, -0.26, 0.38, 0.68, 0);
  },

  spray({ place, rect }) {
    place(rect(-0.15, -0.24, 0.3, 0.62), -0.15, -0.24, 0.3, 0.62, 1);
  },

  tafel({ c, place, polygon, nameOnly }) {
    c.save();
    c.rotate(-0.14);
    place(
      polygon([
        [-0.4, -0.2],
        [0.14, -0.21],
        [0.22, 0.21],
        [-0.4, 0.21],
      ]),
      -0.4,
      -0.21,
      0.58,
      0.42,
      0,
      nameOnly,
    );
    c.restore();
  },

  kaese({ c, shape, p, nameOnly }) {
    c.save();
    c.translate(-0.02, shape === 'eier' ? 0.12 : 0.19);
    c.rotate(-0.05);
    c.shadowColor = 'rgba(0,0,0,.25)';
    c.shadowBlur = 4;
    c.fillStyle = '#fff';
    roundRect(c, -0.27, -0.1, 0.54, 0.21, 0.03);
    c.fill();
    c.shadowColor = 'transparent';
    c.beginPath();
    roundRect(c, -0.255, -0.087, 0.51, 0.184, 0.022);
    c.clip();
    paintLabel(c, p, -0.255, -0.087, 0.51, 0.184, nameOnly);
    c.restore();
  },

  dreieck({ c, p, shadeFlat }) {
    c.save();
    c.translate(-0.02, 0.2);
    c.scale(1.08, 1.08);
    c.rotate(-0.1);
    const F = [
      [-0.3, -0.16],
      [0.34, -0.26],
      [0.45, 0.05],
      [-0.2, 0.18],
    ];
    const [, n, , b, d, i] = p.m;
    poly(c, F);
    c.fillStyle = b;
    c.fill();
    c.save();
    poly(c, F);
    c.clip();
    c.transform(1, -0.17, 0.3, 1, 0, 0);
    c.fillStyle = d;
    c.fillRect(-0.4, 0.055, 1, 0.1);
    labelText(c, n, 0.085, -0.052, 0.68, 0.2, i, 'r', 0.84);
    labelText(c, p.g, 0.03, 0.108, 0.68, 0.095, '#ffffff', 'b', 0.5);
    shadeFlat(-0.32, -0.25, 0.8, 0.4);
    c.restore();
    c.fillStyle = shade(b, 0.78);
    poly(c, [
      [-0.42, 0.12],
      [-0.3, -0.16],
      [-0.2, 0.18],
    ]);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    poly(c, [
      [-0.375, 0.095],
      [-0.302, -0.085],
      [-0.235, 0.135],
    ]);
    c.fill();
    c.restore();
  },

  tube({ c, p, nameOnly }) {
    // liegende Tube, Schrift der Länge nach
    c.save();
    c.translate(0, 0.1);
    c.rotate(-0.3);
    const T = [
      [-0.42, -0.17],
      [0.24, -0.125],
      [0.28, -0.06],
      [0.28, 0.06],
      [0.24, 0.125],
      [-0.42, 0.17],
    ];
    c.save();
    poly(c, T);
    c.clip();
    paintLabel(c, p, -0.42, -0.17, 0.72, 0.34, nameOnly);
    const l = c.createLinearGradient(0, -0.17, 0, 0.17);
    l.addColorStop(0, 'rgba(0,0,0,.18)');
    l.addColorStop(0.25, 'rgba(255,255,255,.35)');
    l.addColorStop(0.5, 'rgba(255,255,255,0)');
    l.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = l;
    c.fillRect(-0.42, -0.17, 0.72, 0.34);
    c.restore();
    c.fillStyle = shade(p.m[3], 0.72);
    c.fillRect(-0.45, -0.175, 0.045, 0.35);
    const k = p.k || p.m[4];
    const l2 = c.createLinearGradient(0, -0.09, 0, 0.09);
    l2.addColorStop(0, shade(k, 0.8));
    l2.addColorStop(0.3, shade(k, 1.2));
    l2.addColorStop(1, shade(k, 0.6));
    c.fillStyle = l2;
    roundRect(c, 0.27, -0.09, 0.14, 0.18, 0.025);
    c.fill();
    c.restore();
  },

  stift({ c, p, shadeRound }) {
    // Lippenpflegestift mit Kappe daneben
    const zyl = (x, y, w, h, v, rd) => {
      c.fillStyle = v;
      roundRect(c, x, y, w, h, rd);
      c.fill();
      c.save();
      roundRect(c, x, y, w, h, rd);
      c.clip();
      shadeRound(x, x + w, y, h);
      c.restore();
    };
    zyl(-0.12, -0.38, 0.15, 0.2, '#f6d9c9', 0.07);
    zyl(-0.14, -0.24, 0.19, 0.1, '#ffffff', 0.01);
    c.save();
    c.beginPath();
    roundRect(c, -0.18, -0.16, 0.27, 0.58, 0.03);
    c.clip();
    c.fillStyle = p.m[3];
    c.fillRect(-0.18, -0.16, 0.27, 0.58);
    c.fillStyle = p.m[4];
    c.fillRect(-0.18, 0.3, 0.27, 0.12);
    labelText(c, p.m[1], -0.045, 0.07, 0.5, 0.24, p.m[5], p.m[7], 0.8, -Math.PI / 2);
    shadeRound(-0.18, 0.09, -0.16, 0.58);
    c.restore();
    zyl(0.15, 0.02, 0.24, 0.4, p.m[4], 0.04);
  },

  tiegel({ c, p, col }) {
    // flache runde Dose, leicht von oben
    c.fillStyle = shade(col, 0.6);
    ellipse(c, 0, 0.2, 0.4, 0.2);
    c.fill();
    c.fillRect(-0.4, 0.08, 0.8, 0.12);
    const l = c.createLinearGradient(-0.4, 0, 0.4, 0);
    l.addColorStop(0, 'rgba(0,0,0,.3)');
    l.addColorStop(0.25, 'rgba(255,255,255,.3)');
    l.addColorStop(0.6, 'rgba(0,0,0,0)');
    l.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = l;
    c.fillRect(-0.4, 0.08, 0.8, 0.14);
    c.fillStyle = shade(col, 1.25);
    ellipse(c, 0, 0.07, 0.4, 0.21);
    c.fill();
    c.fillStyle = col;
    ellipse(c, 0, 0.07, 0.375, 0.193);
    c.fill();
    labelText(c, p.m[1], 0, 0.045, 0.7, 0.22, p.m[5], p.m[7], 0.78);
    labelText(c, p.m[2], 0, 0.17, 0.7, 0.09, p.m[6] || '#fff', 'b', 0.5);
  },

  rolle({ c, col, place, rect }) {
    c.fillStyle = mixColor(col, '#ffffff', 0.35);
    roundRect(c, -0.33, -0.34, 0.66, 0.76, 0.08);
    c.fill();
    for (const x of [-0.155, 0.155]) {
      c.fillStyle = '#ffffff';
      circle(c, x, -0.18, 0.14);
      c.strokeStyle = '#dfe3ea';
      c.lineWidth = 0.008;
      for (const r of [0.115, 0.09]) {
        c.beginPath();
        c.arc(x, -0.18, r, 0, 7);
        c.stroke();
      }
      c.fillStyle = '#c9b08a';
      circle(c, x, -0.18, 0.05);
      c.fillStyle = '#8f7a58';
      circle(c, x, -0.18, 0.038);
    }
    place(rect(-0.33, -0.02, 0.66, 0.44, 0.05), -0.33, -0.02, 0.66, 0.44, 0, { ohne: 1, ohneG: 1 });
    c.fillStyle = 'rgba(255,255,255,.25)';
    roundRect(c, -0.31, -0.32, 0.05, 0.7, 0.025);
    c.fill();
  },

  schachtel({ place, rect }) {
    place(rect(-0.3, -0.34, 0.56, 0.76), -0.3, -0.34, 0.56, 0.76, 0);
  },
};
Object.assign(LABELS, { sack: LABELS.beutel, quer: LABELS.kapseln, eier: LABELS.kaese }); // gleiche Zeichnung

export function drawLabel(c, shape, p) {
  const col = p.c;
  const shadeRound = (x0, x1, y, h) => {
    const l = c.createLinearGradient(x0, 0, x1, 0);
    l.addColorStop(0, 'rgba(0,0,0,.36)');
    l.addColorStop(0.16, 'rgba(255,255,255,.2)');
    l.addColorStop(0.3, 'rgba(255,255,255,.12)');
    l.addColorStop(0.5, 'rgba(0,0,0,0)');
    l.addColorStop(0.8, 'rgba(0,0,0,.12)');
    l.addColorStop(1, 'rgba(0,0,0,.4)');
    c.fillStyle = l;
    c.fillRect(x0, y, x1 - x0, h);
  };
  const shadeFlat = (x, y, w, h) => {
    const l = c.createLinearGradient(x, y, x + w, y + h);
    l.addColorStop(0, 'rgba(255,255,255,.22)');
    l.addColorStop(0.45, 'rgba(255,255,255,0)');
    l.addColorStop(1, 'rgba(0,0,0,.16)');
    c.fillStyle = l;
    c.fillRect(x, y, w, h);
  };
  const place = (path, x, y, w, h, r, o) => {
    c.save();
    path();
    c.clip();
    paintLabel(c, p, x, y, w, h, o);
    if (r) shadeRound(x, x + w, y, h);
    else shadeFlat(x, y, w, h);
    c.restore();
  };
  const rect = (x, y, w, h, r) => () => {
    if (r) roundRect(c, x, y, w, h, r);
    else {
      c.beginPath();
      c.rect(x, y, w, h);
    }
  };
  const polygon = a => () => poly(c, a);
  const nameOnly = { ohne: 1, ohneG: 1 };
  (LABELS[shape] || LABELS.schachtel)({ c, shape, p, col, shadeRound, shadeFlat, place, rect, polygon, nameOnly });
}

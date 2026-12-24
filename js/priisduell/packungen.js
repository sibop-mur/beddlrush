// Priis-Duell: Packungen zeichnen (Masse ca. -0.4 bis 0.4)
import { shade, mixColor, luminance } from '../kern/farben.js';
import { circle, ellipse, poly, roundRect } from '../zeichnen/formen.js';
import { paintItem } from '../zeichnen/artikel.js';
import { artOf, drawArt } from './bildchen.js';
import { OWN_SHAPES, drawLabel } from './etiketten.js';

export function packText(c, t, x, y, sz, col, maxW) {
  c.save();
  c.translate(x, y);
  c.scale(0.01, 0.01);
  c.font = `800 ${Math.round(sz * 100)}px "Baloo 2",system-ui,sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = col;
  if (maxW) c.fillText(t, 0, 1, maxW * 100);
  else c.fillText(t, 0, 1);
  c.restore();
}

// Inhaltsfarbe für Gläser und Flaschen
function contentColor(p, col) {
  const n = (p && p.n) || '';
  for (const [re, v] of [
    [/Cola/, '#3a1d10'],
    [/Rivella/, '#d9a13b'],
    [/Fanta|Sinalco|Orange/, '#ff8c1a'],
    [/Ice Tea/, '#b8651b'],
    [/Multivitamin/, '#ffb703'],
    [/Süessmost|Apfelsaft/, '#d9a441'],
    [/Olivenöl/, '#9aa83a'],
    [/Rapsöl/, '#e6c63a'],
    [/Ketchup/, '#b3121f'],
    [/Maggi/, '#3a1d10'],
    [/Nutella|Crunchy|Aufstrich/, '#4a2a12'],
    [/Konfitüre|Delicia/, '#b3122e'],
    [/Honig/, '#e9a21f'],
    [/Nescaf/, '#3a2414'],
    [/Pesto/, '#4d7c2a'],
    [/Sugo|Passata/, '#c0392b'],
    [/Energy Milk/, '#7a4a26'],
    // deutsche Liste
    [/^afri cola|Spezi/, '#4a2210'],
    [/Nudossi|Haselnusscreme/, '#4a2a12'],
    [/Sprite|Gerolsteiner/, '#e4f0e6'],
    [/fritz-limo/, '#ff8c1a'],
    [/Triple Pink/, '#e0567f'],
    [/Powerade/, '#2f9fe0'],
    [/Listerine/, '#8a5fd0'],
    [/Spülmittel/, '#a9d96a'],
    [/yfood/, '#ead9b8'],
    [/Miracel/, '#fbf3d8'],
    [/Hausmachersenf/, '#c99a2a'],
    [/Balsamico/, '#2a1512'],
    [/Sriracha|Tabasco|Chili-Sauce/, '#c02a14'],
    [/Sonnenblumenöl/, '#e6c63a'],
    [/Saure Gurken/, '#8fa03a'],
    [/Joghurt Heidelbeere/, '#8a6ab8'],
  ]) {
    if (v && re.test(n)) return v;
  }
  if (p && p.s === 'wasser') return '#d6ecf8';
  return shade(col, 0.75);
}

// Eine Zeichnung je Packungsform. Alles selbst gezeichnet, keine Logos und keine Produktfotos.
// Jede bekommt Schattierung, eine Akzentfarbe, ein Bildchen passend zum Inhalt und die Packungsgrösse.
const PACKS = {
  milch({ c, shape }) {
    c.save();
    c.translate(0, 0.02);
    c.scale(1.35, 1.35);
    paintItem(c, shape);
    c.restore();
  },

  tafel({ c, col, flatFill, picture, swoosh, amount }) {
    c.save();
    c.rotate(-0.14);
    c.fillStyle = flatFill(-0.2, 0.2, col);
    roundRect(c, -0.4, -0.21, 0.8, 0.42, 0.04);
    c.fill();
    swoosh(-0.4, 0.12, 0.16, 0.3, 0.05);
    c.fillStyle = '#e3e6ee';
    poly(c, [
      [0.14, -0.21],
      [0.4, -0.21],
      [0.4, 0.21],
      [0.22, 0.21],
    ]);
    c.fill();
    c.fillStyle = '#5a3a1e';
    roundRect(c, 0.22, -0.18, 0.15, 0.36, 0.02);
    c.fill();
    c.strokeStyle = '#3b2412';
    c.lineWidth = 0.015;
    c.beginPath();
    c.moveTo(0.22, 0);
    c.lineTo(0.37, 0);
    c.moveTo(0.295, -0.18);
    c.lineTo(0.295, 0.18);
    c.stroke();
    c.fillStyle = 'rgba(0,0,0,.18)';
    poly(c, [
      [0.14, -0.21],
      [0.2, -0.21],
      [0.27, 0.21],
      [0.22, 0.21],
    ]);
    c.fill();
    picture(-0.15, -0.02, 0.2, 0.15, 0.12);
    c.restore();
    amount(-0.12, 0.28, 0.24);
  },

  kapseln({ c, col, light, tint, flatFill, swoosh, amount }) {
    c.fillStyle = shade(col, 0.55);
    poly(c, [
      [0.3, -0.14],
      [0.38, -0.22],
      [0.38, 0.34],
      [0.3, 0.42],
    ]);
    c.fill();
    c.fillStyle = light;
    poly(c, [
      [-0.36, -0.14],
      [-0.28, -0.22],
      [0.38, -0.22],
      [0.3, -0.14],
    ]);
    c.fill();
    c.fillStyle = flatFill(-0.14, 0.42, col);
    c.fillRect(-0.36, -0.14, 0.66, 0.56);
    swoosh(-0.36, 0.3, -0.02, 0.1, 0.04);
    c.fillStyle = tint;
    roundRect(c, -0.3, 0.03, 0.54, 0.24, 0.04);
    c.fill();
    drawArt(c, 'kapsel', -0.03, 0.12, 0.17);
    amount(-0.03, 0.34, 0.26);
  },

  beutel({ c, shape, col, p, dark, roundFill, picture, swoosh, amount, shine }) {
    const paper = shape === 'sack';
    const base = paper ? '#f4efe6' : col;
    const bag = () => {
      c.beginPath();
      c.moveTo(-0.28, -0.34);
      for (let i = 1; i <= 8; i++) c.lineTo(-0.28 + i * 0.07, -0.34 - (i % 2 ? 0.025 : 0));
      c.quadraticCurveTo(0.35, 0, 0.28, 0.38);
      for (let i = 7; i >= 0; i--) c.lineTo(-0.28 + i * 0.07, 0.38 + (i % 2 ? 0.025 : 0));
      c.quadraticCurveTo(-0.35, 0, -0.28, -0.34);
      c.closePath();
    };
    bag();
    c.fillStyle = roundFill(-0.32, 0.32, base);
    c.fill();
    c.save();
    bag();
    c.clip();
    if (paper) {
      c.fillStyle = col;
      c.fillRect(-0.4, -0.3, 0.8, 0.1);
      c.fillRect(-0.4, 0.22, 0.8, 0.06);
    } else swoosh(-0.34, 0.34, -0.12, 0.12, 0.06);
    c.fillStyle = paper ? col : dark;
    c.fillRect(-0.4, -0.38, 0.8, 0.06);
    c.fillRect(-0.4, 0.33, 0.8, 0.08);
    c.restore();
    if (p.s === 'kaffee' && !paper) {
      c.fillStyle = shade(col, 0.5);
      circle(c, 0.15, -0.22, 0.035);
      c.fillStyle = shade(col, 1.3);
      circle(c, 0.15, -0.22, 0.018);
    }
    picture(0, 0.04, 0.2, 0.15, 0.12);
    amount(0, 0.27, 0.26);
    shine(-0.24, -0.26, 0.045, 0.5);
  },

  glas({ c, col, p, accent, roundFill, picture, amount, shine }) {
    const liq = contentColor(p, col);
    c.fillStyle = roundFill(-0.22, 0.22, p.k || shade(col, 0.8));
    roundRect(c, -0.23, -0.44, 0.46, 0.13, 0.03);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.18)';
    c.lineWidth = 0.012;
    for (let k = 1; k < 6; k++) {
      c.beginPath();
      c.moveTo(-0.23 + k * 0.077, -0.42);
      c.lineTo(-0.23 + k * 0.077, -0.33);
      c.stroke();
    }
    c.fillStyle = 'rgba(214,228,238,.95)';
    roundRect(c, -0.27, -0.32, 0.54, 0.74, 0.1);
    c.fill();
    c.fillStyle = roundFill(-0.25, 0.25, liq);
    roundRect(c, -0.25, -0.28, 0.5, 0.67, 0.08);
    c.fill();
    c.fillStyle = roundFill(-0.27, 0.27, col);
    c.fillRect(-0.27, -0.15, 0.54, 0.38);
    c.fillStyle = accent;
    c.fillRect(-0.27, -0.15, 0.54, 0.025);
    c.fillRect(-0.27, 0.205, 0.54, 0.025);
    picture(0, 0.03, 0.17, 0.13, 0.11);
    amount(0, 0.3, 0.24);
    shine(-0.22, -0.27, 0.045, 0.6);
  },

  dose({ c, col, roundFill, picture, swoosh, amount }) {
    c.fillStyle = roundFill(-0.25, 0.25, col);
    c.fillRect(-0.25, -0.32, 0.5, 0.68);
    c.fillStyle = shade(col, 0.6);
    ellipse(c, 0, 0.36, 0.25, 0.06);
    c.fill();
    swoosh(-0.25, 0.25, -0.12, 0.1, 0.05);
    c.fillStyle = roundFill(-0.25, 0.25, '#d5d9e3');
    ellipse(c, 0, -0.32, 0.25, 0.065);
    c.fill();
    c.strokeStyle = '#a8afbd';
    c.lineWidth = 0.015;
    c.stroke();
    c.beginPath();
    ellipse(c, 0, -0.32, 0.2, 0.045);
    c.stroke();
    picture(0, 0.04, 0.18, 0.14, 0.11);
    amount(0, 0.27, 0.24);
  },

  rohr({ c, col, p, roundFill, picture, swoosh, amount }) {
    c.fillStyle = roundFill(-0.19, 0.19, col);
    c.fillRect(-0.19, -0.36, 0.38, 0.76);
    c.fillStyle = shade(col, 0.6);
    ellipse(c, 0, 0.4, 0.19, 0.045);
    c.fill();
    swoosh(-0.19, 0.19, -0.18, 0.08, 0.04);
    c.fillStyle = roundFill(-0.2, 0.2, p.k || shade(col, 0.75));
    roundRect(c, -0.2, -0.44, 0.4, 0.08, 0.03);
    c.fill();
    c.fillStyle = p.k ? shade(p.k, 0.94) : shade(col, 1.15);
    ellipse(c, 0, -0.44, 0.2, 0.045);
    c.fill();
    picture(0, 0.03, 0.15, 0.14, 0.11);
    amount(0, 0.3, 0.22);
  },

  can({ c, col, p, art, tint, accent, roundFill }) {
    for (const [x, s2] of /^4/.test(p.g || '')
      ? [
          [-0.27, 0.82],
          [-0.09, 0.88],
          [0.27, 0.82],
          [0.1, 1],
        ]
      : [[0, 1.08]]) {
      c.save();
      c.translate(x, 0);
      c.scale(s2, s2);
      c.fillStyle = roundFill(-0.12, 0.12, col);
      c.fillRect(-0.12, -0.34, 0.24, 0.72);
      c.fillStyle = roundFill(-0.12, 0.12, '#c9ccd3');
      ellipse(c, 0, -0.34, 0.12, 0.035);
      c.fill();
      c.fillRect(-0.12, 0.33, 0.24, 0.05);
      c.fillStyle = accent;
      c.fillRect(-0.12, -0.12, 0.24, 0.035);
      c.fillStyle = tint;
      ellipse(c, 0, 0.08, 0.085, 0.07);
      c.fill();
      drawArt(c, art, 0, 0.08, 0.055);
      c.restore();
    }
  },

  flasche({ col, p, bottle }) {
    const op = ['pflege', 'putz', 'milch'].includes(p.s);
    bottle(contentColor(p, col), col, !op);
  },

  sixpack({ c, col, p, accent, amount, bottle }) {
    const liq = contentColor(p, col);
    for (const x of [-0.13, 0.07, 0.27]) {
      c.save();
      c.translate(x, -0.02);
      c.scale(0.55, 0.74);
      bottle(liq, col, true);
      c.restore();
    }
    for (const x of [-0.23, -0.03, 0.17]) {
      c.save();
      c.translate(x, 0.04);
      c.scale(0.6, 0.8);
      bottle(liq, col, true);
      c.restore();
    }
    c.fillStyle = 'rgba(255,255,255,.22)';
    roundRect(c, -0.36, -0.1, 0.72, 0.44, 0.05);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.36, 0.12, 0.72, 0.05);
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineWidth = 0.03;
    c.beginPath();
    c.moveTo(-0.1, -0.1);
    c.quadraticCurveTo(0, -0.3, 0.1, -0.1);
    c.stroke();
    amount(0, 0.38, 0.26);
  },

  becher({ c, col, light, accent, roundFill, picture, amount }) {
    c.fillStyle = roundFill(-0.3, 0.3, col);
    poly(c, [
      [-0.3, -0.2],
      [0.3, -0.2],
      [0.24, 0.4],
      [-0.24, 0.4],
    ]);
    c.fill();
    c.fillStyle = roundFill(-0.34, 0.34, light);
    roundRect(c, -0.34, -0.3, 0.68, 0.12, 0.04);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.29, -0.18, 0.58, 0.03);
    picture(0, 0.07, 0.18, 0.14, 0.11);
    amount(0, 0.32, 0.24);
  },

  tube({ c, col, art, tint, accent, roundFill }) {
    c.save();
    c.rotate(-0.55);
    c.fillStyle = roundFill(-0.16, 0.16, '#f6f7fa');
    poly(c, [
      [-0.13, -0.36],
      [0.13, -0.36],
      [0.16, 0.24],
      [-0.16, 0.24],
    ]);
    c.fill();
    c.fillStyle = roundFill(-0.15, 0.15, col);
    poly(c, [
      [-0.135, -0.24],
      [0.135, -0.24],
      [0.152, 0.12],
      [-0.152, 0.12],
    ]);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.14, -0.27, 0.28, 0.03);
    c.fillStyle = tint;
    ellipse(c, 0, -0.05, 0.09, 0.08);
    c.fill();
    drawArt(c, art, 0, -0.05, 0.06);
    c.fillStyle = shade(col, 0.6);
    c.fillRect(-0.14, -0.41, 0.28, 0.05);
    c.fillStyle = roundFill(-0.08, 0.08, shade(col, 0.7));
    roundRect(c, -0.08, 0.24, 0.16, 0.14, 0.03);
    c.fill();
    c.restore();
  },

  kanister({ c, col, dark, roundFill, picture, swoosh, amount }) {
    c.strokeStyle = shade(col, 0.85);
    c.lineWidth = 0.07;
    c.beginPath();
    c.moveTo(0.04, -0.26);
    c.quadraticCurveTo(0.04, -0.42, 0.18, -0.42);
    c.quadraticCurveTo(0.28, -0.42, 0.28, -0.26);
    c.stroke();
    c.fillStyle = roundFill(-0.28, 0.28, col);
    roundRect(c, -0.28, -0.27, 0.56, 0.68, 0.08);
    c.fill();
    c.fillStyle = roundFill(-0.22, -0.06, dark);
    roundRect(c, -0.22, -0.39, 0.16, 0.13, 0.03);
    c.fill();
    swoosh(-0.28, 0.28, -0.1, 0.1, 0.05);
    picture(0, 0.07, 0.19, 0.15, 0.12);
    amount(0, 0.32, 0.26);
  },

  rolle({ c, col, accent, flatFill, amount }) {
    c.fillStyle = flatFill(-0.3, 0.38, col);
    roundRect(c, -0.32, -0.3, 0.64, 0.68, 0.1);
    c.fill();
    for (const [x, y] of [
      [-0.15, -0.12],
      [0.15, -0.12],
      [-0.15, 0.2],
      [0.15, 0.2],
    ]) {
      c.fillStyle = '#ffffff';
      circle(c, x, y, 0.135);
      c.fillStyle = '#e6e9ef';
      circle(c, x, y, 0.07);
      c.fillStyle = '#c9ced8';
      circle(c, x, y, 0.045);
    }
    c.fillStyle = 'rgba(255,255,255,.22)';
    roundRect(c, -0.3, -0.28, 0.1, 0.62, 0.05);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.32, 0.02, 0.64, 0.03);
    amount(0, 0.33, 0.24);
  },

  tetra({ c, col, dark, light, roundFill, flatFill, picture, swoosh, amount }) {
    c.fillStyle = roundFill(0.16, 0.26, dark);
    poly(c, [
      [0.16, -0.26],
      [0.26, -0.32],
      [0.26, 0.36],
      [0.16, 0.42],
    ]);
    c.fill();
    c.fillStyle = flatFill(-0.26, 0.42, col);
    c.fillRect(-0.22, -0.26, 0.38, 0.68);
    c.fillStyle = light;
    poly(c, [
      [-0.22, -0.26],
      [-0.03, -0.42],
      [0.16, -0.26],
    ]);
    c.fill();
    c.fillStyle = roundFill(-0.08, 0.04, '#f4f1ea');
    roundRect(c, -0.09, -0.42, 0.11, 0.08, 0.02);
    c.fill();
    swoosh(-0.22, 0.16, -0.1, 0.1, 0.04);
    picture(-0.03, 0.08, 0.15, 0.13, 0.1);
    amount(-0.03, 0.33, 0.24);
  },

  pizza({ c, col, dark, flatFill, swoosh, amount }) {
    c.fillStyle = dark;
    poly(c, [
      [-0.38, -0.12],
      [-0.3, -0.2],
      [0.42, -0.2],
      [0.34, -0.12],
    ]);
    c.fill();
    c.fillStyle = shade(col, 0.55);
    poly(c, [
      [0.34, -0.12],
      [0.42, -0.2],
      [0.42, 0.24],
      [0.34, 0.32],
    ]);
    c.fill();
    c.fillStyle = flatFill(-0.12, 0.32, col);
    roundRect(c, -0.38, -0.12, 0.72, 0.44, 0.03);
    c.fill();
    swoosh(-0.38, 0.34, -0.02, 0.06, 0.035);
    c.fillStyle = '#d9a066';
    circle(c, -0.02, 0.1, 0.19);
    c.fillStyle = '#f4c06a';
    circle(c, -0.02, 0.1, 0.17);
    c.fillStyle = '#e63946';
    circle(c, -0.02, 0.1, 0.14);
    c.fillStyle = '#fff3c4';
    for (const [x, y] of [
      [-0.08, 0.05],
      [0.05, 0.04],
      [-0.04, 0.17],
      [0.06, 0.15],
    ]) {
      circle(c, x, y, 0.035);
    }
    c.fillStyle = '#2e9b4a';
    for (const [x, y] of [
      [-0.1, 0.12],
      [0.08, 0.1],
      [0, 0],
    ]) {
      ellipse(c, x, y, 0.03, 0.015, 0.6);
      c.fill();
    }
    amount(0.22, 0.24, 0.2);
  },

  spray({ c, col, art, tint, accent, roundFill, amount }) {
    c.fillStyle = roundFill(-0.12, 0.12, '#c9ccd3');
    roundRect(c, -0.12, -0.42, 0.24, 0.14, 0.05);
    c.fill();
    c.fillStyle = roundFill(-0.15, 0.15, col);
    roundRect(c, -0.15, -0.28, 0.3, 0.7, 0.06);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.15, -0.06, 0.3, 0.03);
    c.fillStyle = tint;
    ellipse(c, 0, 0.1, 0.1, 0.09);
    c.fill();
    drawArt(c, art, 0, 0.1, 0.07);
    amount(0, 0.3, 0.22);
  },

  schachtel({ c, col, dark, light, roundFill, flatFill, picture, swoosh, amount }) {
    // schachtel
    c.fillStyle = roundFill(0.26, 0.34, shade(col, 0.6));
    poly(c, [
      [0.26, -0.34],
      [0.34, -0.42],
      [0.34, 0.34],
      [0.26, 0.42],
    ]);
    c.fill();
    c.fillStyle = light;
    poly(c, [
      [-0.3, -0.34],
      [-0.22, -0.42],
      [0.34, -0.42],
      [0.26, -0.34],
    ]);
    c.fill();
    c.fillStyle = flatFill(-0.34, 0.42, col);
    c.fillRect(-0.3, -0.34, 0.56, 0.76);
    swoosh(-0.3, 0.26, -0.16, 0.12, 0.055);
    c.fillStyle = dark;
    c.fillRect(-0.3, 0.36, 0.56, 0.06);
    picture(-0.02, 0.06, 0.2, 0.17, 0.13);
    amount(-0.02, 0.29, 0.26);
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.fillRect(-0.3, -0.34, 0.04, 0.76);
  },
};
Object.assign(PACKS, {
  kaese: PACKS.milch,
  eier: PACKS.milch,
  joghurt: PACKS.milch,
  quer: PACKS.kapseln,
  sack: PACKS.beutel,
}); // gleiche Zeichnung

// Farben und kleine Zeichenhilfen, die fast jede Packung braucht
function packTools(c, col, p) {
  const dark = shade(col, 0.68);
  const light = shade(col, 1.22);
  const art = artOf(p);
  const tint = mixColor(col, '#ffffff', 0.84);
  const accent = p.c2 || (luminance(col) < 0.3 ? '#e0b44c' : luminance(col) > 0.8 ? shade(col, 0.62) : '#ffffff');
  const roundFill = (x0, x1, b) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, shade(b, 0.62));
    g.addColorStop(0.22, shade(b, 1.2));
    g.addColorStop(0.5, b);
    g.addColorStop(0.82, shade(b, 0.8));
    g.addColorStop(1, shade(b, 0.58));
    return g;
  };
  const flatFill = (y0, y1, b) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, shade(b, 1.12));
    g.addColorStop(1, shade(b, 0.84));
    return g;
  };
  const picture = (x, y, rx, ry, r) => {
    c.fillStyle = 'rgba(0,0,0,.12)';
    ellipse(c, x, y + 0.012, rx, ry);
    c.fill();
    c.fillStyle = tint;
    ellipse(c, x, y, rx, ry);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)';
    c.lineWidth = 0.014;
    c.stroke();
    drawArt(c, art, x, y, r || Math.min(rx, ry) * 0.8);
  };
  const swoosh = (x0, x1, y, h, k = 0.06) => {
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(x0, y);
    c.quadraticCurveTo((x0 + x1) / 2, y - h, x1, y - h * 0.4);
    c.lineTo(x1, y - h * 0.4 + k);
    c.quadraticCurveTo((x0 + x1) / 2, y - h + k, x0, y + k);
    c.closePath();
    c.fill();
  };
  const amount = (x, y, w) => {
    if (!p.g) return;
    c.fillStyle = 'rgba(20,33,61,.82)';
    roundRect(c, x - w / 2, y - 0.042, w, 0.084, 0.042);
    c.fill();
    packText(c, p.g, x, y, 0.062, '#ffffff', w - 0.03);
  };
  const shine = (x, y, w, h) => {
    c.fillStyle = 'rgba(255,255,255,.28)';
    roundRect(c, x, y, w, h, w / 2);
    c.fill();
  };
  const bottle = (liq, lc, clear) => {
    const body = () => {
      c.beginPath();
      c.moveTo(-0.07, -0.34);
      c.lineTo(0.07, -0.34);
      c.lineTo(0.07, -0.24);
      c.quadraticCurveTo(0.2, -0.18, 0.2, -0.05);
      c.lineTo(0.2, 0.37);
      c.quadraticCurveTo(0.2, 0.42, 0.15, 0.42);
      c.lineTo(-0.15, 0.42);
      c.quadraticCurveTo(-0.2, 0.42, -0.2, 0.37);
      c.lineTo(-0.2, -0.05);
      c.quadraticCurveTo(-0.2, -0.18, -0.07, -0.24);
      c.closePath();
    };
    body();
    c.fillStyle = clear ? 'rgba(214,236,248,.95)' : roundFill(-0.2, 0.2, lc);
    c.fill();
    if (clear) {
      c.save();
      body();
      c.clip();
      c.fillStyle = roundFill(-0.2, 0.2, liq);
      c.fillRect(-0.2, -0.16, 0.4, 0.6);
      c.restore();
    }
    c.fillStyle = roundFill(-0.2, 0.2, lc);
    c.fillRect(-0.2, 0.0, 0.4, 0.26);
    c.fillStyle = accent;
    c.fillRect(-0.2, 0.0, 0.4, 0.03);
    c.fillRect(-0.2, 0.23, 0.4, 0.03);
    if (!p.m) {
      c.fillStyle = tint;
      ellipse(c, 0, 0.13, 0.12, 0.085);
      c.fill();
      drawArt(c, art, 0, 0.13, 0.075);
    }
    c.fillStyle = p.k || shade(lc, 0.7);
    roundRect(c, -0.085, -0.43, 0.17, 0.1, 0.025);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)';
    c.fillRect(-0.085, -0.43, 0.17, 0.025);
    shine(-0.16, -0.14, 0.035, 0.5);
  };
  return { dark, light, art, tint, accent, roundFill, flatFill, picture, swoosh, amount, shine, bottle };
}

export function drawPack(c, shape, col, p) {
  p = p || {};
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = 'rgba(0,0,0,.12)';
  ellipse(c, 0, 0.43, 0.32, 0.05);
  c.fill();
  // diese Formen zeichnet das Etikett gleich selbst
  if (!(p.m && OWN_SHAPES[shape])) {
    (PACKS[shape] || PACKS.schachtel)({ c, shape, col, p, ...packTools(c, col, p) });
  }
  if (p.m) drawLabel(c, shape, p);
}

export function packIcon(cvs, p) {
  const k = Math.min(3, window.devicePixelRatio || 1);
  const s = Math.round(142 * k);
  if (cvs.width !== s) {
    cvs.width = cvs.height = s;
  }
  const c = cvs.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, s, s);
  c.translate(s / 2, s * 0.5);
  c.scale(s, s);
  try {
    drawPack(c, p.f, p.c || '#ff8c1a', p);
  } catch (e) {}
}

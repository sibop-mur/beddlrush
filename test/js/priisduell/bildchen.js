// Priis-Duell: kleine Bildchen auf den Packungen
import { shade } from '../kern/farben.js';
import { circle, ellipse, poly, roundRect } from '../zeichnen/formen.js';
import { paintItem } from '../zeichnen/artikel.js';
import { packText } from './packungen.js';

// Bildchen je Produkt: zuerst nach Stichwort im Namen, sonst nach Sorte
const ART_BY_KEYWORD = [
  [/Erdbeer/, 'erdbeer'],
  [/Orange|Michel/, 'orange'],
  [/Zitron|Lemon/, 'zitrone'],
  [/Honig/, 'honig'],
  [/Nutella|Haselnuss|Crunchy/, 'haselnuss'],
  [/Goldbären/, 'baer'],
  [/Erdnüss/, 'nuss'],
  [/Reis|Riso/, 'reis'],
  [/Oliven/, 'olive'],
  [/Rapsöl/, 'tropfenG'],
  [/Ketchup|Sugo|Tomat|Ravioli/, 'tomate'],
  [/Pesto|Pfefferminz|Kräuter|Aromat|Bouillon|Maggi/, 'blatt'],
  [/Mehl/, 'weizen'],
  [/Zucker/, 'wuerfel'],
  [/Fisch/, 'fisch'],
  [/Erbsen/, 'erbse'],
  [/Pommes/, 'pommes'],
  [/Batterie/, 'batterie'],
  [/Tee|Earl/, 'teetasse'],
  [/Süessmost|Apfel/, 'apfel'],
  [/Weichspüler|Lenor|Dusch/, 'blume'],
  [/Mozzarella|Babybel|Philadelphia/, 'kaese'],
  [/Kapsel/, 'kapsel'],
  [/Blätterteig/, 'weizen'],
  [/Latte|Energy Milk|Ovomaltine Pulver|Caotina|Nesquik/, 'tasse'],
  [/\bButter\b/, 'butter'],
  [/Rahm|Pudding/, 'tropfen'],
  [/Windel|Pampers/, 'herz'],
  [/Klingen|Gillette/, 'glanz'],
  [/Taschentücher/, 'herz'],
  [/Deo/, 'glanz'],
  [/Labello|Nivea|Shampoo|Shoulders/, 'tropfen'],
];

const ART_BY_SORT = {
  kaffee: 'bohne',
  kakao: 'tasse',
  muesli: 'flocken',
  aufstrich: 'brot',
  brot: 'brot',
  schoggi: 'schoggi',
  guetzli: 'guetzli',
  suess: 'bonbon',
  chips: 'chips',
  soft: 'blasen',
  wasser: 'berge',
  saft: 'orange',
  milch: 'tropfen',
  kaese: 'kaese',
  wurst: 'wurst',
  konserve: 'blatt',
  pasta: 'pasta',
  sauce: 'tomate',
  backen: 'weizen',
  tkpizza: '',
  tk: 'schnee',
  glace: 'glace',
  wasch: 'hemd',
  putz: 'glanz',
  papier: '',
  zahn: 'zahn',
  pflege: 'tropfen',
  tier: 'pfote',
};

const OUTLINE = '#b9c0cc';

export function artOf(p) {
  if (!p) return '';
  if (p.a !== undefined) return p.a;
  const n = p.n || '';
  for (const [re, a] of ART_BY_KEYWORD) if (re.test(n)) return a;
  return ART_BY_SORT[p.s] || '';
}

// Eine Zeichnung je Bildchen; fill setzt die Füllfarbe, line Strichfarbe und -breite
const ARTS = {
  bohne({ c, fill, line }) {
    for (const [bx, by, ro] of [
      [-0.36, 0.1, -0.5],
      [0.34, -0.08, 0.6],
    ]) {
      c.save();
      c.translate(bx, by);
      c.rotate(ro);
      fill('#5a3418');
      ellipse(c, 0, 0, 0.4, 0.58);
      c.fill();
      fill('#7a4a26');
      ellipse(c, -0.1, -0.12, 0.22, 0.34);
      c.fill();
      line('#2e1a0c', 0.09);
      c.beginPath();
      c.moveTo(0, -0.48);
      c.bezierCurveTo(-0.16, -0.15, 0.16, 0.15, 0, 0.48);
      c.stroke();
      c.restore();
    }
  },

  tasse({ c, art, fill, line }) {
    line('rgba(150,150,160,.7)', 0.08);
    for (const sx of [-0.22, 0.1]) {
      c.beginPath();
      c.moveTo(sx, -0.5);
      c.quadraticCurveTo(sx + 0.16, -0.66, sx, -0.84);
      c.stroke();
    }
    fill('#ffffff');
    c.beginPath();
    c.moveTo(-0.62, -0.32);
    c.lineTo(0.42, -0.32);
    c.lineTo(0.34, 0.42);
    c.quadraticCurveTo(0.31, 0.6, 0.14, 0.6);
    c.lineTo(-0.34, 0.6);
    c.quadraticCurveTo(-0.51, 0.6, -0.54, 0.42);
    c.closePath();
    c.fill();
    line(OUTLINE, 0.06);
    c.stroke();
    c.beginPath();
    c.arc(0.48, 0.02, 0.2, -1.3, 1.3);
    line('#ffffff', 0.14);
    c.stroke();
    c.beginPath();
    c.arc(0.48, 0.02, 0.2, -1.3, 1.3);
    line(OUTLINE, 0.04);
    c.stroke();
    fill(art === 'tasse' ? '#6b3e1f' : '#c47a1c');
    ellipse(c, -0.1, -0.32, 0.5, 0.09);
    c.fill();
  },

  flocken({ c, fill, line }) {
    for (const [fx, fy, fr] of [
      [-0.38, -0.18, 0.4],
      [-0.02, -0.3, -0.2],
      [0.34, -0.16, 0.7],
      [-0.14, -0.04, 1.2],
      [0.18, -0.02, -0.8],
    ]) {
      c.save();
      c.translate(fx, fy);
      c.rotate(fr);
      fill('#e9b44c');
      ellipse(c, 0, 0, 0.25, 0.15);
      c.fill();
      fill('#c98a1e');
      ellipse(c, 0.05, 0.03, 0.12, 0.05);
      c.fill();
      c.restore();
    }
    fill('#ffffff');
    c.beginPath();
    c.moveTo(-0.78, 0);
    c.lineTo(0.78, 0);
    c.quadraticCurveTo(0.72, 0.66, 0, 0.66);
    c.quadraticCurveTo(-0.72, 0.66, -0.78, 0);
    c.fill();
    line(OUTLINE, 0.05);
    c.stroke();
    fill('#3a86ff');
    c.fillRect(-0.62, 0.13, 1.24, 0.07);
  },

  brot({ c, fill }) {
    const pth = k => {
      c.beginPath();
      c.moveTo(-0.6 * k, 0.62 * k);
      c.lineTo(-0.6 * k, -0.2 * k);
      c.bezierCurveTo(-0.86 * k, -0.42 * k, -0.6 * k, -0.78 * k, -0.3 * k, -0.7 * k);
      c.quadraticCurveTo(0, -0.86 * k, 0.3 * k, -0.7 * k);
      c.bezierCurveTo(0.6 * k, -0.78 * k, 0.86 * k, -0.42 * k, 0.6 * k, -0.2 * k);
      c.lineTo(0.6 * k, 0.62 * k);
      c.closePath();
    };
    fill('#b07a3a');
    pth(1);
    c.fill();
    fill('#f2d79a');
    c.save();
    c.translate(0, 0.04);
    pth(0.84);
    c.fill();
    c.restore();
    fill('#5a3418');
    c.beginPath();
    c.moveTo(-0.45, -0.25);
    c.quadraticCurveTo(-0.2, -0.45, 0.1, -0.35);
    c.quadraticCurveTo(0.4, -0.4, 0.45, -0.15);
    c.quadraticCurveTo(0.5, 0.15, 0.2, 0.2);
    c.quadraticCurveTo(-0.1, 0.35, -0.35, 0.15);
    c.quadraticCurveTo(-0.55, 0, -0.45, -0.25);
    c.fill();
    fill('rgba(255,255,255,.35)');
    ellipse(c, -0.15, -0.2, 0.14, 0.06, -0.3);
    c.fill();
  },

  erdbeer({ c, fill }) {
    fill('#e63946');
    c.beginPath();
    c.moveTo(0, 0.72);
    c.bezierCurveTo(-0.74, 0.2, -0.66, -0.46, -0.2, -0.46);
    c.quadraticCurveTo(0, -0.38, 0.2, -0.46);
    c.bezierCurveTo(0.66, -0.46, 0.74, 0.2, 0, 0.72);
    c.fill();
    fill('#ffe08a');
    for (const [sx, sy] of [
      [-0.26, -0.16],
      [0.06, -0.22],
      [0.3, -0.1],
      [-0.14, 0.12],
      [0.16, 0.16],
      [0, 0.42],
      [-0.36, 0.08],
      [0.36, 0.18],
    ]) {
      ellipse(c, sx, sy, 0.04, 0.065);
      c.fill();
    }
    fill('#2e9b4a');
    for (const an of [-1.25, -0.45, 0.45, 1.25]) {
      c.save();
      c.translate(0, -0.44);
      c.rotate(an);
      ellipse(c, 0, -0.16, 0.09, 0.2);
      c.fill();
      c.restore();
    }
  },

  honig({ c, fill, line }) {
    const hx6 = (x, y, r) => {
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        const an = (k * Math.PI) / 3 + Math.PI / 6;
        c.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
      }
      c.closePath();
    };
    for (const [hx, hy] of [
      [-0.3, -0.24],
      [0.3, -0.24],
      [0, 0.28],
    ]) {
      hx6(hx, hy, 0.32);
      fill('#f2b705');
      c.fill();
      line('#c98a00', 0.07);
      c.stroke();
      fill('rgba(255,255,255,.35)');
      ellipse(c, hx - 0.08, hy - 0.1, 0.1, 0.05, -0.4);
      c.fill();
    }
    fill('#e09a00');
    c.beginPath();
    c.moveTo(0.45, 0.1);
    c.quadraticCurveTo(0.62, 0.45, 0.52, 0.6);
    c.quadraticCurveTo(0.4, 0.72, 0.36, 0.55);
    c.quadraticCurveTo(0.34, 0.4, 0.45, 0.1);
    c.fill();
  },

  haselnuss({ c, fill }) {
    for (const [nx, ny, s2] of [
      [-0.28, 0.1, 0.9],
      [0.3, 0, 1],
    ]) {
      c.save();
      c.translate(nx, ny);
      c.scale(s2, s2);
      fill('#9a6232');
      c.beginPath();
      c.moveTo(0, -0.55);
      c.quadraticCurveTo(0.5, -0.2, 0.45, 0.2);
      c.quadraticCurveTo(0.38, 0.55, 0, 0.55);
      c.quadraticCurveTo(-0.38, 0.55, -0.45, 0.2);
      c.quadraticCurveTo(-0.5, -0.2, 0, -0.55);
      c.fill();
      fill('#6b3e1f');
      c.beginPath();
      c.moveTo(-0.44, 0.12);
      c.quadraticCurveTo(0, 0.0, 0.44, 0.12);
      c.quadraticCurveTo(0.38, 0.55, 0, 0.55);
      c.quadraticCurveTo(-0.38, 0.55, -0.44, 0.12);
      c.fill();
      fill('rgba(255,255,255,.3)');
      ellipse(c, -0.15, -0.2, 0.08, 0.16, 0.3);
      c.fill();
      c.restore();
    }
  },

  schoggi({ c, fill }) {
    c.save();
    c.rotate(-0.2);
    fill('#3b2412');
    roundRect(c, -0.62, -0.46, 1.24, 0.92, 0.08);
    c.fill();
    fill('#5a3418');
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        roundRect(c, -0.55 + i * 0.38, -0.39 + j * 0.42, 0.32, 0.36, 0.05);
        c.fill();
      }
    }
    fill('rgba(255,255,255,.18)');
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        roundRect(c, -0.52 + i * 0.38, -0.36 + j * 0.42, 0.26, 0.07, 0.03);
        c.fill();
      }
    }
    c.restore();
  },

  guetzli({ c, fill }) {
    fill('#c98a3a');
    for (let k = 0; k < 14; k++) {
      const an = (k / 14) * Math.PI * 2;
      circle(c, Math.cos(an) * 0.62, Math.sin(an) * 0.62, 0.13);
    }
    circle(c, 0, 0, 0.62);
    fill('#e7b56a');
    circle(c, 0, 0, 0.52);
    fill('#b5793a');
    for (const [dx, dy] of [
      [-0.2, -0.2],
      [0.2, -0.2],
      [-0.2, 0.2],
      [0.2, 0.2],
      [0, 0],
    ]) {
      circle(c, dx, dy, 0.05);
    }
  },

  bonbon({ c, fill }) {
    for (const [bx, by, bc] of [
      [-0.25, 0.15, '#ff6b8b'],
      [0.25, -0.12, '#ffd23f'],
    ]) {
      c.save();
      c.translate(bx, by);
      c.rotate(-0.3);
      fill(shade(bc, 0.85));
      poly(c, [
        [-0.28, 0],
        [-0.55, -0.22],
        [-0.55, 0.22],
      ]);
      c.fill();
      poly(c, [
        [0.28, 0],
        [0.55, -0.22],
        [0.55, 0.22],
      ]);
      c.fill();
      fill(bc);
      ellipse(c, 0, 0, 0.32, 0.24);
      c.fill();
      fill('rgba(255,255,255,.5)');
      ellipse(c, -0.1, -0.08, 0.12, 0.05, -0.2);
      c.fill();
      c.restore();
    }
  },

  baer({ c, fill }) {
    for (const [bx, by, bc] of [
      [-0.25, 0.05, '#2e9b4a'],
      [0.18, 0.1, '#e63946'],
    ]) {
      c.save();
      c.translate(bx, by);
      c.scale(0.85, 0.85);
      fill(bc);
      circle(c, 0, -0.38, 0.27);
      circle(c, -0.2, -0.6, 0.1);
      circle(c, 0.2, -0.6, 0.1);
      ellipse(c, 0, 0.12, 0.32, 0.36);
      c.fill();
      circle(c, -0.32, -0.02, 0.12);
      circle(c, 0.32, -0.02, 0.12);
      circle(c, -0.2, 0.48, 0.14);
      circle(c, 0.2, 0.48, 0.14);
      fill('rgba(255,255,255,.4)');
      ellipse(c, -0.1, -0.45, 0.08, 0.05);
      c.fill();
      ellipse(c, -0.12, 0.02, 0.08, 0.14);
      c.fill();
      c.restore();
    }
  },

  chips({ c, fill, line }) {
    for (const [cx2, cy, ro] of [
      [-0.32, 0.16, -0.5],
      [0.3, 0.14, 0.6],
      [0, -0.22, 0.1],
    ]) {
      c.save();
      c.translate(cx2, cy);
      c.rotate(ro);
      fill('#f5c84c');
      c.beginPath();
      for (let k = 0; k < 22; k++) {
        const an = (k / 22) * Math.PI * 2;
        const rr2 = 0.4 + 0.035 * Math.sin(an * 6);
        c.lineTo(Math.cos(an) * rr2 * 1.2, Math.sin(an) * rr2 * 0.78);
      }
      c.closePath();
      c.fill();
      line('#d9932f', 0.05);
      c.stroke();
      line('rgba(201,130,30,.75)', 0.045);
      c.beginPath();
      c.moveTo(-0.34, 0.08);
      c.quadraticCurveTo(0, -0.12, 0.34, 0.06);
      c.stroke();
      fill('#d9532f');
      for (const [dx, dy] of [
        [0.12, 0.1],
        [-0.18, -0.06],
        [0.22, -0.1],
        [-0.05, 0.16],
      ]) {
        circle(c, dx, dy, 0.03);
      }
      fill('rgba(255,255,255,.45)');
      ellipse(c, -0.12, -0.15, 0.17, 0.05, -0.15);
      c.fill();
      c.restore();
    }
  },

  nuss({ c, fill }) {
    for (const [nx, ny, ro] of [
      [-0.25, 0, 0.5],
      [0.28, 0.05, -0.4],
    ]) {
      c.save();
      c.translate(nx, ny);
      c.rotate(ro);
      fill('#d9a866');
      circle(c, 0, -0.25, 0.26);
      circle(c, 0, 0.25, 0.26);
      ellipse(c, 0, 0, 0.2, 0.25);
      c.fill();
      fill('#b98a4a');
      for (const [dx, dy] of [
        [-0.08, -0.3],
        [0.08, -0.18],
        [-0.06, 0.2],
        [0.09, 0.32],
      ]) {
        circle(c, dx, dy, 0.03);
      }
      c.restore();
    }
  },

  zitrone({ c, art, fill, line }) {
    const o = art === 'orange';
    const k1 = o ? '#ff8c1a' : '#ffd23f';
    const k2 = o ? '#ffc56b' : '#fff3b0';
    fill(k1);
    circle(c, 0, 0, 0.62);
    fill('#fff8e6');
    circle(c, 0, 0, 0.54);
    fill(k2);
    circle(c, 0, 0, 0.5);
    line('#fff8e6', 0.05);
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      const an = (k * Math.PI) / 4;
      c.moveTo(0, 0);
      c.lineTo(Math.cos(an) * 0.5, Math.sin(an) * 0.5);
    }
    c.stroke();
    fill('#fff8e6');
    circle(c, 0, 0, 0.07);
  },

  apfel({ c, fill, line }) {
    fill('#d62828');
    c.beginPath();
    c.moveTo(0, -0.35);
    c.bezierCurveTo(0.5, -0.65, 0.85, -0.1, 0.5, 0.45);
    c.quadraticCurveTo(0.3, 0.72, 0, 0.58);
    c.quadraticCurveTo(-0.3, 0.72, -0.5, 0.45);
    c.bezierCurveTo(-0.85, -0.1, -0.5, -0.65, 0, -0.35);
    c.fill();
    line('#6b3e1f', 0.07);
    c.beginPath();
    c.moveTo(0, -0.35);
    c.lineTo(0.05, -0.6);
    c.stroke();
    fill('#2e9b4a');
    ellipse(c, 0.22, -0.55, 0.18, 0.08, -0.4);
    c.fill();
    fill('rgba(255,255,255,.35)');
    ellipse(c, -0.3, -0.1, 0.08, 0.16, 0.3);
    c.fill();
  },

  blasen({ c, fill, line }) {
    for (const [bx, by, br] of [
      [-0.3, 0.25, 0.22],
      [0.12, 0.38, 0.15],
      [0.34, 0, 0.2],
      [-0.05, -0.15, 0.13],
      [-0.36, -0.3, 0.1],
      [0.2, -0.42, 0.11],
    ]) {
      c.beginPath();
      c.arc(bx, by, br, 0, 7);
      fill('rgba(255,255,255,.9)');
      c.fill();
      line('rgba(70,140,200,.85)', 0.06);
      c.stroke();
      fill('rgba(255,255,255,1)');
      circle(c, bx - br * 0.35, by - br * 0.35, br * 0.25);
    }
  },

  berge({ c, fill }) {
    fill('#5aa9e6');
    poly(c, [
      [-0.75, 0.5],
      [-0.2, -0.45],
      [0.3, 0.5],
    ]);
    c.fill();
    fill('#3a86ff');
    poly(c, [
      [-0.2, 0.5],
      [0.3, -0.2],
      [0.78, 0.5],
    ]);
    c.fill();
    fill('#ffffff');
    poly(c, [
      [-0.2, -0.45],
      [-0.36, -0.18],
      [-0.25, -0.22],
      [-0.16, -0.12],
      [-0.05, -0.2],
    ]);
    c.fill();
    poly(c, [
      [0.3, -0.2],
      [0.2, -0.03],
      [0.3, -0.07],
      [0.4, 0],
    ]);
    c.fill();
  },

  tropfen({ c, art, fill }) {
    fill(art === 'tropfen' ? '#5ab8f0' : '#e6c63a');
    c.beginPath();
    c.moveTo(0, -0.65);
    c.quadraticCurveTo(0.5, 0, 0.42, 0.25);
    c.arc(0, 0.25, 0.42, 0, Math.PI);
    c.quadraticCurveTo(-0.5, 0, 0, -0.65);
    c.fill();
    fill('rgba(255,255,255,.55)');
    ellipse(c, -0.17, 0.18, 0.08, 0.16, 0.3);
    c.fill();
  },

  pasta({ c, line }) {
    line('#e0a92a', 0.07);
    for (let k = 0; k < 7; k++) {
      c.beginPath();
      c.ellipse(0, 0.05, 0.55 - k * 0.06, 0.36 - k * 0.04, k * 0.4, 0, Math.PI * 1.7);
      c.stroke();
    }
    line('#f2c14e', 0.05);
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.ellipse(0.02, 0, 0.5 - k * 0.08, 0.3 - k * 0.05, -k * 0.5, 0, Math.PI * 1.6);
      c.stroke();
    }
  },

  reis({ c, fill, line }) {
    fill('#ffffff');
    c.beginPath();
    c.arc(0, 0, 0.52, Math.PI, 0);
    c.fill();
    line(OUTLINE, 0.04);
    c.stroke();
    for (let k = 0; k < 14; k++) {
      const rx = -0.4 + (k % 7) * 0.13;
      const ry = -0.18 - Math.floor(k / 7) * 0.14 - 0.05 * Math.sin(k);
      ellipse(c, rx, ry, 0.06, 0.03, k);
      c.fill();
      c.stroke();
    }
    fill('#c8102e');
    c.beginPath();
    c.moveTo(-0.68, 0);
    c.lineTo(0.68, 0);
    c.quadraticCurveTo(0.6, 0.62, 0, 0.62);
    c.quadraticCurveTo(-0.6, 0.62, -0.68, 0);
    c.fill();
    fill('rgba(255,255,255,.7)');
    c.fillRect(-0.5, 0.14, 1, 0.06);
  },

  tomate({ c, fill }) {
    fill('#e63946');
    circle(c, 0, 0.08, 0.56);
    fill('#c81d2b');
    ellipse(c, 0.18, 0.2, 0.3, 0.3);
    c.fill();
    fill('#e63946');
    circle(c, -0.02, 0.06, 0.48);
    fill('rgba(255,255,255,.4)');
    ellipse(c, -0.25, -0.1, 0.1, 0.18, 0.4);
    c.fill();
    fill('#2e9b4a');
    for (const an of [0, 1.26, 2.51, 3.77, 5.03]) {
      c.save();
      c.translate(0, -0.42);
      c.rotate(an);
      ellipse(c, 0.14, 0, 0.16, 0.05);
      c.fill();
      c.restore();
    }
  },

  olive({ c, fill, line }) {
    line('#6b4a2b', 0.06);
    c.beginPath();
    c.moveTo(-0.6, 0.5);
    c.quadraticCurveTo(0, 0, 0.6, -0.5);
    c.stroke();
    fill('#6e8b3d');
    for (const [lx, ly, ro] of [
      [-0.3, 0.12, -1.1],
      [0.1, -0.25, -1.6],
      [0.35, -0.3, -0.4],
      [-0.1, 0.38, 0.2],
    ]) {
      c.save();
      c.translate(lx, ly);
      c.rotate(ro);
      ellipse(c, 0, 0, 0.26, 0.08);
      c.fill();
      c.restore();
    }
    fill('#4b5d23');
    ellipse(c, -0.05, 0.12, 0.14, 0.18, 0.4);
    c.fill();
    ellipse(c, 0.3, -0.05, 0.13, 0.17, 0.3);
    c.fill();
    fill('rgba(255,255,255,.35)');
    circle(c, -0.08, 0.06, 0.04);
    circle(c, 0.27, -0.1, 0.04);
  },

  blatt({ c, fill, line }) {
    for (const [lx, ly, ro, lc] of [
      [-0.18, 0.1, -0.6, '#3f9b45'],
      [0.2, -0.05, 0.5, '#2e7d32'],
    ]) {
      c.save();
      c.translate(lx, ly);
      c.rotate(ro);
      fill(lc);
      c.beginPath();
      c.moveTo(0, -0.55);
      c.quadraticCurveTo(0.4, -0.1, 0, 0.55);
      c.quadraticCurveTo(-0.4, -0.1, 0, -0.55);
      c.fill();
      line('rgba(255,255,255,.45)', 0.04);
      c.beginPath();
      c.moveTo(0, -0.45);
      c.lineTo(0, 0.5);
      c.stroke();
      c.restore();
    }
  },

  weizen({ c, fill, line }) {
    line('#c98a1e', 0.06);
    c.beginPath();
    c.moveTo(0, 0.7);
    c.lineTo(0, -0.6);
    c.stroke();
    fill('#e9b44c');
    for (let k = 0; k < 5; k++) {
      const yy = -0.5 + k * 0.2;
      for (const sg of [-1, 1]) {
        c.save();
        c.translate(sg * 0.1, yy);
        c.rotate(sg * 0.5);
        ellipse(c, 0, 0, 0.09, 0.16);
        c.fill();
        c.restore();
      }
    }
    ellipse(c, 0, -0.65, 0.08, 0.14);
    c.fill();
  },

  wuerfel({ c, fill, line }) {
    for (const [wx, wy] of [
      [-0.3, 0.15],
      [0.28, 0.18],
      [0, -0.3],
    ]) {
      c.save();
      c.translate(wx, wy);
      fill('#ffffff');
      poly(c, [
        [-0.25, -0.12],
        [0, -0.25],
        [0.25, -0.12],
        [0.25, 0.18],
        [0, 0.3],
        [-0.25, 0.18],
      ]);
      c.fill();
      line(OUTLINE, 0.04);
      c.stroke();
      fill('#e6e9ef');
      poly(c, [
        [0, 0],
        [0.25, -0.12],
        [0.25, 0.18],
        [0, 0.3],
      ]);
      c.fill();
      line(OUTLINE, 0.03);
      c.beginPath();
      c.moveTo(-0.25, -0.12);
      c.lineTo(0, 0);
      c.lineTo(0.25, -0.12);
      c.moveTo(0, 0);
      c.lineTo(0, 0.3);
      c.stroke();
      c.restore();
    }
  },

  schnee({ c, line }) {
    line('#5aa9e6', 0.09);
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const an = (k * Math.PI) / 3;
      c.moveTo(0, 0);
      c.lineTo(Math.cos(an) * 0.6, Math.sin(an) * 0.6);
      const bx = Math.cos(an) * 0.38;
      const by = Math.sin(an) * 0.38;
      for (const d of [-0.6, 0.6]) {
        c.moveTo(bx, by);
        c.lineTo(bx + Math.cos(an + d) * 0.18, by + Math.sin(an + d) * 0.18);
      }
    }
    c.stroke();
  },

  fisch({ c, fill }) {
    for (let k = 0; k < 3; k++) {
      fill('#d98c2b');
      roundRect(c, -0.55, -0.4 + k * 0.28, 1.1, 0.2, 0.08);
      c.fill();
      fill('#f0b04a');
      for (let j = 0; j < 6; j++) circle(c, -0.45 + j * 0.18, -0.34 + k * 0.28, 0.025);
    }
    fill('#ffd23f');
    c.beginPath();
    c.moveTo(0.3, 0.45);
    c.arc(0.3, 0.45, 0.25, Math.PI, Math.PI * 1.5);
    c.closePath();
    c.fill();
  },

  wurst({ c, fill, line }) {
    c.save();
    c.rotate(-0.35);
    fill('#b5483a');
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 0.62, 0);
      c.rotate(s * 0.5);
      roundRect(c, -0.09, -0.06, 0.18, 0.12, 0.03);
      c.fill();
      c.restore();
    }
    roundRect(c, -0.6, -0.24, 1.2, 0.48, 0.24);
    c.fill();
    fill('rgba(255,255,255,.35)');
    roundRect(c, -0.42, -0.17, 0.7, 0.09, 0.045);
    c.fill();
    line('#8a2f26', 0.05);
    for (const x of [-0.26, 0, 0.26]) {
      c.beginPath();
      c.moveTo(x - 0.05, 0.13);
      c.lineTo(x + 0.05, -0.02);
      c.stroke();
    }
    c.restore();
  },

  beere({ c, art, fill }) {
    const [dark, light] = art === 'beere' ? ['#c21f36', '#ff8a96'] : ['#3f3f94', '#9aa0e6'];
    fill('#4caf50');
    ellipse(c, 0.08, -0.42, 0.24, 0.11, -0.5);
    c.fill();
    for (const [x, y] of [
      [-0.3, 0.12],
      [0.3, 0.1],
      [0, -0.18],
    ]) {
      fill(dark);
      circle(c, x, y, 0.29);
      fill(light);
      circle(c, x - 0.09, y - 0.1, 0.07);
    }
  },

  mango({ c, fill }) {
    fill('#4caf50');
    ellipse(c, 0.2, -0.5, 0.24, 0.1, -0.4);
    c.fill();
    c.save();
    c.rotate(-0.5);
    fill('#f0632d');
    ellipse(c, 0, 0.03, 0.58, 0.42);
    c.fill();
    fill('#ffc02e');
    ellipse(c, 0.08, 0.09, 0.47, 0.33);
    c.fill();
    fill('rgba(255,255,255,.4)');
    ellipse(c, -0.16, -0.14, 0.16, 0.07);
    c.fill();
    c.restore();
  },

  erbse({ c, fill }) {
    fill('#4caf50');
    c.beginPath();
    c.moveTo(-0.65, 0.1);
    c.quadraticCurveTo(0, -0.5, 0.65, -0.1);
    c.quadraticCurveTo(0, 0.45, -0.65, 0.1);
    c.fill();
    fill('#8bd17c');
    for (let k = 0; k < 4; k++) circle(c, -0.36 + k * 0.24, -0.03 - 0.06 * Math.sin(k), 0.12);
    fill('rgba(255,255,255,.4)');
    for (let k = 0; k < 4; k++) circle(c, -0.39 + k * 0.24, -0.07 - 0.06 * Math.sin(k), 0.03);
  },

  pommes({ c, fill }) {
    fill('#f2c14e');
    for (let k = 0; k < 6; k++) {
      c.save();
      c.translate(-0.3 + k * 0.12, -0.1);
      c.rotate((k - 2.5) * 0.08);
      roundRect(c, -0.05, -0.45, 0.1, 0.6, 0.02);
      c.fill();
      c.restore();
    }
    fill('#d62828');
    poly(c, [
      [-0.45, -0.05],
      [0.45, -0.05],
      [0.35, 0.6],
      [-0.35, 0.6],
    ]);
    c.fill();
    fill('#ffd23f');
    circle(c, 0, 0.28, 0.12);
  },

  glace({ c, fill, line }) {
    fill('#d9a066');
    poly(c, [
      [-0.32, -0.05],
      [0.32, -0.05],
      [0, 0.75],
    ]);
    c.fill();
    line('#b9804a', 0.04);
    c.beginPath();
    c.moveTo(-0.2, -0.05);
    c.lineTo(0.1, 0.5);
    c.moveTo(0.2, -0.05);
    c.lineTo(-0.1, 0.5);
    c.moveTo(0, -0.05);
    c.lineTo(0.17, 0.28);
    c.moveTo(0, -0.05);
    c.lineTo(-0.17, 0.28);
    c.stroke();
    fill('#7a4a26');
    circle(c, 0.12, -0.38, 0.28);
    fill('#fff3d6');
    circle(c, -0.13, -0.2, 0.3);
    fill('#e63946');
    circle(c, 0.05, -0.7, 0.09);
  },

  hemd({ c, fill, line }) {
    fill('#ffffff');
    poly(c, [
      [-0.25, -0.5],
      [-0.08, -0.4],
      [0.08, -0.4],
      [0.25, -0.5],
      [0.62, -0.25],
      [0.48, -0.02],
      [0.34, -0.1],
      [0.34, 0.55],
      [-0.34, 0.55],
      [-0.34, -0.1],
      [-0.48, -0.02],
      [-0.62, -0.25],
    ]);
    c.fill();
    line(OUTLINE, 0.05);
    c.stroke();
    fill('rgba(140,200,240,.7)');
    for (const [bx, by, br] of [
      [0.5, 0.35, 0.14],
      [0.62, 0.08, 0.08],
      [-0.55, 0.3, 0.1],
      [-0.5, 0.55, 0.06],
    ]) {
      circle(c, bx, by, br);
    }
  },

  glanz({ c, fill }) {
    const star = (x, y, r, col) => {
      fill(col);
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const an = (k * Math.PI) / 4;
        const rr2 = k % 2 ? r * 0.3 : r;
        c.lineTo(x + Math.cos(an) * rr2, y + Math.sin(an) * rr2);
      }
      c.closePath();
      c.fill();
    };
    star(-0.1, 0.05, 0.6, '#5aa9e6');
    star(0.45, -0.4, 0.28, '#ffd23f');
    star(0.4, 0.45, 0.2, '#5aa9e6');
  },

  zahn({ c, fill, line }) {
    fill('#ffffff');
    c.beginPath();
    c.moveTo(-0.45, -0.35);
    c.quadraticCurveTo(-0.45, -0.62, -0.18, -0.58);
    c.quadraticCurveTo(0, -0.5, 0.18, -0.58);
    c.quadraticCurveTo(0.45, -0.62, 0.45, -0.35);
    c.quadraticCurveTo(0.45, -0.05, 0.32, 0.2);
    c.lineTo(0.24, 0.6);
    c.quadraticCurveTo(0.15, 0.7, 0.08, 0.55);
    c.lineTo(0, 0.2);
    c.lineTo(-0.08, 0.55);
    c.quadraticCurveTo(-0.15, 0.7, -0.24, 0.6);
    c.lineTo(-0.32, 0.2);
    c.quadraticCurveTo(-0.45, -0.05, -0.45, -0.35);
    c.fill();
    line(OUTLINE, 0.05);
    c.stroke();
    fill('#5aa9e6');
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      const an = (k * Math.PI) / 4;
      const rr2 = k % 2 ? 0.05 : 0.16;
      c.lineTo(0.5 + Math.cos(an) * rr2, -0.55 + Math.sin(an) * rr2);
    }
    c.closePath();
    c.fill();
  },

  pfote({ c, fill }) {
    fill('#6b3e1f');
    ellipse(c, 0, 0.25, 0.32, 0.27);
    c.fill();
    for (const [px, py] of [
      [-0.42, -0.12],
      [-0.16, -0.38],
      [0.16, -0.38],
      [0.42, -0.12],
    ]) {
      ellipse(c, px, py, 0.12, 0.15);
      c.fill();
    }
  },

  kapsel({ c, fill }) {
    for (const [kx, kc] of [
      [-0.38, '#c8102e'],
      [0, '#d4a017'],
      [0.38, '#3a2414'],
    ]) {
      fill('#c9ccd3');
      ellipse(c, kx, -0.05, 0.19, 0.07);
      c.fill();
      fill(kc);
      poly(c, [
        [kx - 0.17, -0.05],
        [kx + 0.17, -0.05],
        [kx + 0.11, 0.35],
        [kx - 0.11, 0.35],
      ]);
      c.fill();
      fill(shade(kc, 1.3));
      ellipse(c, kx, 0.35, 0.11, 0.04);
      c.fill();
    }
  },

  batterie({ c, fill }) {
    for (const bx of [-0.25, 0.25]) {
      fill('#1d1d1d');
      roundRect(c, bx - 0.17, -0.5, 0.34, 1, 0.06);
      c.fill();
      fill('#c98a1e');
      roundRect(c, bx - 0.17, -0.5, 0.34, 0.35, 0.06);
      c.fill();
      fill('#c9ccd3');
      c.fillRect(bx - 0.07, -0.6, 0.14, 0.1);
      packText(c, '+', bx, 0.15, 0.3, '#ffffff');
    }
  },

  blume({ c, fill }) {
    fill('#c39be8');
    for (let k = 0; k < 5; k++) {
      const an = (k * Math.PI * 2) / 5 - Math.PI / 2;
      ellipse(c, Math.cos(an) * 0.3, Math.sin(an) * 0.3, 0.24, 0.16, an);
      c.fill();
    }
    fill('#ffd23f');
    circle(c, 0, 0, 0.16);
  },

  herz({ c, fill }) {
    fill('#e0559a');
    c.beginPath();
    c.moveTo(0, 0.55);
    c.bezierCurveTo(-0.8, 0, -0.5, -0.7, 0, -0.3);
    c.bezierCurveTo(0.5, -0.7, 0.8, 0, 0, 0.55);
    c.fill();
    fill('rgba(255,255,255,.4)');
    ellipse(c, -0.28, -0.25, 0.1, 0.06, -0.6);
    c.fill();
  },

  butter({ c, fill }) {
    fill('#ffe28a');
    poly(c, [
      [-0.6, -0.1],
      [-0.2, -0.35],
      [0.6, -0.15],
      [0.6, 0.25],
      [0.2, 0.45],
      [-0.6, 0.2],
    ]);
    c.fill();
    fill('#ffd23f');
    poly(c, [
      [-0.6, -0.1],
      [0.2, 0.1],
      [0.2, 0.45],
      [-0.6, 0.2],
    ]);
    c.fill();
    fill('#fff0b3');
    poly(c, [
      [-0.6, -0.1],
      [-0.2, -0.35],
      [0.6, -0.15],
      [0.2, 0.1],
    ]);
    c.fill();
  },

  kaese({ c }) {
    c.scale(1.3, 1.3);
    paintItem(c, 'kaese');
  },

  spaghetti({ c, fill, line }) {
    c.lineCap = 'butt';
    for (let k = 0; k < 13; k++) {
      line(k % 2 ? '#f2c65a' : '#e0a93a', 0.09);
      c.beginPath();
      c.moveTo(-0.95, -0.5 + k * 0.08);
      c.lineTo(0.95, -0.5 + k * 0.08);
      c.stroke();
    }
    fill('#ffffff');
    c.fillRect(-0.14, -0.56, 0.28, 1.06);
  },

  keks({ c, fill }) {
    for (const [kx, ky] of [
      [-0.3, 0.1],
      [0.3, -0.1],
    ]) {
      fill('#1d1512');
      circle(c, kx, ky + 0.12, 0.46);
      fill('#ffffff');
      circle(c, kx, ky + 0.05, 0.45);
      fill('#2a1c18');
      circle(c, kx, ky - 0.03, 0.46);
      fill('#4a3630');
      for (let k = 0; k < 12; k++) {
        const an = (k * Math.PI) / 6;
        circle(c, kx + Math.cos(an) * 0.37, ky - 0.03 + Math.sin(an) * 0.37, 0.035);
      }
      for (let k = 0; k < 6; k++) {
        const an = (k * Math.PI) / 3;
        circle(c, kx + Math.cos(an) * 0.17, ky - 0.03 + Math.sin(an) * 0.17, 0.04);
      }
    }
  },

  nacho({ c, fill, line }) {
    for (const [nx, ny, ro] of [
      [-0.32, 0.15, -0.3],
      [0.32, 0.18, 0.4],
      [0, -0.18, 0.1],
    ]) {
      c.save();
      c.translate(nx, ny);
      c.rotate(ro);
      fill('#f5b93a');
      c.beginPath();
      c.moveTo(0, -0.45);
      c.quadraticCurveTo(0.12, -0.4, 0.46, 0.24);
      c.quadraticCurveTo(0.46, 0.36, 0, 0.32);
      c.quadraticCurveTo(-0.46, 0.36, -0.46, 0.24);
      c.quadraticCurveTo(-0.12, -0.4, 0, -0.45);
      c.fill();
      line('#c97a1a', 0.045);
      c.stroke();
      fill('#d9532f');
      for (const [dx, dy] of [
        [0, -0.15],
        [-0.16, 0.12],
        [0.14, 0.08],
        [0.02, 0.2],
      ]) {
        circle(c, dx, dy, 0.035);
      }
      c.restore();
    }
  },

  stange({ c, fill }) {
    for (let k = 0; k < 6; k++) {
      c.save();
      c.translate(-0.5 + k * 0.2, 0);
      c.rotate((k - 2.5) * 0.09);
      fill(k % 2 ? '#b5672a' : '#c97a36');
      roundRect(c, -0.065, -0.7, 0.13, 1.4, 0.06);
      c.fill();
      fill('#ffffff');
      for (let j = 0; j < 5; j++) c.fillRect(-0.035 + (j % 2) * 0.04, -0.55 + j * 0.26, 0.035, 0.035);
      c.restore();
    }
  },

  kuh({ c, fill, line }) {
    fill('#ffffff');
    ellipse(c, 0, 0, 0.42, 0.55);
    c.fill();
    line('#14213d', 0.05);
    c.stroke();
    fill('#14213d');
    ellipse(c, -0.55, -0.28, 0.2, 0.1, 0.4);
    c.fill();
    ellipse(c, 0.55, -0.28, 0.2, 0.1, -0.4);
    c.fill();
    ellipse(c, -0.2, -0.25, 0.17, 0.22, 0.3);
    c.fill();
    fill('#f4a9b8');
    ellipse(c, 0, 0.34, 0.36, 0.23);
    c.fill();
    c.stroke();
    fill('#14213d');
    circle(c, -0.13, 0.33, 0.05);
    circle(c, 0.13, 0.33, 0.05);
    circle(c, 0.17, -0.12, 0.055);
    fill('#ffffff');
    circle(c, -0.17, -0.12, 0.055);
  },

  kugel({ c, fill }) {
    for (const [kx, ky, kr] of [
      [-0.3, 0.15, 0.34],
      [0.32, 0.18, 0.3],
      [0.02, -0.2, 0.36],
    ]) {
      fill('#e2e6ec');
      circle(c, kx, ky + 0.03, kr);
      fill('#ffffff');
      circle(c, kx - 0.02, ky - 0.02, kr * 0.93);
    }
    fill('#2e9b4a');
    ellipse(c, 0.1, -0.42, 0.2, 0.09, -0.5);
    c.fill();
    ellipse(c, -0.12, -0.44, 0.18, 0.08, 0.5);
    c.fill();
  },

  wachs({ c, fill }) {
    for (const [kx, ky] of [
      [-0.36, 0.12],
      [0.36, 0.12],
      [0, -0.18],
    ]) {
      fill('#a30d20');
      circle(c, kx, ky + 0.05, 0.34);
      fill('#e2202c');
      circle(c, kx, ky, 0.33);
      fill('rgba(255,255,255,.4)');
      ellipse(c, kx - 0.1, ky - 0.14, 0.12, 0.06, -0.5);
      c.fill();
      fill('#fff3c4');
      c.fillRect(kx - 0.33, ky - 0.03, 0.66, 0.07);
    }
  },

  ravioli({ c, fill }) {
    for (const [kx, ky, ro] of [
      [-0.32, 0.15, -0.2],
      [0.32, 0.2, 0.25],
      [0, -0.22, 0.05],
    ]) {
      c.save();
      c.translate(kx, ky);
      c.rotate(ro);
      fill('#e0a94a');
      roundRect(c, -0.33, -0.27, 0.66, 0.54, 0.05);
      c.fill();
      fill('#f6d38a');
      roundRect(c, -0.24, -0.18, 0.48, 0.36, 0.1);
      c.fill();
      fill('#d9432f');
      ellipse(c, 0.02, 0.02, 0.17, 0.1);
      c.fill();
      c.restore();
    }
  },

  huhn({ c, fill }) {
    fill('#ffffff');
    ellipse(c, -0.05, 0.12, 0.52, 0.42);
    c.fill();
    circle(c, 0.36, -0.3, 0.24);
    poly(c, [
      [-0.5, 0.1],
      [-0.8, -0.3],
      [-0.35, -0.12],
    ]);
    c.fill();
    fill('#e63946');
    circle(c, 0.28, -0.54, 0.09);
    circle(c, 0.42, -0.55, 0.09);
    fill('#ff8c1a');
    poly(c, [
      [0.56, -0.34],
      [0.78, -0.26],
      [0.56, -0.2],
    ]);
    c.fill();
    c.fillRect(-0.15, 0.5, 0.06, 0.2);
    c.fillRect(0.08, 0.5, 0.06, 0.2);
    fill('#14213d');
    circle(c, 0.42, -0.33, 0.04);
    fill('#e6e0d2');
    ellipse(c, -0.12, 0.12, 0.26, 0.18, 0.2);
    c.fill();
  },

  stiel({ c, fill }) {
    c.rotate(0.25);
    fill('#e8c48a');
    roundRect(c, -0.08, 0.3, 0.16, 0.5, 0.06);
    c.fill();
    fill('#3b2412');
    roundRect(c, -0.32, -0.75, 0.64, 1.15, 0.3);
    c.fill();
    fill('rgba(255,255,255,.22)');
    roundRect(c, -0.22, -0.6, 0.1, 0.75, 0.05);
    c.fill();
    fill('#fff3d6');
    circle(c, 0.24, -0.66, 0.17);
  },

  tuch({ c, fill, line }) {
    fill('#ffffff');
    poly(c, [
      [-0.6, 0.45],
      [-0.45, -0.2],
      [-0.15, 0.05],
      [0.05, -0.6],
      [0.3, 0],
      [0.6, -0.25],
      [0.6, 0.45],
    ]);
    c.fill();
    line('#b9cdea', 0.04);
    c.beginPath();
    c.moveTo(-0.15, 0.05);
    c.lineTo(-0.1, 0.4);
    c.moveTo(0.3, 0);
    c.lineTo(0.25, 0.4);
    c.stroke();
  },

  klinge({ c, fill }) {
    for (const ky of [-0.35, 0.05, 0.45]) {
      fill('#c9ccd3');
      roundRect(c, -0.62, ky - 0.13, 1.24, 0.26, 0.06);
      c.fill();
      fill('#5a6270');
      c.fillRect(-0.52, ky - 0.05, 1.04, 0.035);
      c.fillRect(-0.52, ky + 0.03, 1.04, 0.035);
    }
  },

  katze({ c, fill }) {
    fill('#5a5f6b');
    poly(c, [
      [-0.5, -0.1],
      [-0.48, -0.68],
      [-0.12, -0.4],
    ]);
    c.fill();
    poly(c, [
      [0.5, -0.1],
      [0.48, -0.68],
      [0.12, -0.4],
    ]);
    c.fill();
    ellipse(c, 0, 0.05, 0.55, 0.48);
    c.fill();
    fill('#ffffff');
    ellipse(c, 0, 0.27, 0.24, 0.17);
    c.fill();
    fill('#c8f07a');
    ellipse(c, -0.22, -0.05, 0.11, 0.13);
    c.fill();
    ellipse(c, 0.22, -0.05, 0.11, 0.13);
    c.fill();
    fill('#14213d');
    ellipse(c, -0.22, -0.05, 0.04, 0.11);
    c.fill();
    ellipse(c, 0.22, -0.05, 0.04, 0.11);
    c.fill();
    fill('#f08aa0');
    poly(c, [
      [-0.07, 0.16],
      [0.07, 0.16],
      [0, 0.25],
    ]);
    c.fill();
  },

  knochen({ c, fill }) {
    c.rotate(-0.4);
    fill('#ffffff');
    c.fillRect(-0.45, -0.12, 0.9, 0.24);
    for (const [kx, ky] of [
      [-0.5, -0.14],
      [-0.5, 0.14],
      [0.5, -0.14],
      [0.5, 0.14],
    ]) {
      circle(c, kx, ky, 0.17);
    }
  },
};
Object.assign(ARTS, {
  teetasse: ARTS.tasse,
  orange: ARTS.zitrone,
  tropfenG: ARTS.tropfen,
  heidelbeere: ARTS.beere,
}); // gleiche Zeichnung

export function drawArt(c, art, x, y, r) {
  if (!art) return;
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const fill = v => {
    c.fillStyle = v;
  };
  const line = (v, w) => {
    c.strokeStyle = v;
    c.lineWidth = w;
  };
  ARTS[art]?.({ c, art, fill, line });
  c.restore();
}

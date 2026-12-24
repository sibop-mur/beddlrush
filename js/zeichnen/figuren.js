// Spielfiguren
import { profile } from '../fortschritt/profil.js';
import { clamp } from '../kern/helfer.js';
import { circle, ellipse, poly, roundRect } from './formen.js';
import { drawHat } from './huete.js';
import { chiliBody, eiliBody, fondueBody, gipfeliBody } from './kistenfiguren.js';
import { BODY, SKINS, WEAR, FACES, BEARDS, GEMS } from './outfit.js';

let faceless = false; // Gesicht weglassen und sich nur merken, wo es hingehört
let facePos = [0, 0, 1];

function drawFace(c, x, y, s, dead, line = '#3b2412') {
  facePos = [x, y, s];
  if (faceless) return;
  if (dead) {
    c.strokeStyle = line;
    c.lineWidth = 0.09 * s;
    c.lineCap = 'round';
    c.beginPath();
    [
      [-1, 1],
      [1, 1],
    ].forEach(([sx]) => {
      const ex = x + sx * 0.3 * s;
      c.moveTo(ex - 0.1 * s, y - 0.1 * s);
      c.lineTo(ex + 0.1 * s, y + 0.1 * s);
      c.moveTo(ex + 0.1 * s, y - 0.1 * s);
      c.lineTo(ex - 0.1 * s, y + 0.1 * s);
    });
    c.stroke();
    return;
  }
  c.fillStyle = '#fff';
  circle(c, x - 0.28 * s, y, 0.17 * s);
  circle(c, x + 0.28 * s, y, 0.17 * s);
  c.fillStyle = '#1d1d1d';
  circle(c, x - 0.25 * s, y - 0.02 * s, 0.09 * s);
  circle(c, x + 0.31 * s, y - 0.02 * s, 0.09 * s);
  c.strokeStyle = line;
  c.lineWidth = 0.08 * s;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x, y + 0.16 * s, 0.2 * s, 0.2, Math.PI - 0.2);
  c.stroke();
}

// Eine Zeichnung je Figur
const CHARACTERS = {
  nuss({ c, dead }) {
    c.fillStyle = '#9c6b32';
    ellipse(c, 0, -0.45, 0.68, 0.64);
    c.fill();
    ellipse(c, 0, 0.47, 0.74, 0.66);
    c.fill();
    c.fillStyle = '#d9a866';
    ellipse(c, 0, -0.45, 0.6, 0.56);
    c.fill();
    ellipse(c, 0, 0.47, 0.66, 0.58);
    c.fill();
    ellipse(c, 0, 0, 0.5, 0.3);
    c.fill();
    c.fillStyle = '#bf8a4c';
    for (let y = -0.85; y < 1; y += 0.28) {
      for (let x = -0.5; x < 0.6; x += 0.26) {
        const xx = x + (Math.round(y * 10) % 2 ? 0.13 : 0);
        if ((xx * xx) / 0.36 + (y - (y < 0 ? -0.45 : 0.47)) ** 2 / 0.33 < 1) circle(c, xx, y, 0.04);
      }
    }
    c.fillStyle = 'rgba(255,255,255,.3)';
    ellipse(c, -0.25, -0.7, 0.16, 0.09, -0.5);
    c.fill();
    drawFace(c, 0, -0.42, 1, dead);
  },

  baum({ c, dead }) {
    c.fillStyle = '#5e3a17';
    circle(c, 0, 0, 1);
    c.fillStyle = '#a06d39';
    circle(c, 0, 0, 0.9);
    c.strokeStyle = '#6e4520';
    c.lineWidth = 0.07;
    c.beginPath();
    c.moveTo(0, -0.9);
    c.bezierCurveTo(0.14, -0.4, -0.14, 0.4, 0, 0.9);
    c.stroke();
    [
      [-0.5, -0.48, 0.24],
      [-0.6, 0.18, 0.28],
      [-0.32, 0.62, 0.2],
      [0.5, -0.45, 0.26],
      [0.58, 0.22, 0.24],
      [0.3, 0.64, 0.2],
    ].forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x, y, r, 0.5, 2.6);
      c.stroke();
    });
    c.fillStyle = 'rgba(255,255,255,.22)';
    ellipse(c, -0.42, -0.52, 0.2, 0.11, -0.6);
    c.fill();
    drawFace(c, 0, -0.05, 1, dead);
  },

  zitr({ c, dead }) {
    c.fillStyle = '#d4ad00';
    ellipse(c, 0, 0, 1.02, 0.86);
    c.fill();
    ellipse(c, -1, 0, 0.2, 0.15);
    c.fill();
    ellipse(c, 1, 0, 0.2, 0.15);
    c.fill();
    c.fillStyle = '#ffe14d';
    ellipse(c, 0, 0, 0.94, 0.78);
    c.fill();
    ellipse(c, -0.98, 0, 0.13, 0.09);
    c.fill();
    ellipse(c, 0.98, 0, 0.13, 0.09);
    c.fill();
    c.fillStyle = '#f0c928';
    for (let a = 0; a < 6.2; a += 0.8) {
      for (let r = 0.3; r < 0.75; r += 0.22) {
        circle(c, Math.cos(a + r * 3) * r * 1.15, Math.sin(a + r * 3) * r * 0.9, 0.03);
      }
    }
    c.fillStyle = 'rgba(255,255,255,.4)';
    ellipse(c, -0.42, -0.4, 0.22, 0.1, -0.4);
    c.fill();
    c.fillStyle = '#3f9b45';
    ellipse(c, 0.22, -0.86, 0.28, 0.11, -0.35);
    c.fill();
    drawFace(c, 0, 0.02, 1, dead);
  },

  rueb({ c, dead }) {
    c.fillStyle = '#3f9b45';
    ellipse(c, -0.25, -1.02, 0.13, 0.32, -0.45);
    c.fill();
    ellipse(c, 0, -1.12, 0.13, 0.36, 0);
    c.fill();
    ellipse(c, 0.25, -1.02, 0.13, 0.32, 0.45);
    c.fill();
    const body = s => {
      c.beginPath();
      c.moveTo(-0.64 * s, -0.72 * s);
      c.quadraticCurveTo(0, -0.98 * s, 0.64 * s, -0.72 * s);
      c.quadraticCurveTo(0.58 * s, 0.3 * s, 0, 1.15 * s);
      c.quadraticCurveTo(-0.58 * s, 0.3 * s, -0.64 * s, -0.72 * s);
      c.fill();
    };
    c.fillStyle = '#c85d00';
    body(1);
    c.save();
    c.translate(0, -0.04);
    c.fillStyle = '#f77f00';
    body(0.9);
    c.restore();
    c.strokeStyle = '#d36500';
    c.lineWidth = 0.05;
    [
      [0.22, -0.36, 0.4],
      [0.42, -0.3, 0.6],
      [0.7, -0.22, 0.3],
    ].forEach(([y, x, w]) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * 0.5, y);
      c.stroke();
    });
    c.fillStyle = 'rgba(255,255,255,.3)';
    ellipse(c, -0.3, -0.55, 0.16, 0.08, -0.3);
    c.fill();
    drawFace(c, 0, -0.32, 0.9, dead);
  },

  chri({ c, dead }) {
    // zwei Kirschen an einem Stiel, die vordere hat das Gesicht
    c.strokeStyle = '#4e7d2a';
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(-0.28, -0.6);
    c.quadraticCurveTo(-0.12, -1.06, 0.26, -1.24);
    c.stroke();
    c.beginPath();
    c.moveTo(0.6, -0.02);
    c.quadraticCurveTo(0.58, -0.72, 0.26, -1.24);
    c.stroke();
    c.fillStyle = '#3f9b45';
    ellipse(c, 0.56, -1.22, 0.3, 0.12, -0.35);
    c.fill();
    c.strokeStyle = '#2d7a33';
    c.lineWidth = 0.04;
    c.beginPath();
    c.moveTo(0.3, -1.16);
    c.lineTo(0.82, -1.32);
    c.stroke();
    c.fillStyle = '#8e0e1d';
    circle(c, 0.6, 0.4, 0.5);
    c.fillStyle = '#c8102e';
    circle(c, 0.6, 0.4, 0.44);
    c.fillStyle = 'rgba(255,255,255,.35)';
    ellipse(c, 0.44, 0.22, 0.12, 0.06, -0.6);
    c.fill();
    if (!dead) {
      c.fillStyle = '#1d1d1d';
      circle(c, 0.5, 0.42, 0.055);
      circle(c, 0.72, 0.42, 0.055);
      c.strokeStyle = '#3b0a10';
      c.lineWidth = 0.04;
      c.beginPath();
      c.arc(0.61, 0.5, 0.08, 0.3, Math.PI - 0.3);
      c.stroke();
    }
    c.fillStyle = '#8e0e1d';
    circle(c, -0.28, 0.1, 0.8);
    c.fillStyle = '#d7263d';
    circle(c, -0.28, 0.1, 0.72);
    c.fillStyle = '#b8142c';
    ellipse(c, -0.28, -0.6, 0.12, 0.05);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.38)';
    ellipse(c, -0.58, -0.22, 0.2, 0.1, -0.6);
    c.fill();
    drawFace(c, -0.28, 0.12, 0.85, dead);
  },

  brok({ c, dead }) {
    // Brokkoli: heller Stiel mit Gesicht, darüber die Röschen
    const stem = (s, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-0.56 * s, -0.25);
      c.quadraticCurveTo(-0.4 * s, 0.55, -0.5 * s, 1.0 * s);
      c.quadraticCurveTo(0, 1.1 * s, 0.5 * s, 1.0 * s);
      c.quadraticCurveTo(0.4 * s, 0.55, 0.56 * s, -0.25);
      c.closePath();
      c.fill();
    };
    stem(1, '#689f38');
    stem(0.9, '#9ccc65');
    c.fillStyle = 'rgba(255,255,255,.25)';
    ellipse(c, -0.28, 0.25, 0.07, 0.3, 0.05);
    c.fill();
    const fl = [
      [-0.66, -0.42, 0.38],
      [0.66, -0.42, 0.38],
      [-0.38, -0.78, 0.42],
      [0.38, -0.78, 0.42],
      [0, -1.0, 0.4],
      [0, -0.5, 0.44],
    ];
    c.fillStyle = '#2e6b1f';
    for (const [x, y, r] of fl) circle(c, x, y, r + 0.07);
    c.fillStyle = '#3d8b2a';
    for (const [x, y, r] of fl) circle(c, x, y, r);
    c.fillStyle = '#55a63a';
    for (const [x, y, r] of fl) {
      circle(c, x - r * 0.3, y - r * 0.3, r * 0.36);
      circle(c, x + r * 0.35, y - r * 0.1, r * 0.26);
    }
    c.fillStyle = '#2e6b1f';
    for (const [x, y, r] of fl) {
      circle(c, x + r * 0.1, y + r * 0.35, r * 0.09);
      circle(c, x - r * 0.45, y + r * 0.15, r * 0.08);
    }
    drawFace(c, 0, 0.38, 0.78, dead);
  },

  mand({ c, dead }) {
    c.fillStyle = '#d9650a';
    circle(c, 0, 0, 1);
    c.fillStyle = '#ff8c1a';
    circle(c, 0, 0, 0.9);
    c.fillStyle = '#ef7a0c';
    for (let a = 0; a < 6.2; a += 0.7) {
      for (let r = 0.3; r < 0.85; r += 0.25) circle(c, Math.cos(a + r * 3) * r, Math.sin(a + r * 3) * r, 0.035);
    }
    c.fillStyle = 'rgba(255,255,255,.35)';
    ellipse(c, -0.38, -0.42, 0.22, 0.13, -0.6);
    c.fill();
    c.fillStyle = '#5a3a1a';
    circle(c, 0, -0.86, 0.08);
    c.fillStyle = '#3f9b45';
    ellipse(c, 0.3, -0.98, 0.3, 0.13, -0.35);
    c.fill();
    c.strokeStyle = '#2d7a33';
    c.lineWidth = 0.05;
    c.beginPath();
    c.moveTo(0.08, -0.92);
    c.lineTo(0.52, -1.06);
    c.stroke();
    drawFace(c, 0, 0, 1, dead);
  },

  avo({ c, dead }) {
    // aufgeschnittene Avocado: Schale, Fruchtfleisch und Kern als Bauch
    const pear = (k, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, -1.08 * k);
      c.bezierCurveTo(0.5 * k, -1.08 * k, 0.5 * k, -0.45 * k, 0.7 * k, 0);
      c.bezierCurveTo(1.05 * k, 0.68 * k, 0.55 * k, 1.08 * k, 0, 1.08 * k);
      c.bezierCurveTo(-0.55 * k, 1.08 * k, -1.05 * k, 0.68 * k, -0.7 * k, 0);
      c.bezierCurveTo(-0.5 * k, -0.45 * k, -0.5 * k, -1.08 * k, 0, -1.08 * k);
      c.closePath();
      c.fill();
    };
    pear(1, '#2f4a1e');
    pear(0.92, '#7fb03a');
    pear(0.82, '#dbe88f');
    c.fillStyle = '#5e3414';
    circle(c, 0, 0.5, 0.37);
    c.fillStyle = '#8a5226';
    circle(c, 0, 0.48, 0.32);
    c.fillStyle = 'rgba(255,255,255,.4)';
    ellipse(c, -0.12, 0.35, 0.1, 0.06, -0.6);
    c.fill();
    drawFace(c, 0, -0.32, 0.88, dead);
  },

  zett({ c, dead }) {
    // Kassenzettel mit gezackten Rändern, Zeilen und Total
    const paper = (dx, dy, col) => {
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push([-0.68 + k * 0.17 + dx, -1.02 + (k % 2 ? 0.12 : 0) + dy]);
      for (let k = 8; k >= 0; k--) pts.push([-0.68 + k * 0.17 + dx, 1.02 - (k % 2 ? 0.12 : 0) + dy]);
      poly(c, pts);
      c.fillStyle = col;
      c.fill();
    };
    paper(0.06, 0.04, '#b9c0cc');
    paper(0, 0, '#fffdf6');
    c.strokeStyle = '#6d7686';
    c.lineWidth = 0.06;
    c.stroke();
    c.fillStyle = '#ff8c1a';
    c.fillRect(-0.62, -0.84, 1.24, 0.2);
    c.strokeStyle = '#8d95a5';
    c.beginPath();
    for (const y of [0.2, 0.38]) {
      c.moveTo(-0.45, y);
      c.lineTo(0.08, y);
      c.moveTo(0.28, y);
      c.lineTo(0.45, y);
    }
    c.stroke();
    c.strokeStyle = '#14213d';
    c.lineWidth = 0.12;
    c.beginPath();
    c.moveTo(-0.45, 0.64);
    c.lineTo(-0.08, 0.64);
    c.moveTo(0.12, 0.64);
    c.lineTo(0.45, 0.64);
    c.stroke();
    drawFace(c, 0, -0.32, 0.95, dead);
  },

  // nur in der Kiste
  gipf({ c, dead }) {
    gipfeliBody(c);
    drawFace(c, 0, -0.14, 1, dead);
  },

  fond({ c, dead }) {
    fondueBody(c);
    drawFace(c, 0.05, 0.28, 0.95, dead);
  },

  chil({ c, dead }) {
    chiliBody(c);
    drawFace(c, 0.01, -0.18, 0.85, dead);
  },

  eili({ c, dead }) {
    eiliBody(c);
    drawFace(c, 0, -0.02, 1, dead, '#5c3a00');
  },
};

// look: { hat, wear, face, gem, skin } aus dem Shop, ohne Angabe das eigene Outfit
export function drawChar(c, type, dead, look = profile) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (!CHARACTERS[type]) type = 'mand';
  if (look.wear || look.face || look.gem || look.skin) {
    drawDressed(c, type, dead, look);
    return;
  }
  CHARACTERS[type]({ c, dead });
  if (look.hat) drawHat(c, type, look.hat);
}

// Angezogene Figuren bestehen aus vielen Teilen, deshalb werden sie als fertiges Bild aufbewahrt
const BOX = { x: -1.875, y: -2.5, w: 3.75, h: 4 };
const sprites = new Map();

function drawDressed(c, type, dead, look) {
  const m = c.getTransform();
  // Grösse in Stufen: 32, 64, 128 oder 256 Pixel je Einheit
  const r = 32 * 2 ** clamp(Math.ceil(Math.log2(Math.hypot(m.a, m.b) / 32)), 0, 3);
  const key = [type, dead ? 1 : 0, look.hat, look.wear, look.face, look.gem, look.skin, r].join();
  let cv = sprites.get(key);
  if (!cv) {
    if (sprites.size > 40) sprites.clear();
    cv = dress(type, !!dead, look, r);
    sprites.set(key, cv);
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, BOX.x, BOX.y, BOX.w, BOX.h);
}

function layer(r) {
  const cv = document.createElement('canvas');
  cv.width = BOX.w * r;
  cv.height = BOX.h * r;
  const c = cv.getContext('2d');
  c.scale(r, r);
  c.translate(-BOX.x, -BOX.y);
  c.lineCap = c.lineJoin = 'round';
  return [cv, c];
}

// zuerst der Körper ohne Gesicht mit Haut und Kleidern, dann das Gesicht, dann alles, was darüber liegt
function dress(type, dead, look, r) {
  const [cv, c] = layer(r);
  const [bodyCv, body] = layer(r);
  const paste = (to, from) => to.drawImage(from, BOX.x, BOX.y, BOX.w, BOX.h);
  faceless = true;
  CHARACTERS[type]({ c: body, dead });
  faceless = false;
  const [x, y, s] = facePos;
  const skin = SKINS[look.skin];
  if (skin) {
    const [plain, p] = layer(r);
    paste(p, bodyCv);
    skin.draw(body);
    // nur innerhalb der Figur stehen lassen
    body.globalCompositeOperation = 'destination-in';
    paste(body, plain);
  }
  const wear = WEAR[look.wear];
  const b = BODY[type];
  if (wear?.on) {
    body.globalCompositeOperation = 'source-atop';
    body.save();
    if (b.clip) {
      body.beginPath();
      body.arc(...b.clip, 0, 7);
      body.clip();
    }
    wear.on(body, b);
    body.restore();
  }
  wear?.back?.(c, b);
  paste(c, bodyCv);
  drawFace(c, x, y, s, dead, skin?.line);
  wear?.over?.(c, b);
  BEARDS[look.face]?.(c, x, y, s, b.y + b.h - 0.05, dead);
  GEMS[look.gem]?.(c, { ...b, face: [x, y, s], dead });
  FACES[look.face]?.(c, x, y, s, b);
  if (look.hat) drawHat(c, type, look.hat);
  return cv;
}

export function drawCharIcon(cvs, type, locked, look) {
  const c = cvs.getContext('2d');
  const s = cvs.width;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, s, s);
  c.translate(s / 2, s / 2 + s * 0.06);
  c.scale(s * 0.33, s * 0.33);
  drawChar(c, type, false, look);
  if (locked) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#bfc5d2';
    c.fillRect(0, 0, s, s);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#6b7280';
    roundRect(c, s * 0.36, s * 0.5, s * 0.28, s * 0.22, s * 0.04);
    c.fill();
    c.strokeStyle = '#6b7280';
    c.lineWidth = s * 0.05;
    c.beginPath();
    c.arc(s * 0.5, s * 0.5, s * 0.09, Math.PI, 0);
    c.stroke();
  }
}

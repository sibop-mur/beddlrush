// Rappen und Power-ups (Einheit: 1 = Bandhöhe)
import { circle, ellipse, poly, roundRect, linearGradient, drawSignText } from './formen.js';

// Rappen je Welt: Farben und kleines Zeichen in der Mitte
const COIN_STYLES = {
  kuehl: { rim: '#5f8fb5', body: '#bfe0f7', core: '#eef9ff', ring: '#8fc2e6', em: 'snow' },
  nacht: { glow: 1 },
  markt: { em: 'leaf' },
  aktion: { rim: '#a5121f', em: 'pct' },
  xmas: { ring: '#c81d2b', em: 'star' },
  bayram: { rim: '#0d6e6a', ring: '#14918c', em: 'tulip' },
  drogerie: { rim: '#a8584d', body: '#e8a598', core: '#f8d6ce', ring: '#c97a6e', em: 'heart' },
};

function coinEmblem(c, em) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (em === 'snow') {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.022;
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      c.moveTo(Math.cos(a) * -0.075, Math.sin(a) * -0.075);
      c.lineTo(Math.cos(a) * 0.075, Math.sin(a) * 0.075);
    }
    c.stroke();
  } else if (em === 'leaf') {
    c.fillStyle = '#3f9b45';
    ellipse(c, 0, 0, 0.07, 0.035, -0.7);
    c.fill();
    c.strokeStyle = '#2e6b1f';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(-0.05, 0.045);
    c.lineTo(0.045, -0.04);
    c.stroke();
  } else if (em === 'pct') {
    drawSignText(c, '%', 0, 0, 0.1, 0.16, '#c81d2b');
  } else if (em === 'star') {
    c.fillStyle = '#c81d2b';
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 0.035 : 0.08;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
  } else if (em === 'tulip') {
    c.strokeStyle = '#2e9b4a';
    c.lineWidth = 0.016;
    c.beginPath();
    c.moveTo(0, 0.08);
    c.lineTo(0, 0);
    c.stroke();
    c.fillStyle = '#c8102e';
    c.beginPath();
    c.moveTo(-0.05, -0.06);
    c.lineTo(-0.025, -0.02);
    c.lineTo(0, -0.075);
    c.lineTo(0.025, -0.02);
    c.lineTo(0.05, -0.06);
    c.quadraticCurveTo(0.05, 0.02, 0, 0.02);
    c.quadraticCurveTo(-0.05, 0.02, -0.05, -0.06);
    c.fill();
  } else if (em === 'heart') {
    c.fillStyle = '#e0559a';
    c.beginPath();
    c.moveTo(0, 0.06);
    c.bezierCurveTo(-0.09, 0, -0.06, -0.08, 0, -0.035);
    c.bezierCurveTo(0.06, -0.08, 0.09, 0, 0, 0.06);
    c.fill();
  }
  c.restore();
}

// Hintergrundfarbe je Power-up
const PICKUP_COLORS = {
  lupe: '#d4efff',
  uhr: '#ece0ff',
  magnet: '#ffe1e1',
  schild: '#d5faf3',
  rakete: '#ffe3cf',
  feder: '#dcefff',
  x2: '#fff0b3',
};

// Das Symbol je Power-up
const PICKUPS = {
  lupe({ c }) {
    c.strokeStyle = '#1d5f8a';
    c.lineWidth = 0.055;
    c.beginPath();
    c.arc(-0.04, -0.04, 0.11, 0, 7);
    c.stroke();
    c.lineWidth = 0.07;
    c.beginPath();
    c.moveTo(0.05, 0.05);
    c.lineTo(0.15, 0.15);
    c.stroke();
  },

  magnet({ c }) {
    c.strokeStyle = '#d62828';
    c.lineWidth = 0.08;
    c.beginPath();
    c.moveTo(-0.11, -0.13);
    c.lineTo(-0.11, -0.01);
    c.arc(0, -0.01, 0.11, Math.PI, 0, true);
    c.lineTo(0.11, -0.13);
    c.stroke();
    c.strokeStyle = '#9aa3b2';
    c.beginPath();
    c.moveTo(-0.11, -0.13);
    c.lineTo(-0.11, -0.18);
    c.moveTo(0.11, -0.13);
    c.lineTo(0.11, -0.18);
    c.stroke();
  },

  schild({ c }) {
    const shape = k => {
      c.beginPath();
      c.moveTo(0, -0.19 * k);
      c.quadraticCurveTo(0.07 * k, -0.13 * k, 0.16 * k, -0.13 * k);
      c.quadraticCurveTo(0.18 * k, 0.1 * k, 0, 0.2 * k);
      c.quadraticCurveTo(-0.18 * k, 0.1 * k, -0.16 * k, -0.13 * k);
      c.quadraticCurveTo(-0.07 * k, -0.13 * k, 0, -0.19 * k);
      c.closePath();
    };
    c.lineJoin = 'round';
    c.fillStyle = '#0b7f73';
    shape(1.1);
    c.fill();
    c.fillStyle = '#ffffff';
    shape(0.96);
    c.fill();
    c.fillStyle = linearGradient(c, -0.12, -0.15, 0.12, 0.15, [
      [0, '#5eead4'],
      [1, '#0d9488'],
    ]);
    shape(0.8);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.042;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-0.06, -0.005);
    c.lineTo(-0.015, 0.045);
    c.lineTo(0.065, -0.055);
    c.stroke();
  },

  rakete({ c }) {
    c.save();
    c.rotate(0.785);
    c.fillStyle = '#ff8c1a';
    poly(c, [
      [-0.05, 0.12],
      [0.05, 0.12],
      [0, 0.22],
    ]);
    c.fill();
    c.fillStyle = '#ffd23f';
    poly(c, [
      [-0.03, 0.12],
      [0.03, 0.12],
      [0, 0.18],
    ]);
    c.fill();
    c.fillStyle = '#c81d2b';
    poly(c, [
      [-0.06, 0.04],
      [-0.12, 0.13],
      [-0.05, 0.11],
    ]);
    c.fill();
    poly(c, [
      [0.06, 0.04],
      [0.12, 0.13],
      [0.05, 0.11],
    ]);
    c.fill();
    c.fillStyle = '#eef1f5';
    c.beginPath();
    c.moveTo(-0.06, 0.12);
    c.lineTo(-0.06, -0.06);
    c.quadraticCurveTo(0, -0.2, 0.06, -0.06);
    c.lineTo(0.06, 0.12);
    c.closePath();
    c.fill();
    c.fillStyle = '#e63946';
    c.beginPath();
    c.moveTo(-0.06, -0.06);
    c.quadraticCurveTo(0, -0.2, 0.06, -0.06);
    c.closePath();
    c.fill();
    c.fillStyle = '#3a86ff';
    circle(c, 0, 0.01, 0.03);
    c.restore();
  },

  feder({ c }) {
    c.strokeStyle = '#2f9fe0';
    c.lineWidth = 0.035;
    c.beginPath();
    c.moveTo(-0.1, 0.14);
    for (let k = 0; k < 6; k++) c.lineTo(k % 2 ? -0.1 : 0.1, 0.1 - k * 0.045);
    c.lineTo(0, -0.13);
    c.stroke();
    c.fillStyle = '#14213d';
    roundRect(c, -0.13, -0.18, 0.26, 0.05, 0.02);
    c.fill();
    roundRect(c, -0.13, 0.13, 0.26, 0.05, 0.02);
    c.fill();
  },

  x2({ c }) {
    c.save();
    c.scale(0.01, 0.01);
    c.font = '800 30px "Baloo 2",system-ui,sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 6;
    c.strokeStyle = '#14213d';
    c.strokeText('x2', 0, 1);
    c.fillStyle = '#ff8c1a';
    c.fillText('x2', 0, 1);
    c.restore();
  },

  uhr({ c }) {
    c.fillStyle = '#7b4fd0';
    poly(c, [
      [-0.12, -0.16],
      [0.12, -0.16],
      [0, 0],
    ]);
    c.fill();
    poly(c, [
      [-0.12, 0.16],
      [0.12, 0.16],
      [0, 0],
    ]);
    c.fill();
    c.fillStyle = '#ffd23f';
    poly(c, [
      [-0.06, 0.13],
      [0.06, 0.13],
      [0, 0.05],
    ]);
    c.fill();
  },
};

// Pflaster (Drogerie): der Detektiv gibt auf
function drawPlaster(c, spin) {
  c.save();
  c.rotate(-0.5 + Math.sin(spin) * 0.1);
  c.fillStyle = 'rgba(224,85,154,.25)';
  circle(c, 0, 0, 0.3);
  c.fillStyle = '#f1c7a3';
  roundRect(c, -0.27, -0.09, 0.54, 0.18, 0.09);
  c.fill();
  c.strokeStyle = '#d9a47c';
  c.lineWidth = 0.015;
  c.stroke();
  c.fillStyle = '#fbe3cf';
  roundRect(c, -0.09, -0.075, 0.18, 0.15, 0.03);
  c.fill();
  c.fillStyle = '#d9a47c';
  for (const x of [-0.2, -0.15, 0.15, 0.2]) for (const y of [-0.03, 0.03]) circle(c, x, y, 0.012);
  c.restore();
}

// violette Mystery-Box
function drawMysteryBox(c, spin) {
  c.save();
  c.rotate(Math.sin(spin * 1.3) * 0.12);
  c.fillStyle = 'rgba(255,210,63,.35)';
  circle(c, 0, 0, 0.34 + 0.03 * Math.sin(spin * 3));
  c.fillStyle = '#5b2a9e';
  roundRect(c, -0.22, -0.14, 0.44, 0.36, 0.05);
  c.fill();
  c.fillStyle = '#8f50d9';
  roundRect(c, -0.25, -0.24, 0.5, 0.13, 0.04);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.fillRect(-0.035, -0.24, 0.07, 0.46);
  ellipse(c, -0.08, -0.28, 0.08, 0.05, 0.4);
  c.fill();
  ellipse(c, 0.08, -0.28, 0.08, 0.05, -0.4);
  c.fill();
  drawSignText(c, '?', -0.12, 0.05, 0.14, 0.14, '#fff');
  drawSignText(c, '?', 0.12, 0.05, 0.14, 0.14, '#fff');
  c.restore();
}

// Rappen, je nach Welt anders gefärbt und geprägt
function drawCoin(c, spin, world) {
  const y = (world && COIN_STYLES[world]) || {};
  if (y.glow) {
    c.fillStyle = 'rgba(255,214,90,.38)';
    circle(c, 0, 0, 0.3);
  }
  c.save();
  c.scale(0.25 + 0.75 * Math.abs(Math.cos(spin)), 1);
  c.fillStyle = y.rim || '#b07d00';
  circle(c, 0, 0, 0.2);
  c.fillStyle = y.body || '#f2b705';
  circle(c, 0, 0, 0.175);
  c.fillStyle = y.core || '#ffd54a';
  circle(c, 0, 0, 0.12);
  c.strokeStyle = y.ring || '#c99400';
  c.lineWidth = 0.025;
  c.beginPath();
  c.arc(0, 0, y.em ? 0.13 : 0.085, 0, 7);
  c.stroke();
  if (y.em) coinEmblem(c, y.em);
  c.fillStyle = 'rgba(255,255,255,.6)';
  ellipse(c, -0.06, -0.07, 0.04, 0.025, -0.6);
  c.fill();
  c.restore();
}

export function drawPickup(c, type, spin, world) {
  if (type === 'pflaster') return drawPlaster(c, spin);
  if (type === 'box') return drawMysteryBox(c, spin);
  if (type === 'coin') return drawCoin(c, spin, world);
  const pulse = 1 + 0.06 * Math.sin(spin * 2);
  c.save();
  c.scale(pulse, pulse);
  c.fillStyle = PICKUP_COLORS[type];
  c.strokeStyle = '#fff';
  c.lineWidth = 0.05;
  c.beginPath();
  c.arc(0, 0, 0.27, 0, 7);
  c.fill();
  c.stroke();
  c.lineCap = 'round';
  (PICKUPS[type] || PICKUPS.uhr)({ c });
  c.restore();
}

// Rappen (Einheit: 1 = Bandhöhe)
import { circle, ellipse, drawSignText } from './formen.js';
import { drawOrb } from './powerups.js';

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

// Alles, was auf Band oder Boden zum Einsammeln liegt
export function drawPickup(c, type, spin, world) {
  if (type === 'coin') drawCoin(c, spin, world);
  else drawOrb(c, type, spin);
}

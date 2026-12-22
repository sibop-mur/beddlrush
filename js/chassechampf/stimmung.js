// Chassechampf: So sieht der Laden aus, solange eine Durchsage gilt (Dunkelheit, Wind, nasser Boden, …)
import { ctx, W, H } from '../kern/leinwand.js';
import { hash, mod } from '../kern/helfer.js';
import { ellipse } from '../zeichnen/formen.js';
import { WORLD_W } from './regeln.js';
import { slingAt } from './physik.js';

// Dunkelheit in halber Auflösung, die Ränder der Lichter sind ohnehin weich
const SCALE = 0.5;
let dark = null;

function light(d, x, y, r) {
  const g = d.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,.8)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = g;
  d.fillRect(x - r, y - r, 2 * r, 2 * r);
}

export function drawDarkness(champ, v) {
  dark ||= document.createElement('canvas');
  const w = Math.round(W * SCALE);
  const h = Math.round(H * SCALE);
  if (dark.width !== w || dark.height !== h) {
    dark.width = w;
    dark.height = h;
  }
  const d = dark.getContext('2d');
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, w, h);
  d.fillStyle = 'rgba(8,12,32,.9)';
  d.fillRect(0, 0, w, h);
  d.scale(SCALE, SCALE);
  d.globalCompositeOperation = 'destination-out';
  const at = (x, y, r) => light(d, v.ox + x * v.s, v.gy - y * v.s, r * v.s);
  champ.f.forEach((f, by) => {
    // Taschenlampen flackern leicht
    const flicker = 1 + 0.03 * Math.sin(champ.t * 23 + by * 2) * Math.sin(champ.t * 7);
    at(f.x + f.dx, f.y, 1.9 * flicker);
    if (champ.turn === by) at(slingAt(f, by).x, 1.8, 1.9 * flicker);
  });
  for (const s of champ.shots) at(s.x, s.y, 1.7 + s.r);
  for (const c of champ.coupons) at(c.x, c.y, 0.7);
  ctx.drawImage(dark, 0, 0, W, H);
}

// Windstreifen, die durch den Laden ziehen (Welt-Einheiten)
export function drawWind(c, champ) {
  const { dir } = champ.event;
  c.lineCap = 'round';
  c.lineWidth = 0.055;
  for (let k = 0; k < 16; k++) {
    const speed = 5 + (hash(k, 1) % 40) / 10;
    const len = 0.7 + (hash(k, 2) % 10) / 10;
    const x = mod((hash(k, 3) % 1400) / 100 + champ.t * speed, WORLD_W + 4) - 2;
    const px = dir > 0 ? x : WORLD_W - x;
    const y = 1 + (hash(k, 4) % 75) / 10 + Math.sin(champ.t * 2 + k) * 0.12;
    c.strokeStyle = 'rgba(70,130,190,.6)';
    c.beginPath();
    c.moveTo(px - dir * len, -y);
    c.quadraticCurveTo(px - dir * len * 0.4, -y - 0.12, px, -y);
    c.stroke();
  }
}

// Boden frisch geputzt: glänzende Pfützen
export function drawWetFloor(c, champ) {
  for (const [x, w] of [
    [0.6, 1.1],
    [2.7, 0.7],
    [7.2, 0.8],
    [9.3, 1.1],
  ]) {
    c.fillStyle = 'rgba(120,200,255,.75)';
    ellipse(c, x, 0.14, w, 0.17);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)';
    ellipse(c, x - w * 0.35 + Math.sin(champ.t * 2 + x) * 0.06, 0.1, w * 0.25, 0.04);
    c.fill();
  }
}

// Leichtprodukte: Federn schweben herum
export function drawFeathers(c, champ) {
  for (let k = 0; k < 9; k++) {
    const x = 0.6 + k * 1.1 + Math.sin(champ.t * 1.1 + k * 2) * 0.35;
    const y = mod(8 - ((hash(k, 6) % 80) / 10 + champ.t * 0.45), 8);
    c.save();
    c.translate(x, -y);
    c.rotate(Math.sin(champ.t * 1.1 + k * 2) * 0.7);
    c.fillStyle = '#7f93b5';
    ellipse(c, 0, 0, 0.33, 0.13);
    c.fill();
    c.fillStyle = '#ffffff';
    ellipse(c, 0, 0, 0.3, 0.1);
    c.fill();
    c.strokeStyle = '#7f93b5';
    c.lineWidth = 0.03;
    c.beginPath();
    c.moveTo(-0.45, 0);
    c.lineTo(0.22, 0);
    c.stroke();
    c.restore();
  }
}

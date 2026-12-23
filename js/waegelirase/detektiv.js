// Wägelirase: Ladendetektiv zeichnen
import { clamp } from '../kern/helfer.js';
import { circle, ellipse, poly, roundRect, drawSignText } from '../zeichnen/formen.js';
import { camera, project } from './kamera.js';

// Sprechblase über dem Kopf
function drawHalt(c, st) {
  const q = project(st.detX, 2.12, st.det);
  if (q) {
    const w = q[2] * 0.62;
    const h = q[2] * 0.3;
    c.save();
    c.globalAlpha = Math.min(1, st.halt / 0.25);
    c.fillStyle = '#fff';
    c.strokeStyle = '#14213d';
    c.lineWidth = 2;
    roundRect(c, q[0] - w / 2, q[1] - h, w, h, h * 0.4);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(q[0] - w * 0.1, q[1] - 1);
    c.lineTo(q[0], q[1] + h * 0.35);
    c.lineTo(q[0] + w * 0.12, q[1] - 1);
    c.fill();
    drawSignText(c, 'Halt!', q[0], q[1] - h * 0.5, h * 0.42, w * 0.8, '#e63946');
    c.restore();
  }
}

// Beine
function drawLegs(c, sw, dir) {
  c.strokeStyle = '#1b2440';
  c.lineWidth = 0.15;
  for (const k of [-1, 1]) {
    const q = k * sw;
    c.beginPath();
    c.moveTo(k * 0.09, -0.9);
    c.lineTo(k * 0.09 + q * 0.16, -0.47);
    c.lineTo(k * 0.09 + q * 0.07, -0.06);
    c.stroke();
    c.fillStyle = '#111';
    ellipse(c, k * 0.09 + q * 0.07 + dir * 0.03, -0.03, 0.11, 0.05);
    c.fill();
  }
}

// Lichtkegel Richtung Wägeli, Arm und Taschenlampe
function drawFlashlight(c, dir) {
  const hx = dir * 0.33;
  const hy = -1.3;
  c.fillStyle = 'rgba(255,240,150,.28)';
  poly(c, [
    [hx, hy],
    [hx + dir * 1.5, hy - 0.42],
    [hx + dir * 1.5, hy + 0.36],
  ]);
  c.fill();
  // Arm vorne mit Taschenlampe
  c.strokeStyle = '#2b3d6b';
  c.lineWidth = 0.12;
  c.beginPath();
  c.moveTo(dir * 0.2, -1.42);
  c.lineTo(dir * 0.27, -1.33);
  c.lineTo(hx, hy);
  c.stroke();
  c.fillStyle = '#f1c27d';
  circle(c, hx, hy, 0.06);
  c.fillStyle = '#14213d';
  roundRect(c, hx - 0.02 + (dir > 0 ? 0 : -0.14), hy - 0.04, 0.16, 0.08, 0.02);
  c.fill();
  c.fillStyle = '#fff6b0';
  c.fillRect(hx + (dir > 0 ? 0.14 : -0.16), hy - 0.045, 0.02, 0.09);
}

// Kopf mit Mütze, Schnauz und strengem Blick zum Wägeli
function drawHead(c, dir) {
  c.fillStyle = '#f1c27d';
  circle(c, 0, -1.73, 0.2);
  c.fillStyle = '#1f2d52';
  c.beginPath();
  c.arc(0, -1.79, 0.2, Math.PI, 0);
  c.fill();
  roundRect(c, -0.22, -1.82, 0.44, 0.07, 0.03);
  c.fill();
  ellipse(c, dir * 0.15, -1.77, 0.13, 0.035);
  c.fill();
  c.fillStyle = '#ffd23f';
  circle(c, 0, -1.9, 0.035);
  c.fillStyle = '#fff';
  circle(c, -0.07, -1.71, 0.05);
  circle(c, 0.07, -1.71, 0.05);
  c.fillStyle = '#1d1d1d';
  circle(c, -0.07 + dir * 0.022, -1.71, 0.026);
  circle(c, 0.07 + dir * 0.022, -1.71, 0.026);
  c.strokeStyle = '#3b2412';
  c.lineWidth = 0.025;
  c.beginPath();
  c.moveTo(-0.12, -1.79);
  c.lineTo(-0.03, -1.76);
  c.moveTo(0.12, -1.79);
  c.lineTo(0.03, -1.76);
  c.stroke();
  c.fillStyle = '#5a3a1a';
  ellipse(c, -0.055, -1.615, 0.07, 0.028, 0.25);
  c.fill();
  ellipse(c, 0.055, -1.615, 0.07, 0.028, -0.25);
  c.fill();
  c.fillStyle = '#7a1f1f';
  ellipse(c, 0, -1.56, 0.035, 0.03);
  c.fill();
}

// Der ganze Detektiv in Metern, Boden bei 0; sw = Schwung der Beine (-1 bis 1), dir = Blickrichtung
export function paintDetective(c, sw, dir) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = 'rgba(0,0,0,.2)';
  ellipse(c, 0, 0, 0.32, 0.07);
  c.fill();
  drawLegs(c, sw, dir);
  // Arm hinten
  c.strokeStyle = '#22335c';
  c.lineWidth = 0.12;
  c.beginPath();
  c.moveTo(-dir * 0.2, -1.42);
  c.lineTo(-dir * (0.27 + sw * 0.05), -1.22);
  c.lineTo(-dir * (0.24 - sw * 0.07), -1.04);
  c.stroke();
  // Jacke
  c.fillStyle = '#2b3d6b';
  roundRect(c, -0.25, -1.52, 0.5, 0.7, 0.13);
  c.fill();
  c.fillStyle = '#1f2d52';
  c.fillRect(-0.02, -1.48, 0.04, 0.62);
  c.fillStyle = '#ffd23f';
  circle(c, dir * -0.12, -1.3, 0.045);
  drawFlashlight(c, dir);
  drawHead(c, dir);
}

// Er rennt neben dem Wägeli her, wenn du gestolpert bist
export function drawDetective(c, st) {
  if (st.det < camera.n + 0.6) return;
  const f = project(st.detX, 0, st.det);
  if (!f) return;
  const s = f[2];
  const stride = st.phase === 'play' ? st.t * 13 : st.phase === 'dead' ? st.deadT * 8 : 0;
  c.save();
  c.globalAlpha = clamp((st.det - camera.n - 0.6) / 1.2, 0, 1);
  c.translate(f[0], f[1]);
  c.scale(s, s);
  paintDetective(c, Math.sin(stride), -st.detSide);
  c.restore();
  if (st.halt > 0) drawHalt(c, st);
}

// BeddlBattle: Gemeinheiten. Wer im Rennen ein Säckli holt, schickt dem anderen sofort Joghurt, Dunkelheit, einen Karton
// oder im Wägelirase eine Panne beim Lenken (siehe pannen.js).
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { drawBanner, shakeBy, showBanner } from '../kern/effekte.js';
import { audio, arpeggio, beep, noiseHit } from '../ton/ton.js';
import { circle } from '../zeichnen/formen.js';
import { send } from './runde.js';

const SPLAT_TIME = 3.8; // s, dann ist der Joghurt von selber weg
const DARK_TIME = 3.2;

export const NASTY = {
  joghurt: { n: 'Joghurt' },
  licht: { n: 'Licht aus' },
  karton: { n: 'Karton' },
  seife: { n: 'Seifenboden' },
  einkauf: { n: 'Grosseinkauf' },
};

let splats = [];
export let dark = 0; // so lange ist es noch dunkel
let shade = 0; // wie dunkel gerade, geht sanft auf und ab

export function resetNasty() {
  splats = [];
  dark = shade = 0;
}

// eigenes Säckli geholt
export function sendNasty(k) {
  send({ g: k });
  showBanner(`${NASTY[k].n} für ${battle.foe.n}!`);
  arpeggio([880, 1175, 1568], 60, 0.06);
}

// Säckli vom Gegenüber; dropBox: so stellt dieses Spiel einen Karton in den Weg
export function takeNasty(k, dropBox) {
  if (!NASTY[k]) return;
  showBanner(`${NASTY[k].n} von ${battle.foe.n}!`);
  buzz(60);
  if (k === 'joghurt') {
    splats.push(...Array.from({ length: 6 }, (_, i) => newSplat(i)));
    if (audio) noiseHit(audio.currentTime + 0.01, 700, 0.18, 0.14, 'lowpass');
    beep(240, 0.2, 'sine', 0.09, 90);
    shakeBy(0.2);
  } else if (k === 'licht') {
    dark = DARK_TIME;
    beep(300, 0.35, 'sawtooth', 0.04, 60);
  } else {
    dropBox();
    beep(150, 0.18, 'square', 0.06, 70);
  }
}

// Kleckse verteilen sich über die Mitte des Bildes, wo man hinschauen muss
function newSplat(i) {
  const r = Math.min(W, H) * (0.1 + Math.random() * 0.055);
  return {
    x: W * (0.18 + 0.32 * (i % 3)) + (Math.random() - 0.5) * W * 0.14,
    y: H * (0.3 + 0.24 * Math.floor(i / 3)) + (Math.random() - 0.5) * H * 0.1,
    r,
    col: randomOf(['#ffd9ea', '#fff3f8', '#ffc4de']),
    age: -0.05 * i,
    left: 1, // so viel klebt noch, wischen putzt es weg
    dots: Array.from({ length: 9 }, () => [
      Math.random() * 7,
      0.75 + Math.random() * 0.55,
      0.12 + Math.random() * 0.22,
    ]),
  };
}

// Finger wischt über (x, y)
export function wipe(x, y) {
  for (const s of splats) if (Math.hypot(s.x - x, s.y - y) < s.r * 1.25) s.left -= 0.22;
}

export function updateNasty(dt) {
  for (const s of splats) {
    s.age += dt;
    s.y += s.age > 0.6 ? dt * 7 : 0; // läuft langsam hinunter
  }
  splats = splats.filter(s => s.age < SPLAT_TIME && s.left > 0);
  dark = Math.max(0, dark - dt);
  shade += ((dark > 0 ? 1 : 0) - shade) * Math.min(1, dt * 7);
}

// Joghurt auf dem Bildschirm und darüber die Meldung, von wem er kommt
export function drawSplats(bannerY) {
  for (const s of splats) {
    if (s.age < 0) continue;
    const pop = REDUCED_MOTION ? 1 : Math.min(1, s.age / 0.12);
    ctx.globalAlpha = 0.94 * clamp((SPLAT_TIME - s.age) / 1.2, 0, 1) * clamp(s.left + 0.25, 0, 1);
    ctx.fillStyle = s.col;
    const r = s.r * pop * (0.55 + 0.45 * s.left);
    circle(ctx, s.x, s.y, r);
    for (const [a, d, q] of s.dots) circle(ctx, s.x + Math.cos(a) * r * d, s.y + Math.sin(a) * r * d, r * q);
    ctx.fillStyle = 'rgba(226,60,110,.75)';
    for (const [a, d, q] of s.dots.slice(0, 3)) {
      circle(ctx, s.x + Math.cos(a) * r * d * 0.5, s.y + Math.sin(a) * r * d * 0.5, r * q * 0.5);
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    circle(ctx, s.x - r * 0.35, s.y - r * 0.4, r * 0.16);
  }
  ctx.globalAlpha = 1;
  drawBanner(bannerY);
}

// Licht aus, nur rund um (x, y) sieht man noch etwas
let darkCanvas = null;
export function drawDark(x, y, r) {
  if (shade < 0.02) return;
  darkCanvas ||= document.createElement('canvas');
  const [w, h] = [Math.round(W * dpr), Math.round(H * dpr)];
  if (darkCanvas.width !== w || darkCanvas.height !== h) Object.assign(darkCanvas, { width: w, height: h });
  const d = darkCanvas.getContext('2d');
  d.setTransform(dpr, 0, 0, dpr, 0, 0);
  d.globalCompositeOperation = 'copy';
  d.fillStyle = 'rgba(8,12,32,.95)';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const g = d.createRadialGradient(x, y, r * 0.3, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = g;
  d.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = shade;
  ctx.drawImage(darkCanvas, 0, 0, W, H);
  ctx.globalAlpha = 1;
}

// Intro beim ersten Öffnen am Tag, ein Tipp oder eine Taste überspringt es
import { $, REDUCED_MOTION } from '../kern/dom.js';
import { dpr } from '../kern/leinwand.js';
import { load, store } from '../kern/speicher.js';
import { DURATION, REVEAL, drawIntro } from './bild.js';

const box = $('intro');
const canvas = box.querySelector('canvas');
const c = canvas.getContext('2d');
const heading = document.querySelector('#modes h2');

let time = -1; // läuft ab 0, -1 = kein Intro
let leaving = false;

// Solange das Intro alles verdeckt, muss dahinter nichts gezeichnet werden
export const introCovers = () => time >= 0 && time < REVEAL && !leaving;

export function closeIntro() {
  time = -1;
  box.hidden = true;
  heading.style.opacity = '';
  removeEventListener('keydown', onKey, true);
}

function skip() {
  if (leaving || time < 0) return;
  leaving = true;
  heading.style.opacity = '';
  box.classList.add('weg');
  setTimeout(closeIntro, 200);
}

function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  skip();
}

// Lage des Titels in der Spielauswahl, auf der Leinwand gemessen. Liegt ein Fenster darüber, gibt es kein Ziel
function titleSpot(r) {
  if ($('modes').hidden || !$('news').hidden) return null;
  const range = document.createRange();
  range.selectNodeContents(heading);
  const q = range.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(heading).fontSize);
  c.font = `800 ${size}px "Baloo 2",system-ui,sans-serif`;
  return { x: q.left + q.width / 2 - r.left, y: q.top + c.measureText('B').fontBoundingBoxAscent - r.top, size };
}

function paint() {
  const r = box.getBoundingClientRect();
  const w = Math.round(r.width * dpr);
  const h = Math.round(r.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const title = time < REVEAL ? null : titleSpot(r);
  drawIntro(c, r.width, r.height, dpr, time, title);
}

// Einmal pro Kalendertag. Testseiten zeigen es mit introImmer in config.js bei jedem Öffnen
function seenToday() {
  const today = new Date().toDateString();
  if (load('beddlrush-intro') === today && !window.BEDDL_CONFIG?.introImmer) return true;
  store('beddlrush-intro', today);
  return false;
}

export function playIntro() {
  if (REDUCED_MOTION || seenToday()) {
    closeIntro();
    return;
  }
  time = 0;
  heading.style.opacity = 0; // das Logo landet dort, sonst sieht man es doppelt
  box.addEventListener('pointerdown', skip);
  addEventListener('keydown', onKey, true);
  let last = 0;
  const frame = now => {
    if (time < 0) return;
    // nach einem Ruckler dort weiterfahren statt springen
    if (last && !leaving) time += Math.min(0.05, (now - last) / 1000);
    last = now;
    if (time >= DURATION) {
      closeIntro();
      return;
    }
    try {
      paint();
    } catch (e) {
      closeIntro(); // das Spiel darf nie hinter dem Intro hängen bleiben
      return;
    }
    requestAnimationFrame(frame);
  };
  // Türen sofort zeigen, losgehen sobald die Schrift da ist
  try {
    paint();
    box.style.background = 'none'; // ab jetzt deckt das Bild, am Schluss scheint die Auswahl durch
  } catch (e) {
    closeIntro();
    return;
  }
  const font = document.fonts?.ready ?? Promise.resolve();
  Promise.race([font, new Promise(ok => setTimeout(ok, 600))]).then(() => requestAnimationFrame(frame));
}

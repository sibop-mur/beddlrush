// Passwort-Fenster vor dem geheimen Spiel
import { $, focusSoon } from '../kern/dom.js';
import { load, store } from '../kern/speicher.js';
import { unlockAudio, beep, arpeggio } from '../ton/ton.js';
import { circle, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawModePreviews } from '../ui/vorschau.js';
import { pickMode } from '../ui/auswahl.js';

// Nur ein Spass, kein echter Schutz: verglichen wird ein kurzer Prüfwert, damit das Wort nicht offen im Code steht.
const SECRET_KEY = 'beddlrush-secret';
const SECRET_HASH = 2715596726;

const textHash = t => {
  let h = 2166136261;
  for (const ch of t) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
};
export let secretOpen = load(SECRET_KEY) === '1';
let lockTries = 0;

const LOCK_ANSWERS = [
  'Falsch! Der Ladendetektiv schaut schon.',
  'Nope. Nochmal?',
  'Netter Versuch!',
  'Zugang verweigert.',
  'Hmm, nein.',
];

function drawLock(c, open) {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#c9ced8';
  c.lineWidth = 0.13;
  c.beginPath();
  if (open) c.arc(0.3, -0.2, 0.28, Math.PI * 1.05, 0);
  else c.arc(0, -0.2, 0.28, Math.PI, 0);
  c.lineTo(open ? 0.58 : 0.28, 0.05);
  if (!open) {
    c.moveTo(-0.28, -0.2);
    c.lineTo(-0.28, 0.05);
  }
  c.stroke();
  c.fillStyle = '#ffd23f';
  roundRect(c, -0.45, 0, 0.9, 0.7, 0.12);
  c.fill();
  c.fillStyle = '#e0a800';
  roundRect(c, -0.45, 0.52, 0.9, 0.18, 0.08);
  c.fill();
  c.fillStyle = '#14213d';
  circle(c, 0, 0.26, 0.09);
  c.fillRect(-0.035, 0.28, 0.07, 0.2);
  c.restore();
}

export function previewSecret(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2b1d52');
  g.addColorStop(1, '#14213d');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (const [x, y, r] of [
    [0.14, 0.2, 0.012],
    [0.85, 0.16, 0.016],
    [0.78, 0.8, 0.012],
    [0.2, 0.78, 0.016],
    [0.5, 0.12, 0.01],
    [0.92, 0.5, 0.01],
    [0.07, 0.5, 0.012],
  ]) {
    circle(c, w * x, h * y, h * r * 2);
  }
  c.save();
  c.translate(w * 0.5, h * 0.5);
  c.scale(h * 0.62, h * 0.62);
  drawLock(c, secretOpen);
  c.restore();
  if (!secretOpen) {
    drawTextOn(c, '?', w * 0.16, h * 0.42, h * 0.26, '#8f50d9');
    drawTextOn(c, '?', w * 0.84, h * 0.58, h * 0.22, '#8f50d9');
  }
}

export function secretTile() {
  $('secS').textContent = secretOpen ? 'Entsperrt' : 'Nur mit Passwort';
}

function lockIcon(open) {
  const cv2 = $('lockC');
  const c = cv2.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 168, 168);
  c.translate(84, 84);
  c.scale(120, 120);
  drawLock(c, open);
}

export function openLock() {
  lockTries = 0;
  $('lockMsg').textContent = '';
  $('lockMsg').className = '';
  $('lockIn').value = '';
  $('lockIn').disabled = false;
  lockIcon(false);
  $('lock').hidden = false;
  focusSoon('lockIn', 60);
}

export function closeLock() {
  $('lock').hidden = true;
}

export function tryLock() {
  const v = $('lockIn').value.trim();
  const m = $('lockMsg');
  if (!v) return;
  if (textHash(v) === SECRET_HASH) {
    secretOpen = true;
    store(SECRET_KEY, '1');
    m.className = 'ok';
    m.textContent = 'Zugang gewährt!';
    $('lockIn').disabled = true;
    lockIcon(true);
    unlockAudio();
    arpeggio([523, 659, 784, 1047], 80, 0.06);
    secretTile();
    setTimeout(() => {
      closeLock();
      drawModePreviews();
      pickMode('duell');
    }, 900);
    return;
  }
  lockTries++;
  const card = $('lock').querySelector('.card');
  card.classList.remove('shake');
  void card.offsetWidth;
  card.classList.add('shake');
  unlockAudio();
  beep(160, 0.25, 'square', 0.05, 110);
  m.className = '';
  m.textContent =
    textHash(v.toLowerCase()) === SECRET_HASH
      ? 'Fast! Aber alles klein schreiben.'
      : lockTries >= 5
        ? 'Tipp: Wie heisst dieses Spiel?'
        : LOCK_ANSWERS[(lockTries - 1) % LOCK_ANSWERS.length];
  $('lockIn').select();
}

// Score teilen: Bild mit Figur und Punkten, verschickt über das Teilen-Menü des Handys (WhatsApp usw.)
import { $, focusSoon } from '../kern/dom.js';
import { band, mode, games } from '../kern/zustand.js';
import { circle, roundRect, drawSignText } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { savedName } from '../rangliste/eintragen.js';
import { challengeText } from './forderung.js';

const SIZE = 1080;
const COLORS = {
  band: ['#ffb35c', '#ff8c1a'],
  wagen: ['#5cc8ff', '#1f7fd1'],
  duell: ['#ffd76a', '#f0a500'],
  kampf: ['#ff9d8a', '#e2483d'],
};

let card = null; // { round, m: Spiel, blob: Promise } zur letzten Runde
let imageUrl = '';

function drawCard({ pts, detail, record, char }) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const c = cv.getContext('2d');
  const mid = SIZE / 2;
  const [light, dark] = COLORS[mode];
  c.fillStyle = light;
  c.fillRect(0, 0, SIZE, SIZE);
  // Strahlen hinter der Figur
  c.fillStyle = dark;
  c.globalAlpha = 0.45;
  for (let k = 0; k < 12; k++) {
    c.beginPath();
    c.moveTo(mid, 410);
    c.arc(mid, 410, 1100, (k * Math.PI) / 6, (k * Math.PI) / 6 + Math.PI / 12);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = '#14213d';
  c.fillRect(0, 0, SIZE, 150);
  drawSignText(c, 'BeddlRush', 270, 76, 56, 420, '#ffffff');
  drawSignText(c, games[mode].name, 800, 76, 42, 420, '#ffb35c');
  c.fillStyle = 'rgba(255,255,255,.85)';
  circle(c, mid, 410, 225);
  c.save();
  c.translate(mid, 430);
  c.scale(150, 150);
  drawChar(c, char, false);
  c.restore();
  if (record) {
    c.save();
    c.translate(815, 255);
    c.rotate(0.12);
    c.fillStyle = '#e63946';
    roundRect(c, -190, -48, 380, 96, 48);
    c.fill();
    drawSignText(c, 'Neuer Rekord!', 0, 0, 34, 320, '#ffffff');
    c.restore();
  }
  c.fillStyle = '#ffffff';
  roundRect(c, 90, 665, SIZE - 180, 255, 40);
  c.fill();
  drawSignText(c, `${pts} Punkte`, mid, 755, 82, 780, '#14213d');
  drawSignText(c, detail, mid, 868, 34, 780, '#5b6475');
  c.fillStyle = '#14213d';
  c.fillRect(0, 960, SIZE, 120);
  drawSignText(c, 'Schaffst du mehr?  sibop-mur.github.io/beddlrush', mid, 1020, 29, 980, '#ffffff');
  return cv;
}

// Knopf zum Teilen: die eigene Figur demonstriert mit einem Schild
function drawButton(char) {
  const cv = $('share').querySelector('canvas');
  const W = 96;
  const H = 76;
  cv.width = W * 3;
  cv.height = H * 3;
  const c = cv.getContext('2d');
  c.scale(3, 3);
  c.save();
  c.translate(66, 60);
  c.rotate(0.16);
  c.strokeStyle = '#8a5a2b';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 8);
  c.lineTo(0, -24);
  c.stroke();
  c.fillStyle = '#ffe14d';
  c.strokeStyle = '#14213d';
  c.lineWidth = 2.5;
  roundRect(c, -19, -53, 38, 36, 7);
  c.fill();
  c.stroke();
  // das übliche Teilen-Zeichen: Pfeil aus der Schachtel
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(0, -29);
  c.lineTo(0, -47);
  c.moveTo(-5.5, -42);
  c.lineTo(0, -47.5);
  c.lineTo(5.5, -42);
  c.moveTo(-6, -36);
  c.lineTo(-10, -36);
  c.lineTo(-10, -23.5);
  c.lineTo(10, -23.5);
  c.lineTo(10, -36);
  c.lineTo(6, -36);
  c.stroke();
  c.restore();
  c.translate(32, 47);
  c.scale(24, 24);
  drawChar(c, char, false);
}

// Nach der Runde vorbereiten: Das Teilen-Menü öffnet sich nur direkt nach dem Tippen, das Bild muss dann fertig sein
export function prepareShare(result) {
  card = null;
  $('share').hidden = !(result.pts > 0);
  if (!(result.pts > 0)) return;
  drawButton(band.char);
  const round = { ...result, char: band.char };
  card = {
    round,
    m: mode,
    blob: new Promise(done => {
      try {
        drawCard(round).toBlob(done, 'image/png');
      } catch (e) {
        done(null);
      }
    }),
  };
}

export async function shareScore() {
  if (!card) return;
  const { round, m, blob } = card;
  const text = challengeText(round, m, savedName()); // der Name kommt oft erst nach der Runde
  const image = await blob;
  try {
    if (navigator.share) {
      const files = image ? [new File([image], 'beddlrush.png', { type: 'image/png' })] : [];
      const withImage = files.length && navigator.canShare?.({ files });
      await navigator.share(withImage ? { files, text } : { text });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return; // Person hat das Menü geschlossen
  }
  openShareWindow(text, image);
}

// Ersatz, wenn der Browser kein Teilen-Menü hat (zum Beispiel am Computer)
function openShareWindow(text, image) {
  URL.revokeObjectURL(imageUrl);
  imageUrl = image ? URL.createObjectURL(image) : '';
  $('shImg').hidden = $('shSave').hidden = !image;
  $('shImg').src = $('shSave').href = imageUrl;
  $('shText').value = text;
  $('shCopy').textContent = 'Text kopieren';
  $('shareW').hidden = false;
  $('shareW').scrollTop = 0;
  focusSoon('shOk', 50, { preventScroll: true });
}

export async function copyShareText() {
  try {
    await navigator.clipboard.writeText($('shText').value);
    $('shCopy').textContent = 'Kopiert ✓';
  } catch (e) {
    // Zwischenablage gesperrt: Text markieren, damit man ihn von Hand kopieren kann
    $('shText').focus();
    $('shText').select();
  }
}

export function closeShareWindow() {
  $('shareW').hidden = true;
  focusSoon('share', 50, { preventScroll: true });
}

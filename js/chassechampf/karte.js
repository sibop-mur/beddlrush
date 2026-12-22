// Chassechampf: Karte in der Mitte. Zeigt vor jedem Kampf, wo man steht, und kündigt Durchsagen an.
import { $ } from '../kern/dom.js';
import { circle, poly, roundRect } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { TRAITS, RIVAL_COUNT, rivalAt } from './regeln.js';
import { EVENTS, infoOf } from './durchsagen.js';

const SIZE = 104;

function newCanvas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  return [cv, cv.getContext('2d')];
}

function fill(title, name, info) {
  $('chCardK').textContent = title;
  $('chCardN').textContent = name;
  $('chCardI').textContent = info;
}

// Leiter: Lehrling, Filialleiter, Chef und dahinter die Konzernchefs
function ladder(wins, cast) {
  const el = $('chLad');
  el.textContent = '';
  for (let k = 0; k <= RIVAL_COUNT; k++) {
    const last = k === RIVAL_COUNT;
    const now = last ? wins >= k : wins === k;
    const li = document.createElement('li');
    li.className = now ? 'now' : wins > k ? 'done' : '';
    const [cv, c] = newCanvas();
    c.translate(SIZE / 2, SIZE * 0.6);
    c.scale(SIZE * 0.27, SIZE * 0.27);
    drawChar(c, cast[k], wins > k && !last, rivalAt(k).look);
    const small = document.createElement('small');
    small.textContent = last ? 'Konzern' : rivalAt(k).n;
    li.append(cv, small);
    el.append(li);
  }
}

// Lautsprecher mit Schallwellen
function speaker() {
  const [cv, c] = newCanvas();
  c.scale(SIZE / 4, SIZE / 4);
  c.translate(1.7, 2);
  c.fillStyle = '#ff8c1a';
  roundRect(c, -1.2, -0.45, 0.75, 0.9, 0.15);
  c.fill();
  poly(c, [
    [-0.6, -0.42],
    [0.5, -1.1],
    [0.5, 1.1],
    [-0.6, 0.42],
  ]);
  c.fill();
  c.fillStyle = '#14213d';
  circle(c, 0.5, 0, 0.18);
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 0.2;
  c.lineCap = 'round';
  for (const r of [0.75, 1.25]) {
    c.beginPath();
    c.arc(0.5, 0, r, -0.7, 0.7);
    c.stroke();
  }
  return cv;
}

export function showFightCard(champ, rematch) {
  const { rival, char } = champ.f[1];
  ladder(champ.wins, champ.cast);
  const goal = champ.wins < RIVAL_COUNT ? `Kampf ${champ.wins + 1} von ${RIVAL_COUNT}` : `Kampf ${champ.wins + 1}`;
  const { n, info } = TRAITS[char];
  fill(rematch ? 'Revanche!' : goal, rival.n, [rival.note, `${n}: ${info}`].filter(Boolean).join(' '));
  $('chCard').hidden = false;
}

// Duell gegen Freunde: beide Figuren, wer beginnt und was die andere besonders kann
export function showDuelCard(champ) {
  const el = $('chLad');
  el.textContent = '';
  const { n } = champ.f[1].rival;
  champ.f.forEach((f, i) => {
    const li = document.createElement('li');
    li.className = champ.starter === i ? 'now' : 'duo';
    const [cv, c] = newCanvas();
    c.translate(SIZE / 2, SIZE * 0.6);
    c.scale(SIZE * 0.27, SIZE * 0.27);
    drawChar(c, f.char, false, f.look);
    const small = document.createElement('small');
    small.textContent = i ? n : 'Du';
    li.append(cv, small);
    el.append(li);
  });
  const { score, fight } = champ.net;
  const trait = TRAITS[champ.f[1].char];
  fill(
    fight ? `Kampf ${fight + 1} · ${score[0]} : ${score[1]}` : 'Wer zuerst zwei Kämpfe gewinnt',
    champ.starter ? `${n} beginnt` : 'Du beginnst',
    `${n} hat ${trait.n}: ${trait.info}`,
  );
  $('chCard').hidden = false;
}

export function showEventCard(ev) {
  $('chLad').textContent = '';
  const li = document.createElement('li');
  li.append(speaker());
  $('chLad').append(li);
  fill('Kasse 4, bitte!', EVENTS[ev.id].n, infoOf(ev));
  $('chCard').hidden = false;
}

export const hideCard = () => ($('chCard').hidden = true);

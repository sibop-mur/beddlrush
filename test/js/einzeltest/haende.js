// Einzeltest: Hände und Gedächtnis der automatischen Spieler. Sie tippen, wischen und ziehen wie eine Person
import { W, H } from '../kern/leinwand.js';
import { isLying, toScreen } from '../battle/arena.js';
import { battleGame } from '../battle/spiel.js';

export let skill = 0.7; // 0 = schusselig, 1 = fast perfekt
export let m = {}; // was sich der Computer in dieser Runde merkt

export function setSkill(level) {
  skill = level;
}

// Neue Runde: alles vergessen und den Finger vom Steuerkreis nehmen
export function forget() {
  if (m.stick) touch.up(5);
  m = {};
}

export const { touch } = battleGame;

export const rand = (a, b) => a + Math.random() * (b - a);
export const often = p => Math.random() < p;

// Streuung um null: meistens klein, selten gross
export function slip() {
  let q = 0;
  for (let k = 0; k < 6; k++) q += Math.random();
  return (q - 3) / 0.707;
}

// Überlegen: true, wenn eine zufällige Zeit zwischen a und b vorbei ist
export function thought(dt, a, b) {
  m.think = (m.think ?? rand(a, b)) - dt;
  if (m.think > 0) return false;
  m.think = null;
  return true;
}

export function tapAt(x, y, finger = 1) {
  touch.down(x, y, finger);
  touch.up(finger);
}
export const press = box => tapAt(box.x + box.w / 2, box.y + box.h / 2);

export function tapField(x, y) {
  tapAt(...toScreen(x, y));
}

export const hit = key => battleGame.key({ key, repeat: false, preventDefault() {} });

// Zieht den Finger in eine Richtung, wie auf dem Steuerkreis
export function pull(x, y) {
  const [bx, by] = [W / 2, H - 90];
  const len = Math.max(1, Math.hypot(x, y));
  if (!m.stick) touch.down(bx, by, 5);
  m.stick = true;
  touch.move(bx, by, 5);
  touch.move(bx + (x / len) * 42, by + (y / len) * 42, 5);
}

// dasselbe in eine Richtung im Feld, auch wenn es auf der Seite liegt
export const pullField = (x, y) => (isLying() ? pull(y, -x) : pull(x, y));

export function letGo() {
  if (m.stick) touch.up(5);
  m.stick = false;
}

// Fährt mit Schwung an einen Ort und bremst davor ab. Schusselige Spieler lenken ungenau
export function driveTo(c, [x, y], brake = 0.35) {
  const [dx, dy] = [x - c.x - c.vx * brake, y - c.y - c.vy * brake];
  const power = Math.min(1, Math.hypot(dx, dy) / 26);
  const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * (1.1 - skill);
  pull(Math.cos(a) * power, Math.sin(a) * power);
}

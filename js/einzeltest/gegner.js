// Einzeltest: lädt den Computergegner in einen unsichtbaren Rahmen und hält ihn im Takt der Seite
import { newCable } from './kabel.js';

const SIZE = [390, 640]; // so gross ist sein Bildschirm
const TOO_LONG = 12000; // ms

let loading = null; // Versprechen auf den Gegner
let cable = null;
let last = 0;

// Die Seite ohne Fenster und Bilder. Nichts von dem, was er macht, darf gespeichert werden oder das Handy vibrieren lassen
function page() {
  const main = document.querySelector('main').cloneNode(true);
  main.querySelectorAll('.modetest').forEach(el => el.remove());
  const scripts = ['produkte.js', 'produkte-de.js'].map(f => `<script src="${f}"></scr` + 'ipt>').join('');
  return `<!DOCTYPE html><meta charset="utf-8">
<style>body{margin:0}#stage{position:fixed;inset:0;overflow:hidden}</style>
<script>
window.BEDDL_CONFIG = {};
Storage.prototype.getItem = () => null;
Storage.prototype.setItem = Storage.prototype.removeItem = () => {};
Object.defineProperty(navigator, 'vibrate', { value: null });
Object.defineProperty(window, 'devicePixelRatio', { value: 1 });
</scr${'ipt'}>
<div id="intro"><canvas></canvas></div><div id="haW" hidden>${document.getElementById('haW').innerHTML}</div>
${main.outerHTML}${scripts}<script type="module" src="js/einzeltest/computer.js"></scr${'ipt'}>`;
}

export function loadComputer() {
  loading ??= new Promise((ready, fail) => {
    const frame = document.createElement('iframe');
    [frame.width, frame.height] = SIZE;
    frame.title = 'Computergegner';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    // sichtbar darf er nicht sein, weglassen kann man ihn aber auch nicht: Sonst hat er keine Grösse
    frame.style.cssText = 'position:fixed;left:-9999px;top:0;border:0;visibility:hidden;pointer-events:none';
    frame.ready = ready;
    frame.srcdoc = page();
    document.body.append(frame);
    setTimeout(() => {
      fail(new Error('Der Computergegner lädt nicht'));
    }, TOO_LONG);
  }).catch(e => {
    loading = null; // beim nächsten Mal nochmals versuchen
    throw e;
  });
  return loading;
}

// Spielt mit, bis die Seite ihren Raum schliesst
function run(computer, mine) {
  let met = false;
  last = performance.now();
  const step = t => {
    if (cable !== mine) return;
    if (met && !mine.used('h')) {
      cable = null;
      computer.leave();
      return;
    }
    requestAnimationFrame(step); // zuerst, damit er auch nach einem Fehler weiterspielt
    met ||= mine.used('h');
    const dt = Math.min(0.05, Math.max(0, t - last) / 1000);
    last = t;
    mine.tick(dt);
    computer.tick(dt);
  };
  requestAnimationFrame(step);
}

// Setzt den Computer an die andere Seite. Zurück kommt die Leitung für openRoom
export async function seatComputer({ level, char }) {
  const computer = await loadComputer();
  cable = newCable();
  computer.setLevel(level);
  computer.join({ connect: cable.plug('g'), char });
  run(computer, cable);
  return cable.plug('h');
}

export async function setLevel(level) {
  (await loadComputer()).setLevel(level);
}

// Sitzt gerade der Computer auf der anderen Seite?
export const computerSits = () => !!cable;

// Ton freischalten, wach halten und ganz abstellen.
//
// Wird das iPhone gesperrt, ruft jemand an oder spielt eine andere App etwas ab, stellt Safari unseren Ton ab. Danach meldet es
// manchmal «läuft», obwohl nichts zu hören ist: Die Uhr des Tons steht still. Einfaches Wecken reicht dann nicht, der Ton muss
// zuerst ganz schlafen gehen. Hilft auch das nicht, gibt es beim nächsten Tipp einen neuen Ton.

import { load, store } from '../kern/speicher.js';

export let audio = null;
export let speaker = null; // hier laufen alle Töne durch

// Der Knopf oben gilt für Musik und Geräusche. Früher war er nur für die Musik da, daher der Name im Speicher
const KEY = 'beddlrush-music';
export let soundOn = load(KEY) !== '0';

const STILL = 500; // steht die Uhr so lange (ms), läuft der Ton nicht wirklich
const PAUSE = 1000; // Zeit für einen Weckversuch (ms), der zweite bekommt doppelt so viel, ab dem dritten dreimal
const PATIENCE = 2; // nach mehr erfolglosen Versuchen gibt es beim nächsten Tipp einen neuen Ton

let clock = 0; // letzter Stand der Ton-Uhr
let movedAt = 0; // wann sie sich zuletzt bewegt hat
let started = false; // lief dieser Ton schon einmal?
let doubtful = false; // war weg: Ob er wieder zu hören ist, weiss nur, wer ihn neu startet
let nextTry = 0; // vorher kein neuer Weckversuch
let fails = 0; // Weckversuche am Stück ohne Erfolg

const ignore = () => {};

// Neuer Ausgang: Was sich angestaut hat, während der Ton weg war, soll nicht alles auf einmal losgehen
function newSpeaker() {
  speaker?.disconnect();
  speaker = audio.createGain();
  speaker.connect(audio.destination);
}

function create() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
  audio?.close().catch(ignore);
  const a = (audio = new (window.AudioContext || window.webkitAudioContext)());
  newSpeaker();
  const empty = a.createBufferSource();
  empty.buffer = a.createBuffer(1, 1, 22050);
  empty.connect(speaker);
  empty.start(0);
  a.addEventListener('statechange', () => {
    if (a === audio && a.state === 'interrupted') doubtful = true;
  });
  clock = a.currentTime;
  started = doubtful = false;
  nextTry = performance.now() + PAUSE;
  fails = 0;
}

// Schlafen legen und erst danach wecken
function restart() {
  const a = audio;
  const resume = () => {
    if (a === audio && !document.hidden) a.resume().catch(ignore);
  };
  newSpeaker();
  // Mitten in einem Unterbruch (Anruf, Wecker, Siri) nimmt Safari das Schlafenlegen nicht an
  if (a.state === 'interrupted') resume();
  else {
    a.suspend().then(() => {
      doubtful = false;
      resume();
    }, resume);
  }
}

// Läuft der Ton wirklich? Wenn nicht, wird er gleich geweckt
export function awake() {
  if (!audio) return false;
  const now = performance.now();
  if (audio.currentTime !== clock) {
    clock = audio.currentTime;
    movedAt = now;
    started = true;
  }
  if (started && !doubtful && audio.state === 'running' && now - movedAt < STILL) {
    fails = 0;
    return true;
  }
  if (now > nextTry) {
    fails++;
    nextTry = now + PAUSE * Math.min(fails, 3);
    // Lief er noch nie und schläft, hilft nur ein Tipp
    if (started || audio.state === 'running') restart();
  }
  return false;
}

// Bei jedem Tippen. Das allererste Mal erlauben Browser den Ton nur so
export function unlockAudio() {
  if (!soundOn) return;
  try {
    if (!audio || fails > PATIENCE) create();
    if (!awake() && !started && audio.state !== 'running') audio.resume().catch(ignore);
  } catch (e) {}
}

// Nur beim Tippen möglich. Ausgeschaltet gibt es gar keinen Ton mehr, dann bleibt es sicher still, und andere Musik auf dem
// Handy läuft weiter. Aus und wieder an holt den Ton auch dann zurück, wenn ihn das Handy verschluckt hat
export function setSound(on) {
  soundOn = on;
  store(KEY, on ? '1' : '0');
  if (on) {
    unlockAudio();
    return;
  }
  audio?.close().catch(ignore);
  audio = speaker = null;
}

// Handy weggelegt oder andere App offen: Ton richtig schlafen legen, dann stört er dort nicht und wacht nachher sauber auf
document.addEventListener('visibilitychange', () => {
  if (!audio) return;
  doubtful = true;
  if (document.hidden) audio.suspend().catch(ignore);
  else nextTry = performance.now() + 250; // Safari braucht nach dem Zurückkommen einen Moment
});

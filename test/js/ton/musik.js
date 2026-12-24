// Musik: kleine Chiptune-Schleifen, schneller je besser es läuft
import { $ } from '../kern/dom.js';
import { load, store } from '../kern/speicher.js';
import { mode, games } from '../kern/zustand.js';
import { audio, tone, noiseHit } from './ton.js';

export let musicOn = load('beddlrush-music') !== '0';
const MAIN_LEAD = [
  72, 0, 76, 79, 76, 0, 74, 72, 69, 0, 72, 74, 76, 0, 0, 0, 72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 69, 72, 0, 0, 0,
];
const MAIN_BASS = [48, 48, 45, 45, 41, 41, 43, 43];
const midiToHz = m => 440 * Math.pow(2, (m - 69) / 12);
let musicStep = 0;
let nextNoteAt = 0;

// Musik je Welt im Wägelirase: eigene Melodie, Klangfarbe, Tempo und Begleitung, Wechsel immer am Taktanfang
const TRACKS = {
  gang: { lead: MAIN_LEAD, bass: MAIN_BASS, wave: 'square', tempo: 1, hat: 1 },
  kuehl: {
    lead: [84, 0, 0, 88, 0, 0, 91, 0, 88, 0, 0, 86, 0, 0, 84, 0, 81, 0, 0, 84, 0, 0, 88, 0, 86, 0, 0, 0, 0, 0, 0, 0],
    bass: [48, 48, 52, 52, 45, 45, 43, 43],
    wave: 'sine',
    ring: 3,
    vol: 0.035,
    tempo: 0.9,
    hat: 0,
    glass: 1,
  },
  nacht: {
    lead: [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 71, 0, 0, 0, 69, 0, 0, 72, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 0, 0],
    bass: [45, 45, 41, 41, 43, 43, 40, 40],
    wave: 'triangle',
    vol: 0.03,
    tempo: 0.82,
    hat: 0,
    soft: 1,
  },
  markt: {
    lead: [
      77, 0, 81, 0, 84, 0, 81, 0, 82, 0, 79, 0, 76, 0, 72, 0, 77, 0, 81, 0, 84, 0, 86, 0, 84, 0, 81, 0, 77, 0, 0, 0,
    ],
    bass: [41, 41, 46, 46, 48, 48, 41, 41],
    wave: 'square',
    tempo: 1,
    hat: 0,
    oompah: 1,
    harm: 1,
  },
  aktion: {
    lead: [
      72, 74, 76, 72, 79, 0, 79, 0, 76, 77, 79, 76, 84, 0, 84, 0, 81, 79, 77, 76, 74, 0, 72, 0, 74, 76, 74, 72, 71, 0,
      72, 0,
    ],
    bass: [48, 48, 53, 53, 55, 55, 48, 48],
    wave: 'square',
    tempo: 1.14,
    hat: 1,
    clap: 1,
  },
  xmas: {
    lead: [
      79, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 76, 0, 0, 0, 79, 0, 79, 0, 83, 0, 81, 0, 79, 0, 76, 0, 79, 0, 0, 0,
    ],
    bass: [43, 43, 48, 48, 50, 50, 43, 43],
    wave: 'square',
    tempo: 1,
    hat: 0,
    bells: 1,
  },
  // Menü: leise Kaufhausmusik mit weichen Akkorden
  menu: {
    lead: [
      76, 0, 0, 79, 0, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0, 77, 0, 0, 81, 0, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0, 79, 0, 0,
      76, 0, 0, 74, 0, 72, 0, 0, 76, 0, 0, 0, 0, 77, 0, 0, 76, 0, 0, 72, 0, 74, 0, 0, 0, 0, 0, 71, 0,
    ],
    bass: [48, 55, 45, 52, 50, 57, 43, 50, 52, 59, 45, 52, 53, 48, 55, 43],
    // ein Akkord pro Takt
    chords: [
      [64, 67, 71],
      [60, 64, 67],
      [65, 69, 72],
      [65, 67, 71],
      [62, 67, 71],
      [60, 64, 67],
      [65, 69, 72],
      [65, 67, 71],
    ],
    wave: 'sine',
    ring: 3.2,
    vol: 0.012,
    low: 0.014,
    tempo: 0.76,
    hat: 0,
  },
  // Priis-Duell: verspielte Quiz-Melodie
  duell: {
    lead: [
      72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 77, 0, 81, 0, 77, 0, 76, 0, 79, 0, 84, 0, 79, 0, 77, 0, 74, 0, 72, 0, 0, 0,
    ],
    bass: [48, 48, 53, 53, 55, 55, 48, 48],
    wave: 'triangle',
    vol: 0.022,
    tempo: 0.92,
    hat: 1,
  },
  // Chassechampf: treibender Kampf-Beat
  kampf: {
    lead: [
      69, 0, 69, 72, 0, 69, 76, 0, 74, 0, 72, 74, 0, 72, 69, 0, 65, 0, 65, 69, 0, 65, 72, 0, 71, 0, 67, 71, 0, 74, 76,
      0,
    ],
    bass: [45, 45, 45, 45, 41, 41, 43, 43],
    wave: 'square',
    vol: 0.017,
    tempo: 1.08,
    hat: 1,
    clap: 1,
  },
  // Bayram: Hicaz-Tonleiter (D Es Fis G A B C) mit Darbuka-Rhythmus
  bayram: {
    lead: [
      69, 0, 70, 69, 66, 0, 67, 69, 70, 0, 72, 70, 69, 0, 0, 0, 69, 0, 70, 69, 66, 0, 63, 0, 66, 67, 66, 63, 62, 0, 0,
      0,
    ],
    bass: [50, 50, 50, 50, 48, 48, 50, 50],
    wave: 'square',
    vol: 0.018,
    tempo: 1.04,
    hat: 0,
    darb: 1,
  },
  // Drogerie: ruhige Spa-Musik mit Glöckchen
  drogerie: {
    lead: [76, 0, 0, 79, 0, 0, 83, 0, 81, 0, 0, 79, 0, 0, 76, 0, 74, 0, 0, 76, 0, 0, 79, 0, 81, 0, 0, 0, 0, 0, 0, 0],
    bass: [52, 52, 57, 57, 48, 48, 55, 55],
    wave: 'sine',
    ring: 2.5,
    vol: 0.032,
    tempo: 0.86,
    hat: 0,
    glass: 1,
    soft: 1,
  },
};

let currentTrack = TRACKS.gang;
let place = ''; // menu oder spiel, sonst leer

// plant alle 40 ms die nächsten Töne ein, name = was gerade laufen soll
export function musicTick(name) {
  try {
    if (!audio || !musicOn || !name || audio.state !== 'running') {
      nextNoteAt = 0;
      return;
    }
    const now = name === 'menu' ? 'menu' : 'spiel';
    if (now !== place) {
      // von vorn anfangen, nach einer Runde erst wenn deren Schlusston verklungen ist
      musicStep = 0;
      nextNoteAt = audio.currentTime + (place && now === 'menu' ? 1.5 : 0.05);
      place = now;
    }
    const lv = now === 'menu' ? 0 : games[mode].musicLevel();
    if (nextNoteAt < audio.currentTime) nextNoteAt = audio.currentTime + 0.05;
    while (nextNoteAt < audio.currentTime + 0.15) {
      if (musicStep % 16 === 0) currentTrack = TRACKS[name] || TRACKS.gang;
      const m = currentTrack;
      const step = 60 / (112 + lv * 6) / 2 / m.tempo;
      const n = m.lead[musicStep % m.lead.length];
      if (n) {
        tone(midiToHz(n), nextNoteAt, step * (m.ring || 1.6), m.wave, m.vol || 0.02);
        if (m.harm) tone(midiToHz(n - 4), nextNoteAt, step * 1.4, 'triangle', 0.012);
      }
      if (m.oompah) {
        if (musicStep % 2 === 0) {
          const r = m.bass[(musicStep >> 2) % 8];
          tone(
            midiToHz(musicStep % 4 === 0 ? r : r + 7),
            nextNoteAt,
            step * 1.2,
            'triangle',
            musicStep % 4 === 0 ? 0.06 : 0.035,
          );
        }
      } else if (musicStep % 4 === 0) {
        tone(
          midiToHz(m.bass[(musicStep >> 2) % m.bass.length]),
          nextNoteAt,
          step * (m.soft ? 6 : 3.5),
          'triangle',
          m.low || (m.soft ? 0.045 : 0.06),
        );
      }
      // Akkord auf der Eins und verschoben nach der Zwei, wie bei einer Bossa Nova
      if (m.chords && (musicStep % 8 === 0 || musicStep % 8 === 3)) {
        for (const k of m.chords[(musicStep >> 3) % m.chords.length]) {
          tone(midiToHz(k), nextNoteAt, step * 4, 'sine', 0.005);
        }
      }
      if (m.hat && musicStep % 2 === 1) tone(5200, nextNoteAt, 0.025, 'square', 0.005);
      if (m.glass && musicStep % 8 === 6) {
        tone(midiToHz(96 + [0, 4, 7][(musicStep >> 3) % 3]), nextNoteAt, 0.6, 'sine', 0.012);
      }
      if (m.clap && musicStep % 8 === 4) noiseHit(nextNoteAt, 1400, 0.09, 0.05, 'bandpass');
      if (m.bells) noiseHit(nextNoteAt, 7000, 0.06, musicStep % 2 ? 0.012 : 0.022);
      if (m.darb) {
        const b = musicStep % 8;
        if (b === 0 || b === 5) tone(95, nextNoteAt, 0.16, 'sine', 0.09);
        else if (b === 2 || b === 3 || b === 6) noiseHit(nextNoteAt, 2600, 0.05, b === 3 ? 0.02 : 0.035, 'bandpass');
      }
      if (m.soft && musicStep % 16 === 8) tone(midiToHz(57), nextNoteAt, step * 6, 'sine', 0.02);
      musicStep++;
      nextNoteAt += step;
    }
  } catch (e) {}
}

export function setMusic(on) {
  musicOn = on;
  $('music').setAttribute('aria-pressed', on);
  store('beddlrush-music', on ? '1' : '0');
}

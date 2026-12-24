// Auftritt jeder Figur, wenn sie aus dem Harass kommt. Dieselbe Bewegung sieht man zuerst als Schatten.
// pose(u): u läuft von 0 bis 1, zurück kommen Lage, Drehung und Streckung. (0, 0) ist ihr Platz auf dem Band
import { clamp } from '../kern/helfer.js';
import { circle, ellipse } from '../zeichnen/formen.js';

const part = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const soft = u => 1 - (1 - u) ** 3;
// schiesst kurz übers Ziel hinaus und federt zurück
const spring = u => (u >= 1 ? 1 : 1 - Math.cos(u * Math.PI * 2.5) * (1 - u) ** 2);
const wave = (u, n) => Math.sin(u * Math.PI * n);

const BELOW = 2.4; // so weit unten beginnt, wer aus dem Licht im Band aufsteigt

export const ENTRANCES = {
  // bricht aus der Schale
  nuss: {
    time: 1.25,
    pose(u) {
      const up = soft(part(u, 0, 0.3));
      const pop = part(u, 0.62, 1);
      const shiver = u > 0.3 && u < 0.62 ? Math.sin(u * 120) * 0.05 : 0;
      const s = pop ? 0.75 + 0.25 * spring(pop) : 0.75;
      return { y: BELOW * (1 - up), x: shiver, sx: s, sy: s };
    },
    extra(c, u) {
      const up = soft(part(u, 0, 0.3));
      const off = part(u, 0.62, 1);
      if (off >= 1) return;
      const shiver = u > 0.3 && u < 0.62 ? Math.sin(u * 120) * 0.05 : 0;
      for (const side of [-1, 1]) {
        c.save();
        c.globalAlpha = 1 - off;
        c.translate(side * off * 2.6 + shiver, BELOW * (1 - up) - off * 0.6 + off * off * 2.4);
        c.rotate(side * off * 2.4);
        c.beginPath();
        c.rect(side < 0 ? -1.3 : 0, -1.4, 1.3, 2.8);
        c.clip();
        c.fillStyle = '#7d5424';
        ellipse(c, 0, 0, 1.05, 1.3);
        c.fill();
        c.fillStyle = '#b9853f';
        ellipse(c, 0, 0, 0.95, 1.2);
        c.fill();
        c.strokeStyle = '#8a5f2b';
        c.lineWidth = 0.07;
        c.beginPath();
        for (let k = -2; k <= 2; k++) {
          c.moveTo(k * 0.36, -1.1);
          c.quadraticCurveTo(k * 0.5, 0, k * 0.36, 1.1);
        }
        c.stroke();
        c.restore();
      }
    },
    sounds: [
      [0.3, 'knack'],
      [0.62, 'krach'],
    ],
  },

  // kommt um die Ecke gerollt
  mand: {
    time: 1.15,
    pose(u) {
      const r = soft(part(u, 0, 0.75));
      const stop = part(u, 0.75, 1);
      return {
        x: -5.2 * (1 - r) + Math.sin(stop * Math.PI) * 0.25,
        rot: -(1 - r) * 11 + wave(stop, 2) * (1 - stop) * 0.3,
        sx: 1 + Math.sin(stop * Math.PI) * 0.14,
      };
    },
    sounds: [
      [0, 'roll'],
      [0.75, 'pop'],
    ],
  },

  // schlägt von oben ein
  baum: {
    time: 1.05,
    pose(u) {
      const fall = part(u, 0.1, 0.5);
      const land = part(u, 0.5, 1);
      const squash = Math.sin(Math.min(1, land * 2.4) * Math.PI) * 0.32 * (1 - land);
      return { y: -8 * (1 - fall * fall), sx: 1 + squash, sy: 1 - squash };
    },
    shake: 0.5,
    sounds: [
      [0.08, 'fall'],
      [0.5, 'donner'],
    ],
  },

  // springt heraus und zieht dreimal ein saures Gesicht
  zitr: {
    time: 1.35,
    pose(u) {
      const up = spring(part(u, 0, 0.4));
      const sour = part(u, 0.42, 1);
      const pull = Math.abs(wave(sour, 3)) * 0.24 * (1 - sour * 0.4);
      return { y: BELOW * (1 - up), sx: 1 - pull, sy: 1 + pull * 0.8, rot: wave(sour, 6) * 0.07 * (1 - sour) };
    },
    sounds: [
      [0, 'pop'],
      [0.45, 'sauer'],
      [0.64, 'sauer'],
      [0.83, 'sauer'],
    ],
  },

  // bohrt sich nach oben
  rueb: {
    time: 1.3,
    pose(u) {
      const up = part(u, 0, 0.78);
      const turn = (1 - up) ** 1.4 * 26;
      const end = part(u, 0.78, 1);
      return {
        y: BELOW * 1.25 * (1 - up) - Math.sin(end * Math.PI) * 0.45,
        x: up < 1 ? Math.sin(u * 90) * 0.04 : 0,
        sx: up < 1 ? Math.cos(turn) || 0.01 : 1,
      };
    },
    sounds: [
      [0, 'bohr'],
      [0.78, 'pop'],
    ],
  },

  // zwei Hüpfer
  chri: {
    time: 1.25,
    pose(u) {
      const hops = 3;
      const k = Math.min(hops - 1, Math.floor(u * hops));
      const v = u * hops - k;
      const high = [2.5, 1.25, 0.6][k];
      const squash = u < 1 && k > 0 ? Math.max(0, 1 - v * 6) * 0.22 : 0;
      return {
        x: 3.4 * (1 - soft(u)),
        y: -Math.sin(v * Math.PI) * high + (k ? 0 : 1.6 * (1 - v)),
        rot: Math.sin(u * 9) * 0.18 * (1 - u),
        sx: 1 + squash,
        sy: 1 - squash,
      };
    },
    sounds: [
      [0, 'hopp'],
      [0.33, 'hopp'],
      [0.66, 'hopp'],
    ],
  },

  // steigt klein heraus und pumpt sich auf
  brok: {
    time: 1.4,
    pose(u) {
      const up = soft(part(u, 0, 0.3));
      const a = spring(part(u, 0.34, 0.62));
      const b = spring(part(u, 0.66, 1));
      const s = 0.45 + 0.27 * a + 0.28 * b;
      return { y: BELOW * (1 - up), sx: s * (1 + 0.12 * Math.sin(part(u, 0.66, 1) * Math.PI)), sy: s };
    },
    sounds: [
      [0, 'pop'],
      [0.34, 'pump'],
      [0.66, 'pump'],
    ],
  },

  // der Kern springt heraus und wieder zurück
  avo: {
    time: 1.35,
    pose(u) {
      const up = spring(part(u, 0, 0.36));
      const back = part(u, 0.84, 1);
      return {
        y: BELOW * (1 - up) + Math.sin(back * Math.PI) * 0.16,
        sx: 1 + Math.sin(back * Math.PI) * 0.12,
        rot: wave(part(u, 0.36, 0.84), 2) * 0.1,
      };
    },
    extra(c, u) {
      const v = part(u, 0.36, 0.84);
      if (!v || v >= 1) return;
      const y = 0.48 - Math.sin(v * Math.PI) * 2.1;
      // Loch, solange der Kern weg ist
      c.fillStyle = '#c5d873';
      circle(c, 0, 0.5, 0.38);
      c.save();
      c.translate(0, y);
      c.rotate(v * 12);
      c.fillStyle = '#5e3414';
      circle(c, 0, 0, 0.37);
      c.fillStyle = '#8a5226';
      circle(c, 0, -0.02, 0.32);
      c.fillStyle = 'rgba(255,255,255,.45)';
      circle(c, -0.12, -0.14, 0.07);
      c.restore();
    },
    sounds: [
      [0, 'pop'],
      [0.36, 'hopp'],
      [0.84, 'knack'],
    ],
  },

  // rollt sich aus wie frisch gedruckt
  zett: {
    time: 1.2,
    pose(u) {
      const out = part(u, 0.12, 0.8);
      const steps = Math.min(1, Math.floor(out * 9 + 0.6) / 9); // ruckelt wie ein Drucker
      const end = part(u, 0.8, 1);
      const sy = Math.max(0.04, steps);
      return {
        y: -1.05 * (1 - sy) + BELOW * (1 - soft(part(u, 0, 0.12))),
        sy: sy * (1 + 0.12 * wave(end, 2) * (1 - end)),
        rot: wave(end, 3) * 0.09 * (1 - end),
      };
    },
    sounds: [
      [0.12, 'druck'],
      [0.82, 'pop'],
    ],
  },

  // segelt wie ein Blatt herunter und verliert Brösmeli
  gipf: {
    time: 1.7,
    pose(u) {
      const f = part(u, 0, 0.82);
      const land = part(u, 0.82, 1);
      const squash = Math.sin(land * Math.PI) * 0.1;
      return {
        x: Math.sin(f * Math.PI * 3) * 1.3 * (1 - f),
        y: -3.6 * (1 - f),
        rot: Math.cos(f * Math.PI * 3) * 0.5 * (1 - f) + wave(land, 2) * (1 - land) * 0.18,
        sx: 1 + squash,
        sy: 1 - squash,
      };
    },
    extra(c, u) {
      c.fillStyle = '#e2a04a';
      for (let k = 0; k < 11; k++) {
        const born = 0.1 + k * 0.065;
        const v = part(u, born, born + 0.34);
        if (!v || v >= 1) continue;
        const f = part(born, 0, 0.82);
        c.globalAlpha = 1 - v;
        ellipse(
          c,
          Math.sin(f * Math.PI * 3) * 1.3 * (1 - f) + Math.sin(k * 7) * 0.7,
          -3.6 * (1 - f) + 0.6 + v * 1.8,
          0.09 + (k % 3) * 0.025,
          0.06,
          k + v * 5,
        );
        c.fill();
      }
      c.globalAlpha = 1;
    },
    sounds: [
      [0, 'segeln'],
      [0.42, 'segeln'],
      [0.82, 'pop'],
    ],
  },

  // zieht sich an langen Chäsfäde aus der Kiste, bis sie reissen
  fond: {
    time: 1.5,
    pose(u) {
      const pull = part(u, 0, 0.66);
      const free = spring(part(u, 0.66, 1));
      const high = pull < 1 ? -0.75 * soft(pull) : -0.75 * (1 - free);
      return {
        y: BELOW * (1 - soft(part(u, 0, 0.3))) + high,
        sy: 1 + (pull < 1 ? 0.16 * pull : 0.16 * (1 - free)),
        x: pull < 1 ? Math.sin(u * 70) * 0.05 * pull : 0,
      };
    },
    extra(c, u) {
      const pull = part(u, 0, 0.66);
      const snap = part(u, 0.66, 0.82);
      if (pull < 0.3 || snap >= 1) return;
      const top = 0.9 - 0.75 * soft(pull);
      c.lineCap = 'round';
      for (const [x, w] of [
        [-0.85, 0.16],
        [-0.42, 0.1],
        [0.08, 0.2],
        [0.5, 0.09],
        [0.88, 0.15],
      ]) {
        // zuerst ein ganzer Faden, nach dem Reissen zwei kurze Enden
        for (const [y0, y1] of snap
          ? [
              [top, top + 0.7 * (1 - snap)],
              [1.3 - 0.35 * (1 - snap), 1.3],
            ]
          : [[top, 1.3]]) {
          c.strokeStyle = '#ffd447';
          c.lineWidth = w * (1.2 - 0.6 * pull);
          c.beginPath();
          c.moveTo(x, y0);
          c.quadraticCurveTo(x * 1.12, (y0 + y1) / 2, x * 1.25, y1);
          c.stroke();
        }
      }
    },
    sounds: [
      [0, 'blubb'],
      [0.25, 'zieh'],
      [0.66, 'pop'],
    ],
  },

  // schiesst mit Feuer unter dem Hintern nach oben und fällt wieder herunter
  chil: {
    time: 1.45,
    pose(u) {
      const up = part(u, 0.04, 0.36);
      const down = part(u, 0.44, 0.76);
      const land = part(u, 0.76, 1);
      const squash = Math.sin(land * Math.PI) * 0.2 * (1 - land);
      const y = down ? -4.4 * (1 - down * down) : BELOW * (1 - up) - 4.4 * up ** 1.6;
      return {
        y,
        x: up > 0 && up < 1 ? Math.sin(u * 140) * 0.06 : 0,
        rot: down && down < 1 ? down * Math.PI * 2 : 0,
        sx: 1 + squash - (up > 0 && up < 1 ? 0.1 : 0),
        sy: 1 - squash + (up > 0 && up < 1 ? 0.14 : 0),
      };
    },
    extra(c, u) {
      const up = part(u, 0.04, 0.36);
      const off = part(u, 0.36, 0.5);
      if (!up || off >= 1) return;
      const y = BELOW * (1 - up) - 4.4 * up ** 1.6 + 1;
      c.save();
      c.globalAlpha = 1 - off;
      for (const [w, long, col] of [
        [0.55, 3.2, '#ff3b1f'],
        [0.38, 2.4, '#ff9a1f'],
        [0.2, 1.5, '#ffe45c'],
      ]) {
        const flick = 1 + Math.sin(u * 160 + w * 9) * 0.14;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-w, y);
        c.quadraticCurveTo(-w * 0.8, y + long * 0.5 * flick, 0, y + long * flick);
        c.quadraticCurveTo(w * 0.8, y + long * 0.5 * flick, w, y);
        c.fill();
      }
      c.restore();
    },
    shake: 0.35,
    sounds: [
      [0.03, 'zisch'],
      [0.44, 'fall'],
      [0.76, 'donner'],
    ],
  },

  // steigt feierlich auf, dreht sich und wackelt, bis es stillsteht
  eili: {
    time: 1.8,
    pose(u) {
      const up = soft(part(u, 0, 0.5));
      const turn = Math.cos((1 - soft(part(u, 0, 0.6))) * 14) || 0.01;
      const w = part(u, 0.6, 1);
      const lean = Math.sin(w * Math.PI * 5) * 0.34 * (1 - w);
      return {
        y: BELOW * 1.1 * (1 - up) - 0.7 * Math.sin(part(u, 0.3, 0.6) * Math.PI),
        x: lean * 0.7,
        rot: lean,
        sx: u < 0.6 ? turn : 1,
      };
    },
    extra(c, u) {
      const v = part(u, 0.12, 1);
      for (let k = 0; k < 12; k++) {
        const a = k * 0.5236 + u * 2.4;
        const on = Math.max(0, Math.sin(u * 16 + k * 2.1)) * Math.min(1, v * 4) * (1 - v * 0.4);
        const r = 1.35 + (k % 3) * 0.24;
        c.save();
        c.translate(Math.cos(a) * r, Math.sin(a) * r * 0.9 - 0.1);
        c.scale(on, on);
        c.fillStyle = '#ffe98a';
        c.beginPath();
        for (let q = 0; q < 8; q++) {
          const l = q % 2 ? 0.06 : 0.26;
          c.lineTo(Math.cos((q * Math.PI) / 4) * l, Math.sin((q * Math.PI) / 4) * l);
        }
        c.fill();
        c.restore();
      }
    },
    sounds: [
      [0, 'glanz'],
      [0.6, 'knack'],
      [0.7, 'knack'],
      [0.8, 'knack'],
    ],
  },
};

// Danach steht die Figur nie ganz still, jede bewegt sich auf ihre Art
export function idlePose(k, t) {
  const s = Math.sin(t * 3);
  const breathe = { sx: 1 + s * 0.02, sy: 1 - s * 0.02 };
  switch (k) {
    case 'mand':
      return { rot: Math.sin(t * 1.9) * 0.22, x: Math.sin(t * 1.9) * 0.2 };
    case 'baum':
      return { sx: 1 + s * 0.012, sy: 1 - s * 0.012 };
    case 'zitr': {
      const pull = Math.max(0, Math.sin(t * 2.1) - 0.8) * 1.1;
      return { sx: 1 - pull, sy: 1 + pull * 0.8 };
    }
    case 'rueb':
      return { rot: Math.sin(t * 2.6) * 0.07, y: -Math.abs(Math.sin(t * 2.6)) * 0.08 };
    case 'chri':
      return { y: -Math.abs(Math.sin(t * 4.2)) * 0.34, rot: Math.sin(t * 4.2) * 0.08 };
    case 'brok': {
      const flex = Math.max(0, Math.sin(t * 2.4)) * 0.1;
      return { sx: 1 + flex, sy: 1 + flex * 0.3 };
    }
    case 'avo':
      return { rot: Math.sin(t * 1.6) * 0.1, ...breathe };
    case 'gipf':
      return { y: -0.16 - Math.sin(t * 1.7) * 0.14, rot: Math.sin(t * 1.7 + 1) * 0.12 };
    case 'fond':
      return { sx: 1 + Math.sin(t * 6) * 0.018, sy: 1 + Math.sin(t * 6 + 1.5) * 0.025, rot: Math.sin(t * 1.4) * 0.05 };
    case 'chil':
      return { rot: Math.sin(t * 5.2) * 0.09, x: Math.sin(t * 5.2) * 0.07, sy: 1 + Math.abs(Math.sin(t * 5.2)) * 0.05 };
    case 'eili': {
      const lean = Math.sin(t * 2) * 0.13;
      return { rot: lean, x: lean * 0.6 };
    }
    case 'zett':
      return { rot: Math.sin(t * 2.2) * 0.06, sy: 1 + Math.sin(t * 5) * 0.025 };
    default:
      return { ...breathe, rot: Math.sin(t * 2) * 0.05 };
  }
}

export function applyPose(c, { x = 0, y = 0, rot = 0, sx = 1, sy = 1 }) {
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, sy);
}

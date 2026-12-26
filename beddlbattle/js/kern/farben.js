// Farben umrechnen (alle im Format #rrggbb)
import { clamp } from './helfer.js';

export const toRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// heller (f > 1) oder dunkler (f < 1)
export const shade = (hx, f) =>
  '#' +
  toRgb(hx)
    .map(v =>
      clamp(Math.round(v * f), 0, 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

// mischt a und b, t = Anteil von b
export const mixColor = (a, b, t) => {
  const x = toRgb(a);
  const y = toRgb(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

// Helligkeit von 0 (schwarz) bis 1 (weiss)
export const luminance = h => {
  const [r, g, b] = toRgb(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

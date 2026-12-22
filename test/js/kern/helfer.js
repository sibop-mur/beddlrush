// Kleine Rechenhilfen

export const randomOf = a => a[Math.floor(Math.random() * a.length)];
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

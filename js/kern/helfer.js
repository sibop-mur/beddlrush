// Kleine Rechenhilfen

export const randomOf = a => a[Math.floor(Math.random() * a.length)];
// n verschiedene aus einer Liste, ohne n alle, in zufälliger Reihenfolge
export function pickSome(list, n) {
  const rest = [...list];
  return Array.from({ length: n ?? rest.length }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
}
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

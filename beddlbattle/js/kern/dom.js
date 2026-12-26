// Kleine Hilfen für die Seite

export const $ = i => document.getElementById(i);
export const stage = $('stage');

// setzt den Fokus, sobald das Fenster sichtbar ist
export function focusSoon(id, ms = 50, opt) {
  setTimeout(() => {
    try {
      $(id).focus(opt);
    } catch (e) {}
  }, ms);
}

export function buzz(ms) {
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch (e) {}
}

export const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

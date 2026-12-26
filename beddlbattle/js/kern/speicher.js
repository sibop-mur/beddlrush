// Gerätespeicher (kann im privaten Modus fehlen, dann gelten die Standardwerte)
export function load(key, fallback = null) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (e) {
    return fallback;
  }
}

export function store(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch (e) {}
}

export function loadJSON(key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch (e) {
    return fallback;
  }
}

export function storeJSON(key, val) {
  store(key, JSON.stringify(val));
}

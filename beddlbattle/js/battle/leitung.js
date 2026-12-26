// Direkte Leitung zwischen zwei Handys über Supabase Realtime. Nichts davon landet in der Datenbank.
// Nachrichten können unterwegs verloren gehen, deshalb sind die wichtigen nummeriert und werden bei Lücken nachgeschickt.
import { supabaseAccess } from '../kern/zugang.js';

const PULSE = 3000; // so oft meldet sich jede Seite, in Millisekunden
const HEARTBEAT = 25000; // so oft will Supabase ein Lebenszeichen
const KEEP = 60; // so viele wichtige Nachrichten bleiben zum Nachschicken

export const lineAvailable = () => !!supabaseAccess() && 'WebSocket' in window;

// ohne Zeichen, die man beim Abtippen verwechselt (0 und o, 1, i und l)
const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const randomCode = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => CODE_CHARS[b % 31]).join('');
export const onlyCodeChars = txt => [...txt.toLowerCase()].filter(z => CODE_CHARS.includes(z)).join('');

// Kennung dieses Fensters: bleibt beim Neuladen gleich, damit das Gegenüber einen wiedererkennt
function windowId() {
  try {
    return (sessionStorage['beddlrush-leitung'] ||= randomCode(10));
  } catch (e) {
    return randomCode(10);
  }
}

// on: { message(d, from), open(), close() }. Zurück kommt { me, partner, quick, send, heard, close }
export function openLine(code, on) {
  const { origin, key } = supabaseAccess();
  const url = `${origin.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`;
  const topic = 'realtime:duell-' + code;
  const line = { me: windowId(), partner: '', heard: Date.now(), up: false };
  let ws = null;
  let ref = 0;
  let joinRef = '';
  let tries = 0;
  let closed = false;
  let hiddenAt = 0;
  let sentNr = 0; // Nummer der letzten wichtigen Nachricht
  let gotNr = 0; // so weit ist vom Gegenüber alles angekommen
  let kept = [];
  let early = new Map(); // zu früh angekommen, wartet auf die Lücke davor
  let checkT = 0;

  const push = (to, event, payload) => {
    if (ws?.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: joinRef }));
  };
  const emit = body => {
    if (line.up) push(topic, 'broadcast', { type: 'broadcast', event: 'd', payload: { v: line.me, ...body } });
  };

  const pulse = ask => line.partner && emit({ p: sentNr, ask: ask === true });

  // unwichtig oder gleich wieder überholt: darf verloren gehen
  line.quick = d => emit({ d });

  // wichtig: kommt sicher und in der richtigen Reihenfolge an
  line.send = d => {
    // Kopie: muss sie später nochmals hinaus, darf sich der Inhalt nicht verändert haben
    const m = { s: ++sentNr, d: JSON.parse(JSON.stringify(d)) };
    kept = [...kept.slice(1 - KEEP), m];
    emit(m);
    // bald nachfragen, falls ausgerechnet die letzte Nachricht verloren ging
    clearTimeout(checkT);
    checkT = setTimeout(pulse, 600);
  };

  // neues Gegenüber: Zählung beginnt von vorn
  line.pair = id => {
    line.partner = id;
    line.heard = Date.now();
    sentNr = gotNr = 0;
    kept = [];
    early = new Map();
  };

  function receive({ v, s, d, p, need, ask }) {
    if (!v || v === line.me) return;
    if (v !== line.partner) {
      if (d && !s) on.message(d, v);
      return;
    }
    line.heard = Date.now();
    if (need) kept.filter(m => m.s >= need).forEach(emit);
    if (ask) pulse();
    if (p > gotNr + early.size) emit({ need: gotNr + 1 });
    if (d && !s) on.message(d, v);
    if (!s || s <= gotNr) return;
    early.set(s, d);
    if (s > gotNr + 1) emit({ need: gotNr + 1 });
    while (early.has(gotNr + 1)) {
      const next = early.get(++gotNr);
      early.delete(gotNr);
      on.message(next, v);
    }
  }

  function connect() {
    if (closed) return;
    const w = (ws = new WebSocket(url));
    w.onopen = () => {
      if (w !== ws) return;
      joinRef = String(ref + 1);
      push(topic, 'phx_join', {
        config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false },
      });
    };
    w.onmessage = e => {
      if (w !== ws) return;
      try {
        const m = JSON.parse(e.data);
        if (m.topic !== topic) return;
        if (m.event === 'broadcast') receive(m.payload.payload);
        else if (m.event === 'phx_reply' && m.ref === joinRef) {
          if (m.payload.status !== 'ok') w.close();
          else {
            line.up = true;
            tries = 0;
            on.open();
            pulse(true);
          }
        } else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
      } catch (err) {
        console.warn('BeddlBattle: Nachricht nicht verstanden', err);
      }
    };
    w.onclose = () => {
      if (w !== ws || closed) return;
      line.up = false;
      on.close();
      setTimeout(() => w === ws && connect(), Math.min(6000, 400 * 2 ** tries++));
    };
  }

  // Handys legen Verbindungen im Hintergrund still, ohne es zu melden: danach neu verbinden
  const wake = () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      return;
    }
    line.heard = Date.now();
    if (hiddenAt && Date.now() - hiddenAt > 4000) {
      const old = ws;
      ws = null;
      line.up = false;
      old?.close();
      on.close();
      connect();
    }
    hiddenAt = 0;
  };
  document.addEventListener('visibilitychange', wake);
  const timers = [setInterval(pulse, PULSE), setInterval(() => push('phoenix', 'heartbeat', {}), HEARTBEAT)];

  line.close = () => {
    if (closed) return;
    closed = true;
    timers.forEach(clearInterval);
    clearTimeout(checkT);
    document.removeEventListener('visibilitychange', wake);
    // noch kurz offen lassen, damit das letzte Wort hinausgeht
    setTimeout(() => ws?.close(), 300);
  };

  connect();
  return line;
}

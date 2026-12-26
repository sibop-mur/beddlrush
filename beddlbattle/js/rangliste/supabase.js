// Anbindung an Supabase (eigene Website, Zugang in config.js)
import { load, store, loadJSON, storeJSON } from '../kern/speicher.js';
import { supabaseAccess } from '../kern/zugang.js';
import { boards, cleanRow, setRows } from './gemeinsam.js';
import { renderTop, setView } from './anzeige.js';

const AUTH_KEY = 'beddlrush-auth';

// zufällige Kennung dieses Geräts
function playerId() {
  let id = load('beddlrush-id');
  if (!id) {
    id =
      window.crypto && crypto.randomUUID
        ? crypto.randomUUID()
        : 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2);
    store('beddlrush-id', id);
  }
  return id;
}

// Anonymes Spielerkonto (Supabase Auth): wird erst beim ersten Rekord angelegt, ohne Name, E-Mail oder Passwort.
// Die Datenbank lässt dann jeden nur seinen eigenen Eintrag verbessern. Gibt token(force) zurück.
function createAccount(origin, key) {
  let session = loadJSON(AUTH_KEY);
  const keep = j => {
    if (!j || !j.access_token) throw { code: 'noauth' };
    session = {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (+j.expires_in || 3600),
    };
    storeJSON(AUTH_KEY, session);
    return session.access_token;
  };
  const post = async (path, body) => {
    const r = await fetch(origin + '/auth/v1/' + path, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw { code: r.status >= 500 ? 'http' : 'noauth', status: r.status };
    return r.json();
  };
  const signUp = async () => keep(await post('signup', { data: {} }));

  return async force => {
    if (session?.access_token && !force && session.expires_at > Date.now() / 1000 + 60) return session.access_token;
    if (!session?.refresh_token) return signUp();
    try {
      return keep(await post('token?grant_type=refresh_token', { refresh_token: session.refresh_token }));
    } catch (err) {
      if (err && err.code === 'http') throw err;
      session = null;
      return signUp();
    }
  };
}

// nur der beste Eintrag je Spieler
function bestRows(list) {
  const best = {};
  for (const row of list) {
    const k = String(row.player);
    if (!best[k] || row.s > best[k].s) best[k] = row;
  }
  return Object.entries(best).map(([k, row]) => cleanRow(k, row));
}

// Figuren, welche die Datenbank von Anfang an kennt. Lehnt sie eine neuere ab (Prüfregel, Code 23514;
// erst supabase-duell.sql erlaubt beliebige Figuren),
// wird der Score trotzdem gespeichert, einfach mit dem Erdnüssli.
const BASE_CHARS = ['nuss', 'mand', 'baum', 'zitr', 'rueb', 'chri', 'brok'];

const errorCode = async r => (r.ok ? '' : (await r.json().catch(() => null))?.code || '');

// Speichert mit post(figur) und wirft einen Fehler, wenn es nicht geklappt hat.
// final: Die Datenbank lehnt diesen Eintrag grundsätzlich ab (Prüfregel oder Name), nochmals versuchen bringt nichts.
async function postScore(post, char) {
  let r = await post(char);
  let code = await errorCode(r);
  if (code === '23514' && !BASE_CHARS.includes(char)) {
    r = await post('nuss');
    code = await errorCode(r);
  }
  if (r.status === 404) throw { code: 'norpc' };
  if (!r.ok) throw { code: 'http', final: code === '23514' || code === 'BR001' };
}

// Verbindet eine Rangliste (board) mit ihrer Tabelle; optional: die Tabelle darf (noch) fehlen
function connectBoard(api, board, table, optional) {
  const url = api.root + table;
  let lastLoad = 0;
  board.me = api.id;
  if (!optional) {
    board.on = true;
    board.state = 'loading';
  }

  board.refresh = async () => {
    if (Date.now() - lastLoad < 8000) return;
    lastLoad = Date.now();
    const timer = setTimeout(() => {
      if (!board.rows && board.on) {
        board.state = 'slow';
        renderTop();
      }
    }, 10000);
    try {
      const r = await fetch(url + '?select=player,n,s,b,c&order=s.desc&limit=300', { headers: api.headers });
      if (r.status === 404 && optional) {
        board.on = false;
        throw new Error('fehlt');
      }
      if (!r.ok) throw new Error('http');
      const list = await r.json();
      clearTimeout(timer);
      board.on = true;
      board.state = 'ok';
      setRows(bestRows(list), board);
    } catch (e) {
      clearTimeout(timer);
      if (board.on) board.state = 'err';
      renderTop();
    }
  };

  const saveWithAccount = e =>
    postScore(
      c => api.call('save_score', { p_table: table, p_player: api.id, p_n: e.n, p_s: e.s, p_b: e.b, p_c: c }),
      e.c,
    );

  // bisheriger Weg (nur solange in Supabase noch keine Spielerkonten eingerichtet sind)
  const saveDirectly = e =>
    postScore(
      c =>
        fetch(url, {
          method: 'POST',
          headers: { ...api.headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ player: api.id, n: e.n, s: e.s, b: e.b, c }),
        }),
      e.c,
    );

  board.save = async e => {
    try {
      await saveWithAccount(e);
    } catch (err) {
      if (!err || (err.code !== 'noauth' && err.code !== 'norpc')) throw err;
      api.noAccount = true;
      await saveDirectly(e);
    }
    lastLoad = 0;
    board.refresh();
  };

  // ändert den Namen in allen Ranglisten (braucht supabase-namen.sql); false = noch nicht möglich
  board.rename = async n => {
    const r = await api.call('rename_player', { p_n: n });
    if (!r.ok) return false;
    lastLoad = 0;
    board.refresh();
    return true;
  };

  board.refresh();
}

export function connectSupabase() {
  const access = supabaseAccess();
  // Testseite: nur Duelle, keine Einträge in die richtige Rangliste
  if (!access || window.BEDDL_CONFIG.ohneRangliste) return;
  const { origin, key } = access;
  const headers = { apikey: key };
  // alte "anon"-Schlüssel (JWT, beginnen mit eyJ) brauchen zusätzlich den Authorization-Header, neue "sb_publishable_"-Schlüssel nicht
  if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key;
  const api = {
    key,
    headers,
    root: origin + '/rest/v1/',
    id: playerId(),
    noAccount: false,
  };
  const token = createAccount(origin, key);
  // Funktion der Datenbank mit dem Spielerkonto aufrufen, bei abgelaufener Anmeldung ein zweites Mal
  api.call = async (name, body) => {
    if (api.noAccount) throw { code: 'noauth' };
    const post = async fresh =>
      fetch(api.root + 'rpc/' + name, {
        method: 'POST',
        headers: { apikey: key, Authorization: 'Bearer ' + (await token(fresh)), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    const r = await post(false);
    return r.status === 401 ? post(true) : r;
  };
  connectBoard(api, boards.band, 'scores', false);
  connectBoard(api, boards.wagen, 'scores_wagen', true);
  connectBoard(api, boards.duell, 'scores_duell', true);
  setView('all');
}

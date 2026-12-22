// Tagesaufgaben
import { $ } from '../kern/dom.js';
import { hash } from '../kern/helfer.js';
import { mode, games } from '../kern/zustand.js';
import { confetti } from '../kern/effekte.js';
import { arpeggio } from '../ton/ton.js';
import { profile, saveProfile } from './profil.js';

// Tagesaufgaben: jeden Tag drei neue (eine pro Spiel plus eine beliebige), Belohnung in Rappen, alle drei geben einen Bonus
const TASKS = [
  { id: 'wc', m: 'wagen', t: 'Sammle {n} Rappen im Wägelirase', n: [40, 60, 80], r: [20, 25, 30], sum: 1 },
  { id: 'wd', m: 'wagen', t: 'Fahr {n} m in einer Wägelirase-Runde', n: [400, 600, 800], r: [20, 25, 35] },
  { id: 'wj', m: 'wagen', t: 'Spring {n}-mal im Wägelirase', n: [25, 40, 60], r: [15, 20, 25], sum: 1 },
  { id: 'wp', m: 'wagen', t: 'Sammle {n} Power-ups im Wägelirase', n: [3, 5, 7], r: [20, 25, 30], sum: 1 },
  {
    id: 'ww',
    m: 'wagen',
    t: 'Erreiche {n} Themenbereiche in einer Wägelirase-Runde',
    t1: 'Erreiche einen Themenbereich im Wägelirase',
    n: [1, 2, 3],
    r: [20, 30, 40],
  },
  { id: 'bc', m: 'band', t: 'Mach eine Combo {n} im Bandgumper', n: [6, 8, 10], r: [20, 25, 35] },
  { id: 'bb', m: 'band', t: 'Schaffe {n} Bänder in einer Bandgumper-Runde', n: [20, 30, 40], r: [20, 25, 35] },
  { id: 'bm', m: 'band', t: 'Sammle {n} Rappen im Bandgumper', n: [5, 8, 12], r: [15, 20, 25], sum: 1 },
  { id: 'rr', m: '', t: 'Spiel {n} Runden', n: [3, 5, 8], r: [15, 20, 25], sum: 1 },
];

const DAY_BONUS = 50;
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
};

export function dailyTasks() {
  const d = today();
  if (!profile.daily || profile.daily.d !== d) {
    let h = 7;
    for (const ch of d) h = hash(h, ch.charCodeAt(0));
    const Wt = TASKS.filter(t => t.m === 'wagen');
    const Bt = TASKS.filter(t => t.m === 'band');
    const a = Wt[h % Wt.length];
    const b = Bt[hash(h, 1) % Bt.length];
    const rest = TASKS.filter(t => t !== a && t !== b);
    const c = rest[hash(h, 2) % rest.length];
    profile.daily = {
      d,
      bonus: false,
      tasks: [a, b, c].map((T, k) => {
        const lv = hash(h, 10 + k) % 3;
        return { id: T.id, n: T.n[lv], r: T.r[lv], p: 0, done: false };
      }),
    };
    saveProfile();
  }
  return profile.daily;
}

const taskText = t => {
  const T = TASKS.find(x => x.id === t.id);
  return t.n === 1 && T.t1 ? T.t1 : T.t.replace('{n}', t.n);
};

function taskToast(txt) {
  const g = games[mode];
  if (g.toast && g.playing()) g.toast(txt);
}

// Fortschritt melden: bei Summen-Aufgaben wird val addiert, sonst zählt der beste Wert
export function taskProgress(id, val) {
  const D = dailyTasks();
  let ch = false;
  for (const t of D.tasks) {
    if (t.id !== id || t.done) continue;
    const T = TASKS.find(x => x.id === id);
    const np = T.sum ? t.p + val : Math.max(t.p, val);
    if (np === t.p) continue;
    t.p = Math.min(np, t.n);
    ch = true;
    if (t.p >= t.n) {
      t.done = true;
      profile.bonus = (profile.bonus || 0) + t.r;
      taskToast(`Aufgabe erledigt! +${t.r} Rp`);
      arpeggio([660, 880, 1175], 70, 0.05);
      if (!D.bonus && D.tasks.every(x => x.done)) {
        D.bonus = true;
        profile.bonus += DAY_BONUS;
        setTimeout(() => {
          taskToast(`Alle Aufgaben! +${DAY_BONUS} Rp`);
          confetti();
        }, 1100);
      }
    }
  }
  if (ch) saveProfile();
}

export function renderTasks() {
  const D = dailyTasks();
  const el = $('tasks');
  el.textContent = '';
  const n = D.tasks.filter(t => t.done).length;
  $('tkC').textContent =
    n === 3 ? 'Alle erledigt, morgen gibt es neue' : `${n} von 3 erledigt, alle drei geben ${DAY_BONUS} Rp extra`;
  $('taskN').textContent = `${n}/3`;
  $('taskB').setAttribute('aria-label', `Tagesaufgaben, ${n} von 3 erledigt`);
  for (const t of D.tasks) {
    const d = document.createElement('div');
    d.className = 'tk' + (t.done ? ' ok' : '');
    const sp = document.createElement('span');
    sp.textContent = (t.done ? '✓ ' : '') + taskText(t);
    if (!t.done) {
      const bar = document.createElement('i');
      bar.className = 'tb';
      const f = document.createElement('i');
      f.style.width = Math.round((100 * t.p) / t.n) + '%';
      bar.append(f);
      sp.append(bar);
    }
    const b = document.createElement('b');
    b.textContent = t.done ? `+${t.r} Rp ✓` : `${t.p}/${t.n} · +${t.r} Rp`;
    d.append(sp, b);
    el.append(d);
  }
}

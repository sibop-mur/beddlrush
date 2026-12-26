// Einzeltest: Leitung zum Computergegner, ganz ohne Internet. Gleiche Bedienung wie openLine in js/battle/leitung.js,
// samt der kurzen Verspätung, die es zwischen zwei Handys auch gibt.
const DELAY = 0.05; // s

const other = role => (role === 'h' ? 'g' : 'h');

export function newCable(delay = DELAY) {
  const ends = {}; // je Rolle: wer dort zuhört
  let mail = []; // { due, to, txt } unterwegs, leerer Text = Leitung steht
  let now = 0;

  // für openRoom({ connect: cable.plug('h') })
  const plug = role => (code, on) => {
    const post = d => mail.push({ due: now + delay, to: other(role), txt: JSON.stringify(d) });
    ends[role] = on;
    mail.push({ due: now, to: role, txt: '' });
    return {
      me: 'kabel-' + role,
      partner: '',
      up: true,
      get heard() {
        return Date.now(); // ein Kabel reisst nicht
      },
      set heard(_) {},
      quick: post,
      send: post,
      pair(id) {
        this.partner = id;
      },
      close() {
        if (ends[role] === on) delete ends[role];
      },
    };
  };

  // nach jedem Bild aufrufen: verteilt, was angekommen ist
  function tick(dt) {
    now += dt;
    const due = mail.filter(m => m.due <= now);
    mail = mail.filter(m => m.due > now);
    for (const { to, txt } of due) {
      if (txt) ends[to]?.message(JSON.parse(txt), 'kabel-' + other(to));
      else ends[to]?.open();
    }
  }

  return { plug, tick, used: role => !!ends[role] };
}

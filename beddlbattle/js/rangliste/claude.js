// Anbindung an Claude (nur in der Testversion)
import { $ } from '../kern/dom.js';
import { boards, cleanRow, setRows } from './gemeinsam.js';
import { renderTop, setView } from './anzeige.js';

export async function connectClaude() {
  const G = boards.band;
  try {
    if (!window.claude || !window.claude.use) return false;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db) return false;
    G.on = true;
    G.state = 'loading';
    $('tabs').hidden = false;
    setView('all');
    if (user) {
      try {
        G.me = await user.id();
      } catch (e) {}
      try {
        if ((await user.can('data.write')) === false) G.write = false;
      } catch (e) {}
    }
    if (!G.me) G.write = false;
    if (G.me) {
      db.doc('scores/' + G.me)
        .get()
        .then(d => {
          if (d.exists) G.mine = Math.max(G.mine, +d.data().s || 0);
        })
        .catch(() => {});
    }
    G.save = e => db.doc('scores/' + G.me).set(e);
    const timer = setTimeout(() => {
      if (G.state === 'loading') {
        G.state = 'slow';
        renderTop();
      }
    }, 10000);
    db.collection('scores')
      .orderBy('s', 'desc')
      .limit(50)
      .onSnapshot(
        snap => {
          if (!snap.metadata.fromCache) {
            clearTimeout(timer);
            G.state = 'ok';
          }
          setRows(
            snap.docs.map(d => cleanRow(d.id, d.data() || {})),
            G,
          );
        },
        () => {
          clearTimeout(timer);
          G.state = 'err';
          renderTop();
        },
      );
    return true;
  } catch (e) {
    return false;
  }
}

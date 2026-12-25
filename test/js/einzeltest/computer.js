// Einzeltest: der Computergegner. Läuft in einem unsichtbaren Rahmen mit einer eigenen Kopie des Spiels und spielt über
// dieselben Nachrichten wie ein zweites Handy. So braucht das Spiel selber keine Sonderfälle. Gestartet wird er in gegner.js.
import { battle, setBand, setBattle, setMode } from '../kern/zustand.js';
import { resize } from '../kern/leinwand.js';
import { newBandState } from '../bandgumper/baender.js';
import { setPrepared } from '../battle/partie.js';
import { leaveRoom, net, openRoom, present, setReady, setRoomView } from '../battle/raum.js';
import { battleGame } from '../battle/spiel.js';
import { newPlayer } from './spieler.js';

let me = { name: 'Computer', char: 'mand' };
let player = newPlayer(0.5);

setMode('battle');
setBand(newBandState('nuss'));
setBattle({ phase: 'menu' });
resize();

setRoomView({
  lobby() {
    if (present() && !net.ready[0]) setReady(me.name, me.char);
  },
});

window.frameElement.ready({
  // connect = Leitung zur Seite. Als Gastgeber (role 'h') braucht er only, siehe openRoom
  join({ connect, role = 'g', only = null, ...who }) {
    me = { ...me, ...who };
    openRoom(role, 'test', me.name, { connect, only });
  },
  setLevel(level) {
    player = newPlayer(level);
  },
  tick(dt) {
    if (battle.phase === 'karte' && battle.t > 0.9) setPrepared();
    battleGame.update(dt);
    player.act(dt);
  },
  leave: leaveRoom,
});

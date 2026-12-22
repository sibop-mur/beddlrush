// Chassechampf: ein Bild des Kampfs zeichnen
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { hash, clamp } from '../kern/helfer.js';
import { shakeCanvas, drawConfetti, drawBanner } from '../kern/effekte.js';
import { circle, ellipse, roundRect, drawTextOn, drawSignText } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { kindOf, kindIn, grabWindow, COUPONS, COUPON_R, GRAB_PERFECT, GRAB_GOOD } from './regeln.js';
import { STEP, slingAt, beltAt, rollAt, newShot, advance } from './physik.js';
import { drawWare } from './ware.js';
import { drawDarkness, drawWind, drawWetFloor, drawFeathers } from './stimmung.js';
import { viewOf, drawStage, drawCounter, drawBlock, drawCart, drawTrolley } from './buehne.js';

// welches Bild gehört zum Geschoss?
export const wareOf = (id, char) => (id === 'spezial' ? char : id);

const CHAR_SIZE = 0.78;

function drawSling(c, champ, by) {
  const f = champ.f[by];
  if (champ.phase === 'ko' || champ.phase === 'over') return;
  const p = slingAt(f, by);
  p.x += f.dx;
  const dir = by ? -1 : 1;
  c.fillStyle = 'rgba(20,33,61,.18)';
  ellipse(c, p.x, 0.04, 0.3, 0.08);
  c.fill();
  const aiming = champ.turn === by && (champ.phase === 'aim' || champ.phase === 'denkt');
  const pull = aiming ? champ.pull : null;
  // Produkt hängt am Gummi und wird gegen die Wurfrichtung gezogen
  const len = pull ? pull.power * 1.15 : 0;
  const hx = p.x - (pull ? Math.cos(pull.angle) * len * dir : 0);
  const hy = -p.y + (pull ? Math.sin(pull.angle) * len : 0);
  const band = side => {
    c.strokeStyle = '#7a2430';
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(p.x + side * 0.24, -p.y - 0.08);
    c.lineTo(aiming ? hx : p.x, aiming ? hy : -p.y + 0.06);
    c.stroke();
  };
  c.lineCap = 'round';
  band(1);
  if (aiming) drawWare(c, wareOf(champ.sel, f.char), hx, hy, Math.max(0.3, kindOf(champ.sel, f.char).r * 0.95));
  c.strokeStyle = '#6e4520';
  c.lineWidth = 0.2;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(p.x, 0);
  c.lineTo(p.x, -p.y + 0.55);
  c.moveTo(p.x - 0.24, -p.y - 0.1);
  c.lineTo(p.x - 0.22, -p.y + 0.3);
  c.lineTo(p.x, -p.y + 0.55);
  c.lineTo(p.x + 0.22, -p.y + 0.3);
  c.lineTo(p.x + 0.24, -p.y - 0.1);
  c.stroke();
  c.strokeStyle = '#a8713a';
  c.lineWidth = 0.09;
  c.stroke();
  band(-1);
}

// Figur mit allem, was gerade an ihr klebt oder brennt
function drawFighter(c, champ, by) {
  const f = champ.f[by];
  const ko = champ.phase === 'ko' && f.hp <= 0;
  const t = champ.t;
  let x = f.x + f.dx;
  // hereinkommen in kleinen Hüpfern, den Platz wechseln mit einem Sprung
  let y = f.y + (f.leap ? Math.sin((Math.PI * Math.abs(f.dx)) / f.leap) * 0.8 : Math.abs(Math.sin(f.dx * 2.4)) * 0.35);
  const dir = by ? -1 : 1;
  const aiming = champ.turn === by && (champ.phase === 'aim' || champ.phase === 'denkt') && champ.pull;
  // beim Spannen zurücklehnen, beim Werfen nach vorn schnellen
  let turn = dir * (aiming ? -0.26 * champ.pull.power : Math.sin((f.swing / 0.3) * Math.PI) * 0.35);
  const k = champ.ko;
  const cartX = ko ? cartAt(f, k) : 0;
  if (ko) {
    // in den Einkaufswagen plumpsen und davonrollen
    const j = clamp((k - 0.3) / 0.6, 0, 1);
    y = f.y + Math.sin(j * Math.PI) * 1.7 + j * 0.45;
    turn = j * Math.PI * 2 * (by ? 1 : -1);
    if (j >= 1) x = cartX;
  } else if (f.hop > 0) y += Math.abs(Math.sin(f.hop * 9)) * 0.5;
  if (f.hurt > 0) x += Math.sin(t * 60) * 0.09 * f.hurt;
  if (!ko) {
    c.fillStyle = 'rgba(20,33,61,.2)';
    ellipse(c, x, 0.05, 0.62, 0.13);
    c.fill();
    if (f.rival?.roll) drawTrolley(c, x, champ.rollT);
  } else drawCart(c, cartX, false, 0);
  c.save();
  c.translate(x, -y);
  c.rotate(turn);
  // atmen, vor einem Aufprall ducken, wenig Energie = schneller Atem
  const weak = !ko && f.hp <= f.max * 0.3;
  const duck = !by && champ.phase === 'flug' && champ.near < 0.42 ? 0.07 : 0;
  const squash = 1 + duck + Math.sin(t * (weak ? 9 : 3) + by * 2) * (weak ? 0.035 : 0.018);
  c.scale(CHAR_SIZE / squash, CHAR_SIZE * squash);
  drawChar(c, f.char, f.hurt > 0 || f.hp <= 0, f.look);
  if (f.wrap) {
    // in Kassenzettel eingewickelt
    c.lineCap = 'butt';
    for (const [y0, y1] of [
      [0.05, 0.3],
      [0.45, 0.25],
      [0.8, 0.95],
    ]) {
      c.strokeStyle = '#8d95a5';
      c.lineWidth = 0.32;
      c.beginPath();
      c.moveTo(-0.95, y0);
      c.lineTo(0.95, y1);
      c.stroke();
      c.strokeStyle = '#fffdf6';
      c.lineWidth = 0.26;
      c.stroke();
    }
  }
  if (f.blind) {
    c.fillStyle = f.blindCol;
    for (const [a, b, r] of [
      [-0.3, -0.35, 0.34],
      [0.25, -0.2, 0.3],
      [0.05, -0.6, 0.24],
      [-0.1, 0.12, 0.2],
    ]) {
      circle(c, a, b, r);
    }
  }
  if (f.burn) {
    for (let i = 0; i < 4; i++) {
      const h = 0.45 + 0.18 * Math.sin(t * 13 + i * 2);
      const fx = -0.6 + i * 0.4;
      for (const [col, m] of [
        ['#ff5a00', 1],
        ['#ffd23f', 0.55],
      ]) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(fx - 0.2 * m, 0.95);
        c.quadraticCurveTo(fx - 0.22 * m, 0.95 - h * 0.6 * m, fx, 0.95 - h * 1.5 * m);
        c.quadraticCurveTo(fx + 0.22 * m, 0.95 - h * 0.6 * m, fx + 0.2 * m, 0.95);
        c.fill();
      }
    }
  }
  c.restore();
  if (ko) drawCart(c, cartX, true, k * 9);
  else if (weak) drawSweat(c, x, -y, t);
  if (f.guarantee) {
    c.fillStyle = 'rgba(58,134,255,.2)';
    circle(c, x, -y, 1.12);
    c.strokeStyle = `rgba(31,111,209,${0.7 + 0.25 * Math.sin(t * 4)})`;
    c.lineWidth = 0.08;
    c.stroke();
  }
  if (f.bag > 0) drawBag(c, x + (by ? -0.55 : 0.55), -y - 0.95, f.bag);
}

// Schweisstropfen bei wenig Energie
function drawSweat(c, x, y, t) {
  c.fillStyle = '#6fc3ff';
  for (let k = 0; k < 3; k++) {
    const p = (t * 1.3 + k / 3) % 1;
    const side = k % 2 ? 1 : -1;
    c.globalAlpha = 1 - p;
    ellipse(c, x + side * (0.55 + p * 0.45), y - 0.75 - Math.sin(p * Math.PI) * 0.3, 0.07, 0.11);
    c.fill();
  }
  c.globalAlpha = 1;
}

// Einkaufstasche, mit der gefangen wird
function drawBag(c, x, y, t) {
  c.save();
  c.translate(x, y);
  c.scale(1 + t * 0.6, 1 + t * 0.6);
  c.fillStyle = '#8a5a2b';
  roundRect(c, -0.42, -0.4, 0.84, 0.9, 0.06);
  c.fill();
  c.fillStyle = '#d9ab6f';
  roundRect(c, -0.37, -0.36, 0.74, 0.81, 0.05);
  c.fill();
  c.fillStyle = '#5e3a17';
  ellipse(c, 0, -0.34, 0.37, 0.1);
  c.fill();
  c.fillStyle = '#ff8c1a';
  c.fillRect(-0.37, 0, 0.74, 0.16);
  c.restore();
}

// Ring, der sich zusammenzieht: ist er in der orangen Zone, ist der perfekte Moment zum Tippen
function drawGrabRing(c, champ) {
  const f = champ.f[0];
  if (champ.phase !== 'flug' || champ.near > 0.42 || f.blind || f.wrap) return;
  const win = Math.min(...champ.shots.filter(s => s.by === 1).map(s => grabWindow(f.char, s.kind, champ.rally)));
  const R = t => 0.95 + t * 4.5;
  const zone = (from, to, col) => {
    c.strokeStyle = col;
    c.lineWidth = R(to) - R(from);
    c.beginPath();
    c.arc(f.x, -f.y, (R(from) + R(to)) / 2, 0, 7);
    c.stroke();
  };
  zone(GRAB_PERFECT * win, GRAB_GOOD * win, 'rgba(255,255,255,.55)');
  zone(0, GRAB_PERFECT * win, 'rgba(255,140,26,.75)');
  const col = f.lock > 0 ? '#8a93a5' : champ.near <= GRAB_PERFECT * win ? '#e8500a' : '#14213d';
  c.strokeStyle = col;
  c.lineWidth = 0.09;
  c.beginPath();
  c.arc(f.x, -f.y, R(champ.near), 0, 7);
  c.stroke();
}

// Einkaufswagen: rollt von aussen heran, wartet und fährt mit der Figur wieder davon
function cartAt(f, k) {
  const out = f.x < 5 ? -1 : 1;
  if (k < 0.55) return f.x + out * 4 * (1 - k / 0.55) ** 2;
  if (k < 1.15) return f.x;
  return f.x + out * 5 * (k - 1.15) ** 2;
}

// Zielhilfe: der erste Teil der Flugbahn
function drawAim(c, champ) {
  const f = champ.f[0];
  const p = champ.pull;
  // letzter Wurf als blasse Spur
  c.fillStyle = 'rgba(20,33,61,.28)';
  for (const [x, y] of champ.last) circle(c, x, -y, 0.055);
  if (!p || f.blind) return;
  const kind = kindIn(f, champ.sel, champ.event);
  const s = newShot(kind, 0, slingAt(f, 0), p.angle, p.power);
  const col = p.power > 0.85 ? '#e63946' : p.power > 0.5 ? '#ff8c1a' : '#2fb36d';
  const foe = { ...champ.f[1] };
  const far = champ.event?.id === 'strom' ? 36 : f.char === 'rueb' ? 117 : 78;
  for (let k = 1; k <= far; k++) {
    foe.x = rollAt(champ, k * STEP);
    if (advance(s, foe, champ.blocks, beltAt(champ, k * STEP))) break;
    if (k % 9) continue;
    const r = 0.13 - (k * 0.07) / far;
    c.fillStyle = '#fff';
    circle(c, s.x, -s.y, r + 0.045);
    c.fillStyle = col;
    circle(c, s.x, -s.y, r);
  }
}

function drawFx(c, champ) {
  for (const p of champ.fx) {
    c.globalAlpha = clamp((p.life - p.age) / (p.life * 0.5), 0, 1);
    c.fillStyle = p.col;
    if (p.ring) {
      c.strokeStyle = p.col;
      c.lineWidth = 0.16 * (1 - p.age / p.life);
      c.beginPath();
      c.arc(p.x, -p.y, p.ring * Math.sqrt(p.age / p.life), 0, 7);
      c.stroke();
    } else if (p.box) {
      c.save();
      c.translate(p.x, -p.y);
      c.rotate(p.age * p.box);
      c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      c.restore();
    } else circle(c, p.x, -p.y, p.r);
  }
  c.globalAlpha = 1;
}

// Spritzer auf der Scheibe, solange man nichts sieht
function drawSplats(champ, v) {
  const f = champ.f[0];
  if (champ.phase !== 'aim' || !f.blind) return;
  ctx.fillStyle = f.blindCol;
  for (let k = 0; k < 9; k++) {
    const x = v.ox + v.s * (3.2 + (hash(k, 3) % 60) / 10);
    const y = v.gy - v.s * (0.6 + (hash(k, 8) % 70) / 10);
    const r = v.s * (0.55 + (hash(k, 5) % 60) / 100);
    ctx.globalAlpha = 0.93;
    circle(ctx, x, y, r);
    for (let j = 0; j < 6; j++) {
      const a = (hash(k, j + 20) % 628) / 100;
      const d = r * (1.05 + (hash(k, j + 40) % 40) / 100);
      circle(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.22);
    }
    roundRect(ctx, x - r * 0.18, y, r * 0.36, r * 1.7, r * 0.18);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Retouren ziehen einen Feuerschweif nach
function drawHeat(c, s) {
  for (let k = 5; k > 0; k--) {
    c.globalAlpha = 0.5 - k * 0.07;
    c.fillStyle = k > 2 ? '#ff5a00' : '#ffd23f';
    circle(c, s.x - s.vx * k * 0.018, -(s.y - s.vy * k * 0.018), s.r * (1.35 - k * 0.14));
  }
  c.globalAlpha = 1;
}

// 50%-Kleber auf Produkten, die heute ablaufen
function drawSticker(c, x, y, r) {
  c.fillStyle = '#fff';
  circle(c, x, y, r * 1.15);
  c.fillStyle = '#ff6a00';
  circle(c, x, y, r);
  c.save();
  c.translate(x, y);
  c.scale(0.01, 0.01);
  drawSignText(c, '50%', 0, 0, r * 62, r * 160, '#ffffff');
  c.restore();
}

// Sprechblasen, gut lesbar in Pixeln und immer ganz im Bild
function drawTalk(champ, v) {
  champ.f.forEach((f, by) => {
    if (!f.talk || f.talk.age < 0) return;
    const { txt, age } = f.talk;
    const size = clamp(v.s * 0.42, 14, 20);
    ctx.font = `800 ${size}px "Baloo 2",system-ui,sans-serif`;
    const half = ctx.measureText(txt).width / 2 + size * 0.6;
    const hx = v.ox + (f.x + f.dx) * v.s;
    const x = clamp(hx + (by ? -0.5 : 0.5) * v.s, half + 4, W - half - 4);
    const y = v.gy - (f.y + 1.95) * v.s;
    const pop = Math.min(1, age * 8);
    ctx.save();
    ctx.translate(hx, y + size * 1.5);
    ctx.scale(pop, pop);
    ctx.translate(-hx, -y - size * 1.5);
    ctx.globalAlpha = clamp((1.3 - age) * 5, 0, 1);
    ctx.fillStyle = '#14213d';
    roundRect(ctx, x - half - 2, y - size * 0.85 - 2, half * 2 + 4, size * 1.7 + 4, size * 0.8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    roundRect(ctx, x - half, y - size * 0.85, half * 2, size * 1.7, size * 0.7);
    ctx.fill();
    const tip = clamp(hx, x - half + size, x + half - size);
    ctx.beginPath();
    ctx.moveTo(tip - size * 0.35, y + size * 0.8);
    ctx.lineTo(tip + size * 0.35, y + size * 0.8);
    ctx.lineTo(hx, y + size * 1.45);
    ctx.fill();
    drawTextOn(ctx, txt, x, y + size * 0.08, size, '#14213d');
    ctx.restore();
  });
}

// Gutscheine als schwebende Zackenschilder (in Pixeln, damit die Schrift scharf ist)
function drawCoupons(champ, v) {
  for (const o of champ.coupons) {
    const { n, col } = COUPONS[o.id];
    const r = COUPON_R * 1.35 * v.s * Math.min(1, o.age * 4);
    ctx.save();
    ctx.translate(v.ox + o.x * v.s, v.gy - o.y * v.s);
    ctx.rotate(Math.sin(o.t * 1.6) * 0.12);
    ctx.beginPath();
    for (let k = 0; k < 28; k++) {
      const a = (k * Math.PI) / 14;
      const d = k % 2 ? r * 0.88 : r;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fill();
    drawSignText(ctx, n, 0, 0, r * 0.52, r * 1.45, '#ffffff');
    ctx.restore();
  }
}

export function drawWorld(c, champ, v) {
  c.save();
  c.translate(v.ox, v.gy);
  c.scale(v.s, v.s);
  const belt = beltAt(champ);
  const event = champ.event?.id;
  if (event === 'nass') drawWetFloor(c, champ);
  if (event === 'leicht') drawFeathers(c, champ);
  drawCounter(c, belt);
  for (const b of champ.blocks) drawBlock(c, b, b.belt ? belt : 0);
  if (champ.phase === 'aim') drawAim(c, champ);
  for (const by of [0, 1]) {
    drawFighter(c, champ, by);
    drawSling(c, champ, by);
  }
  drawGrabRing(c, champ);
  for (const s of champ.shots) {
    if (s.retour) drawHeat(c, s);
    const long = s.art === 'rueb';
    drawWare(
      c,
      s.art,
      s.x,
      -s.y,
      s.r * (long ? 1.2 : 1.1),
      long ? Math.atan2(-s.vy, s.vx) : s.age * 7 * Math.sign(s.vx),
    );
    if (s.kind.sale) drawSticker(c, s.x + s.r * 0.6, -s.y - s.r * 0.6, 0.27);
  }
  if (event === 'wind') drawWind(c, champ);
  drawFx(c, champ);
  c.restore();
}

export function drawChamp(champ) {
  shakeCanvas();
  const v = viewOf(W, H);
  drawStage(ctx, W, H, v, dpr);
  drawCoupons(champ, v);
  drawWorld(ctx, champ, v);
  if (champ.event?.id === 'strom') drawDarkness(champ, v);
  drawSplats(champ, v);
  drawTalk(champ, v);
  if (champ.hold) {
    // eigener Wurf ist fast da: Fängt das Gegenüber?
    const f = champ.f[1];
    const size = v.s * (1.1 + 0.15 * Math.sin(champ.t * 14));
    drawTextOn(ctx, '?', v.ox + f.x * v.s, v.gy - (f.y + 1.7) * v.s, size, '#ffd23f', '#14213d');
  }
  for (const p of champ.texts) {
    ctx.globalAlpha = clamp((1.3 - p.age) * 3, 0, 1);
    const half = p.txt.length * p.size * 0.28;
    const x = clamp(v.ox + p.x * v.s, half + 4, W - half - 4);
    drawTextOn(ctx, p.txt, x, v.gy - (p.y + p.age * 0.9) * v.s, p.size, p.col, '#14213d');
  }
  ctx.globalAlpha = 1;
  drawConfetti();
  drawBanner(Math.max(98, v.gy - v.s * 9.1));
}

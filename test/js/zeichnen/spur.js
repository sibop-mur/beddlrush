// Sprungspuren aus dem Harass: kleine Formen statt der Schnipsel in den Farben der Figur
import { circle, poly, roundRect } from './formen.js';

const starPath = (c, tips, inner) => {
  c.beginPath();
  for (let k = 0; k < tips * 2; k++) {
    const r = k % 2 ? inner : 1;
    const a = (k * Math.PI) / tips - Math.PI / 2;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
};

// cols = Farben, draw malt eine Form mit Radius 1 in der gesetzten Farbe
export const SPUR = {
  herz: {
    cols: ['#ff3d6e', '#ff8fb0', '#d7263d'],
    draw(c) {
      c.beginPath();
      c.moveTo(0, 0.95);
      c.bezierCurveTo(-1.6, -0.1, -0.85, -1.3, 0, -0.45);
      c.bezierCurveTo(0.85, -1.3, 1.6, -0.1, 0, 0.95);
      c.fill();
    },
  },
  stern: {
    cols: ['#ffd23f', '#ffe98a', '#f2a900'],
    draw(c) {
      starPath(c, 5, 0.45);
      c.fill();
    },
  },
  bluemli: {
    cols: ['#ffffff', '#ff9acb', '#8fc7ff'],
    draw(c) {
      for (let k = 0; k < 5; k++) circle(c, Math.cos(k * 1.257) * 0.58, Math.sin(k * 1.257) * 0.58, 0.44);
      c.fillStyle = '#ffc62e';
      circle(c, 0, 0, 0.34);
    },
  },
  blitz: {
    cols: ['#ffe14d', '#7fd4ff', '#ffffff'],
    draw(c) {
      poly(c, [
        [0.25, -1.1],
        [-0.65, 0.15],
        [-0.08, 0.15],
        [-0.3, 1.1],
        [0.65, -0.25],
        [0.08, -0.25],
      ]);
      c.fill();
    },
  },
  noetli: {
    cols: ['#2fb36d', '#3a86ff', '#e0559a'],
    draw(c) {
      roundRect(c, -1.15, -0.65, 2.3, 1.3, 0.12);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.75)';
      circle(c, 0, 0, 0.36);
      c.fillRect(-0.95, -0.45, 0.26, 0.9);
    },
  },
};

export function drawBit(c, shape, col, r) {
  c.scale(r, r);
  c.fillStyle = col;
  SPUR[shape].draw(c);
}

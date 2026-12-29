/**
 * ASCII specimen plates.
 *
 * Every specimen is a small procedural function: given a point in plate space
 * it returns how dense the "ink" is there and which palette colour to use.
 * The Plate class samples that function on a monospace grid and draws glyphs
 * to a canvas, with a magnifying lens under the cursor and a decode-style
 * transition when the specimen changes.
 */

export interface Sample {
  /** ink density, 0 (empty) to 1 */
  d: number;
  /** palette index */
  c: number;
  /** explicit glyph, or '' to pick from the density ramp */
  ch: string;
}

type SampleFn = (x: number, y: number, t: number, lx: number, ly: number, s: Sample) => void;

export interface Specimen {
  palette: string[];
  fn: SampleFn;
}

/* sampled from the same stone as the backdrop (agate.ts) */
const C = {
  bone: '#f3e6cb',
  amber: '#f0a835',
  ember: '#ee6a35',
  rose: '#c9565f',
  olive: '#a8ad5a',
  verdigris: '#7fb8a0',
  sky: '#8fb4dc',
};
const DIM = '#8a4a50';

const RAMP = ' .·:-=+*x%#@';
const SCRAMBLE = '+=x*/<>01ATGC';

/** half a character cell in plate units, so thin lines always land on exactly one row or column */
const half = { x: 0.03, y: 0.05 };

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/* ───────────── specimens ───────────── */

interface FlowerOpts {
  petals: number;
  /** <1 gives broad petals, >1 gives pointed ones */
  sharp: number;
  /** how deep the gaps between petals cut, 0–1 (1 = no gaps) */
  inner: number;
  radius: number;
  disk: number;
  layers: number;
}

function flower(o: FlowerOpts): SampleFn {
  return (x, y, t, lx, ly, s) => {
    const cx = 0.03 * Math.sin(t * 0.7) + lx * 0.07;
    const cy = -0.24 + ly * 0.05;
    const dx = x - cx;
    const dy = y - cy;
    const r = Math.hypot(dx, dy);

    if (r < o.radius) {
      const th = Math.atan2(dy, dx) + 0.09 * Math.sin(t * 0.5) + lx * 0.25;
      if (r < o.disk) {
        s.d = 0.62 + 0.3 * Math.sin(r * 80 - t * 1.5) * Math.cos(th * 9);
        s.c = 1;
        return;
      }
      for (let l = o.layers - 1; l >= 0; l--) {
        const w = Math.pow(Math.abs(Math.cos((th * o.petals) / 2 + (l * Math.PI) / 2)), o.sharp);
        const pr = o.radius * (1 - 0.24 * l) * (o.inner + (1 - o.inner) * w);
        if (r < pr) {
          const edge = r / pr;
          s.d = clamp(0.2 + 0.3 * w + 0.22 * l + 0.34 * (1 - edge) * (1 - edge) + (edge > 0.88 ? 0.1 : 0));
          s.c = 0;
          return;
        }
      }
    }

    // stem and leaf
    if (y > cy) {
      const sx = cx + 0.1 * Math.sin((y - cy) * 1.8);
      if (Math.abs(x - sx) < 0.024) {
        s.d = 0.55;
        s.c = 2;
        return;
      }
      const ly0 = 0.5;
      const lx0 = cx + 0.1 * Math.sin((ly0 - cy) * 1.8) + 0.17;
      const a = -0.55;
      const u = (x - lx0) * Math.cos(a) + (y - ly0) * Math.sin(a);
      const v = -(x - lx0) * Math.sin(a) + (y - ly0) * Math.cos(a);
      const e = (u * u) / 0.032 + (v * v) / 0.0042;
      if (e < 1) {
        s.d = Math.abs(v) < 0.012 ? 0.25 : 0.4 + 0.3 * (1 - e);
        s.c = 2;
      }
    }
  };
}

/** petals of a moth orchid: angle, length, half-width, and where the widest point sits */
const ORCHID: [number, number, number, number][] = [
  [-1.571, 0.9, 0.25, 0.6],
  [0.98, 0.94, 0.25, 0.6],
  [2.16, 0.94, 0.25, 0.6],
  [-0.32, 0.96, 0.47, 0.62],
  [-2.82, 0.96, 0.47, 0.62],
];

const orchid: SampleFn = (x, y, t, lx, ly, s) => {
  const px = x - lx * 0.05;
  const py = y + 0.02 - ly * 0.05;
  const sway = 0.03 * Math.sin(t * 0.6) + lx * 0.06;

  // the column and lip, in front of everything
  if (Math.hypot(px, py + 0.03) < 0.07) {
    s.d = 0.95;
    s.c = 2;
    return;
  }
  const lip = 0.15 * Math.sin(clamp((py - 0.02) / 0.34) * Math.PI) + 0.02;
  if (py > 0.02 && py < 0.36 && Math.abs(px - sway * 0.4) < lip) {
    s.d = 0.6 + 0.35 * Math.sin(py * 60);
    s.c = 3;
    return;
  }

  // broad side petals first, narrow ones behind them
  for (let i = ORCHID.length - 1; i >= 0; i--) {
    const [ang, len, half, belly] = ORCHID[i];
    const a = ang + sway * (i < 3 ? 1 : -0.6);
    const u = (px * Math.cos(a) + py * Math.sin(a)) / len;
    if (u <= 0 || u >= 1) continue;
    const across = -px * Math.sin(a) + py * Math.cos(a);
    const swell = u < belly ? Math.sin((u / belly) * 1.571) : Math.sqrt(1 - ((u - belly) / (1 - belly)) ** 2);
    const w = half * swell;
    const e = Math.abs(across) / w;
    if (e >= 1) continue;
    // veins fan out from the throat
    const vein = Math.abs(Math.sin((across / w) * (i < 3 ? 3.2 : 5.2)));
    const rim = e > 0.9 || u > 0.95;
    s.c = rim || vein < 0.26 || u < 0.2 ? 1 : 0;
    s.d = rim ? 0.92 : vein < 0.26 ? 0.7 : clamp(0.16 + 0.34 * u);
    return;
  }
};

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax;
  const vy = by - ay;
  const h = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
  return Math.hypot(px - ax - vx * h, py - ay - vy * h);
}

/** spotted salamander seen from above, walking in place */
const salamander: SampleFn = (x0, y, t, lx, _ly, s) => {
  if (y < -0.84 || y > 0.9) return;
  const x = x0 * 0.7;
  const spine = (yy: number) =>
    0.15 * Math.sin(yy * 3.3 + 0.5 * Math.sin(t * 0.9)) * (0.35 + 0.5 * (yy + 0.84)) + lx * 0.07 * yy;
  const sx = spine(y);
  const dx = Math.abs(x - sx);

  let w = y < 0.1 ? 0.052 + 0.04 * Math.exp(-(((y + 0.15) / 0.3) ** 2)) : 0.072 * Math.pow(Math.max(0, 1 - (y - 0.1) / 0.8), 0.8);
  const hy = (y + 0.7) / 0.13;
  if (hy > -1 && hy < 1) w = Math.max(w * (y > -0.6 ? 1 : 0), 0.1 * Math.sqrt(1 - hy * hy));
  else if (y < -0.6) w = 0;
  w *= 1.35;

  if (dx < w) {
    // eyes
    if (Math.abs(y + 0.75) < 0.028 && Math.abs(dx - 0.055) < 0.022) {
      s.d = 0.95;
      s.c = 2;
      return;
    }
    // two rows of spots down the back
    if (y > -0.62 && dx > 0.018 && dx < w - 0.012 && Math.sin(y * 30 + (x > sx ? 1.6 : 0)) > 0.5) {
      s.d = 0.9;
      s.c = 1;
      return;
    }
    s.d = 0.5 + 0.4 * (1 - dx / w);
    s.c = 0;
    return;
  }

  // legs: front pair reaches forward, hind pair back, stepping alternately
  const step = 0.05 * Math.sin(t * 2.2);
  for (let k = 0; k < 4; k++) {
    const front = k < 2;
    const side = k % 2 ? 1 : -1;
    const y0 = front ? -0.4 : 0.14;
    const x0 = spine(y0);
    const reach = (front ? -0.13 : 0.12) + step * side * (front ? 1 : -1);
    const kx = x0 + side * 0.2;
    const ky = y0 + reach * 0.3;
    const fx = x0 + side * 0.27;
    const fy = y0 + reach;
    if (segDist(x, y, x0, y0, kx, ky) < 0.03 || segDist(x, y, kx, ky, fx, fy) < 0.026) {
      s.d = 0.6;
      s.c = 0;
      return;
    }
    if (Math.hypot(x - fx, y - fy) < 0.055) {
      s.d = 0.45;
      s.c = 0;
      return;
    }
  }
};

/** a decision tree read left to right: gold splits, leaves in two classes */
const DTREE = (() => {
  const h: [number, number, number][] = []; // y, x0, x1
  const v: [number, number, number][] = []; // x, y0, y1
  const splits: [number, number][] = [];
  const leaves: [number, number, number][] = []; // x, y, class
  const LEAF_X = 0.66;
  let n = 0;
  const leaf = (px: number, y: number) => {
    h.push([y, px, LEAF_X]);
    leaves.push([LEAF_X, y, n++ % 3 === 1 ? 1 : 0]);
  };
  const split = (x: number, y: number, ya: number, yb: number) => {
    splits.push([x, y]);
    const elbow = x + 0.16;
    h.push([y, x, elbow]);
    v.push([elbow, ya, yb]);
    return elbow;
  };
  const root = split(-0.8, 0, -0.42, 0.42);
  h.push([-0.42, root, -0.36], [0.42, root, -0.36]);
  const a = split(-0.36, -0.42, -0.66, -0.2);
  const b = split(-0.36, 0.42, 0.2, 0.62);
  h.push([-0.66, a, 0.1], [-0.2, a, 0.1], [0.62, b, 0.1]);
  leaf(b, 0.2);
  const a1 = split(0.1, -0.66, -0.78, -0.54);
  const a2 = split(0.1, -0.2, -0.3, -0.08);
  const b2 = split(0.1, 0.62, 0.5, 0.76);
  leaf(a1, -0.78);
  leaf(a1, -0.54);
  leaf(a2, -0.3);
  leaf(a2, -0.08);
  leaf(b2, 0.5);
  leaf(b2, 0.76);
  return { h, v, splits, leaves };
})();

const decisionTree: SampleFn = (x0, y0, t, _lx, ly, s) => {
  const x = x0 * 1.2;
  const hx = half.x * 1.2;
  const hy = half.y * 1.2;
  const y = y0 * 1.2 - ly * 0.06 * (x + 0.8);
  for (let i = 0; i < DTREE.leaves.length; i++) {
    const [px, py, cls] = DTREE.leaves[i];
    if (Math.abs(x - px - 0.05) < 0.055 + 0.012 * Math.sin(t * 1.8 + i) && Math.abs(y - py) < 0.05) {
      s.d = 0.9;
      s.c = 1 + cls;
      return;
    }
  }
  for (const [px, py] of DTREE.splits) {
    if (Math.abs(x - px) + Math.abs(y - py) * 0.6 < 0.055) {
      s.d = 0.95;
      s.c = 3;
      return;
    }
  }
  for (const [vx, ya, yb] of DTREE.v) {
    if (x - vx >= -hx && x - vx < hx && y >= ya - hy && y <= yb + hy) {
      s.d = 0.6;
      s.c = 0;
      s.ch = Math.abs(y - ya) < hy || Math.abs(y - yb) < hy ? '+' : '|';
      return;
    }
  }
  for (const [ry, xa, xb] of DTREE.h) {
    if (y - ry >= -hy && y - ry < hy && x >= xa && x <= xb) {
      s.d = 0.6;
      s.c = 0;
      s.ch = '-';
      return;
    }
  }
};

/** a beige-box computer; the screen runs slanted colour strips */
const computer: SampleFn = (x0, y, t, lx, ly, s) => {
  const x = x0 - lx * 0.03;
  const BODY = 6;
  // screen
  if (Math.abs(x) < 0.47 && y > -0.62 && y < 0.1) {
    // rounded tube corners
    if (Math.pow(Math.abs(x) / 0.47, 6) + Math.pow(Math.abs(y + 0.26) / 0.36, 6) < 1) {
      const band = Math.floor((x + y * 0.45 + t * 0.07 + lx * 0.2 + ly * 0.1 + 4) / 0.16);
      s.c = ((band % 6) + 6) % 6;
      s.d = 0.72 + 0.22 * Math.sin(y * 58 - t * 5);
      return;
    }
    s.d = 0.2;
    s.c = BODY;
    return;
  }
  // monitor case
  if (Math.abs(x) < 0.6 && y > -0.74 && y < 0.26) {
    if (y > 0.14 && Math.abs(x - 0.44) < 0.03 && Math.abs(y - 0.2) < 0.03) {
      s.d = 0.95;
      s.c = 2;
      return;
    }
    const edge = Math.abs(x) > 0.57 || y < -0.7 || y > 0.22;
    s.d = edge ? 0.9 : y > 0.14 && Math.abs(x + 0.2) < 0.22 ? 0.3 : 0.5;
    s.c = BODY;
    return;
  }
  // neck
  if (Math.abs(x) < 0.14 && y >= 0.26 && y < 0.38) {
    s.d = 0.6;
    s.c = BODY;
    return;
  }
  // keyboard, drawn in perspective
  if (y >= 0.42 && y < 0.78) {
    const half = 0.5 + (y - 0.42) * 0.55;
    if (Math.abs(x) < half) {
      const rim = Math.abs(x) > half - 0.03 || y < 0.46 || y > 0.74;
      if (rim) {
        s.d = 0.85;
      } else {
        const key = Math.sin((x / half) * 34) > -0.2 && Math.sin(y * 62) > -0.3;
        s.d = key ? 0.62 : 0.14;
      }
      s.c = BODY;
    }
  }
};

const shell: SampleFn = (x, y, t, lx, ly, s) => {
  const dx = x - 0.08 - lx * 0.04;
  const dy = y - 0.02 - ly * 0.04;
  const r = Math.hypot(dx, dy);
  if (r < 0.012) return;
  const A = 0.03;
  const B = 0.085;
  const th = Math.atan2(dy, dx) + 2.4 + 0.06 * Math.sin(t * 0.4) + lx * 0.3;
  // which turn of r = A·e^(B·φ) this point sits in
  const turns = (Math.log(r / A) / B - th) / (Math.PI * 2);
  const k = Math.ceil(turns);
  const f = k - turns; // 0 at the outer suture, 1 at the inner one
  const phi = th + Math.PI * 2 * k;
  if (phi > 38.4) return;
  if (f < 0.13) {
    s.d = 0.95;
    s.c = 1;
    return;
  }
  // the whorl is shaded like a tube: dark at both sutures, light along the middle
  const tube = Math.sin(f * Math.PI);
  const rib = Math.sin(phi * 6 - t * 0.6) > 0.93 ? 0.2 : 0;
  s.d = clamp(0.5 - 0.38 * tube + rib);
  s.c = 0;
};

const BASES = 'ATGC';
const PAIRS = 'TACG';

const helix: SampleFn = (x, y, t, lx, _ly, s) => {
  if (Math.abs(y) > 0.94) return;
  const amp = 0.36;
  const thick = 0.05;
  const pitch = 9;
  const ph = y * 4.6 + t * 1.1 + lx * 1.5;
  const xa = amp * Math.sin(ph);
  const za = Math.cos(ph);
  const xb = -xa;
  const da = Math.abs(x - xa);
  const db = Math.abs(x - xb);
  const front = za > 0;
  // nearer strand wins where they cross
  if ((front ? da : db) < thick) {
    s.d = 0.95;
    s.c = front ? 0 : 1;
    return;
  }
  if ((front ? db : da) < thick * 0.9) {
    s.d = 0.45;
    s.c = front ? 1 : 0;
    return;
  }
  const row = Math.round(y * pitch);
  if (Math.abs(y * pitch - row) < 0.22 && x > Math.min(xa, xb) && x < Math.max(xa, xb)) {
    const i = (row * 7 + 40) & 3;
    const nearA = Math.abs(x - xa) < Math.abs(x - xb);
    if (Math.abs(x) < thick * 0.6) {
      s.ch = '=';
    } else if (Math.abs(x) > Math.abs(xa) - thick * 2.6) {
      s.ch = nearA ? BASES[i] : PAIRS[i];
    } else {
      s.ch = '-';
    }
    s.d = 0.6;
    s.c = 2;
  }
};

/** an iced donut turning on its axis, for Blender: a torus found by stepping a ray through each cell */
const donut: SampleFn = (x, y, t, lx, ly, s) => {
  const R = 0.62;
  const r = 0.27;
  if (Math.hypot(x, y) > R + r + 0.02) return;
  const tilt = 0.95 + 0.14 * Math.sin(t * 0.6) + ly * 0.25;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const roll = 0.12 * Math.sin(t * 0.45) + lx * 0.2;
  const x1 = x * Math.cos(roll) + y * Math.sin(roll);
  const y1 = -y * Math.cos(roll) + x * Math.sin(roll);
  for (let i = 0, z = 1.1; i < 22 && z > -1.1; i++) {
    // turn the view so that v is the donut's own up axis
    const v = y1 * ct + z * st;
    const w = -y1 * st + z * ct;
    const ring = Math.hypot(x1, w);
    const q = ring - R;
    const dist = Math.hypot(q, v) - r;
    if (dist > 0.012) {
      z -= dist;
      continue;
    }
    const around = Math.atan2(w, x1) + t * 0.55;
    const over = Math.atan2(v, q);
    // surface direction, lit from the upper left and the front
    const nx = (Math.cos(over) * x1) / ring;
    const nv = Math.sin(over);
    const nw = (Math.cos(over) * w) / ring;
    const ny = nv * ct - nw * st;
    const nz = nv * st + nw * ct;
    const light = clamp(-nx * 0.45 + ny * 0.6 + nz * 0.62);
    const iced = v > 0.03 + 0.055 * Math.sin(around * 7) + 0.03 * Math.sin(around * 11 + 1);
    s.d = 0.3 + 0.62 * light;
    s.c = iced ? 1 : 0;
    if (iced) {
      const a = Math.floor(around * 5.5);
      const b = Math.floor(over * 3.2);
      const h = Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
      const fa = around * 5.5 - a - 0.5;
      const fb = over * 3.2 - b - 0.5;
      if (h > 0.68 && Math.abs(fa) < 0.3 && Math.abs(fb) < 0.22) {
        s.d = 1;
        s.c = 2 + (Math.floor(h * 97) % 3);
      }
    }
    return;
  }
};

/** a game controller whose sticks wander and whose buttons get pressed in turn */
const gamepad: SampleFn = (x0, y0, t, lx, ly, s) => {
  const a = 0.05 * Math.sin(t * 0.8) + lx * 0.08;
  const px = x0 * 0.98;
  const py = y0 * 0.98 + 0.03 * Math.sin(t * 1.1);
  const x = px * Math.cos(a) + py * Math.sin(a);
  const y = py * Math.cos(a) - px * Math.sin(a);
  const ax = Math.abs(x);

  // body: a rounded bar with a grip sloping out of each end
  const bx = Math.max(ax - 0.5, 0);
  const by = Math.max(Math.abs(y + 0.1) - 0.14, 0);
  const bar = Math.hypot(bx, by) - 0.25;
  const k = clamp(((ax - 0.6) * 0.14 + (y + 0.05) * 0.46) / (0.14 * 0.14 + 0.46 * 0.46));
  const grip = Math.hypot(ax - 0.6 - 0.14 * k, y + 0.05 - 0.46 * k) - (0.27 - 0.1 * k);
  const m = clamp(0.5 + (0.5 * (grip - bar)) / 0.12);
  const body = grip + (bar - grip) * m - 0.12 * m * (1 - m);
  if (body > 0) {
    if (ax > 0.4 && ax < 0.72 && y < -0.36 && body < 0.06) {
      s.d = 0.6;
      s.c = 1;
    }
    return;
  }

  const dx = x + 0.52;
  const dy = y + 0.16;
  if ((Math.abs(dx) < 0.055 && Math.abs(dy) < 0.16) || (Math.abs(dy) < 0.05 && Math.abs(dx) < 0.16)) {
    s.d = 0.95;
    s.c = 0;
    return;
  }
  const on = Math.floor(t * 1.6) % 4;
  for (let i = 0; i < 4; i++) {
    const ux = x - 0.52 - [0, 0.13, 0, -0.13][i];
    const uy = y + 0.16 - [-0.13, 0, 0.13, 0][i];
    if (Math.hypot(ux, uy) < 0.062) {
      s.d = 1;
      s.c = i === on ? 0 : 2 + i;
      s.ch = i === on ? '@' : 'o';
      return;
    }
  }
  for (const side of [-1, 1]) {
    const ux = x - side * 0.24;
    const uy = y - 0.09;
    const away = Math.hypot(ux, uy);
    if (away < 0.15) {
      const near = Math.hypot(ux - 0.05 * Math.sin(t * 1.3 + side) - lx * 0.04, uy - 0.05 * Math.cos(t * 1.7 + side) - ly * 0.04);
      s.d = near < 0.085 ? 0.95 : away > 0.11 ? 0.7 : 0.08;
      s.c = near < 0.085 ? 0 : 1;
      return;
    }
  }
  if (ax < 0.13 && Math.abs(y + 0.24) < 0.04) {
    s.d = 0.7;
    s.c = 0;
    return;
  }
  s.d = body > -0.05 ? 0.9 : 0.24;
  s.c = 1;
};

export const SPECIMENS: Record<string, Specimen> = {
  orchid: { palette: [C.amber, C.ember, C.bone, C.rose], fn: orchid },
  gerbera: {
    palette: [C.amber, C.ember, C.olive],
    fn: flower({ petals: 18, sharp: 1.1, inner: 0.2, radius: 0.74, disk: 0.16, layers: 2 }),
  },
  salamander: { palette: [C.verdigris, C.amber, C.bone], fn: salamander },
  shell: { palette: [C.amber, C.bone], fn: shell },
  tree: { palette: [C.bone, C.verdigris, C.amber, C.ember], fn: decisionTree },
  helix: { palette: [C.amber, C.verdigris, C.bone], fn: helix },
  computer: { palette: [C.rose, C.ember, C.amber, C.olive, C.verdigris, C.sky, C.bone], fn: computer },
  donut: { palette: [C.amber, '#f58f86', C.bone, C.sky, '#d8e07a'], fn: donut },
  gamepad: { palette: [C.bone, C.sky, C.amber, '#f58f86', '#d8e07a', C.verdigris], fn: gamepad },
};

/* ───────────── plate renderer ───────────── */

const FRAME_MS = 1000 / 30;
const SWAP_MS = 620;
const LENS_R = 0.3;
/** most colours one specimen may use */
const MAXC = 8;

export class Plate {
  private ctx: CanvasRenderingContext2D;
  private cur: Specimen;
  private prev: Specimen | null = null;
  private swapAt = -1;

  private fs = 12;
  private base: number;
  private cols = 0;
  private rows = 0;
  private cw = 0;
  private ch = 0;
  private W = 0;
  private H = 0;
  private unit = 1;
  private noise = new Float32Array(0);
  private glyph = new Uint16Array(0);
  private color = new Uint8Array(0);

  private raf = 0;
  private last = 0;
  private frame = 0;
  private running = false;
  private ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, ton: 0 };
  private s: Sample = { d: 0, c: 0, ch: '' };
  private ro: ResizeObserver;
  private inView = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private still = false,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.base = Number(canvas.dataset.size) || 12;
    this.cur = SPECIMENS[canvas.dataset.specimen ?? 'gerbera'] ?? SPECIMENS.gerbera;
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(canvas);
    new IntersectionObserver(([e]) => (this.inView = e.isIntersecting)).observe(canvas);
    this.layout();
  }

  set(name: string) {
    const next = SPECIMENS[name];
    if (!next || next === this.cur) return;
    this.prev = this.cur;
    this.cur = next;
    this.swapAt = performance.now();
    if (this.still) {
      this.prev = null;
      this.draw(0);
    }
  }

  /** replay the bloom-in */
  bloom() {
    this.prev = null;
    this.swapAt = performance.now();
  }

  setStill(still: boolean) {
    const live = this.running;
    this.stop();
    this.still = still;
    this.prev = null;
    this.swapAt = -1;
    if (live || !still) this.start();
    if (still) this.draw(0);
  }

  /** measure again, once the canvas font has arrived */
  refresh() {
    this.layout();
  }

  start() {
    if (this.still) {
      this.draw(0);
      return;
    }
    if (this.running) return;
    this.running = true;
    window.addEventListener('pointermove', this.onMove, { passive: true });
    document.addEventListener('pointerleave', this.onLeave);
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onMove);
    document.removeEventListener('pointerleave', this.onLeave);
  }

  private onMove = (e: PointerEvent) => {
    const b = this.canvas.getBoundingClientRect();
    this.ptr.tx = (e.clientX - b.left - b.width / 2) / this.unit;
    this.ptr.ty = (e.clientY - b.top - b.height / 2) / this.unit;
    this.ptr.ton = e.pointerType === 'touch' ? 0 : 1;
  };

  private onLeave = () => {
    this.ptr.ton = 0;
  };

  private tick = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden || !this.inView || now - this.last < FRAME_MS) return;
    this.last = now;
    this.draw(now);
  };

  private layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    if (!W || !H) return;
    this.W = W;
    this.H = H;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    // glyphs scale with the root font size, like the rest of the page
    this.fs = Math.round((this.base * parseFloat(getComputedStyle(document.documentElement).fontSize)) / 16);
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `500 ${this.fs}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'top';
    this.cw = ctx.measureText('M').width || this.fs * 0.6;
    this.ch = Math.round(this.fs * 1.08);
    this.cols = Math.ceil(W / this.cw);
    this.rows = Math.ceil(H / this.ch);
    this.unit = Math.min(W, H) / 2;
    const n = this.cols * this.rows;
    this.noise = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      this.noise[i] = v - Math.floor(v);
    }
    this.glyph = new Uint16Array(n);
    this.color = new Uint8Array(n);
    if (this.still || !this.running) this.draw(performance.now());
  }

  private draw(now: number) {
    const { ctx, cols, rows, cw, ch, W, H, unit, ptr, s, noise, glyph, color } = this;
    if (!cols) return;
    const t = this.still ? 0 : now / 1000;
    this.frame++;

    ptr.x += (ptr.tx - ptr.x) * 0.2;
    ptr.y += (ptr.ty - ptr.y) * 0.2;
    ptr.on += (ptr.ton - ptr.on) * 0.12;
    const lens = ptr.on;
    const lx = clamp(ptr.x, -1.5, 1.5) * lens;
    const ly = clamp(ptr.y, -1.5, 1.5) * lens;
    const R2 = LENS_R * LENS_R;

    let p = 1;
    if (this.swapAt >= 0 && !this.still) {
      p = (now - this.swapAt) / SWAP_MS;
      if (p >= 1) {
        p = 1;
        this.swapAt = -1;
        this.prev = null;
      }
    }
    const swapping = p < 1;
    half.x = cw / unit / 2;
    half.y = ch / unit / 2;
    const curN = this.cur.palette.length;
    const dimIdx = MAXC * 2 + 1;
    const scrIdx = MAXC * 2;

    for (let j = 0; j < rows; j++) {
      const ny = ((j + 0.5) * ch - H / 2) / unit;
      for (let i = 0; i < cols; i++) {
        const idx = j * cols + i;
        const nx = ((i + 0.5) * cw - W / 2) / unit;
        let sx = nx;
        let sy = ny;
        let inLens = false;
        if (lens > 0.02) {
          const dx = nx - ptr.x;
          const dy = ny - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const f = (1 - d2 / R2) * lens;
            sx = nx - dx * 0.45 * f;
            sy = ny - dy * 0.45 * f;
            inLens = true;
          }
        }

        let spec: Specimen | null = this.cur;
        let scramble = false;
        if (swapping) {
          const reveal = p * 1.35 - (0.6 * Math.min(1, Math.hypot(nx, ny) * 0.8) + 0.4 * noise[idx]);
          if (reveal < 0) spec = this.prev;
          else if (reveal < 0.1) scramble = true;
        }

        s.d = 0;
        s.c = 0;
        s.ch = '';
        if (spec) spec.fn(sx, sy, t, lx, ly, s);

        if (scramble && (s.d > 0.05 || noise[idx] > 0.8)) {
          glyph[idx] = SCRAMBLE.charCodeAt((idx + this.frame) % SCRAMBLE.length);
          color[idx] = scrIdx;
        } else if (s.d > 0.05) {
          const d = clamp(s.d + (inLens ? 0.08 : 0));
          glyph[idx] = s.ch ? s.ch.charCodeAt(0) : RAMP.charCodeAt(Math.round(d * (RAMP.length - 1)));
          // palettes of the outgoing specimen are offset so both can be on screen
          color[idx] = spec === this.cur ? s.c : MAXC + s.c;
        } else if (inLens && (i + j) % 2 === 0) {
          glyph[idx] = 0xb7; // ·
          color[idx] = dimIdx;
        } else {
          glyph[idx] = 32;
        }
      }
    }

    ctx.clearRect(0, 0, W, H);
    for (let k = 0; k < MAXC * 2 + 2; k++) {
      let fill: string | undefined;
      if (k < MAXC) fill = k < curN ? this.cur.palette[k] : undefined;
      else if (k < MAXC * 2) fill = this.prev?.palette[k - MAXC];
      else fill = k === scrIdx ? this.cur.palette[0] : DIM;
      if (!fill) continue;
      ctx.fillStyle = fill;
      for (let j = 0; j < rows; j++) {
        let line = '';
        let pending = 0;
        let start = -1;
        const off = j * cols;
        for (let i = 0; i < cols; i++) {
          const g = glyph[off + i];
          if (g !== 32 && color[off + i] === k) {
            if (start < 0) start = i;
            else if (pending) line += ' '.repeat(pending);
            pending = 0;
            line += String.fromCharCode(g);
          } else if (start >= 0) {
            pending++;
          }
        }
        if (start >= 0) ctx.fillText(line, start * cw, j * ch);
      }
    }
  }
}

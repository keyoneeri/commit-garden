// Draws one plant at a time. The origin is where the stem meets the soil; up is negative y.
// Every plant re-seeds its own random stream per frame, so shapes hold still while they sway.
import { rng } from './garden.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
/** Eased 0..1 progress of something that starts once growth passes `start`. */
const after = (g, start, span = 0.3) => ease((g - start) / span);

export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, clamp(t)));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

function tones(p) {
  const loss = 1 - p.vitality;
  return {
    v: p.vitality,
    wilt: loss ** 1.5,
    hold: 0.1 + p.vitality * 1.1,
    stem: mix('#6f8d5d', '#54483e', loss),
    stemDark: mix('#3f5a3f', '#352d28', loss),
    leaf: mix('#4b7050', '#5b4a3c', loss),
    leafLight: mix('#8fb27d', '#7d6853', loss),
    bark: mix('#6b5648', '#4a4039', loss),
    bloom: mix(p.color, '#66544a', loss ** 1.8),
    bloomDark: mix(mix(p.color, '#1a0d14', 0.42), '#3f342f', loss ** 1.8),
    bloomLight: mix(mix(p.color, '#fff4dc', 0.45), '#8a7768', loss ** 1.8),
  };
}

/* ---------- primitives ---------- */

function stalk(length, { x = 0, y = 0, lean = 0, bend = 0, droop = 0, wind = 0, n = 14 } = {}) {
  const pts = [{ x, y, a: lean }];
  const step = length / n;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const a = lean + bend * u + droop * u ** 3 + wind * u;
    x += Math.sin(a) * step;
    y -= Math.cos(a) * step;
    pts.push({ x, y, a });
  }
  return pts;
}

function at(pts, u) {
  const f = clamp(u) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const [p, q, t] = [pts[i], pts[i + 1], f - i];
  return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), a: lerp(p.a, q.a, t) };
}

function limb(c, pts, w0, w1, color) {
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    c.lineWidth = lerp(w0, w1, i / (pts.length - 1));
    c.beginPath();
    c.moveTo(pts[i - 1].x, pts[i - 1].y);
    c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
  }
}

function placed(c, { x, y, a = 0 }, turn, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(a + turn);
  draw();
  c.restore();
}

function leaf(c, node, turn, len, wid, k, vein = true) {
  if (len < 0.5) return;
  placed(c, node, turn, () => {
    c.fillStyle = k.leaf;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(wid, -len * 0.25, wid * 0.8, -len * 0.75, 0, -len);
    c.bezierCurveTo(-wid * 0.8, -len * 0.75, -wid, -len * 0.25, 0, 0);
    c.fill();
    if (vein) {
      c.strokeStyle = k.leafLight;
      c.globalAlpha *= 0.55;
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(wid * 0.12, -len * 0.5, 0, -len * 0.92);
      c.stroke();
    }
  });
}

function petal(c, len, wid, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(wid, -len * 0.35, wid * 0.75, -len, 0, -len);
  c.bezierCurveTo(-wid * 0.75, -len, -wid, -len * 0.35, 0, 0);
  c.fill();
}

function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
}

const halos = new Map();
export function halo(c, x, y, r, color, alpha = 0.35) {
  if (!halos.has(color)) {
    const s = document.createElement('canvas');
    s.width = s.height = 96;
    const g = s.getContext('2d');
    const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, `${color}55`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 96, 96);
    halos.set(color, s);
  }
  c.save();
  c.globalAlpha *= alpha;
  c.globalCompositeOperation = 'lighter';
  c.drawImage(halos.get(color), x - r, y - r, r * 2, r * 2);
  c.restore();
}

export function apple(c, x, y, r, color) {
  dot(c, x - r * 0.32, y, r * 0.78, color);
  dot(c, x + r * 0.32, y, r * 0.78, color);
  c.strokeStyle = '#3a2a20';
  c.lineWidth = Math.max(1, r * 0.2);
  c.beginPath();
  c.moveTo(x, y - r * 0.55);
  c.quadraticCurveTo(x + r * 0.1, y - r * 1.1, x + r * 0.4, y - r * 1.3);
  c.stroke();
  c.save();
  c.globalAlpha *= 0.7;
  dot(c, x - r * 0.5, y - r * 0.25, r * 0.2, '#ffe9df');
  c.restore();
}

/* ---------- flower heads ---------- */

function sunHead(c, node, R, k, open, spin) {
  placed(c, node, spin, () => {
    for (let ring = 0; ring < 2; ring++) {
      const n = 15 + ring * 2;
      for (let i = 0; i < n; i++) {
        if ((i * 7) % n > n * (k.v * 1.25)) continue;
        c.save();
        c.rotate((i / n) * TAU + ring * 0.2);
        c.translate(0, -R * 0.34);
        petal(c, R * (ring ? 0.68 : 0.86) * open, R * 0.17, ring ? k.bloom : k.bloomDark);
        c.restore();
      }
    }
    dot(c, 0, 0, R * 0.46, '#231512');
    for (let i = 1; i < 46; i++) {
      const rad = R * 0.066 * Math.sqrt(i);
      dot(c, Math.cos(i * 2.39996) * rad, Math.sin(i * 2.39996) * rad, R * 0.026, i % 3 ? '#6d452b' : '#a06a3b');
    }
  });
}

function floret(c, x, y, r, a, k, n = 5) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n);
    petal(c, r, r * 0.55, i % 2 ? k.bloom : k.bloomDark);
  }
  dot(c, 0, 0, r * 0.24, k.bloomLight);
  c.restore();
}

function trumpet(c, x, y, r, a, k) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(1, 0.82);
  dot(c, 0, 0, r, k.bloom);
  c.fillStyle = k.bloomLight;
  for (let i = 0; i < 5; i++) {
    c.rotate(TAU / 5);
    c.beginPath();
    c.moveTo(-r * 0.09, 0);
    c.lineTo(0, -r * 0.95);
    c.lineTo(r * 0.09, 0);
    c.fill();
  }
  dot(c, 0, 0, r * 0.28, '#fff3cf');
  c.restore();
}

function thistleHead(c, node, R, k, open) {
  placed(c, node, 0, () => {
    c.lineCap = 'round';
    for (let i = 0; i <= 22; i++) {
      const s = i / 22 - 0.5;
      const len = R * (1.35 - Math.abs(s) * 0.9) * open;
      c.strokeStyle = i % 3 === 0 ? k.bloomLight : i % 2 ? k.bloom : k.bloomDark;
      c.lineWidth = R * 0.075;
      c.beginPath();
      c.moveTo(s * R * 0.7, -R * 0.35);
      c.quadraticCurveTo(s * R * 1.2, -R * 0.7, s * R * 2.1, -R * 0.35 - len);
      c.stroke();
    }
    c.fillStyle = k.stemDark;
    c.beginPath();
    c.ellipse(0, -R * 0.18, R * 0.56, R * 0.5, 0, 0, TAU);
    c.fill();
    c.strokeStyle = k.leafLight;
    c.lineWidth = R * 0.05;
    for (let i = 0; i < 9; i++) {
      const s = i / 8 - 0.5;
      c.beginPath();
      c.moveTo(s * R * 0.8, -R * 0.12);
      c.lineTo(s * R * 1.5, -R * (0.42 + (i % 2) * 0.12));
      c.stroke();
    }
  });
}

function roseHead(c, node, R, k, open) {
  placed(c, node, 0, () => {
    for (const side of [-1, 1]) leaf(c, { x: 0, y: 0 }, side * 1.1, R * 0.9, R * 0.24, k, false);
    c.translate(0, -R * 0.55);
    const size = R * lerp(0.45, 1, open);
    for (let ring = 0; ring < 3; ring++) {
      const n = 5 - ring;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.7;
        const d = size * (0.46 - ring * 0.14);
        dot(c, Math.cos(a) * d, Math.sin(a) * d, size * (0.52 - ring * 0.12), [k.bloomDark, k.bloom, k.bloomDark][ring]);
      }
    }
    c.strokeStyle = k.bloomLight;
    c.lineWidth = Math.max(0.8, size * 0.06);
    c.globalAlpha *= 0.75;
    c.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = i * 0.45;
      const d = size * 0.024 * i;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.9);
    }
    c.stroke();
  });
}

function tulipHead(c, node, R, k, open) {
  placed(c, node, 0, () => {
    const spread = lerp(0.12, 0.34, open);
    for (const [turn, tone] of [[-spread, k.bloomDark], [spread, k.bloomDark], [0, k.bloom]]) {
      c.save();
      c.rotate(turn);
      petal(c, R * 1.55, R * 0.72, tone);
      c.restore();
    }
    c.strokeStyle = k.bloomLight;
    c.globalAlpha *= 0.5;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -R * 0.2);
    c.lineTo(0, -R * 1.3);
    c.stroke();
  });
}

function spiderHead(c, node, R, k, open, r) {
  placed(c, node, 0, () => {
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const s = (i / 8 - 0.5) * 2;
      const reach = R * (0.9 + r() * 0.25) * open;
      c.strokeStyle = i % 2 ? k.bloom : k.bloomDark;
      c.lineWidth = R * 0.115;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(s * reach * 0.5, -reach * 1.05, s * reach * 1.25, -reach * 0.95, s * reach * 1.12, -reach * (0.12 + 0.2 * (1 - Math.abs(s))));
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const s = (i / 11 - 0.5) * 2;
      const reach = R * (1.45 + r() * 0.3) * open;
      const [tx, ty] = [s * reach * 1.12, -reach * (0.86 + 0.32 * (1 - s * s))];
      c.strokeStyle = k.bloomLight;
      c.lineWidth = Math.max(0.8, R * 0.032);
      c.beginPath();
      c.moveTo(0, -R * 0.1);
      c.quadraticCurveTo(s * reach * 1.0, -reach * 0.2, tx, ty);
      c.stroke();
      dot(c, tx, ty, R * 0.055, k.bloomLight);
    }
  });
}

/* ---------- species ---------- */

const draw = {
  sunflower(c, p, g, H, w, r, k) {
    const dir = r() < 0.5 ? -1 : 1;
    const pts = stalk(H * 0.86 * ease(g), { lean: dir * 0.03, bend: dir * 0.12, droop: dir * k.wilt * 2.3, wind: w });
    const spots = Array.from({ length: Math.max(0, Math.min(5, p.blooms) - 1) }, (_, i) => ({ u: 0.46 + i * 0.12, side: i % 2 ? -dir : dir, len: 0.17 + r() * 0.09, R: H * (0.052 + r() * 0.02), start: 0.6 + i * 0.05 }));
    for (const s of spots) {
      const base = at(pts, s.u);
      const arm = stalk(H * s.len * after(g, s.start), { ...base, lean: base.a + s.side * 0.95, bend: -s.side * 0.55, droop: s.side * k.wilt * 1.8, wind: w, n: 7 });
      limb(c, arm, 3.5, 2, k.stem);
      sunHead(c, arm.at(-1), s.R, k, after(g, s.start + 0.12), s.u * 9);
    }
    limb(c, pts, 6.5, 3.6, k.stem);
    for (let i = 0; i < 7; i++) {
      const [u, keep, size] = [0.14 + i * 0.105, r(), r()];
      if (keep < k.hold) leaf(c, at(pts, u), (i % 2 ? 1 : -1) * (1.15 + k.wilt * 0.9), H * lerp(0.17, 0.09, i / 6) * (0.8 + size * 0.4) * after(g, u), H * 0.045, k);
    }
    sunHead(c, pts.at(-1), H * 0.115 * after(g, 0.55), k, after(g, 0.65), r() * 2);
  },

  delphinium(c, p, g, H, w, r, k) {
    const spikes = 1 + Math.min(2, Math.floor(p.blooms / 4));
    for (let i = 0; i < 7; i++) {
      const [keep, size] = [r(), r()];
      if (keep < k.hold) leaf(c, { x: 0, y: -H * 0.02 }, (i / 6 - 0.5) * 2.7, H * (0.2 + size * 0.1) * after(g, 0.1 + i * 0.03), H * 0.028, k);
    }
    for (let s = spikes - 1; s >= 0; s--) {
      const side = s === 0 ? 0 : s === 1 ? 1 : -1;
      const pts = stalk(H * (s ? 0.66 : 0.95) * after(g, s * 0.1, 0.75), { x: side * 4, lean: side * 0.17, bend: -side * 0.1, droop: (side || 1) * k.wilt * 1.6, wind: w });
      limb(c, pts, 4.6, 1.5, k.stem);
      const n = (s ? 13 : 20) + p.blooms;
      for (let i = 0; i < n; i++) {
        const u = lerp(0.36, 0.99, i / n);
        const [keep, turn] = [r(), r()];
        if (keep > k.hold + 0.05) continue;
        const node = at(pts, u);
        const size = H * lerp(0.036, 0.012, i / n) * after(g, 0.45 + (i / n) * 0.4);
        const off = (i % 3 - 1) * H * lerp(0.036, 0.008, i / n);
        floret(c, node.x + off * Math.cos(node.a), node.y + off * Math.sin(node.a), size, turn * TAU, k);
      }
    }
  },

  vine(c, p, g, H, w, r, k) {
    const top = H * 0.95;
    c.strokeStyle = '#4e4037';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(H * 0.012, -top * Math.min(1, 0.4 + g));
    c.stroke();
    const n = 46;
    const reach = ease(g);
    const point = (u) => {
      const slip = k.wilt * H * 0.12 * u;
      return { x: H * 0.012 * u + Math.sin(u * 17) * H * 0.045 * (1 - u * 0.4), y: -top * u * 0.98 + slip, a: Math.cos(u * 17) * 0.8 };
    };
    c.strokeStyle = k.stem;
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i <= n * reach; i++) c.lineTo(point(i / n).x, point(i / n).y);
    c.stroke();
    for (let i = 0; i < 15; i++) {
      const [u, keep, size] = [0.05 + i * 0.064, r(), r()];
      if (keep > k.hold || u > reach) continue;
      const side = i % 2 ? 1 : -1;
      const node = point(u);
      for (const half of [-0.32, 0.32]) leaf(c, { ...node, a: 0 }, side * (1.25 + k.wilt * 0.8) + half + w * 2, H * (0.07 + size * 0.03) * after(g, u), H * 0.032, k, half > 0);
    }
    for (let i = 0; i < p.blooms + 1 && k.v > 0.12; i++) {
      const [u, turn, size] = [0.2 + r() * 0.76, r(), r()];
      const side = i % 2 ? 1 : -1;
      const node = point(u);
      const R = H * (0.03 + size * 0.013) * after(g, 0.5 + u * 0.35);
      halo(c, node.x + side * H * 0.05, node.y, R * 2.6, p.color, 0.22 * k.v);
      trumpet(c, node.x + side * H * 0.05, node.y, R, turn, k);
    }
  },

  thistle(c, p, g, H, w, r, k) {
    const dir = r() < 0.5 ? -1 : 1;
    const pts = stalk(H * 0.78 * ease(g), { bend: dir * 0.14, droop: dir * k.wilt * 1.5, wind: w });
    const spiky = (node, turn, len) => placed(c, node, turn, () => {
      c.fillStyle = k.leaf;
      c.beginPath();
      c.moveTo(0, 0);
      for (let s = 1; s <= 5; s++) {
        c.lineTo(len * 0.22 * (1.1 - s / 7), -len * (s / 6) - len * 0.03);
        c.lineTo(len * 0.07, -len * (s / 6));
      }
      c.lineTo(0, -len);
      for (let s = 5; s >= 1; s--) {
        c.lineTo(-len * 0.07, -len * (s / 6));
        c.lineTo(-len * 0.22 * (1.1 - s / 7), -len * (s / 6) - len * 0.03);
      }
      c.fill();
    });
    for (let i = 0; i < 9; i++) {
      const [u, keep, size] = [0.04 + i * 0.085, r(), r()];
      if (keep < k.hold + 0.1) spiky(at(pts, u), (i % 2 ? 1 : -1) * (1.05 + k.wilt * 0.7), H * lerp(0.24, 0.1, i / 8) * (0.85 + size * 0.3) * after(g, u));
    }
    limb(c, pts, 5.5, 3, k.stem);
    for (let i = 0; i < Math.min(6, p.blooms - 1); i++) {
      const [u, len] = [0.45 + i * 0.085, r()];
      const side = i % 2 ? -dir : dir;
      const base = at(pts, u);
      const arm = stalk(H * (0.16 + len * 0.09) * after(g, 0.55 + i * 0.04), { ...base, lean: base.a + side * 0.75, bend: -side * 0.45, droop: side * k.wilt, wind: w, n: 6 });
      limb(c, arm, 3, 1.8, k.stem);
      thistleHead(c, arm.at(-1), H * 0.036, k, after(g, 0.72));
    }
    halo(c, pts.at(-1).x, pts.at(-1).y - H * 0.05, H * 0.13, p.color, 0.22 * k.v * after(g, 0.7));
    thistleHead(c, pts.at(-1), H * 0.056, k, after(g, 0.65) * (k.v > 0.12 ? 1 : 0.3));
  },

  bamboo(c, p, g, H, w, r, k) {
    const culms = 4 + Math.floor(r() * 3);
    let lanterns = p.blooms;
    for (let i = 0; i < culms; i++) {
      const [tall, lean, hue] = [0.66 + r() * 0.34, (r() - 0.5) * 0.16, r()];
      const pts = stalk(H * tall * after(g, i * 0.05, 0.8), { x: (i - (culms - 1) / 2) * H * 0.05, lean, bend: lean, droop: Math.sign(lean || 1) * k.wilt * 0.9, wind: w * 0.8, n: 9 });
      const culm = mix(k.stem, p.color, 0.18 + hue * 0.2 * k.v);
      limb(c, pts, H * 0.021, H * 0.012, culm);
      for (let j = 1; j < pts.length - 1; j++) {
        placed(c, pts[j], 0, () => {
          c.strokeStyle = k.stemDark;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-H * 0.012, 0);
          c.lineTo(H * 0.012, 0);
          c.stroke();
        });
        const [keep, side, spread] = [r(), r() < 0.5 ? -1 : 1, r()];
        if (j > 3 && keep < k.hold) {
          for (let l = 0; l < 3; l++) leaf(c, pts[j], side * (1.0 + l * 0.36 + k.wilt * 0.8), H * (0.1 + spread * 0.05) * after(g, j / 10), H * 0.011, k, false);
        }
        if (j > 3 && lanterns > 0 && spread > 0.35 && k.v > 0.12) {
          lanterns--;
          const [lx, ly, R] = [pts[j].x + side * H * 0.045, pts[j].y + H * 0.045, H * 0.017 * after(g, 0.75)];
          halo(c, lx, ly, R * 5, p.color, 0.4 * k.v);
          c.strokeStyle = k.stemDark;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(pts[j].x, pts[j].y);
          c.lineTo(lx, ly);
          c.stroke();
          c.fillStyle = k.bloomLight;
          c.beginPath();
          c.ellipse(lx, ly, R, R * 1.35, 0, 0, TAU);
          c.fill();
        }
      }
    }
  },

  tulip(c, p, g, H, w, r, k) {
    const n = 3 + Math.min(6, p.blooms);
    for (let i = 0; i < 6; i++) {
      const [keep, size] = [r(), r()];
      if (keep < k.hold + 0.1) leaf(c, { x: (i - 2.5) * 5, y: 0 }, (i / 5 - 0.5) * 1.5 * (1 + k.wilt), H * (0.36 + size * 0.14) * after(g, 0.05), H * 0.034, k);
    }
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0;
      const [tall, keep] = [0.6 + r() * 0.3 - Math.abs(s) * 0.12, r()];
      const pts = stalk(H * tall * after(g, i * 0.03, 0.8), { x: s * H * 0.06, lean: s * 0.24, bend: -s * 0.12, droop: (Math.sign(s) || 1) * k.wilt * 2.6, wind: w, n: 10 });
      limb(c, pts, 3.4, 2.4, k.stem);
      if (keep < k.hold + 0.15) tulipHead(c, pts.at(-1), H * 0.056 * after(g, 0.6 + i * 0.03), k, after(g, 0.75));
    }
  },

  allium(c, p, g, H, w, r, k) {
    const n = 1 + Math.min(5, Math.ceil(p.blooms / 2));
    for (let i = 0; i < 7; i++) {
      const [keep, size] = [r(), r()];
      if (keep < k.hold) leaf(c, { x: 0, y: 0 }, (i / 6 - 0.5) * 2.5, H * (0.24 + size * 0.12) * after(g, 0.05), H * 0.015, k, false);
    }
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0;
      const [tall, size] = [0.68 + r() * 0.26 - Math.abs(s) * 0.18, r()];
      const pts = stalk(H * tall * after(g, i * 0.04, 0.8), { x: s * H * 0.03, lean: s * 0.3, bend: -s * 0.16, droop: (Math.sign(s) || 1) * k.wilt * 1.9, wind: w });
      limb(c, pts, 3.4, 2.6, k.stem);
      const [tip, R] = [pts.at(-1), H * (0.062 + size * 0.026) * after(g, 0.55 + i * 0.03)];
      halo(c, tip.x, tip.y, R * 1.9, p.color, 0.22 * k.v);
      for (let j = 0; j < 64; j++) {
        const [turn, d, keep] = [j * 2.39996, Math.sqrt((j + 1) / 64) * R, r()];
        const [x, y] = [tip.x + Math.cos(turn) * d, tip.y + Math.sin(turn) * d];
        if (keep > k.hold + 0.12) continue;
        c.strokeStyle = k.bloomDark;
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(tip.x, tip.y);
        c.lineTo(x, y);
        c.stroke();
        dot(c, x, y, R * 0.088, j % 3 ? k.bloom : k.bloomLight);
      }
    }
  },

  berry(c, p, g, H, w, r, k) {
    const tips = [];
    const branch = (node, len, width, depth) => {
      const [bend, split] = [(r() - 0.5) * 0.5, 0.42 + r() * 0.24];
      const start = (4 - depth) * 0.16;
      const pts = stalk(len * after(g, start, 0.35), { ...node, lean: node.a, bend, droop: Math.sign(node.a || 1) * k.wilt * 0.5, wind: w * 0.6, n: 5 });
      limb(c, pts, width, width * 0.65, depth > 2 ? k.bark : k.stem);
      if (depth === 0) { tips.push(pts.at(-1), at(pts, 0.4)); return; }
      const end = pts.at(-1);
      branch({ ...end, a: end.a + split }, len * (0.68 + r() * 0.12), width * 0.68, depth - 1);
      branch({ ...end, a: end.a - split }, len * (0.68 + r() * 0.12), width * 0.68, depth - 1);
    };
    for (const a of [-0.5, 0.02, 0.5]) branch({ x: a * 12, y: 0, a }, H * 0.2, H * 0.017, 3);
    for (const tip of tips) {
      const [keep, turn, size] = [r(), r() * 1.6 - 0.8, r()];
      if (keep < k.hold) leaf(c, { ...tip, a: tip.a * 0.6 }, turn + k.wilt, H * (0.075 + size * 0.04) * after(g, 0.62), H * 0.026, k, size > 0.5);
    }
    for (let i = 0; i < Math.min(tips.length, p.blooms * 3); i++) {
      const [pick, dx] = [tips[Math.floor(r() * tips.length)], (r() - 0.5) * 9];
      if (k.v < 0.12) continue;
      const R = H * 0.0125 * after(g, 0.78);
      dot(c, pick.x + dx, pick.y + R * 2, R, k.bloom);
      dot(c, pick.x + dx - R * 0.3, pick.y + R * 1.65, R * 0.3, k.bloomLight);
    }
  },

  apple(c, p, g, H, w, r, k) {
    const tips = [];
    const branch = (node, len, width, depth) => {
      const [bend, spread, extra] = [(r() - 0.5) * 0.55, 0.32 + r() * 0.3, r()];
      const pts = stalk(len * after(g, (5 - depth) * 0.12, 0.35), { ...node, lean: node.a, bend, wind: w * 0.35 * (5 - depth) * 0.4, n: 5 });
      limb(c, pts, width, width * 0.7, k.bark);
      if (depth === 0) { tips.push(pts.at(-1)); return; }
      const end = pts.at(-1);
      branch({ ...end, a: end.a + spread }, len * (0.72 + r() * 0.12), width * 0.68, depth - 1);
      branch({ ...end, a: end.a - spread }, len * (0.72 + r() * 0.12), width * 0.68, depth - 1);
      if (extra > 0.72) branch({ ...at(pts, 0.7), a: end.a + (extra > 0.86 ? 0.8 : -0.8) }, len * 0.55, width * 0.45, Math.max(0, depth - 2));
    };
    branch({ x: 0, y: 0, a: (r() - 0.5) * 0.12 }, H * 0.27, H * 0.05, 5);
    for (const tip of tips) {
      for (let j = 0; j < 3; j++) {
        const [keep, turn, size] = [r(), r() * TAU, r()];
        if (keep < k.hold - 0.05) leaf(c, tip, turn, H * (0.045 + size * 0.03) * after(g, 0.66), H * 0.018, k, false);
      }
    }
    for (let i = 0; i < p.blooms * 2; i++) {
      const tip = tips[Math.floor(r() * tips.length)];
      if (k.v > 0.12) apple(c, tip.x, tip.y + H * 0.018, H * 0.018 * after(g, 0.8), k.bloom);
    }
  },

  rose(c, p, g, H, w, r, k) {
    const n = 1 + Math.min(4, Math.floor(p.blooms / 2));
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1) - 0.5) * 2 : 0.15;
      const [tall, size] = [0.6 + r() * 0.3 - Math.abs(s) * 0.1, r()];
      const pts = stalk(H * tall * after(g, i * 0.04, 0.75), { lean: s * 0.34, bend: -s * 0.2, droop: (Math.sign(s) || 1) * k.wilt * 2.2, wind: w });
      limb(c, pts, 4, 2.4, k.stem);
      for (let j = 0; j < 7; j++) {
        const [u, keep, side] = [0.1 + j * 0.11, r(), j % 2 ? 1 : -1];
        const node = at(pts, u);
        placed(c, node, side * 1.2, () => {
          c.fillStyle = k.stemDark;
          c.beginPath();
          c.moveTo(-2.5, 0);
          c.lineTo(0, -H * 0.02 * after(g, u));
          c.lineTo(2.5, 0);
          c.fill();
        });
        if (keep < k.hold && j > 1) for (const fan of [-0.55, 0, 0.55]) leaf(c, node, -side * 1.05 + fan + k.wilt, H * 0.072 * after(g, u + 0.1), H * 0.021, k, fan === 0);
      }
      roseHead(c, pts.at(-1), H * (0.048 + size * 0.014) * after(g, 0.6 + i * 0.04), k, after(g, 0.72) * k.v);
    }
  },

  spiderlily(c, p, g, H, w, r, k) {
    const n = 2 + Math.min(4, Math.floor(p.blooms / 2));
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1) - 0.5) * 2;
      const tall = 0.62 + r() * 0.28 - Math.abs(s) * 0.1;
      const pts = stalk(H * tall * after(g, i * 0.05, 0.75), { x: s * H * 0.045, lean: s * 0.15, bend: -s * 0.06, droop: (Math.sign(s) || 1) * k.wilt * 1.9, wind: w });
      limb(c, pts, 3.6, 2.6, k.stem);
      const tip = pts.at(-1);
      halo(c, tip.x, tip.y - H * 0.06, H * 0.17, p.color, 0.26 * k.v * after(g, 0.7));
      spiderHead(c, tip, H * 0.092, k, after(g, 0.62 + i * 0.03) * lerp(0.45, 1, k.v), r);
    }
  },

  fern(c, p, g, H, w, r, k) {
    const n = 8 + Math.min(5, p.blooms);
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1) - 0.5) * 2;
      const [tall, keep] = [0.52 + r() * 0.32, r()];
      const pts = stalk(H * tall * after(g, i * 0.02, 0.8), { lean: s * 0.55, bend: s * 0.85, droop: Math.sign(s || 1) * (0.35 + k.wilt * 1.5), wind: w, n: 16 });
      const tone = keep < k.hold ? k : { ...k, leaf: k.stemDark };
      limb(c, pts, 2.6, 0.9, k.stem);
      for (let j = 2; j < pts.length; j++) {
        const u = j / pts.length;
        const len = H * 0.105 * Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.08)) * after(g, u * 0.8, 0.25);
        for (const side of [-1, 1]) leaf(c, pts[j], side * 1.25, len, len * 0.17, tone, false);
      }
      if (i % 3 === 0) dot(c, pts.at(-1).x, pts.at(-1).y, H * 0.007 * k.v, p.color);
    }
  },

  mushroom(c, p, g, H, w, r, k) {
    const n = 4 + Math.floor(r() * 3) + Math.min(4, p.blooms);
    const pale = { cap: mix('#cfd6e6', '#5f564f', 1 - k.v), under: mix('#8b93ad', '#403a37', 1 - k.v), stem: mix('#aeb4c6', '#54493f', 1 - k.v) };
    const caps = Array.from({ length: n }, (_, i) => ({ x: (i / (n - 1) - 0.5) * H * 0.4 + (r() - 0.5) * 8, tall: H * (0.12 + r() * 0.26), R: H * (0.032 + r() * 0.036), lean: (r() - 0.5) * 0.4, start: r() * 0.4 }));
    for (const m of caps.sort((a, b) => b.tall - a.tall)) {
      const pts = stalk(m.tall * after(g, m.start, 0.5), { x: m.x, lean: m.lean, bend: -m.lean, droop: Math.sign(m.lean) * k.wilt * 1.6, wind: w * 0.4, n: 7 });
      limb(c, pts, 4.4, 3, pale.stem);
      const R = m.R * after(g, m.start + 0.3);
      halo(c, pts.at(-1).x, pts.at(-1).y, R * 3.4, '#9fb4e8', 0.3 * k.v);
      placed(c, pts.at(-1), 0, () => {
        c.fillStyle = pale.under;
        c.beginPath();
        c.ellipse(0, 0, R, R * 0.26, 0, 0, TAU);
        c.fill();
        c.fillStyle = pale.cap;
        c.beginPath();
        c.moveTo(-R, 0);
        c.bezierCurveTo(-R * 0.9, -R * 1.25, R * 0.9, -R * 1.25, R, 0);
        c.quadraticCurveTo(0, R * 0.22, -R, 0);
        c.fill();
        c.globalAlpha *= 0.6;
        dot(c, -R * 0.36, -R * 0.5, R * 0.12, '#ffffff');
        dot(c, R * 0.24, -R * 0.36, R * 0.08, '#ffffff');
      });
    }
  },
};

/* ---------- everything around the plant ---------- */

function weeds(c, p, g, H, w, r) {
  c.lineCap = 'round';
  for (let i = 0; i < p.weeds * 4; i++) {
    const [x, h, bend, clock] = [(r() - 0.5) * H * 0.4, H * (0.045 + r() * 0.09) * after(g, 0.3), (r() - 0.5) * 0.9 + w * 3, r()];
    c.strokeStyle = i % 2 ? '#59694a' : '#434f3a';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, 1);
    const [tx, ty] = [x + bend * h * 0.7, -h];
    c.quadraticCurveTo(x, -h * 0.6, tx, ty);
    c.stroke();
    if (clock > 0.82) {
      c.save();
      c.globalAlpha *= 0.75;
      for (let j = 0; j < 9; j++) dot(c, tx + Math.cos(j * 0.7) * 4, ty + Math.sin(j * 0.7) * 4, 0.8, '#d9d6cc');
      c.restore();
    }
  }
}

function fallenLeaves(c, p, g, H, r, k) {
  const n = Math.round((1 - p.vitality) * 11);
  for (let i = 0; i < n; i++) {
    const [x, turn, len] = [(r() - 0.5) * H * 0.5, r() * TAU, H * (0.022 + r() * 0.022)];
    leaf(c, { x, y: -2 }, turn, len * after(g, 0.6), len * 0.3, { leaf: mix(k.leaf, '#6e5138', 0.6), leafLight: k.leafLight }, false);
  }
}

function headstone(c, H, g, x) {
  const s = H * 0.001 * after(g, 0.5);
  c.save();
  c.translate(x, 2);
  c.scale(s, s);
  c.fillStyle = '#4b4750';
  c.beginPath();
  c.moveTo(-62, 0);
  c.lineTo(-62, -118);
  c.quadraticCurveTo(-58, -168, 0, -190);
  c.quadraticCurveTo(58, -168, 62, -118);
  c.lineTo(62, 0);
  c.fill();
  c.strokeStyle = '#75707c';
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = '#2b282f';
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(0, -140);
  c.lineTo(0, -62);
  c.moveTo(-24, -114);
  c.lineTo(24, -114);
  c.stroke();
  c.restore();
}

function bellJar(c, H, top, g) {
  const [W, h, a] = [H * 0.27, Math.max(H * 0.5, top + H * 0.09), after(g, 0.7)];
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = '#3a2a24';
  c.fillRect(-W - 8, -7, W * 2 + 16, 11);
  c.fillStyle = '#54403a';
  c.fillRect(-W - 8, -7, W * 2 + 16, 3);
  const shape = () => {
    c.beginPath();
    c.moveTo(-W, -7);
    c.lineTo(-W, -h + W);
    c.bezierCurveTo(-W, -h - W * 0.1, W, -h - W * 0.1, W, -h + W);
    c.lineTo(W, -7);
  };
  const glass = c.createLinearGradient(-W, 0, W, 0);
  glass.addColorStop(0, 'rgba(190,205,235,.2)');
  glass.addColorStop(0.3, 'rgba(190,205,235,.03)');
  glass.addColorStop(1, 'rgba(190,205,235,.12)');
  c.fillStyle = glass;
  shape();
  c.fill();
  c.strokeStyle = 'rgba(214,224,245,.55)';
  c.lineWidth = 1.6;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.45)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-W * 0.76, -h * 0.28);
  c.lineTo(-W * 0.76, -h + W * 1.05);
  c.stroke();
  dot(c, 0, -h + W * 0.17, 6, 'rgba(214,224,245,.75)');
  c.restore();
}

function moths(c, p, g, H, t, r) {
  for (let i = 0; i < p.moths; i++) {
    const [ax, ay, s, o] = [H * (0.12 + r() * 0.16), H * (0.06 + r() * 0.1), 0.35 + r() * 0.5, r() * TAU];
    const x = Math.sin(t * s + o) * ax;
    const y = -H * (0.55 + r() * 0.3) * p.height + Math.sin(t * s * 1.9 + o) * ay;
    const flap = Math.abs(Math.sin(t * 9 + o)) * 0.8 + 0.2;
    c.save();
    c.globalAlpha *= after(g, 0.85) * 0.9;
    c.translate(x, y);
    c.fillStyle = '#d9cfb8';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(side * 8 * flap, -6);
      c.lineTo(side * 6 * flap, 3);
      c.fill();
    }
    c.restore();
  }
}

function fireflies(c, p, g, H, t, r) {
  for (let i = 0; i < 5; i++) {
    const [ax, ay, s, o] = [H * (0.1 + r() * 0.22), H * (0.1 + r() * 0.3), 0.15 + r() * 0.3, r() * TAU];
    const blink = Math.max(0, Math.sin(t * (0.9 + s) + o * 3));
    const [x, y] = [Math.cos(t * s + o) * ax, -H * 0.35 + Math.sin(t * s * 1.4 + o) * ay];
    halo(c, x, y, 13, '#ffd76a', blink * 0.7 * after(g, 0.8));
    c.save();
    c.globalAlpha *= blink * after(g, 0.8);
    dot(c, x, y, 1.4, '#fff3c4');
    c.restore();
  }
}

/** Roots reach down to the year the repository was created. */
export function drawRoots(c, p, depth, g) {
  const r = rng(p.seed ^ 0x5eed);
  const reach = after(g, 0, 0.8);
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = mix('#a8977c', '#5b4d42', 1 - p.vitality);
  const grow = (x, y, a, len, width, order) => {
    const n = 12;
    const kids = [];
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.55;
      a *= order ? 0.985 : 0.86;
      const [nx, ny] = [x + (Math.sin(a) * len) / n, y + (Math.cos(a) * len) / n];
      if (i / n < reach) {
        c.globalAlpha = lerp(0.75, 0.16, i / n) * (order ? 0.7 : 1);
        c.lineWidth = lerp(width, width * 0.2, i / n);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(nx, ny);
        c.stroke();
      }
      const fork = r();
      if (order < 2 && i > 1 && fork < (order ? 0.18 : 0.55)) kids.push([nx, ny, a + (fork % 0.1 > 0.05 ? 1 : -1) * (0.7 + fork), len * (order ? 0.3 : 0.34) * (1 - i / n + 0.3), width * 0.5]);
      [x, y] = [nx, ny];
    }
    for (const kid of kids) grow(...kid, order + 1);
  };
  grow(0, 0, 0, depth, 5, 0);
  c.restore();
}

export function drawPlant(c, p, { growth, time, H, wind }) {
  const k = tones(p);
  const tall = H * p.height;
  c.save();
  if (p.status === 'dead') headstone(c, H, growth, -H * 0.15);
  weeds(c, p, growth, H, wind, rng(p.seed ^ 0xeed5));
  draw[p.species](c, p, growth, tall, wind, rng(p.seed), k);
  fallenLeaves(c, p, growth, H, rng(p.seed ^ 0xfa11), k);
  if (p.status === 'preserved') bellJar(c, H, tall * 0.98, growth);
  else {
    moths(c, p, growth, H, time, rng(p.seed ^ 0x307));
    if (p.vitality === 1) fireflies(c, p, growth, tall, time, rng(p.seed ^ 0xf1f1));
  }
  c.restore();
}

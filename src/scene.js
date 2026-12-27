// The night around the plants: sky, moon, fence, soil, and whatever is buried in it.
import { rng } from './garden.js';
import { halo, apple } from './plants.js';

const TAU = Math.PI * 2;
const YEAR = 365.25 * 86_400_000;

function tile(w, h, paint) {
  const s = document.createElement('canvas');
  s.width = w;
  s.height = h;
  paint(s.getContext('2d'));
  return s;
}

function bareTree(c, x, y, a, len, width, depth, r) {
  if (depth === 0 || len < 3) return;
  const [nx, ny] = [x + Math.sin(a) * len, y - Math.cos(a) * len];
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + Math.sin(a + 0.25) * len * 0.5, y - Math.cos(a + 0.25) * len * 0.5, nx, ny);
  c.stroke();
  const n = 2 + (r() > 0.6 ? 1 : 0);
  for (let i = 0; i < n; i++) bareTree(c, nx, ny, a + (r() - 0.5) * 1.5, len * (0.62 + r() * 0.22), width * 0.62, depth - 1, r);
}

const HILL_W = 1800;
const RAIL = 24;
const FENCE_H = 120;

export function createScene() {
  const r = rng(0x9a4de);
  const stars = Array.from({ length: 130 }, () => [r(), r() * 0.86, 0.4 + r() * 1.1, r() * TAU]);

  const hills = tile(HILL_W, 420, (c) => {
    const ridge = (base, amp, color, k) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 420);
      for (let x = 0; x <= HILL_W; x += 12) {
        const u = (x / HILL_W) * TAU;
        c.lineTo(x, base - Math.sin(u * k) * amp - Math.sin(u * (k + 3) + 1) * amp * 0.45);
      }
      c.lineTo(HILL_W, 420);
      c.fill();
    };
    ridge(300, 34, '#1a1520', 2);
    // A chapel on the far ridge.
    c.fillStyle = '#17121c';
    c.fillRect(1180, 214, 54, 90);
    c.beginPath();
    c.moveTo(1172, 216);
    c.lineTo(1207, 178);
    c.lineTo(1242, 216);
    c.fill();
    c.fillRect(1146, 176, 32, 130);
    c.beginPath();
    c.moveTo(1140, 178);
    c.lineTo(1162, 96);
    c.lineTo(1184, 178);
    c.fill();
    c.fillStyle = '#c2572f';
    c.globalAlpha = 0.75;
    c.beginPath();
    c.moveTo(1157, 214);
    c.lineTo(1157, 200);
    c.quadraticCurveTo(1162, 190, 1167, 200);
    c.lineTo(1167, 214);
    c.fill();
    c.globalAlpha = 1;
    ridge(352, 22, '#120e16', 3);
    c.strokeStyle = '#0e0b11';
    c.lineCap = 'round';
    for (const x of [130, 460, 700, 1010, 1420, 1660]) bareTree(c, x, 392, (r() - 0.5) * 0.2, 42 + r() * 26, 9, 7, r);
  });

  const fence = tile(RAIL * 10, FENCE_H, (c) => {
    c.fillStyle = '#08070a';
    c.fillRect(0, 34, RAIL * 10, 4);
    c.fillRect(0, 98, RAIL * 10, 4);
    for (let i = 0; i < 10; i++) {
      const x = i * RAIL + RAIL / 2;
      const post = i === 0;
      c.fillRect(x - (post ? 4 : 1.5), post ? 12 : 20, post ? 8 : 3, FENCE_H);
      c.beginPath();
      c.moveTo(x - (post ? 8 : 5), post ? 14 : 22);
      c.lineTo(x, post ? 0 : 6);
      c.lineTo(x + (post ? 8 : 5), post ? 14 : 22);
      c.fill();
      if (!post) {
        c.strokeStyle = '#08070a';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x + RAIL / 2, 46, 7, 0, TAU);
        c.stroke();
      }
    }
  });

  function repeat(c, img, x, y, W, w = img.width) {
    let sx = -(((x % w) + w) % w);
    for (; sx < W; sx += w) c.drawImage(img, sx, y);
  }

  function moon(c, x, y, R, phase) {
    halo(c, x, y, R * 4.2, '#c9c2b4', 0.34);
    c.fillStyle = '#211e28';
    c.beginPath();
    c.arc(x, y, R, 0, TAU);
    c.fill();
    const waxing = phase < 0.5;
    const k = Math.cos(phase * TAU); // 1 = new, -1 = full
    c.save();
    c.translate(x, y);
    if (!waxing) c.scale(-1, 1);
    c.beginPath();
    c.arc(0, 0, R, -Math.PI / 2, Math.PI / 2);
    c.ellipse(0, 0, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    c.clip();
    c.fillStyle = '#e4dcc8';
    c.fillRect(-R, -R, R * 2, R * 2);
    c.fillStyle = '#c8bda5';
    for (const [cx, cy, cr] of [[-0.3, -0.35, 0.22], [0.25, -0.1, 0.3], [-0.15, 0.4, 0.17], [0.5, 0.42, 0.13], [0.1, -0.62, 0.1], [-0.6, 0.1, 0.12]]) {
      c.beginPath();
      c.arc(cx * R, cy * R, cr * R, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function raven(c, x, y, t, flip) {
    const peck = Math.max(0, Math.sin(t * 0.7 + x) - 0.86) * 5;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -1 : 1, 1);
    c.fillStyle = '#050406';
    c.beginPath();
    c.ellipse(0, -11, 13, 7.5, -0.42, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-8, -9);
    c.lineTo(-26, 2);
    c.lineTo(-20, 5);
    c.lineTo(-2, -5);
    c.fill();
    c.save();
    c.translate(10, -18);
    c.rotate(peck);
    c.beginPath();
    c.arc(0, -1, 5.6, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(3, -4);
    c.lineTo(14, -0.5);
    c.lineTo(3, 2);
    c.fill();
    c.fillStyle = '#c8232c';
    c.beginPath();
    c.arc(2, -2.4, 1, 0, TAU);
    c.fill();
    c.restore();
    c.strokeStyle = '#050406';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-1, -5);
    c.lineTo(0, 1);
    c.moveTo(3, -5);
    c.lineTo(4, 1);
    c.stroke();
    c.restore();
  }

  /** He comes out when the garden has been left alone for forty seconds. */
  function groundskeeper(c, x, y, S, alpha, t) {
    if (alpha <= 0) return;
    const sway = Math.sin(t * 0.8) * 2;
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.scale(S, S);
    c.fillStyle = '#060508';
    c.beginPath();
    c.moveTo(-34, 0);
    c.bezierCurveTo(-30, -90, -26, -150, -17 + sway, -196);
    c.lineTo(17 + sway, -196);
    c.bezierCurveTo(28, -150, 27, -90, 38, 0);
    c.fill();
    c.beginPath();
    c.ellipse(sway, -212, 13, 18, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(sway, -224, 40, 6, -0.05, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-15 + sway, -224);
    c.quadraticCurveTo(-8 + sway, -258, 5 + sway, -262);
    c.quadraticCurveTo(15 + sway, -248, 16 + sway, -224);
    c.fill();
    c.strokeStyle = '#060508';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(16 + sway, -182);
    c.quadraticCurveTo(46, -150, 55, -124);
    c.stroke();
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(50, 0);
    c.lineTo(62, -262);
    c.stroke();
    c.beginPath();
    c.moveTo(63, -262);
    c.quadraticCurveTo(8, -292, -44, -248);
    c.quadraticCurveTo(12, -274, 62, -250);
    c.fill();
    const blink = Math.sin(t * 0.9) > -0.96 ? 1 : 0;
    halo(c, -5 + sway, -213, 9, '#d7202b', 0.9 * blink);
    halo(c, 6 + sway, -213, 9, '#d7202b', 0.9 * blink);
    c.restore();
  }

  function sky(c, W, ground, { time, scroll, phase, keeper = 0 }) {
    const g = c.createLinearGradient(0, 0, 0, ground);
    g.addColorStop(0, '#08070b');
    g.addColorStop(0.55, '#15111b');
    g.addColorStop(1, '#3a1a22');
    c.fillStyle = g;
    c.fillRect(0, 0, W, ground);
    for (const [x, y, s, o] of stars) {
      c.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.6 + o));
      c.fillStyle = '#e8e0cf';
      c.fillRect(x * W, y * ground * 0.8, s, s);
    }
    c.globalAlpha = 1;
    // On narrow screens the title fills the top, so the moon hangs lower and to the side.
    const narrow = W < 860;
    moon(c, narrow ? W * 0.85 : W * 0.53 - scroll * 0.02, ground * (narrow ? 0.62 : 0.24), Math.min(58, Math.max(32, W * 0.045)), phase);
    c.fillStyle = '#0e0b13';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 520 + time * (5 + i) - scroll * 0.03) % (W + 700)) - 350;
      c.globalAlpha = 0.5;
      c.beginPath();
      c.ellipse(x, ground * (0.2 + i * 0.075), 210 + i * 34, 7 + i * 2.5, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    repeat(c, hills, scroll * 0.14, ground - 398, W);
    groundskeeper(c, W * 0.34, ground + 4, Math.min(1, ground / 620), keeper, time);
    repeat(c, fence, scroll * 0.45, ground - FENCE_H + 14, W);
    const perch = ground - FENCE_H + 14 + 5;
    for (const [px, flip] of [[RAIL * 14.5, false], [RAIL * 16.5, true], [RAIL * 47.5, false]]) {
      const x = px - ((scroll * 0.45) % (RAIL * 60));
      raven(c, x < -40 ? x + RAIL * 60 : x, perch, time, flip);
    }
  }

  function buried(c, kind, x, y, r2) {
    c.save();
    c.translate(x, y);
    c.rotate((r2() - 0.5) * 1.4);
    c.globalAlpha = 0.6;
    c.fillStyle = '#8d806a';
    c.strokeStyle = '#8d806a';
    if (kind === 0) { // bone
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-13, 0);
      c.lineTo(13, 0);
      c.stroke();
      for (const [bx, by] of [[-15, -3], [-15, 3], [15, -3], [15, 3]]) { c.beginPath(); c.arc(bx, by, 3.8, 0, TAU); c.fill(); }
    } else if (kind === 1) { // floppy disk
      c.fillStyle = '#3d3844';
      c.fillRect(-13, -13, 26, 26);
      c.fillStyle = '#8d806a';
      c.fillRect(-8, -1, 16, 12);
      c.fillRect(-6, -13, 12, 8);
      c.fillStyle = '#3d3844';
      c.fillRect(1, -12, 3, 6);
    } else if (kind === 2) { // key
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(-10, 0, 5.5, 0, TAU);
      c.moveTo(-4, 0);
      c.lineTo(15, 0);
      c.moveTo(11, 0);
      c.lineTo(11, 5);
      c.moveTo(15, 0);
      c.lineTo(15, 6);
      c.stroke();
    } else { // apple core
      apple(c, 0, 0, 8, '#6d2026');
      c.fillStyle = '#1b1311';
      for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 8, 0, 5, 0, TAU); c.fill(); }
    }
    c.restore();
  }

  function soil(c, W, ground, bottom, { scroll, oldest, now, contentW, inset = 0 }) {
    const g = c.createLinearGradient(0, ground, 0, bottom);
    g.addColorStop(0, '#2a1c18');
    g.addColorStop(0.35, '#1c1312');
    g.addColorStop(1, '#0c0809');
    c.fillStyle = g;
    c.fillRect(0, ground, W, bottom - ground);

    const r2 = rng(0x501);
    for (let i = 0; i < contentW / 26; i++) {
      const [wx, dy, rw, tone] = [r2() * contentW, r2(), 3 + r2() * 9, r2()];
      const x = wx - scroll;
      if (x < -20 || x > W + 20) continue;
      c.fillStyle = tone > 0.5 ? '#35251f' : '#120c0c';
      c.beginPath();
      c.ellipse(x, ground + 18 + dy * (bottom - ground - 24), rw, rw * 0.6, tone * 3, 0, TAU);
      c.fill();
    }
    const items = rng(0xb0e);
    for (let i = 0; i < contentW / 230; i++) {
      const [wx, dy] = [120 + i * 230 + items() * 130, 0.45 + items() * 0.5];
      const x = wx - scroll;
      const seed = Math.floor(items() * 1e9);
      if (x > -30 && x < W + 30) buried(c, i % 4, x, ground + dy * (bottom - ground), rng(seed));
    }

    // One line per year, down to the oldest repository.
    c.font = "italic 13px 'IM Fell English', Georgia, serif";
    c.textBaseline = 'bottom';
    const year = new Date(now).getFullYear();
    const span = Math.max(YEAR, now - oldest);
    const every = Math.max(1, Math.ceil(span / YEAR / 9));
    for (let i = 0; year - i >= new Date(oldest).getFullYear(); i += every) {
      const y = depthOf(new Date(year - i, 0, 1).getTime(), { now, oldest, ground, bottom });
      if (y > bottom - 8) break;
      c.strokeStyle = 'rgba(232,224,207,.12)';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= W; x += 24) c.lineTo(x, y + Math.sin((x + scroll) * 0.013 + i) * 3);
      c.stroke();
      c.fillStyle = 'rgba(232,224,207,.5)';
      c.fillText(String(year - i), 14 + inset, y - 2);
    }

    // The turf line.
    c.lineCap = 'round';
    c.lineWidth = 1.4;
    const first = Math.floor(scroll / 7);
    for (let i = first; i < first + W / 7 + 2; i++) {
      const n = Math.sin(i * 12.9898) * 43758.5453;
      const f = n - Math.floor(n);
      c.strokeStyle = f > 0.5 ? '#3d4a35' : '#2c3629';
      c.beginPath();
      c.moveTo(i * 7 - scroll, ground + 2);
      c.lineTo(i * 7 - scroll + (f - 0.5) * 8, ground - 3 - f * 9);
      c.stroke();
    }
  }

  return { sky, soil };
}

/** Where a date sits below ground. Newer is shallower. */
export function depthOf(date, { now, oldest, ground, bottom }) {
  const span = Math.max(YEAR, now - oldest);
  const age = Math.max(0, now - date) / span;
  return ground + 26 + age ** 0.8 * (bottom - ground - 48);
}

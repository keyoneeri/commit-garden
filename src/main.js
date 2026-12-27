import { fetchRepos, plantGarden, sampleRepos, ago, moonPhase } from './garden.js';
import { drawPlant, drawRoots } from './plants.js';
import { createScene, depthOf } from './scene.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');

// Motion follows the system setting until someone uses the switch in the notebook.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const saved = localStorage.getItem('garden-motion');
let still = saved ? saved === 'off' : calm.matches;
const scene = createScene();

const GROW_MS = 2800;
const IDLE_MS = 40_000;

const state = {
  plants: [], owner: null, sample: true, selected: -1, hover: -1,
  scroll: 0, target: null, born: 0, touched: performance.now(), keeper: 0, repos: [],
};

/* ---------- layout ---------- */

function layout() {
  const box = canvas.getBoundingClientRect();
  const [W, Hv] = [box.width, box.height];
  const wide = matchMedia('(min-width: 860px)').matches;
  const book = wide ? $('book').getBoundingClientRect().width + 28 : 0;
  const ground = Math.round(Hv * (wide ? 0.66 : 0.68));
  const H = Math.min(400, ground * (wide ? 0.62 : 0.48));
  const gap = Math.max(92, H * 0.42);
  const free = W - book;
  const span = gap * state.plants.length;
  const left = Math.max(gap * 0.7, (free - span) / 2 + gap / 2);
  const contentW = Math.max(W, left + span + book);
  return { W, Hv, ground, H, gap, left, contentW, free, bottom: Hv, wide };
}

const plantX = (i, l) => l.left + i * l.gap;
const clampScroll = (x, l) => Math.min(Math.max(0, l.contentW - l.W), Math.max(0, x));

function resize() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  state.scroll = clampScroll(state.scroll, layout());
  paint(performance.now());
}

/* ---------- drawing ---------- */

function render(c, l, { time, scroll, growthOf, keeper = 0, marks = true }) {
  const now = Date.now();
  const oldest = state.plants.length ? Math.min(...state.plants.map((p) => p.created.getTime())) : now;
  scene.sky(c, l.W, l.ground, { time, scroll, phase: moonPhase(), keeper });
  scene.soil(c, l.W, l.ground, l.bottom, { scroll, oldest, now, contentW: l.contentW });

  state.plants.forEach((p, i) => {
    const x = plantX(i, l) - scroll;
    if (x < -l.gap * 2.2 || x > l.W + l.gap * 2.2) return;
    const growth = growthOf(i);
    const chosen = marks && (i === state.selected || i === state.hover);
    const depth = Math.max(62, depthOf(p.created.getTime(), { now, oldest, ground: l.ground, bottom: l.bottom }) - l.ground);
    c.save();
    c.translate(x, l.ground);
    if (chosen) {
      const glow = c.createRadialGradient(0, -l.H * 0.3, 0, 0, -l.H * 0.3, l.H * 0.62);
      glow.addColorStop(0, 'rgba(215,32,43,.24)');
      glow.addColorStop(1, 'rgba(215,32,43,0)');
      c.fillStyle = glow;
      c.fillRect(-l.H, -l.H, l.H * 2, l.H);
    }
    drawRoots(c, p, depth, growth);
    const wind = (Math.sin(time * 0.9 + i * 0.8) * 0.6 + Math.sin(time * 0.37 + i * 1.7) * 0.6) * 0.055;
    drawPlant(c, p, { growth, time, H: l.H, wind });
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.font = "15px 'IM Fell English', Georgia, serif";
    const label = p.name.length > 17 ? `${p.name.slice(0, 16)}…` : p.name;
    const w = c.measureText(label).width + 14;
    c.fillStyle = chosen ? '#b3121d' : 'rgba(12,8,9,.78)';
    c.fillRect(-w / 2, 9, w, 21);
    c.fillStyle = '#e8e0cf';
    c.fillText(label, 0, 11);
    c.restore();
  });
}

function paint(ms) {
  const dpr = canvas.width / canvas.getBoundingClientRect().width || 1;
  const l = layout();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const growthOf = (i) => (still ? 1 : Math.min(1, Math.max(0, (ms - state.born - i * 90) / GROW_MS)));
  render(ctx, l, { time: still ? 0 : ms / 1000, scroll: state.scroll, growthOf, keeper: state.keeper });
}

let last = performance.now();
function frame(ms) {
  const l = layout();
  const dt = Math.max(0, ms - last);
  last = ms;
  if (state.target !== null) {
    const goal = clampScroll(state.target, l);
    state.scroll += (goal - state.scroll) * 0.12;
    if (Math.abs(goal - state.scroll) < 0.5) { state.scroll = goal; state.target = null; }
  }
  const idle = ms - state.touched > IDLE_MS;
  state.keeper = Math.min(1, Math.max(0, state.keeper + dt * (idle ? 1 / 3000 : -1 / 350)));
  paint(ms);
  if (!still) requestAnimationFrame(frame);
}

function setMotion(on) {
  still = !on;
  state.born = last = state.touched = performance.now();
  state.keeper = 0;
  if (on) requestAnimationFrame(frame);
  else paint(performance.now());
}

/* ---------- the notebook ---------- */

const STATUS = {
  thriving: 'thriving', settled: 'settled', fading: 'fading',
  withered: 'withered', dead: 'dead', preserved: 'under glass',
};

const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function verdict(p) {
  if (p.status === 'preserved') return 'Archived, and kept under glass exactly as it was.';
  if (p.status === 'dead') return `Cause of death: ${p.cause}.`;
  if (p.status === 'withered') return `Barely alive. Suspected cause: ${p.cause}.`;
  if (p.status === 'fading') return 'Losing its leaves. One commit would do it good.';
  if (p.status === 'settled') return 'In good health, growing slowly.';
  return 'In full health.';
}

function describe(p) {
  const facts = [
    ['Last watered', ago(p.pushed)],
    ['Roots reach', String(p.created.getFullYear())],
    ['Blooms', plural(p.stars, 'star')],
    ['Moths', plural(p.forks, 'fork')],
    ['Weeds', plural(p.issues, 'open issue')],
  ];
  const list = el('dl');
  for (const [k, v] of facts) list.append(el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })));
  const box = el('div', { className: 'entry-body' },
    el('p', { className: 'latin' }, el('em', { textContent: p.latin }), ` · ${p.common}${p.language ? `, from ${p.language}` : ''}`),
    el('p', { className: 'verdict', textContent: verdict(p) }));
  if (p.description) box.append(el('p', { className: 'about', textContent: p.description }));
  box.append(list);
  if (p.url) box.append(el('a', { href: p.url, target: '_blank', rel: 'noopener', textContent: 'Open on GitHub' }));
  return box;
}

function writeBook() {
  const { plants, owner, sample } = state;
  const count = (s) => plants.filter((p) => p.status === s).length;
  $('owner').textContent = sample ? 'A sample garden' : owner;
  const tally = ['thriving', 'withered', 'dead'].map((s) => [count(s), s]).filter(([n]) => n).map(([n, s]) => `${n} ${s}`);
  $('tally').textContent = plants.length
    ? `${plural(plants.length, 'plant')}${tally.length ? `: ${tally.join(', ')}` : ''}`
    : 'Bare soil. No public repositories to plant yet.';
  $('entries').replaceChildren(...plants.map((p, i) => {
    const open = i === state.selected;
    const button = el('button', { type: 'button', className: 'entry-name' },
      el('span', { className: 'name', textContent: p.name }),
      el('span', { className: `status ${p.status}`, textContent: STATUS[p.status] }));
    button.setAttribute('aria-expanded', String(open));
    button.addEventListener('click', () => select(open ? -1 : i));
    const item = el('li', { className: open ? 'open' : '' }, button);
    if (open) item.append(describe(p));
    return item;
  }));
  canvas.setAttribute('aria-label', `A night garden of ${plural(plants.length, 'plant')}. The notebook lists each one.`);
}

function select(i, { focus = true } = {}) {
  state.selected = i;
  writeBook();
  if (i >= 0) {
    const l = layout();
    state.target = plantX(i, l) - l.free / 2;
    const row = $('entries').children[i];
    if (focus) row.querySelector('button').focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    if (still) state.scroll = clampScroll(state.target, l);
  }
  if (still) paint(performance.now());
}

/* ---------- planting ---------- */

function plant(repos, { owner = null, sample = false } = {}) {
  Object.assign(state, {
    repos, owner, sample, selected: -1, hover: -1, scroll: 0, target: null,
    plants: plantGarden(repos, { forks: $('forks').checked }), born: performance.now(),
  });
  writeBook();
  if (still) paint(performance.now());
}

function say(message, bad = false) {
  $('message').textContent = message;
  $('message').classList.toggle('bad', bad);
}

async function summon(name) {
  const user = name.trim().replace(/^@/, '');
  if (!user) return say('Write a GitHub username first.', true);
  $('plant').disabled = true;
  say(`Looking for ${user}…`);
  try {
    const key = `garden:${user.toLowerCase()}`;
    const kept = JSON.parse(sessionStorage.getItem(key) || 'null');
    const repos = kept && Date.now() - kept.at < 600_000 ? kept.repos : await fetchRepos(user);
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), repos })); } catch { /* storage full or off */ }
    plant(repos, { owner: repos[0]?.owner?.login || user });
    const url = new URL(location.href);
    url.searchParams.set('user', user);
    history.replaceState(null, '', url);
    say('');
  } catch (error) {
    say(error.message, true);
  } finally {
    $('plant').disabled = false;
  }
}

/* ---------- saving a picture ---------- */

function savePicture() {
  const l = layout();
  const H = 380;
  const gap = 160;
  const W = Math.min(7600, Math.max(1200, gap * state.plants.length + 200));
  const big = { ...l, W, contentW: W, H, gap, ground: 640, bottom: 940, Hv: 940, left: (W - gap * (state.plants.length - 1)) / 2 };
  const out = document.createElement('canvas');
  const scale = W > 3800 ? 1 : 2;
  out.width = W * scale;
  out.height = 940 * scale;
  const c = out.getContext('2d');
  c.scale(scale, scale);
  render(c, big, { time: 3, scroll: 0, growthOf: () => 1, marks: false });
  c.fillStyle = '#e8e0cf';
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.font = "54px 'UnifrakturCook', serif";
  c.fillText(state.sample ? 'Commit Garden' : `The garden of ${state.owner}`, 40, 34);
  out.toBlob((blob) => {
    const a = el('a', { href: URL.createObjectURL(blob), download: `commit-garden-${state.owner || 'sample'}.png` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

/* ---------- input ---------- */

const touch = () => { state.touched = performance.now(); };
for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(type, touch, { passive: true });

function plantAt(event) {
  const l = layout();
  const x = event.clientX - canvas.getBoundingClientRect().left + state.scroll;
  const i = Math.round((x - l.left) / l.gap);
  return i >= 0 && i < state.plants.length ? i : -1;
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, from: state.scroll, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) drag.moved = true;
    if (drag.moved) { state.target = null; state.scroll = clampScroll(drag.from - dx, layout()); }
  } else state.hover = plantAt(e);
  canvas.style.cursor = drag?.moved ? 'grabbing' : state.hover >= 0 ? 'pointer' : 'grab';
  if (still) paint(performance.now());
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) select(plantAt(e), { focus: false });
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('pointerleave', () => { state.hover = -1; });
canvas.addEventListener('wheel', (e) => {
  const l = layout();
  if (l.contentW <= l.W) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : l.wide ? e.deltaY : 0;
  if (!delta) return;
  e.preventDefault();
  state.target = clampScroll((state.target ?? state.scroll) + delta, l);
  if (still) { state.scroll = state.target; paint(performance.now()); }
}, { passive: false });
canvas.addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step || !state.plants.length) return;
  e.preventDefault();
  select(Math.min(state.plants.length - 1, Math.max(0, state.selected + step)), { focus: false });
});

$('name-form').addEventListener('submit', (e) => { e.preventDefault(); summon($('name').value); });
$('forks').addEventListener('change', () => plant(state.repos, state));
$('motion').checked = !still;
$('motion').addEventListener('change', (e) => {
  localStorage.setItem('garden-motion', e.target.checked ? 'on' : 'off');
  setMotion(e.target.checked);
});
$('save').addEventListener('click', savePicture);
addEventListener('resize', resize);

const asked = new URLSearchParams(location.search).get('user');
plant(sampleRepos(), { sample: true });
resize();
if (asked) { $('name').value = asked; summon(asked); }
document.fonts?.ready.then(() => still && paint(performance.now()));
if (!still) requestAnimationFrame(frame);

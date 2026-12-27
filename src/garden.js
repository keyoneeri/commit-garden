// Turns GitHub repository data into plant traits.
// Everything here is pure and deterministic: same repo, same day, same plant.

const DAY = 86_400_000;

export const SPECIES = {
  sunflower:   { common: 'Sunflower',         genus: 'Helianthus' },
  delphinium:  { common: 'Delphinium',        genus: 'Delphinium' },
  vine:        { common: 'Morning glory',     genus: 'Ipomoea' },
  thistle:     { common: 'Thistle',           genus: 'Cirsium' },
  bamboo:      { common: 'Bamboo',            genus: 'Phyllostachys' },
  tulip:       { common: 'Tulip',             genus: 'Tulipa' },
  allium:      { common: 'Allium',            genus: 'Allium' },
  berry:       { common: 'Nightshade',        genus: 'Atropa' },
  apple:       { common: 'Apple tree',        genus: 'Malus' },
  rose:        { common: 'Rose',              genus: 'Rosa' },
  spiderlily:  { common: 'Red spider lily',   genus: 'Lycoris' },
  fern:        { common: 'Fern',              genus: 'Dryopteris' },
  mushroom:    { common: 'Ghost mushroom',    genus: 'Mycena' },
};

// language -> [species, bloom colour]
const LANGUAGES = {
  JavaScript: ['sunflower', '#f0cf4a'], CoffeeScript: ['sunflower', '#c79a5b'],
  TypeScript: ['delphinium', '#5b93e6'], 'C#': ['delphinium', '#a06fd6'], PHP: ['delphinium', '#8d95d8'],
  Python: ['vine', '#6fa4e8'], Lua: ['vine', '#8f8cf0'], R: ['vine', '#79b4ee'],
  Rust: ['thistle', '#e0793f'], Zig: ['thistle', '#f0a442'], Nim: ['thistle', '#f2d14e'],
  Go: ['bamboo', '#63cfe0'], V: ['bamboo', '#6fa7d8'],
  HTML: ['tulip', '#ec6a45'], Vue: ['tulip', '#58c492'], Svelte: ['tulip', '#ff6a3d'], Astro: ['tulip', '#ff7d52'], MDX: ['tulip', '#f2b84f'],
  CSS: ['allium', '#a07ae0'], SCSS: ['allium', '#d97aa8'], Less: ['allium', '#6f83c4'], Stylus: ['allium', '#ff8a70'],
  Java: ['berry', '#c98a3a'], Kotlin: ['berry', '#b78cff'], Scala: ['berry', '#e0515f'], Groovy: ['berry', '#6fb0cf'], Clojure: ['berry', '#e06a5f'],
  C: ['apple', '#d7202b'], 'C++': ['apple', '#e8486a'], Assembly: ['apple', '#c9a25a'], 'Objective-C': ['apple', '#6fa8ff'], Fortran: ['apple', '#a77bd0'],
  Swift: ['rose', '#f2643f'], Dart: ['rose', '#4fc4c0'], Elixir: ['rose', '#a878c4'], Erlang: ['rose', '#d2457f'],
  Ruby: ['spiderlily', '#e02535'], Crystal: ['spiderlily', '#e8e0cf'],
  Shell: ['fern', '#93d867'], PowerShell: ['fern', '#6f9fd8'], Haskell: ['fern', '#a493c9'], Perl: ['fern', '#5fbfd0'],
  Makefile: ['fern', '#7fae5a'], Dockerfile: ['fern', '#6f93a6'], 'Vim Script': ['fern', '#5fbf6a'], Nix: ['fern', '#8f8ff0'],
};

const CAUSES = [
  'the weekend ended',
  'found a library that already did it',
  'a rewrite that was going to be quick',
  'one dependency upgrade too many',
  'could not agree with itself on a name',
  'a new and shinier repository',
  'worked on the first try, never opened again',
  'the tutorial ran out',
  'merge conflict with real life',
  'scope, and then more scope',
  'it did what it needed to',
  'forgot what the last commit meant',
];

export function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

/** 1 = pushed this month, 0 = untouched for three years or more. */
export function vitality(pushedAt, now = Date.now()) {
  const days = (now - new Date(pushedAt).getTime()) / DAY;
  if (!Number.isFinite(days)) return 0;
  if (days <= 30) return 1;
  return clamp(1 - Math.log(days / 30) / Math.log(1095 / 30));
}

export function condition(v, archived = false) {
  if (archived) return 'preserved';
  if (v > 0.8) return 'thriving';
  if (v > 0.45) return 'settled';
  if (v > 0.2) return 'fading';
  if (v > 0) return 'withered';
  return 'dead';
}

/** "js-snippets" -> "snippetsii": botanical-sounding, stable per repository. */
export function epithet(name) {
  const words = String(name).toLowerCase().normalize('NFKD').split(/[^a-z]+/).filter(Boolean);
  const word = words.sort((a, b) => b.length - a.length)[0] || 'ignota';
  const stem = word.length > 4 ? word.replace(/[aeiouy]+$/, '') : word;
  const endings = ['ensis', 'oides', 'iflora', 'ata', 'ii', 'icola', 'escens', 'osa'];
  return stem + endings[hash(name) % endings.length];
}

export function toPlant(repo, now = Date.now()) {
  const seed = hash(repo.full_name || repo.name);
  const [species, color] = LANGUAGES[repo.language] || ['mushroom', '#cfd6e6'];
  const alive = vitality(repo.pushed_at, now);
  const stars = repo.stargazers_count || 0;
  const status = condition(alive, repo.archived);
  // A preserved plant keeps its colour: that is what the glass is for.
  const v = repo.archived ? Math.max(alive, 0.7) : alive;
  return {
    name: repo.name,
    url: repo.html_url,
    description: repo.description || '',
    language: repo.language || null,
    species, color, seed, status,
    vitality: v,
    latin: `${SPECIES[species].genus} ${epithet(repo.name)}`,
    common: SPECIES[species].common,
    height: 0.42 + 0.58 * clamp(Math.log10((repo.size || 0) + 1) / 5),
    blooms: v < 0.12 ? 0 : Math.min(14, 1 + Math.floor(Math.log2(stars + 1) * 1.5)),
    weeds: Math.min(9, Math.ceil(Math.log2((repo.open_issues_count || 0) + 1) * 1.5)),
    moths: Math.min(6, Math.ceil(Math.log2((repo.forks_count || 0) + 1))),
    stars,
    forks: repo.forks_count || 0,
    issues: repo.open_issues_count || 0,
    size: repo.size || 0,
    created: new Date(repo.created_at),
    pushed: new Date(repo.pushed_at),
    cause: CAUSES[seed % CAUSES.length],
  };
}

/** Oldest first, so roots get shallower as you walk the garden left to right. */
export function plantGarden(repos, { forks = false, now = Date.now(), limit = 60 } = {}) {
  return repos
    .filter((r) => (forks || !r.fork) && r.pushed_at && r.created_at)
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, limit)
    .map((r) => toPlant(r, now))
    .sort((a, b) => a.created - b.created);
}

export function ago(date, now = Date.now()) {
  const days = Math.floor((now - new Date(date).getTime()) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 60) return `${days} days ago`;
  if (days < 730) return `${Math.round(days / 30.44)} months ago`;
  return `${Math.floor(days / 365.25)} years ago`;
}

/** 0 = new moon, 0.5 = full, approaching 1 = new again. */
export function moonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const p = ((date.getTime() - knownNewMoon) / DAY / synodic) % 1;
  return p < 0 ? p + 1 : p;
}

export const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export async function fetchRepos(username, fetcher = fetch) {
  if (!USERNAME.test(username)) throw new Error('That is not a possible GitHub username.');
  let res;
  try {
    res = await fetcher(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed`, {
      headers: { accept: 'application/vnd.github+json' },
    });
  } catch {
    throw new Error('Could not reach GitHub. Check your connection and try again.');
  }
  if (res.status === 404) throw new Error(`GitHub has no user called “${username}”.`);
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    const minutes = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60_000)) : 60;
    throw new Error(`GitHub allows 60 lookups an hour and they are used up. Try again in ${minutes} min.`);
  }
  if (!res.ok) throw new Error(`GitHub answered with an error (${res.status}). Try again in a moment.`);
  return res.json();
}

/** Invented repositories, so the garden has something to show before a name is written. */
export function sampleRepos(now = Date.now()) {
  const make = (name, language, ageDays, idleDays, size, stars, forks, issues, extra = {}) => ({
    name, full_name: `sample/${name}`, language, size,
    created_at: new Date(now - ageDays * DAY).toISOString(),
    pushed_at: new Date(now - idleDays * DAY).toISOString(),
    stargazers_count: stars, forks_count: forks, open_issues_count: issues, ...extra,
  });
  return [
    make('first-website', 'HTML', 3100, 2900, 120, 0, 0, 0),
    make('ray-tracer', 'C++', 2700, 260, 48000, 210, 18, 6),
    make('dotfiles', 'Shell', 2500, 9, 340, 12, 2, 0),
    make('ruby-oracle', 'Ruby', 2150, 75, 900, 34, 4, 1),
    make('orbit-sim', 'Python', 1800, 21, 5200, 96, 11, 3),
    make('old-blog-theme', 'CSS', 1650, 900, 700, 5, 1, 2),
    make('tiny-parser', 'Rust', 1300, 4, 2600, 420, 26, 9),
    make('notes', null, 1100, 2, 60, 0, 0, 0),
    make('type-ghost', 'TypeScript', 900, 14, 8800, 58, 6, 4),
    make('todo-app-final-v2', 'JavaScript', 700, 640, 1400, 1, 0, 14),
    make('packet-duck', 'Go', 520, 40, 3300, 17, 2, 0),
    make('recipe-box', 'Java', 430, 120, 9600, 3, 0, 1),
    make('museum-piece', 'Swift', 1500, 1200, 4100, 77, 8, 0, { archived: true }),
    make('daily-sketch', 'JavaScript', 160, 1, 21000, 140, 9, 2),
  ];
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { vitality, condition, epithet, toPlant, plantGarden, moonPhase, fetchRepos, sampleRepos, ago, SPECIES } from '../src/garden.js';

const NOW = Date.UTC(2026, 11, 27);
const daysAgo = (n) => new Date(NOW - n * 86_400_000).toISOString();
const repo = (over = {}) => ({
  name: 'thing', full_name: 'me/thing', language: 'Python', size: 100,
  created_at: daysAgo(400), pushed_at: daysAgo(5), stargazers_count: 0, forks_count: 0, open_issues_count: 0, ...over,
});

test('a plant is safe for 30 days, then declines, and is dead after three years', () => {
  assert.equal(vitality(daysAgo(0), NOW), 1);
  assert.equal(vitality(daysAgo(30), NOW), 1);
  const series = [31, 90, 200, 400, 800, 1094].map((d) => vitality(daysAgo(d), NOW));
  for (let i = 1; i < series.length; i++) assert.ok(series[i] < series[i - 1]);
  assert.equal(vitality(daysAgo(1096), NOW), 0);
  assert.equal(condition(0), 'dead');
  assert.equal(vitality('not a date', NOW), 0);
});

test('archived repositories are preserved instead of dying', () => {
  const p = toPlant(repo({ archived: true, pushed_at: daysAgo(3000) }), NOW);
  assert.equal(p.status, 'preserved');
  assert.ok(p.vitality >= 0.7);
});

test('the same repository always grows the same plant', () => {
  assert.deepEqual(toPlant(repo(), NOW), toPlant(repo(), NOW));
  assert.notEqual(toPlant(repo(), NOW).seed, toPlant(repo({ full_name: 'you/thing' }), NOW).seed);
});

test('language picks the species, and unknown languages become mushrooms', () => {
  assert.equal(toPlant(repo({ language: 'Rust' }), NOW).species, 'thistle');
  assert.equal(toPlant(repo({ language: null }), NOW).species, 'mushroom');
  assert.equal(toPlant(repo({ language: 'Brainfuck' }), NOW).species, 'mushroom');
  for (const r of sampleRepos(NOW)) assert.ok(SPECIES[toPlant(r, NOW).species]);
});

test('popular repositories do not grow without limit', () => {
  const p = toPlant(repo({ stargazers_count: 2e6, forks_count: 2e6, open_issues_count: 2e6, size: 1e9 }), NOW);
  assert.ok(p.blooms <= 14 && p.moths <= 6 && p.weeds <= 9 && p.height <= 1);
});

test('forks are left out unless asked for, and the oldest comes first', () => {
  const repos = [repo({ name: 'new', created_at: daysAgo(10) }), repo({ name: 'old', created_at: daysAgo(900) }), repo({ name: 'fork', fork: true }), repo({ name: 'empty', pushed_at: null })];
  assert.deepEqual(plantGarden(repos, { now: NOW }).map((p) => p.name), ['old', 'new']);
  assert.equal(plantGarden(repos, { now: NOW, forks: true }).length, 3);
  assert.deepEqual(plantGarden([], { now: NOW }), []);
});

test('Latin names survive awkward repository names', () => {
  for (const name of ['js-snippets', '123', '日本語', 'a', 'C++', '---', 'UPPER_CASE']) assert.match(epithet(name), /^[a-z]+$/);
});

test('moon phase matches known dates', () => {
  assert.ok(Math.abs(moonPhase(new Date(Date.UTC(2024, 3, 23, 23, 49))) - 0.5) < 0.03, 'full moon');
  const fresh = moonPhase(new Date(Date.UTC(2024, 3, 8, 18, 21)));
  assert.ok(Math.min(fresh, 1 - fresh) < 0.03, 'new moon');
});

test('ago reads naturally', () => {
  assert.equal(ago(daysAgo(0), NOW), 'today');
  assert.equal(ago(daysAgo(1), NOW), 'yesterday');
  assert.equal(ago(daysAgo(45), NOW), '45 days ago');
  assert.equal(ago(daysAgo(1200), NOW), '3 years ago');
});

test('lookups explain what went wrong', async () => {
  const answer = (status, headers = {}) => async () => ({ status, ok: status < 400, headers: new Map(Object.entries(headers)), json: async () => [] });
  await assert.rejects(fetchRepos('no spaces allowed', answer(200)), /not a possible/);
  await assert.rejects(fetchRepos('ghost-user', answer(404)), /no user called/);
  await assert.rejects(fetchRepos('someone', answer(403)), /60 lookups an hour/);
  await assert.rejects(fetchRepos('someone', async () => { throw new TypeError('offline'); }), /Could not reach GitHub/);
  assert.deepEqual(await fetchRepos('someone', answer(200)), []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  collectPotato, DIFFICULTY_RULES, GAME_DURATION_MS, MAX_SCORE, maxPossibleScore, remainingSeconds,
  type Difficulty,
} from './game';

test('score limits cover every score a fair round can reach', () => {
  for (const d of Object.keys(DIFFICULTY_RULES) as Difficulty[]) {
    assert.ok(maxPossibleScore(DIFFICULTY_RULES[d]) <= MAX_SCORE[d], d);
  }
});

test('firestore.rules uses the same score limits as the game', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const [d, max] of Object.entries(MAX_SCORE)) {
    assert.match(rules, new RegExp(`'${d}':\\s*${max}\\b`), d);
  }
});

test('timer follows elapsed time even when updates are delayed', () => {
  const start = 1200;
  const deadline = start + GAME_DURATION_MS;
  assert.equal(remainingSeconds(deadline, start), 30);
  assert.equal(remainingSeconds(deadline, start + 7200), 23);
  assert.equal(remainingSeconds(deadline, deadline - 1), 1);
  assert.equal(remainingSeconds(deadline, deadline), 0);
  assert.equal(remainingSeconds(deadline, deadline + 10000), 0);
});

test('rapid clicks on a target count only once during its exit animation', () => {
  const targets = new Map([[1, 2000]]);
  assert.equal(collectPotato(targets, 1, 30000, 1000), true);
  assert.equal(collectPotato(targets, 1, 30000, 1001), false);
});

test('expired targets cannot score before the cleanup interval runs', () => {
  const targets = new Map([[1, 2000]]);
  assert.equal(collectPotato(targets, 1, 30000, 2000), false);
  assert.equal(targets.has(1), false);
});

test('no hit counts after the deadline, even before the result screen renders', () => {
  const targets = new Map([[1, 31000], [2, 31000]]);
  assert.equal(collectPotato(targets, 1, 30000, 30000), false);
  assert.equal(collectPotato(targets, 2, 30000, 30001), false);
});

test('unknown targets never score and other targets remain collectible', () => {
  const targets = new Map([[2, 2000]]);
  assert.equal(collectPotato(targets, 1, 30000, 1000), false);
  assert.equal(collectPotato(targets, 2, 30000, 1000), true);
});

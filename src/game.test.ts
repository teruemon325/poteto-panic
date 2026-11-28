import assert from 'node:assert/strict';
import test from 'node:test';
import { collectPotato, GAME_DURATION_MS, remainingSeconds } from './game';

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

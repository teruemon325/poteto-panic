import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPoints, collectPotato, COMBO_WINDOW_MS, EXIT_ANIMATION_MS, EXPIRY_GRACE_MS, GAME_DURATION_MS,
  GOLDEN_CHANCE, NO_COMBO, pickKind,
  remainingSeconds, ROTTEN_CHANCE, scoreHit, type ComboState,
} from './game';

test('kinds are picked by chance: golden, then rotten, otherwise normal', () => {
  assert.equal(pickKind(0), 'golden');
  assert.equal(pickKind(GOLDEN_CHANCE - 0.001), 'golden');
  assert.equal(pickKind(GOLDEN_CHANCE), 'rotten');
  assert.equal(pickKind(GOLDEN_CHANCE + ROTTEN_CHANCE - 0.001), 'rotten');
  assert.equal(pickKind(GOLDEN_CHANCE + ROTTEN_CHANCE), 'normal');
  assert.equal(pickKind(0.999), 'normal');
});

test('quick good hits build a combo that adds bonus points', () => {
  let combo: ComboState = NO_COMBO;
  const points: number[] = [];
  for (let i = 0; i < 11; i++) {
    const hit = scoreHit('normal', combo, 1000 + i * 500);
    points.push(hit.points);
    combo = hit.combo;
  }
  assert.deepEqual(points, [1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3]);
  assert.equal(combo.count, 11);
});

test('golden potatoes are worth 3 plus any combo bonus', () => {
  assert.equal(scoreHit('golden', NO_COMBO, 0).points, 3);
  const combo = { count: 4, lastHitAt: 0 };
  assert.equal(scoreHit('golden', combo, 100).points, 4);
});

test('a slow hit restarts the combo', () => {
  const combo = { count: 7, lastHitAt: 0 };
  assert.equal(scoreHit('normal', combo, COMBO_WINDOW_MS).combo.count, 8);
  assert.equal(scoreHit('normal', combo, COMBO_WINDOW_MS + 1).combo.count, 1);
});

test('rotten potatoes cost 2 points and break the combo', () => {
  const hit = scoreHit('rotten', { count: 9, lastHitAt: 0 }, 100);
  assert.equal(hit.points, -2);
  assert.equal(hit.combo.count, 0);
});

test('the score never goes below zero', () => {
  assert.equal(applyPoints(1, -2), 0);
  assert.equal(applyPoints(5, -2), 3);
  assert.equal(applyPoints(5, 3), 8);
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

test('a tap still counts while the potato is fading out', () => {
  const targets = new Map([[1, 2000], [2, 2000]]);
  assert.equal(collectPotato(targets, 1, 30000, 2000 + EXPIRY_GRACE_MS - 1), true);
  assert.equal(collectPotato(targets, 2, 30000, 2000 + EXPIRY_GRACE_MS), false);
  assert.equal(targets.size, 0);
});

test('the fade-out finishes inside the grace period', () => {
  assert.ok(EXIT_ANIMATION_MS <= EXPIRY_GRACE_MS);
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

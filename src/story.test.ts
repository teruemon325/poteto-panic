import assert from 'node:assert/strict';
import test from 'node:test';
import { GAME_DURATION_MS } from './game';
import {
  isChapterUnlocked, isStoryComplete, parseStoryStars, parseZukan, titleFor, TITLES, totalStars,
} from './progress';
import {
  CHAPTERS, goalProgress, goalText, isGoalCleared, isGoalFailed, MAX_STARS, starsFor,
} from './story';
import { VARIETY_ORDER } from './varieties';

const stats = (score: number, golden = 0, rottenTouches = 0) => ({ score, golden, rottenTouches });

test('six chapters with dialogue, increasing goals and sensible star thresholds', () => {
  assert.equal(CHAPTERS.length, 6);
  assert.equal(MAX_STARS, 18);
  CHAPTERS.forEach((c, i) => {
    assert.equal(c.id, i + 1);
    assert.ok(c.intro.length > 0 && c.outro.length > 0, c.title);
    assert.ok(c.stars[0] < c.stars[1], c.title);
    if (c.goal.type !== 'golden') assert.ok(c.goal.target <= c.stars[0], c.title);
    for (const f of c.round.featured ?? []) {
      assert.ok(f.atSecondsLeft > 0 && f.atSecondsLeft * 1000 < GAME_DURATION_MS, c.title);
    }
  });
});

test('every variety is introduced somewhere in the story', () => {
  const introduced = CHAPTERS.flatMap((c) => c.newVarieties);
  assert.deepEqual([...introduced].sort(), [...VARIETY_ORDER].sort());
  // Each chapter's new rare variety is guaranteed to appear (or is common in that chapter).
  for (const c of CHAPTERS) {
    for (const v of c.newVarieties) {
      if (v === 'danshaku' || v === 'rotten') continue;
      assert.ok(c.round.featured?.some((f) => f.variety === v), `${c.title}: ${v}`);
    }
  }
});

test('goals: score, golden count, and score without touching rotten potatoes', () => {
  const [, ch2, ch3] = CHAPTERS;
  assert.equal(isGoalCleared(CHAPTERS[0].goal, stats(15)), true);
  assert.equal(isGoalCleared(CHAPTERS[0].goal, stats(14)), false);
  assert.equal(isGoalCleared(ch2.goal, stats(50, 2)), false);
  assert.equal(isGoalCleared(ch2.goal, stats(5, 3)), true);
  assert.equal(isGoalCleared(ch3.goal, stats(30, 0, 0)), true);
  assert.equal(isGoalCleared(ch3.goal, stats(30, 0, 1)), false);
  assert.equal(isGoalFailed(ch3.goal, stats(5, 0, 1)), true);
  assert.equal(isGoalFailed(CHAPTERS[0].goal, stats(0, 0, 5)), false);
  assert.match(goalText(ch3.goal), /くさったいも/);
  assert.equal(goalProgress(ch2.goal, stats(9, 5)), '金のじゃがいも 3 / 3');
});

test('stars: 1 for clearing, 2 and 3 for higher scores, 0 when the goal is missed', () => {
  const ch1 = CHAPTERS[0];
  assert.equal(starsFor(ch1, stats(14)), 0);
  assert.equal(starsFor(ch1, stats(15)), 1);
  assert.equal(starsFor(ch1, stats(ch1.stars[0])), 2);
  assert.equal(starsFor(ch1, stats(ch1.stars[1])), 3);
  // A high score doesn't help if the no-rotten rule was broken.
  assert.equal(starsFor(CHAPTERS[2], stats(99, 0, 1)), 0);
});

test('chapters unlock one after another', () => {
  assert.equal(isChapterUnlocked({}, 1), true);
  assert.equal(isChapterUnlocked({}, 2), false);
  assert.equal(isChapterUnlocked({ 1: 1 }, 2), true);
  assert.equal(isChapterUnlocked({ 1: 3 }, 3), false);
  assert.equal(isStoryComplete({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }), false);
  assert.equal(isStoryComplete({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 2 }), true);
  assert.equal(totalStars({ 1: 3, 2: 1 }), 4);
});

test('saved progress is validated', () => {
  assert.deepEqual(parseStoryStars('{"1":3,"2":5,"3":"x","9":2,"4":0}'), { 1: 3 });
  assert.deepEqual(parseStoryStars('broken'), {});
  assert.deepEqual(parseZukan('["inca","danshaku","nope","inca"]'), ['danshaku', 'inca']);
  assert.deepEqual(parseZukan('{"a":1}'), []);
  assert.deepEqual(parseZukan(null), []);
});

test('titles rise with the score and say how far the next one is', () => {
  assert.equal(titleFor(0).name, 'たねいも');
  assert.deepEqual(titleFor(0).next, { name: 'じゃがいも見習い', pointsNeeded: 10 });
  assert.equal(titleFor(39).name, '畑のお手伝い');
  assert.equal(titleFor(40).name, '収穫名人');
  const top = titleFor(500);
  assert.equal(top.name, TITLES[TITLES.length - 1].name);
  assert.equal(top.next, null);
});

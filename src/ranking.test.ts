import assert from 'node:assert/strict';
import test from 'node:test';
import type { Difficulty } from './game';
import {
  insertScore, localDateString, parseBest, parseRanking, rankingFor, RANKING_SIZE, type ScoreEntry,
} from './ranking';

const entry = (id: string, score: number, difficulty: Difficulty = 'normal'): ScoreEntry =>
  ({ id, playerName: id, score, difficulty, date: '2026-11-28' });

test('scores are ranked highest first and ties keep the earlier record ahead', () => {
  let ranking: ScoreEntry[] = [];
  for (const e of [entry('a', 10), entry('b', 30), entry('c', 10), entry('d', 20)]) {
    ranking = insertScore(ranking, e);
  }
  assert.deepEqual(ranking.map((e) => e.id), ['b', 'd', 'a', 'c']);
});

test('each level keeps its own top entries', () => {
  let ranking: ScoreEntry[] = [];
  for (let i = 0; i < RANKING_SIZE + 5; i++) ranking = insertScore(ranking, entry(`n${i}`, 100 + i));
  ranking = insertScore(ranking, entry('easy-low', 1, 'easy'));
  const normal = rankingFor(ranking, 'normal');
  assert.equal(normal.length, RANKING_SIZE);
  assert.equal(normal[0].score, 100 + RANKING_SIZE + 4);
  // A low easy score is still ranked: high normal scores don't push it out.
  assert.deepEqual(rankingFor(ranking, 'easy').map((e) => e.id), ['easy-low']);
  assert.equal(rankingFor(insertScore(ranking, entry('low', 0)), 'normal').some((e) => e.id === 'low'), false);
});

test('rankings saved before per-level tabs load unchanged', () => {
  const old = JSON.stringify([entry('a', 41), entry('b', 28, 'easy'), entry('c', 12, 'hard')]);
  const ranking = parseRanking(old);
  assert.deepEqual(rankingFor(ranking, 'easy').map((e) => e.id), ['b']);
  assert.deepEqual(rankingFor(ranking, 'normal').map((e) => e.id), ['a']);
  assert.deepEqual(rankingFor(ranking, 'hard').map((e) => e.id), ['c']);
});

test('broken or tampered storage never crashes the ranking', () => {
  assert.deepEqual(parseRanking(null), []);
  assert.deepEqual(parseRanking('not json'), []);
  assert.deepEqual(parseRanking('{"a":1}'), []);
  const mixed = JSON.stringify([
    entry('ok', 5),
    { ...entry('bad-score', 1), score: 'many' },
    { ...entry('bad-level', 1), difficulty: 'impossible' },
    { ...entry('fraction', 1), score: 1.5 },
    null,
  ]);
  assert.deepEqual(parseRanking(mixed).map((e) => e.id), ['ok']);
});

test('personal bests come from storage and from saved rankings', () => {
  assert.deepEqual(parseBest(null), { easy: 0, normal: 0, hard: 0 });
  assert.deepEqual(parseBest('{"easy":12,"normal":"x","hard":-3}'), { easy: 12, normal: 0, hard: 0 });
  assert.deepEqual(parseBest('broken', [entry('a', 40), entry('b', 9, 'hard')]), { easy: 0, normal: 40, hard: 9 });
  assert.deepEqual(parseBest('{"normal":50}', [entry('a', 40)]).normal, 50);
});

test('dates use the local calendar day', () => {
  assert.equal(localDateString(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

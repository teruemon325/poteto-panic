import assert from 'node:assert/strict';
import test from 'node:test';
import { insertScore, localDateString, parseRanking, RANKING_SIZE, type ScoreEntry } from './ranking';

const entry = (id: string, score: number): ScoreEntry =>
  ({ id, playerName: id, score, difficulty: 'normal', date: '2026-11-28' });

test('scores are ranked highest first and ties keep the earlier record ahead', () => {
  let ranking: ScoreEntry[] = [];
  for (const e of [entry('a', 10), entry('b', 30), entry('c', 10), entry('d', 20)]) {
    ranking = insertScore(ranking, e);
  }
  assert.deepEqual(ranking.map((e) => e.id), ['b', 'd', 'a', 'c']);
});

test('the ranking keeps only the top entries', () => {
  let ranking: ScoreEntry[] = [];
  for (let i = 0; i < RANKING_SIZE + 5; i++) ranking = insertScore(ranking, entry(`p${i}`, i));
  assert.equal(ranking.length, RANKING_SIZE);
  assert.equal(ranking[0].score, RANKING_SIZE + 4);
  const low = insertScore(ranking, entry('low', 0));
  assert.equal(low.some((e) => e.id === 'low'), false);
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

test('dates use the local calendar day', () => {
  assert.equal(localDateString(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

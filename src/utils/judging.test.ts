// Run with: npx tsx --test src/utils/judging.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { applyJudgeScores, computeAverage, parseScoreInput, raterScores, recalcAverage, replacedScores } from './judging';
import { rankScore } from '../easterEggs';

const movie = (fields: Partial<Movie> = {}) => ({ id: 'm', ...fields }) as Movie;
const review = (author: string, rating: number) => ({ id: author, author, rating, badge: '', comment: 'hay', createdAt: '' });

test('reads typed scores, with either decimal mark', () => {
  assert.equal(parseScoreInput('8,5'), 8.5);
  assert.equal(parseScoreInput('8.'), 8);
  assert.equal(parseScoreInput('12'), 10);
  assert.equal(parseScoreInput(''), null);
  assert.equal(parseScoreInput('.'), null);
});

test('averages whichever judges have scored without requiring all three judges', () => {
  const m = movie({ scoreAvg: 9 });
  applyJudgeScores(m, [10, null, null]);
  assert.equal(m.scoreTeng, 10);
  assert.equal('scoreLoc' in m, false);
  assert.equal(m.scoreAvg, 10);
  assert.equal(rankScore(m), 10);

  applyJudgeScores(m, [10, 8, 6]);
  assert.equal(m.scoreAvg, 8);
  assert.equal(rankScore(m), 8);
});

test('guests never count towards the average', () => {
  const m = movie({
    scoreTeng: 8,
    scoreLoc: 9,
    scoreThanh: 10,
    scoreAvg: 8, // stale average that still counted the guests
    reviews: [
      review('Lil Teng', 8),
      review('Lộc', 9),
      review('Thành', 10),
      review('Hoèn', 7),
      review('Nem', 6),
    ],
  });
  assert.equal(computeAverage(m), 9);
  assert.equal(rankScore(m), 9);
  recalcAverage(m);
  assert.equal(m.scoreAvg, 9);
});

test('one judge and one guest: only the judge counts', () => {
  const m = movie({
    scoreTeng: 10,
    reviews: [review('Lil Teng', 10), review('Nem', 6)],
  });
  recalcAverage(m);
  assert.equal(m.scoreAvg, 10);
  assert.equal(rankScore(m), 10);
});

test('guest scores alone give no average, even with a stale one stored', () => {
  const m = movie({ scoreAvg: 7.5, reviews: [review('Nem', 7), review('Hoèn', 8)] });
  assert.equal(computeAverage(m), null);
  recalcAverage(m);
  assert.equal('scoreAvg' in m, false);
});

test('three real zeros are an average, not a missing score', () => {
  const m = movie();
  applyJudgeScores(m, [0, 0, 0]);
  assert.equal(m.scoreAvg, 0);
});

test('clearing a judge score drops it from the average but keeps the review', () => {
  const m = movie({ reviews: [review('Lộc', 2), review('Nem', 6)] });
  applyJudgeScores(m, [9, 2, 9]);
  assert.equal(m.scoreAvg, 6.67);
  applyJudgeScores(m, [9, null, 9]);
  assert.equal(m.scoreAvg, 9);
  assert.equal(m.reviews![0].comment, 'hay');
});

test('a new score updates that judge\'s review and keeps the comment', () => {
  const m = movie({ reviews: [review('Lộc', 9), review('Nem', 5)] });
  applyJudgeScores(m, [null, 8, null]);
  assert.equal(m.reviews![0].rating, 8);
  assert.equal(m.reviews![0].comment, 'hay');
  assert.equal(m.reviews![1].rating, 5);
  assert.equal(m.scoreAvg, 8);
});

test('a changed or cleared score is kept, an untouched or first one is not', () => {
  const m = movie({ reviews: [review('lộc', 7), review('Nem', 5)] });
  applyJudgeScores(m, [8, 7, null]);
  const before = raterScores(m);
  applyJudgeScores(m, [8, 9, 6]); // Lộc changes, Thành scores for the first time
  m.reviews = m.reviews!.filter((r) => r.author !== 'Nem');
  assert.deepEqual(replacedScores(before, m), [{ name: 'Lộc', score: 7 }, { name: 'Nem', score: 5 }]);
});

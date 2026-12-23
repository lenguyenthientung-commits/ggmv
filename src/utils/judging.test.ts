// Run with: npx tsx --test src/utils/judging.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { applyJudgeScores, computeAverage, parseScoreInput, recalcAverage } from './judging';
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

test('averages whatever raters have scored without requiring all three judges', () => {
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

test('includes all people who rated without double-counting judges', () => {
  const m = movie({
    scoreTeng: 8,
    scoreLoc: 9,
    scoreThanh: 10,
    scoreAvg: 9, // stale 3-judge average
    reviews: [
      review('Lil Teng', 8),
      review('Lộc', 9),
      review('Thành', 10),
      review('Hoèn', 7),
      review('Nem', 6),
    ],
  });
  assert.equal(computeAverage(m), 8);
  assert.equal(rankScore(m), 8);
  recalcAverage(m);
  assert.equal(m.scoreAvg, 8);
});

test('averages mix of judge and non-judge raters', () => {
  const m = movie({
    scoreTeng: 10,
    reviews: [review('Lil Teng', 10), review('Nem', 6)],
  });
  recalcAverage(m);
  assert.equal(m.scoreAvg, 8);
  assert.equal(rankScore(m), 8);
});

test('reviews alone produce an average when no judge has scored', () => {
  const m = movie({ reviews: [review('Nem', 7), review('Hoèn', 8)] });
  recalcAverage(m);
  assert.equal(m.scoreAvg, 7.5);
  assert.equal(rankScore(m), 7.5);
});

test('three real zeros are an average, not a missing score', () => {
  const m = movie();
  applyJudgeScores(m, [0, 0, 0]);
  assert.equal(m.scoreAvg, 0);
});

test('clearing a judge score drops it from the average but keeps the review', () => {
  const m = movie({ reviews: [review('Lộc', 2), review('Nem', 6)] });
  applyJudgeScores(m, [9, 2, 9]);
  assert.equal(m.scoreAvg, 6.5);
  applyJudgeScores(m, [9, null, 9]);
  assert.equal(m.scoreAvg, 8);
  assert.equal(m.reviews![0].comment, 'hay');
});

test('a new score updates that judge\'s review and keeps the comment', () => {
  const m = movie({ reviews: [review('Lộc', 9), review('Nem', 5)] });
  applyJudgeScores(m, [null, 8, null]);
  assert.equal(m.reviews![0].rating, 8);
  assert.equal(m.reviews![0].comment, 'hay');
  assert.equal(m.reviews![1].rating, 5);
  assert.equal(m.scoreAvg, 6.5);
});

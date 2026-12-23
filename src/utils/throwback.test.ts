// Run with: npx tsx --test src/utils/throwback.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { findThrowback } from './throwback';

const film = (title: string, watchedDate?: string, watched = true) => ({ title, watchedDate, watched }) as Movie;
const find = (movies: Movie[], y: number, m: number, d: number) => {
  const hit = findThrowback(movies, new Date(y, m - 1, d, 15));
  return hit && [hit.movie.title, hit.label];
};

test('a past year beats a past month', () => {
  const movies = [film('Year', '2026-10-04'), film('Month', '2027-09-05')];
  assert.deepEqual(find(movies, 2027, 10, 5), ['Year', 'Dịp này 1 năm trước']);
  assert.deepEqual(find(movies, 2027, 10, 4), ['Year', 'Ngày này 1 năm trước']);
});

test('falls back to months, across a new year', () => {
  assert.deepEqual(find([film('A', '2026-10-18')], 2027, 1, 18), ['A', 'Ngày này 3 tháng trước']);
});

test('window is three days, also across a month boundary', () => {
  const movies = [film('A', '2026-11-01')];
  assert.deepEqual(find(movies, 2026, 11, 29), ['A', 'Dịp này 1 tháng trước']);
  assert.equal(find(movies, 2026, 11, 28), null);
});

test('month ends are clamped', () => {
  assert.deepEqual(find([film('A', '2027-02-28')], 2027, 3, 31), ['A', 'Ngày này 1 tháng trước']);
});

test('ignores this week, unwatched films and missing dates', () => {
  assert.equal(find([film('Now', '2026-12-22'), film('Queued', '2026-11-23', false), film('Undated')], 2026, 12, 23), null);
  assert.equal(find([], 2026, 12, 23), null);
});

// Run with: npx tsx --test src/utils/wrapped.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { buildPersonal, buildWrapped, wrappedSeason } from './wrapped';

const film = (title: string, date: string, by: string, scores: Record<string, number>, over: Partial<Movie> = {}) =>
  ({
    id: title, title, watched: true, watchedDate: date, suggestedBy: by, durationMinutes: 120, genres: ['Kịch tính'],
    reviews: Object.entries(scores).map(([author, rating]) => ({ id: author, author, rating, comment: '', createdAt: '' })),
    scoreTeng: scores['Lil Teng'], scoreLoc: scores['Lộc'], scoreThanh: scores['Thành'],
    ...over,
  }) as Movie;

const movies = [
  film('A', '2026-10-04', 'Lil Teng', { 'Lil Teng': 9, Lộc: 8 }),
  film('B', '2026-10-11', 'Lil Teng', { 'Lil Teng': 8, Lộc: 7 }),
  film('C', '2026-11-01', 'Lộc', { 'Lil Teng': 9, Lộc: 1 }),
  film('D', '2026-12-01', 'Lộc', { 'Lil Teng': 10 }),
  film('Old', '2025-12-31', 'Lil Teng', { 'Lil Teng': 10, Lộc: 10 }),
  film('Queued', '2026-12-02', 'Lil Teng', { 'Lil Teng': 10, Lộc: 10 }, { watched: false }),
];

test('counts only films screened that year', () => {
  const w = buildWrapped(movies, 2026)!;
  assert.deepEqual(w.watched.map((m) => m.title), ['A', 'B', 'C', 'D']);
  assert.equal(w.hours, 8);
  assert.deepEqual(w.busiest, { month: 10, count: 2 });
  assert.equal(buildWrapped(movies, 2024), null);
});

test('a film with one rater is never best or worst', () => {
  const w = buildWrapped(movies, 2026)!;
  assert.deepEqual(w.top.map((f) => f.movie.title), ['A', 'B', 'C']);
  assert.equal(w.worst!.movie.title, 'C');
});

test('finds the most divisive film, the harsh rater and the best proposer', () => {
  const w = buildWrapped(movies, 2026)!;
  assert.equal(w.divided!.movie.title, 'C');
  assert.equal(w.divided!.spread, 8);
  assert.deepEqual(w.raters.map((r) => r.name), ['Lộc', 'Lil Teng']);
  assert.deepEqual(w.proposers.map((p) => [p.name, p.avg]), [['Lil Teng', 8], ['Lộc', 7.5]]);
});

test('a guest score is kept but never counted', () => {
  const guest = film('E', '2026-12-05', 'Lil Teng', { 'Lil Teng': 10, Lộc: 9, Hoèn: 0 });
  const w = buildWrapped([...movies, guest], 2026)!;
  assert.equal(w.divided!.movie.title, 'C');
  assert.equal(w.top[0].movie.title, 'E');
  assert.equal(w.top[0].avg, 9.5);
  assert.deepEqual(w.top[0].guests, [{ name: 'Hoèn', score: 0 }]);
  assert.deepEqual(w.raters.map((r) => [r.name, r.gap]), [['Lộc', -2.75], ['Lil Teng', 2.75]]);
});

test('unscored films still count, but give no rankings', () => {
  const w = buildWrapped([film('X', '2026-01-01', 'Lil Teng', {})], 2026)!;
  assert.equal(w.watched.length, 1);
  assert.deepEqual([w.top, w.worst, w.divided, w.raters, w.proposers], [[], undefined, undefined, [], []]);
});

test('quotes each judge at their longest', () => {
  const say = (m: Movie, comment: string) => ({ ...m, reviews: m.reviews!.map((r) => (r.author === 'Lộc' ? { ...r, comment } : r)) });
  const w = buildWrapped([say(movies[0], 'ngắn'), say(movies[1], 'dài hơn hẳn'), movies[2]], 2026)!;
  assert.deepEqual(w.quotes, [{ name: 'Lộc', text: 'dài hơn hẳn', title: 'B' }]);
});

test('personal year: favourite, proposals and closest taste, or null with too few scores', () => {
  const trio = [
    film('P', '2026-10-01', 'Lộc', { 'Lil Teng': 5, Lộc: 8, Thành: 8.5 }),
    film('Q', '2026-10-02', 'Thành', { 'Lil Teng': 5, Lộc: 9, Thành: 9 }),
    film('R', '2026-10-03', 'Lộc', { 'Lil Teng': 9, Lộc: 7, Thành: 7, Nem: 7 }),
  ];
  const w = buildWrapped(trio, 2026)!;
  const p = buildPersonal(w, 'Lộc')!;
  assert.deepEqual([p.scored, p.proposed, p.favourite.movie.title, p.soulmate.name], [3, 2, 'Q', 'Thành']);
  assert.equal(buildPersonal(w, 'Nem'), null);
});

test('opens by itself only in December and January', () => {
  assert.equal(wrappedSeason(new Date(2026, 11, 1)), 2026);
  assert.equal(wrappedSeason(new Date(2027, 0, 31)), 2026);
  assert.equal(wrappedSeason(new Date(2027, 1, 1)), null);
});

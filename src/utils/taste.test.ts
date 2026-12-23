// Run with: npx tsx --test src/utils/taste.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Movie } from '../types/cinema';
import { buildTaste } from './taste';

const film = (suggestedBy: string, genres: string[], over: Partial<Movie> = {}) =>
  ({ id: String(Math.random()), title: 'x', suggestedBy, genres, year: 2012, durationMinutes: 120, watched: false, ...over }) as Movie;

const members = ['A', 'B', 'C', 'D'];
const movies = [
  film('A', ['Kịch tính', 'Tội phạm'], { year: 1994, durationMinutes: 180, watched: true, scoreTeng: 9, scoreLoc: 8 }),
  film('A', ['Kịch tính', 'Tội phạm'], { year: 1999 }),
  film('A', ['Lãng mạn']),
  film('B', ['Kịch tính', 'Hành động']), film('B', ['Kịch tính', 'Hành động']), film('B', ['Lãng mạn']),
  film('C', ['Hài hước']), film('C', ['Kinh dị']), film('C', ['Tội phạm']),
  film('D', ['Hài hước']), film('D', ['Hài hước']),
];

test('signature is what sets a member apart, not the genre everyone picks', () => {
  assert.equal(buildTaste('A', movies, members)!.signature?.genre, 'Tội phạm');
  assert.equal(buildTaste('B', movies, members)!.title, 'Tay đua không phanh');
});

test('decade, length against the club, score and closest member', () => {
  const t = buildTaste('A', movies, members)!;
  assert.equal(t.decade, 1990);
  assert.equal(t.minutes, 140);
  assert.equal(t.minutesVsClub, 20);
  assert.deepEqual(t.score, { avg: 8.5, films: 1 });
  assert.equal(t.mate.name, 'B');
  assert.equal(buildTaste('B', movies, members)!.score, null);
});

test('no repeated genre means no signature; too few films means no verdict', () => {
  assert.equal(buildTaste('C', movies, members)!.title, 'Khẩu vị khó đoán');
  assert.equal(buildTaste('D', movies, members), null);
});

test('unknown genre and a club of one still work', () => {
  const solo = [1, 2, 3].map(() => film('A', ['Sport']));
  const t = buildTaste('A', solo, members)!;
  assert.equal(t.title, 'Tín đồ Sport');
  assert.equal(t.mate, undefined);
});

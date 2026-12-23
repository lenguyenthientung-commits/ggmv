import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import type { Movie } from './types/cinema';
import { clubBadges, memberBadges, personalAchievements, nextStreak, MEMBER_TITLE_LIST, SECRET_BADGES } from './badges';

let id = 0;
const film = (over: Partial<Movie> = {}): Movie => ({
  id: String(++id), title: 'Phim', year: 2010, durationMinutes: 100, genres: ['Hài hước'], suggestedBy: 'Lộc',
  votes: [], watched: true, watchedDate: '2026-10-04', createdAt: '2026-10-01', ...over,
} as Movie);
const scores = (n: number): Partial<Movie> => ({ scoreTeng: n, scoreLoc: n, scoreThanh: n });
const open = (badge: string, movies: Movie[]) => clubBadges(movies, []).find((b) => b.id === badge)!.unlocked;

test('102 badges, every id and name used once', () => {
  const all = [...clubBadges([], []), ...SECRET_BADGES, ...MEMBER_TITLE_LIST, ...personalAchievements('Lộc', [], [])];
  assert.equal(all.length, 102);
  assert.equal(new Set(all.map((b) => b.id)).size, 102);
  assert.equal(new Set(all.map((b) => b.name)).size, 102);
  assert.ok(all.every((b) => b.icon));
});

test('an empty archive opens nothing', () => {
  assert.deepEqual(clubBadges([], []).filter((b) => b.unlocked), []);
  assert.equal(memberBadges([]).size, 0);
  assert.ok(personalAchievements('Lộc', [], []).every((p) => p.level === 0 && p.value === 0));
});

test('every secret can be unlocked from somewhere', () => {
  const files = [...readdirSync('src').map((f) => `src/${f}`), ...readdirSync('src/components').map((f) => `src/components/${f}`)]
    .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));
  const code = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  SECRET_BADGES.forEach((b) => assert.ok(
    code.includes(`unlockSecret('${b.id}')`) || new RegExp(`\\['\\w+', (null|'\\w+'), '${b.id}'\\]`).test(code), `${b.id} has no trigger`));
});

test('score patterns', () => {
  assert.ok(open('MIRROR_SCORE', [film(scores(7.57))]));
  assert.ok(!open('MIRROR_SCORE', [film(scores(7.58)), film(scores(10))]));
  assert.ok(open('PHOTO_FINISH', [film(scores(8.01)), film(scores(5)), film(scores(8.02))]));
  assert.ok(!open('PHOTO_FINISH', [film(scores(8.01)), film(scores(8.03)), film(), film()]));
  const run = (...s: number[]) => s.map((n, i) => film({ ...scores(n), watchedDate: `2026-10-0${i + 1}` }));
  assert.ok(open('CLIMBING', run(9, 6, 7, 8)));
  assert.ok(!open('CLIMBING', run(6, 7, 7, 8)));
  assert.ok(open('FALLING', run(8, 7, 6)));
  assert.ok(!open('FALLING', run(8, 7, 9, 6)));
});

test('calendar patterns', () => {
  const on = (d: string, over: Partial<Movie> = {}) => film({ watchedDate: d, ...over });
  assert.ok(open('LIVING_ROOM_MARATHON', [on('2026-10-04', { durationMinutes: 180 }), on('2026-10-04', { durationMinutes: 120 })]));
  assert.ok(!open('LIVING_ROOM_MARATHON', [on('2026-10-04', { durationMinutes: 320 })]));
  assert.ok(open('COMEBACK', [on('2026-10-01'), on('2026-10-31')]));
  assert.ok(!open('COMEBACK', [on('2026-10-01'), on('2026-10-30')]));
  assert.ok(open('SCHOOL_NIGHT', [on('2026-10-01')])); // a Thursday
  assert.ok(!open('SCHOOL_NIGHT', [on('2026-10-02'), on('2026-10-04')]));
  assert.ok(open('FOUR_SEASONS', [on('2026-01-10'), on('2026-05-10'), on('2026-08-10'), on('2027-12-10')]));
  const genres = ['A', 'B', 'A', 'B'].map((g, i) => on(`2026-10-0${i + 1}`, { genres: [g] }));
  assert.ok(open('WHIPLASH', genres));
  assert.ok(!open('WHIPLASH', genres.slice(1)));
});

test('titles go to the right member and need enough films', () => {
  const pool = [
    ...[1990, 1991, 1992].map((year) => film({ suggestedBy: 'Lộc', year, watched: false, votes: ['Lộc'] })),
    ...[2020, 2021, 2022].map((year) => film({ suggestedBy: 'Thành', year, watched: false, votes: ['Thành', 'Nem'], durationMinutes: 200 })),
    film({ suggestedBy: 'Nem', year: 1950, watched: false }),
  ];
  const has = (n: string, t: string) => (memberBadges(pool).get(n) ?? []).some((b) => b.id === t);
  assert.ok(has('Lộc', 'ARCHAEOLOGIST') && !has('Nem', 'ARCHAEOLOGIST'));
  assert.ok(has('Thành', 'SLEEP_ENEMY') && has('Thành', 'CROWD_PLEASER'));
});

test('personal: decimals, first word, votes for others', () => {
  const review = (author: string, rating: number, at: string) => ({ id: author, author, rating, badge: '', comment: 'ok', createdAt: at });
  const m = film({ ...scores(8), suggestedBy: 'Thành', votes: ['Lộc', 'Thành'], reviews: [review('Thành', 8.5, '2'), review('Lộc', 6.36, '1')] });
  const val = (n: string, p: string) => personalAchievements(n, [m], []).find((x) => x.id === p)!.value;
  assert.deepEqual(['P_DECIMAL', 'P_FIRST_WORD', 'P_ALLY', 'P_REBEL'].map((p) => val('Lộc', p)), [1, 1, 1, 1]);
  assert.deepEqual(['P_DECIMAL', 'P_FIRST_WORD', 'P_ALLY', 'P_REBEL'].map((p) => val('Thành', p)), [0, 0, 0, 0]);
});

test('visit streak grows daily, across months, and resets after a gap', () => {
  assert.equal(nextStreak(null, '2026-10-31').run, 1);
  assert.equal(nextStreak({ day: '2026-10-31', run: 2 }, '2026-10-31').run, 2);
  assert.equal(nextStreak({ day: '2026-10-31', run: 2 }, '2026-11-01').run, 3);
  assert.equal(nextStreak({ day: '2026-10-31', run: 2 }, '2026-11-02').run, 1);
});

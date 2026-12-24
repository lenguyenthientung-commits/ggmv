// Run with: npx tsx --test src/utils/schedule.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WeekendSession } from '../types/cinema';
import { dayKey, daysUntil, isDay, nextSunday, splitSessions } from './schedule';

const on = (...dates: string[]) => dates.map((date) => ({ id: date, date })) as WeekendSession[];
const ids = (list: WeekendSession[]) => list.map((s) => s.id);

test('the next party is the soonest one, not the last one created', () => {
  const { upcoming, past } = splitSessions(on('2027-02-14', '2026-10-24', '2026-12-31', '2026-12-24', '2026-12-20'), '2026-12-24');
  assert.deepEqual(ids(upcoming), ['2026-12-24', '2026-12-31', '2027-02-14']);
  assert.deepEqual(ids(past), ['2026-12-20', '2026-10-24']);
});

test('counts days across a new year', () => {
  assert.equal(daysUntil('2027-01-03', '2026-12-24'), 10);
  assert.equal(daysUntil('2026-12-24', '2026-12-24'), 0);
});

test('days are local calendar days', () => {
  assert.equal(dayKey(new Date(2026, 11, 4, 0, 30)), '2026-12-04');
  assert.equal(isDay('2026-12-24'), true);
  for (const bad of ['', '24/12/2026', '2026-13-01', '2026-02-31', '2026-12-24T10:00', undefined, 5]) assert.equal(isDay(bad), false);
});

test('the coming Sunday', () => {
  assert.equal(nextSunday(new Date(2026, 11, 24)), '2026-12-27');
  assert.equal(nextSunday(new Date(2026, 11, 27)), '2026-12-27');
  assert.equal(nextSunday(new Date(2026, 11, 28)), '2027-01-03');
});

import type { WeekendSession } from '../types/cinema';

// Local calendar day as YYYY-MM-DD, the way session dates are stored (en-CA formats that way)
export const dayKey = (d: Date) => d.toLocaleDateString('en-CA');

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && new Date(value).toJSON()?.slice(0, 10) === value;

export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today)) / 86_400_000);

// The coming Sunday, or today when it is one
export const nextSunday = (d: Date) =>
  dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + ((7 - d.getDay()) % 7)));

// Upcoming parties, soonest first (today still counts), and past ones, latest first
export function splitSessions(sessions: WeekendSession[], today: string) {
  const byDay = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  return {
    upcoming: byDay.filter((s) => s.date.slice(0, 10) >= today),
    past: byDay.filter((s) => s.date.slice(0, 10) < today).reverse(),
  };
}

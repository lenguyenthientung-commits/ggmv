// Run tests with: npx tsx --test src/utils/wrapped.test.ts
import type { Movie } from '../types/cinema';
import { raterScores } from './judging';

const MIN_RATERS = 2; // one lone score cannot crown or sink a film
const MIN_FILMS_RATED = 3; // films scored alongside others before calling someone harsh or easy
const MIN_PROPOSED = 2;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Highest value first, with its count
function tally(keys: string[]): [string, number][] {
  const counts = new Map<string, number>();
  keys.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]);
}

// The club's year in numbers; null when nothing was screened that year.
export function buildWrapped(movies: Movie[], year: number) {
  const watched = movies
    .filter((m) => m.watched && m.watchedDate?.startsWith(`${year}-`))
    .sort((a, b) => a.watchedDate!.localeCompare(b.watchedDate!));
  if (watched.length === 0) return null;

  const scored = watched
    .map((movie) => {
      const scores = raterScores(movie).sort((a, b) => b.score - a.score);
      return { movie, scores, avg: scores.length ? mean(scores.map((s) => s.score)) : 0 };
    })
    .filter((f) => f.scores.length > 0);
  const ranked = scored.filter((f) => f.scores.length >= MIN_RATERS).sort((a, b) => b.avg - a.avg);

  const spread = (f: (typeof ranked)[number]) => f.scores[0].score - f.scores[f.scores.length - 1].score;
  const divided = [...ranked].sort((a, b) => spread(b) - spread(a))[0];

  // Harsh or easy: how far someone sits from the others on the same films. Only regular raters are compared,
  // otherwise one guest's 0/10 makes everybody else look generous.
  const regulars = new Set(
    tally(ranked.flatMap((f) => f.scores.map((s) => s.name))).filter(([, n]) => n >= MIN_FILMS_RATED).map(([name]) => name),
  );
  const gaps = new Map<string, number[]>();
  ranked.forEach((f) => {
    const scores = f.scores.filter((s) => regulars.has(s.name));
    if (scores.length < MIN_RATERS) return;
    scores.forEach(({ name, score }) => {
      const others = scores.filter((s) => s.name !== name).map((s) => s.score);
      gaps.set(name, [...(gaps.get(name) ?? []), score - mean(others)]);
    });
  });
  const raters = [...gaps]
    .map(([name, g]) => ({ name, gap: mean(g), films: g.length }))
    .sort((a, b) => a.gap - b.gap);

  const byProposer = new Map<string, number[]>();
  scored.forEach(({ movie, avg }) => {
    if (movie.suggestedBy) byProposer.set(movie.suggestedBy, [...(byProposer.get(movie.suggestedBy) ?? []), avg]);
  });
  const proposers = [...byProposer]
    .filter(([, avgs]) => avgs.length >= MIN_PROPOSED)
    .map(([name, avgs]) => ({ name, avg: mean(avgs), films: avgs.length }))
    .sort((a, b) => b.avg - a.avg);

  const [busiestMonth, busiestCount] = tally(watched.map((m) => m.watchedDate!.slice(5, 7)))[0];

  return {
    year,
    watched,
    hours: Math.round(watched.reduce((sum, m) => sum + (m.durationMinutes || 0), 0) / 60),
    busiest: { month: Number(busiestMonth), count: busiestCount },
    topGenre: tally(watched.flatMap((m) => m.genres))[0]?.[0],
    top: ranked.slice(0, 3),
    worst: ranked.length > 1 ? ranked[ranked.length - 1] : undefined,
    divided: divided && spread(divided) > 0 ? { ...divided, spread: spread(divided) } : undefined,
    raters: raters.length > 1 ? raters : [],
    proposers: proposers.length > 1 ? proposers : [],
  };
}

export type WrappedData = NonNullable<ReturnType<typeof buildWrapped>>;

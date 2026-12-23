// Run tests with: npx tsx --test src/utils/wrapped.test.ts
import type { Movie } from '../types/cinema';
import { isJudge, raterScores } from './judging';

const MIN_JUDGES = 2; // one lone score cannot crown or sink a film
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
      const all = raterScores(movie).sort((a, b) => b.score - a.score);
      const scores = all.filter((s) => isJudge(s.name));
      const guests = all.filter((s) => !isJudge(s.name)); // shown, never counted
      return { movie, scores, guests, avg: scores.length ? mean(scores.map((s) => s.score)) : 0 };
    })
    .filter((f) => f.scores.length > 0);
  const ranked = scored.filter((f) => f.scores.length >= MIN_JUDGES).sort((a, b) => b.avg - a.avg);

  const spread = (f: (typeof ranked)[number]) => f.scores[0].score - f.scores[f.scores.length - 1].score;
  const divided = [...ranked].sort((a, b) => spread(b) - spread(a))[0];

  // Harsh or easy: how far a judge sits from the other judges on the same films
  const gaps = new Map<string, number[]>();
  ranked.forEach(({ scores }) =>
    scores.forEach(({ name, score }) => {
      const others = scores.filter((s) => s.name !== name).map((s) => s.score);
      gaps.set(name, [...(gaps.get(name) ?? []), score - mean(others)]);
    }),
  );
  const raters = [...gaps]
    .filter(([, g]) => g.length >= MIN_FILMS_RATED)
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

  // Each judge's longest comment of the year: the one they put the most of themselves into
  const quotes = raters.flatMap(({ name }) => {
    const [longest] = watched
      .flatMap((m) => (m.reviews ?? []).filter((r) => r.author === name && r.comment).map((r) => ({ name, text: r.comment, title: m.title })))
      .sort((a, b) => b.text.length - a.text.length);
    return longest ? [longest] : [];
  });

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
    quotes,
  };
}

export type WrappedData = NonNullable<ReturnType<typeof buildWrapped>>;

// One member's own year; null when they scored too few films to say anything about them
export function buildPersonal({ watched }: WrappedData, name: string) {
  const mine = watched.flatMap((movie) => {
    const all = raterScores(movie);
    const own = all.find((s) => s.name === name);
    return own ? [{ movie, score: own.score, others: all.filter((s) => s.name !== name && isJudge(s.name)) }] : [];
  });
  if (mine.length < MIN_FILMS_RATED) return null;

  const distances = new Map<string, number[]>();
  mine.forEach(({ score, others }) =>
    others.forEach((o) => distances.set(o.name, [...(distances.get(o.name) ?? []), Math.abs(o.score - score)])),
  );
  const [soulmate] = [...distances]
    .filter(([, d]) => d.length >= MIN_FILMS_RATED)
    .map(([mate, d]) => ({ name: mate, distance: mean(d) }))
    .sort((a, b) => a.distance - b.distance);

  return {
    name,
    scored: mine.length,
    proposed: watched.filter((m) => m.suggestedBy === name).length,
    favourite: [...mine].sort((a, b) => b.score - a.score)[0],
    soulmate,
  };
}

// Which year's Wrapped opens by itself: December shows this year, January the one just ended
export function wrappedSeason(now: Date): number | null {
  if (now.getMonth() === 11) return now.getFullYear();
  if (now.getMonth() === 0) return now.getFullYear() - 1;
  return null;
}

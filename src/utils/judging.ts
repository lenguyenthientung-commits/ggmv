import type { Movie } from '../types/cinema';

const JUDGES = [
  ['Lil Teng', 'scoreTeng'],
  ['Lộc', 'scoreLoc'],
  ['Thành', 'scoreThanh'],
] as const;

const norm = (s: string) => s.trim().toLowerCase();

// The three permanent judges; everyone else who scores a film is a guest
export const isJudge = (name: string) => JUDGES.some(([judge]) => norm(judge) === norm(name));

// A judge's score as typed: "8,5" and "8.5" both count, anything unreadable means not scored yet.
export function parseScoreInput(raw: string): number | null {
  const value = parseFloat(raw.replace(',', '.'));
  return Number.isFinite(value) ? Math.min(10, Math.max(0, Number(value.toFixed(2)))) : null;
}

// Collect one score per unique rater: legacy judge fields merged with all member reviews
// (reviews take precedence for the same person so judges are never double-counted).
// A judge counts only while their sheet score is set: clearing it keeps the review's comment but drops the score.
export function raterScores(movie: Movie): { name: string; score: number }[] {
  const byPerson = new Map<string, { name: string; score: number }>();
  for (const [name, key] of JUDGES) {
    const score = movie[key];
    if (typeof score === 'number' && Number.isFinite(score)) {
      byPerson.set(norm(name), { name, score });
    }
  }
  for (const rev of movie.reviews ?? []) {
    const who = norm(rev.author ?? '');
    if (isJudge(who) && !byPerson.has(who)) continue;
    if (typeof rev.rating === 'number' && Number.isFinite(rev.rating) && who) {
      byPerson.set(who, { name: byPerson.get(who)?.name ?? rev.author.trim(), score: rev.rating });
    }
  }
  return Array.from(byPerson.values());
}

export const allRaterScores = (movie: Movie): number[] => raterScores(movie).map((r) => r.score);

// Average across all people who have rated this movie (not limited to the 3 judges).
export function computeAverage(movie: Movie): number | null {
  const scores = allRaterScores(movie);
  if (scores.length > 0) {
    return Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  }
  return typeof movie.scoreAvg === 'number' && Number.isFinite(movie.scoreAvg)
    ? movie.scoreAvg
    : null;
}

export function recalcAverage(movie: Movie) {
  const scores = allRaterScores(movie);
  if (scores.length > 0) {
    movie.scoreAvg = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  } else {
    delete movie.scoreAvg;
  }
}

// Scores in judge order, null = not scored. A judge's existing review follows the new score,
// so the sheet and the review can never show two numbers for one person.
export function applyJudgeScores(movie: Movie, scores: (number | null)[]) {
  JUDGES.forEach(([name, key], i) => {
    const score = scores[i];
    if (score === null) {
      delete movie[key];
      return;
    }
    movie[key] = score;
    const review = movie.reviews?.find((r) => norm(r.author) === norm(name));
    if (review) review.rating = score;
  });
  recalcAverage(movie);
}

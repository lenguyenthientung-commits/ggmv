import type { Movie } from '../types/cinema';

// Wheel weights that favour what the club rarely watches: a film weighs less for every watched film
// by its proposer, and for every watched film sharing its genres (averaged, so extra tags don't add up).
export function rareWeights(movies: Movie[]): (movie: Movie) => number {
  const byProposer = new Map<string, number>();
  const byGenre = new Map<string, number>();
  const bump = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const m of movies) {
    if (!m.watched) continue;
    bump(byProposer, m.suggestedBy.trim());
    m.genres.forEach((g) => bump(byGenre, g));
  }
  return (m) => {
    const genreAvg = m.genres.reduce((sum, g) => sum + (byGenre.get(g) ?? 0), 0) / (m.genres.length || 1);
    return 1 / ((1 + (byProposer.get(m.suggestedBy.trim()) ?? 0)) * (1 + genreAvg) * (m.watched ? 2 : 1));
  };
}

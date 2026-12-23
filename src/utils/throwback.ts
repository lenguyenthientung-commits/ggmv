import type { Movie } from '../types/cinema';

const WINDOW_DAYS = 3; // screenings follow the weekend, so the exact date rarely lines up

// A film screened around this day in a past year; until the club has one, around this day in a past month.
export function findThrowback(movies: Movie[], today: Date) {
  const watched = movies
    .filter((m) => m.watched && m.watchedDate)
    .map((movie) => ({ movie, date: new Date(`${movie.watchedDate}T00:00:00`) }))
    .filter(({ date }) => !isNaN(date.getTime()));
  if (watched.length === 0) return null;

  const first = new Date(Math.min(...watched.map((w) => w.date.getTime())));
  const span = (today.getFullYear() - first.getFullYear()) * 12 + today.getMonth() - first.getMonth() + 1;
  const months = Array.from({ length: Math.max(0, span) }, (_, i) => span - i); // furthest back first

  for (const n of [...months.filter((m) => m % 12 === 0), ...months.filter((m) => m % 12 !== 0)]) {
    const lastDay = new Date(today.getFullYear(), today.getMonth() - n + 1, 0).getDate(); // 31.03 looks back to 28.02
    const target = new Date(today.getFullYear(), today.getMonth() - n, Math.min(today.getDate(), lastDay));
    const [closest] = watched
      .map(({ movie, date }) => ({ movie, days: Math.round(Math.abs(date.getTime() - target.getTime()) / 86_400_000) }))
      .sort((a, b) => a.days - b.days);
    if (closest.days <= WINDOW_DAYS) {
      const ago = n % 12 === 0 ? `${n / 12} năm trước` : `${n} tháng trước`;
      return { movie: closest.movie, label: `${closest.days === 0 ? 'Ngày này' : 'Dịp này'} ${ago}` };
    }
  }
  return null;
}

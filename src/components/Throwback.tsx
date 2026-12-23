import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Movie } from '../types/cinema';
import { computeAverage } from '../utils/judging';
import { findThrowback } from '../utils/throwback';
import { formatSessionDate } from './ui';

export const Throwback: React.FC<{ movies: Movie[]; onOpenArchive: () => void }> = ({ movies, onOpenArchive }) => {
  const hit = findThrowback(movies, new Date());
  if (!hit) return null;
  const { movie, label } = hit;
  const avg = computeAverage(movie);
  const [quote] = (movie.reviews ?? []).filter((r) => r.comment).sort((a, b) => b.comment.length - a.comment.length);

  return (
    <button onClick={onOpenArchive} className="group panel mb-12 w-full flex items-center gap-4 p-3 pr-4 text-left">
      <img src={movie.posterUrl} alt="" referrerPolicy="no-referrer" className="w-14 h-20 shrink-0 object-cover border-[1.5px] border-ink rounded-md" />
      <span className="flex-1 min-w-0">
        <span className="block label !text-accent">{label} · {formatSessionDate(movie.watchedDate!).dayMonth}.{movie.watchedDate!.slice(0, 4)}</span>
        <span className="block mt-1 text-[17px] font-bold leading-snug line-clamp-2">{movie.title}</span>
        {quote && <span className="mt-1 text-[14px] text-ink-2 leading-snug line-clamp-2">“{quote.comment}” · {quote.author}</span>}
      </span>
      {avg !== null && <span className="display shrink-0 text-[32px] leading-none tabular-nums">{avg.toFixed(2)}</span>}
      <ArrowUpRight className="w-5 h-5 shrink-0 group-hover:text-accent transition-colors" />
    </button>
  );
};

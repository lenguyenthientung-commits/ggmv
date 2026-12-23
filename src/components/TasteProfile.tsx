import React from 'react';
import type { Movie } from '../types/cinema';
import { proposedBy } from '../badges';
import { buildTaste, MIN_TASTE_FILMS } from '../utils/taste';
import { Stat } from './ui';

export const TasteProfile: React.FC<{ name: string; movies: Movie[]; members: string[] }> = ({ name, movies, members }) => {
  const taste = buildTaste(name, movies, members);
  if (!taste) {
    return (
      <div className="mb-12 p-5 rounded-lg border-[1.5px] border-dashed border-line">
        <div className="label">Gu phim</div>
        <p className="mt-2 text-[14px] text-ink-2">
          {name} mới đề xuất {proposedBy(name, movies).length} phim. Đủ {MIN_TASTE_FILMS} phim thì hội mới dám phán.
        </p>
      </div>
    );
  }
  const { signature, minutesVsClub, mate, score } = taste;

  return (
    <article className="panel mb-12 p-5 sm:p-7 grid lg:grid-cols-2 gap-8">
      <div className="min-w-0">
        <div className="label">Gu phim · {taste.films} phim đề xuất</div>
        <h3 className="display mt-3 text-[clamp(32px,5vw,52px)] leading-[1.05] text-accent">{taste.title}</h3>
        <p className="mt-3 text-[16px] leading-relaxed">{taste.line}</p>
        <p className="mt-3 text-[14px] text-ink-2 leading-relaxed">
          {signature && `${signature.count}/${taste.films} phim là ${signature.genre}. `}
          {score && `Hội đã chấm ${score.films} phim. `}
          {Math.abs(minutesVsClub) >= 10 && `Phim ${minutesVsClub > 0 ? 'dài' : 'ngắn'} hơn của cả hội ${Math.abs(minutesVsClub)} phút. `}
          {mate && `Hợp gu nhất với ${mate.name} (${mate.match}%).`}
        </p>
      </div>
      <div className="min-w-0">
        <div className="grid grid-cols-3 gap-4">
          <Stat value={score ? score.avg.toFixed(2) : '—'} label={score ? 'Hội chấm' : 'Chưa chấm'} accent />
          <Stat value={taste.decade} label="Thập niên ruột" />
          <Stat value={`${taste.minutes}′`} label="Dài trung bình" />
        </div>
        <ul className="mt-6 space-y-2.5">
          {taste.genres.map((g) => (
            <li key={g.genre} className="flex items-center gap-3 text-[13px]">
              <span className="w-28 shrink-0 truncate font-semibold" title={g.genre}>{g.genre}</span>
              <span className="flex-1 h-2 rounded-full border border-ink bg-card overflow-hidden">
                <span className={`block h-full ${g.genre === signature?.genre ? 'bg-accent' : 'bg-ink'}`} style={{ width: `${g.share * 100}%` }} />
              </span>
              <span className="num w-8 text-right">{g.count}/{taste.films}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
};

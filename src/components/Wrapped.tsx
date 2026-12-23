import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Movie } from '../types/cinema';
import type { WrappedData } from '../utils/wrapped';
import { sounds } from '../utils/soundEffects';

const fmt = (n: number, digits = 1) => n.toFixed(digits).replace('.', ',').replace(/^-(0,0+)$/, '$1');

const Poster: React.FC<{ movie: Movie; className?: string }> = ({ movie, className = '' }) => (
  <img
    src={movie.posterUrl}
    alt=""
    referrerPolicy="no-referrer"
    className={`aspect-[2/3] object-cover rounded-md border-[1.5px] border-night-line bg-night-2 ${className}`}
  />
);

const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="label !text-accent">{children}</div>
);

const Headline: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="display mt-3 text-[clamp(34px,6vw,68px)] leading-[1.18] text-balance break-words">{children}</h2>
);

// One film in the spotlight: poster, headline, and everyone's score
const FilmSlide: React.FC<{
  kicker: string;
  film: WrappedData['top'][number];
  note: string;
  children?: React.ReactNode;
}> = ({ kicker, film, note, children }) => (
  <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-12">
    <Poster movie={film.movie} className="w-[34vw] max-w-[150px] sm:w-[260px] sm:max-w-none shrink-0" />
    <div className="min-w-0 w-full">
      <Kicker>{kicker}</Kicker>
      <Headline>{film.movie.title}</Headline>
      <p className="mt-3 text-[16px] text-night-ink/70">{note}</p>
      <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-3">
        {film.scores.map((s) => (
          <li key={s.name}>
            <div className="num text-[24px] font-bold">{fmt(s.score, 2)}</div>
            <div className="text-[13px] text-night-ink/60">{s.name}</div>
          </li>
        ))}
        {film.guests.map((s) => (
          <li key={s.name} className="text-night-ink/60">
            <div className="num text-[24px]">{fmt(s.score, 2)}</div>
            <div className="text-[13px]">{s.name} (khách mời)</div>
          </li>
        ))}
      </ul>
      {children}
    </div>
  </div>
);

const RankList: React.FC<{ rows: { name: string; value: string; note: string }[] }> = ({ rows }) => (
  <ol className="mt-8 border-t-[1.5px] border-night-line">
    {rows.map((r, i) => (
      <li key={r.name} className="flex items-center gap-4 py-4 border-b-[1.5px] border-night-line">
        <span className={`display text-[34px] w-9 ${i === 0 ? 'text-accent' : 'text-night-ink/50'}`}>{i + 1}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-[19px] font-bold truncate">{r.name}</span>
          <span className="block text-[13px] text-night-ink/60">{r.note}</span>
        </span>
        <span className="num text-[24px] font-bold">{r.value}</span>
      </li>
    ))}
  </ol>
);

function buildSlides(d: WrappedData): { id: string; node: React.ReactNode }[] {
  const [best, ...runnersUp] = d.top;
  const harsh = d.raters[0];
  const easy = d.raters[d.raters.length - 1];
  const lucky = d.proposers[0];
  const flop = d.proposers[d.proposers.length - 1];

  return [
    {
      id: 'cover',
      node: (
        <div className="text-center">
          <Kicker>Gay Gang Cinema</Kicker>
          <h2 className="display mt-4 text-[clamp(72px,19vw,220px)] leading-[0.9]">{d.year}</h2>
          <p className="mt-5 text-[18px] text-night-ink/70">Một năm phim ảnh của cả hội. Tắt đèn đi anh em.</p>
        </div>
      ),
    },
    {
      id: 'totals',
      node: (
        <div>
          <Kicker>Cả năm cộng lại</Kicker>
          <Headline>
            <span className="text-accent">{d.watched.length} phim</span>, {d.hours} giờ ngồi cạnh nhau
          </Headline>
          <p className="mt-6 text-[18px] leading-relaxed text-night-ink/70">
            Tháng {d.busiest.month} cày nhiều nhất với {d.busiest.count} phim.
            {d.topGenre && ` Thể loại xem nhiều nhất: ${d.topGenre}.`}
          </p>
        </div>
      ),
    },
    d.worst && {
      id: 'worst',
      node: (
        <FilmSlide
          kicker="Phim điểm thấp nhất"
          film={d.worst}
          note={`Trung bình ${fmt(d.worst.avg, 2)}. Người đề xuất: ${d.worst.movie.suggestedBy}.`}
        />
      ),
    },
    d.divided && {
      id: 'divided',
      node: (
        <FilmSlide
          kicker="Phim gây cãi nhau nhất"
          film={d.divided}
          note={`${d.divided.scores[0].name} và ${d.divided.scores[d.divided.scores.length - 1].name} lệch nhau ${fmt(d.divided.spread, 2)} điểm.`}
        />
      ),
    },
    d.raters.length > 0 && {
      id: 'raters',
      node: (
        <div>
          <Kicker>Ai chấm gắt nhất</Kicker>
          <Headline>
            {harsh.name} gắt nhất, {easy.name} dễ tính nhất
          </Headline>
          <RankList
            rows={d.raters.map((r) => ({
              name: r.name,
              note: `${r.films} phim, so với người khác chấm cùng phim`,
              value: `${r.gap > 0 ? '+' : ''}${fmt(r.gap, 2)}`,
            }))}
          />
        </div>
      ),
    },
    d.proposers.length > 0 && {
      id: 'proposers',
      node: (
        <div>
          <Kicker>Ai đề xuất mát tay nhất</Kicker>
          <Headline>
            {lucky.name} mát tay nhất, {flop.name} đội sổ
          </Headline>
          <RankList
            rows={d.proposers.map((p) => ({ name: p.name, note: `${p.films} phim đề xuất`, value: fmt(p.avg, 2) }))}
          />
        </div>
      ),
    },
    best && {
      id: 'best',
      node: (
        <FilmSlide
          kicker={`Phim của năm ${d.year}`}
          film={best}
          note={`Trung bình ${fmt(best.avg, 2)}. Người đề xuất: ${best.movie.suggestedBy}.`}
        >
          {runnersUp.length > 0 && (
            <p className="mt-6 text-[14px] text-night-ink/60">
              Theo sau: {runnersUp.map((f) => `${f.movie.title} (${fmt(f.avg, 2)})`).join(', ')}
            </p>
          )}
        </FilmSlide>
      ),
    },
    {
      id: 'end',
      node: (
        <div className="text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {d.watched.map((m) => (
              <Poster key={m.id} movie={m} className="w-[52px] sm:w-[84px]" />
            ))}
          </div>
          <h2 className="display mt-8 text-[clamp(38px,7vw,80px)]">Hẹn anh em {d.year + 1}</h2>
        </div>
      ),
    },
  ].filter((s) => !!s);
}

export const Wrapped: React.FC<{ data: WrappedData; onClose: () => void }> = ({ data, onClose }) => {
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const slides = buildSlides(data);
  const last = slides.length - 1;
  const current = slides[Math.min(index, last)];

  const go = (step: number) => {
    const next = Math.min(last, Math.max(0, index + step));
    if (next === index) return;
    sounds.playVintageSwitch();
    setIndex(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Hold the page still behind the show, and hand focus back when it closes
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    if (current.id === 'best') {
      confetti({ particleCount: 140, spread: 100, origin: { y: 0.7 }, zIndex: 200, disableForReducedMotion: true });
    }
  }, [current.id]);

  // Portal: page effects put filters on <main>, which would trap a fixed overlay inside it
  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Wrapped ${data.year}`}
      className="on-night fixed inset-0 z-[100] flex flex-col bg-night text-night-ink overlay-enter outline-none"
    >
      <div className="flex items-center gap-4 px-4 sm:px-8 pt-4">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {slides.map((s, i) => (
            <span key={s.id} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-accent' : 'bg-night-line'}`} />
          ))}
        </div>
        <button onClick={onClose} className="btn btn-sm" aria-label="Đóng Wrapped">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div key={current.id} className="enter min-h-full flex items-center justify-center px-5 sm:px-10 py-6" aria-live="polite">
          <div className="w-full max-w-4xl">{current.node}</div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-4 sm:px-8 pb-5 pt-3">
        <button className="btn" onClick={() => go(-1)} disabled={index === 0}>
          <ChevronLeft className="w-4 h-4" />
          Trước
        </button>
        <span className="num text-[13px] text-night-ink/60">
          {index + 1} / {slides.length}
        </span>
        {index === last ? (
          <button className="btn btn-primary" onClick={onClose}>Hết phim</button>
        ) : (
          <button className="btn btn-primary" onClick={() => go(1)}>
            Tiếp
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
};

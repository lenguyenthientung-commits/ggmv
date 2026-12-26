import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Movie } from '../types/cinema';
import { buildPersonal, type WrappedData } from '../utils/wrapped';
import { sounds } from '../utils/soundEffects';
import { soundtrack } from '../utils/soundtrack';
import { useBackCloses } from './ui';

const SUSPENSE_MS = 3600;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

// Lines that arrive one after another; `at` is in seconds
const Line: React.FC<{ at: number; className?: string; children: React.ReactNode }> = ({ at, className = '', children }) => (
  <div className={`wrap-line ${className}`} style={{ animationDelay: `${at}s` }}>{children}</div>
);

const CountUp: React.FC<{ to: number }> = ({ to }) => {
  const [n, setN] = useState(() => (reducedMotion() ? to : 0));
  useEffect(() => {
    if (reducedMotion()) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, Math.max(0, now - start) / 1600);
      setN(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return (
    <>
      <span className="sr-only">{to}</span>
      <span aria-hidden="true">{n}</span>
    </>
  );
};

const Quote: React.FC<{ text: string; by: string }> = ({ text, by }) => (
  <figure className="border-l-[3px] border-accent pl-4">
    <blockquote className="text-[17px] sm:text-[21px] leading-relaxed">“{text}”</blockquote>
    <figcaption className="mt-1 text-[13px] text-night-ink/60">{by}</figcaption>
  </figure>
);

// Decoration beside the winning poster: without WebGL or network the slide is simply as it was
const Trophy: React.FC<{ year: number; title: string }> = ({ year, title }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let close: (() => void) | undefined;
    let gone = false;
    import('../utils/trophy')
      .then(({ showTrophy }) => { if (!gone) close = showTrophy(ref.current!, year, title, reducedMotion()); })
      .catch(() => {});
    return () => { gone = true; close?.(); };
  }, [year, title]);
  return <canvas ref={ref} className="wrap-trophy" aria-hidden="true" />;
};

// One film in the spotlight: poster, headline, and everyone's score
const FilmSlide: React.FC<{
  kicker: string;
  film: WrappedData['top'][number];
  note: string;
  posterClass?: string;
  trophy?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ kicker, film, note, posterClass = '', trophy, children }) => (
  <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-12">
    <div className="relative w-[34vw] max-w-[150px] sm:w-[260px] sm:max-w-none shrink-0">
      <Poster movie={film.movie} className={`w-full ${posterClass}`} />
      {trophy}
    </div>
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

type Slide = { id: string; backdrop?: string; node: React.ReactNode };

function buildSlides(d: WrappedData, viewer: string | undefined, revealed: boolean): Slide[] {
  const first = d.watched[0];
  const [, firstMonth, firstDay] = first.watchedDate!.split('-').map(Number);
  const me = viewer ? buildPersonal(d, viewer) : null;
  const sameFilm = d.worst && d.worst.movie.id === d.divided?.movie.id;
  const dividedNote = d.divided &&
    `${d.divided.scores[0].name} và ${d.divided.scores[d.divided.scores.length - 1].name} lệch nhau ${fmt(d.divided.spread, 2)} điểm.`;
  const [best, ...runnersUp] = d.top;
  const harsh = d.raters[0];
  const easy = d.raters[d.raters.length - 1];
  const lucky = d.proposers[0];
  const flop = d.proposers[d.proposers.length - 1];
  const credits = [
    lucky && ['Bàn tay vàng chọn phim', lucky.name],
    harsh && ['Vai phản diện', `${harsh.name}, giám khảo gắt nhất`],
    easy && ['Trái tim mềm nhất', easy.name],
    best && ['Phim của năm', best.movie.title],
  ].filter((c) => !!c);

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
      id: 'first',
      backdrop: first.posterUrl,
      node: (
        <div className="flex flex-col items-center text-center">
          <Poster movie={first} className="wrap-poster w-[36vw] max-w-[190px]" />
          <Line at={0.8} className="mt-6"><Kicker>Mọi chuyện bắt đầu từ đây</Kicker></Line>
          <Line at={1.2}><Headline>{first.title}</Headline></Line>
          <Line at={2} className="mt-3 text-[17px] text-night-ink/70">
            Ngày {firstDay} tháng {firstMonth}, phim đầu tiên của năm.
            {d.watched.length > 1 && ` Sau đêm đó, hội mình còn ngồi lại với nhau thêm ${d.watched.length - 1} phim nữa.`}
          </Line>
        </div>
      ),
    },
    {
      id: 'totals',
      node: (
        <div>
          <Kicker>Cả năm cộng lại</Kicker>
          <Headline>
            <span className="text-accent"><CountUp to={d.watched.length} /> phim</span>, <CountUp to={d.hours} /> giờ ngồi cạnh nhau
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
      backdrop: d.worst.movie.posterUrl,
      node: (
        <FilmSlide
          kicker={sameFilm ? 'Điểm thấp nhất, và cũng cãi nhau nhiều nhất' : 'Phim điểm thấp nhất'}
          film={d.worst}
          note={`Trung bình ${fmt(d.worst.avg, 2)}. Người đề xuất: ${d.worst.movie.suggestedBy}.${sameFilm ? ` ${dividedNote}` : ''}`}
        />
      ),
    },
    d.divided && !sameFilm && {
      id: 'divided',
      backdrop: d.divided.movie.posterUrl,
      node: (
        <FilmSlide
          kicker="Phim gây cãi nhau nhất"
          film={d.divided}
          note={dividedNote!}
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
    best && !revealed && {
      id: 'best',
      node: (
        <div className="text-center">
          <Line at={0}><Kicker>Phim của năm {d.year}</Kicker></Line>
          <Line at={0.6}><Headline>{d.watched.length} phim. Chỉ một phim đứng đầu.</Headline></Line>
          <Line at={2} className="mt-5 text-[18px] text-night-ink/70">Và đó là…</Line>
        </div>
      ),
    },
    best && revealed && {
      id: 'best',
      backdrop: best.movie.posterUrl,
      node: (
        <FilmSlide
          posterClass="wrap-poster"
          trophy={<Trophy year={d.year} title={best.movie.title} />}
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
    d.quotes.length > 0 && {
      id: 'quotes',
      node: (
        <div>
          <Kicker>Có những phim xem xong còn ở lại</Kicker>
          <div className="mt-7 space-y-8">
            {d.quotes.map((q, i) => (
              <Line key={q.name} at={0.4 + i * 1.3}><Quote text={q.text} by={`${q.name}, về ${q.title}`} /></Line>
            ))}
          </div>
        </div>
      ),
    },
    me && {
      id: 'me',
      backdrop: me.favourite.movie.posterUrl,
      node: (
        <div className="flex flex-col items-center text-center">
          <Line at={0}><Kicker>Riêng gửi {me.name}</Kicker></Line>
          <Poster movie={me.favourite.movie} className="wrap-poster mt-5 w-[30vw] max-w-[160px]" />
          <Line at={0.7}><Headline>{me.favourite.movie.title}</Headline></Line>
          <Line at={1.1} className="mt-3 text-[17px] text-night-ink/70">
            Phim bạn cho điểm cao nhất năm nay: {fmt(me.favourite.score, 2)}.
          </Line>
          <Line at={2} className="mt-5 text-[17px] leading-relaxed">
            Bạn đã chấm {me.scored} phim{me.proposed > 0 && ` và rủ cả hội xem ${me.proposed} phim`}.
            {me.soulmate && ` Người hợp gu với bạn nhất là ${me.soulmate.name}, trung bình chỉ lệch ${fmt(me.soulmate.distance, 2)} điểm.`}
          </Line>
        </div>
      ),
    },
    {
      id: 'end',
      node: (
        <div className="text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {d.watched.map((m, i) => (
              <Line key={m.id} at={i * 0.12}><Poster movie={m} className="w-[32px] sm:w-[60px]" /></Line>
            ))}
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
            {credits.map(([role, name], i) => (
              <Line key={role} at={2.2 + i * 0.7}>
                <dt className="text-[13px] text-night-ink/60">{role}</dt>
                <dd className="text-[18px] font-bold">{name}</dd>
              </Line>
            ))}
          </dl>
          <Line at={5.4} className="mt-5 text-[17px] text-night-ink/70">Phim nào rồi cũng hết. May mà hội mình còn phần tiếp theo.</Line>
          <Line at={6.4}><h2 className="display mt-3 text-[clamp(38px,7vw,80px)]">Hẹn anh em {d.year + 1}</h2></Line>
        </div>
      ),
    },
  ].filter((s) => !!s);
}

export const Wrapped: React.FC<{ data: WrappedData; viewer?: string; onClose: () => void }> = ({ data, viewer, onClose }) => {
  useBackCloses(onClose);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(reducedMotion);
  const borrowedMusic = useRef(false);
  const slides = buildSlides(data, viewer, revealed);
  const last = slides.length - 1;
  const current = slides[Math.min(index, last)];

  const go = (step: number) => {
    // Rushing past the drum roll shows the winner instead of skipping it
    if (step > 0 && current.id === 'best' && !revealed) return setRevealed(true);
    // Leaving the cover is the user gesture browsers want before any music
    if (index === 0 && step > 0 && !soundtrack.playing && !soundtrack.getPreference() && !sounds.getIsMuted()) {
      borrowedMusic.current = soundtrack.start(false);
    }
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

  useEffect(() => () => {
    if (borrowedMusic.current) soundtrack.stop(false);
  }, []);

  // The film of the year: music steps back, three heartbeats, then the reveal
  useEffect(() => {
    if (current.id !== 'best' || revealed) return;
    soundtrack.duck(true);
    import('../utils/trophy').catch(() => {}); // fetched during the drum roll, ready for the reveal
    const timers = [600, 1600, 2600].map((ms) => setTimeout(() => sounds.playHeartbeat(), ms));
    timers.push(setTimeout(() => setRevealed(true), SUSPENSE_MS));
    return () => {
      timers.forEach(clearTimeout);
      soundtrack.duck(false);
    };
  }, [current.id, revealed]);

  useEffect(() => {
    if (current.id === 'best' && revealed) {
      sounds.playVintageWinnerFanfare();
      confetti({ particleCount: 140, spread: 100, origin: { y: 0.7 }, zIndex: 200, disableForReducedMotion: true });
    }
  }, [current.id, revealed]);

  // Portal: page effects put filters on <main>, which would trap a fixed overlay inside it
  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Wrapped ${data.year}`}
      className="on-night fixed inset-0 z-[100] isolate overflow-hidden flex flex-col bg-night text-night-ink overlay-enter outline-none"
    >
      {current.backdrop && (
        <img
          key={current.backdrop}
          src={current.backdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="overlay-enter absolute inset-0 -z-10 w-full h-full object-cover blur-3xl brightness-[0.3]"
        />
      )}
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
        <div key={current.id === 'best' ? `best-${revealed}` : current.id} className="enter min-h-full flex items-center justify-center px-5 sm:px-10 py-6" aria-live="polite">
          <div className="w-full max-w-4xl">{current.node}</div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-4 sm:px-8 pb-5 pt-3">
        <button className="btn" onClick={() => go(-1)} disabled={index === 0}>
          <ChevronLeft className="w-4 h-4" />
          Trước
        </button>
        <span className="num whitespace-nowrap text-[13px] text-night-ink/60">
          {index + 1} / {slides.length}
        </span>
        {index === last ? (
          <button className="btn btn-primary" onClick={onClose}>Hết phim</button>
        ) : (
          <button className="btn btn-primary" onClick={() => go(1)}>
            {index === 0 ? 'Chiếu phim' : 'Tiếp'}
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
};

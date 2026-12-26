import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Movie } from '../types/cinema';
import { computeAverage } from '../utils/judging';

const FRAME = 112; // px, matches .reel-frame width
const STEP = 20; // degrees between frames: 18 to a turn
const RISE = 11; // px climbed per frame, so the strip coils instead of closing into a ring
const RADIUS = FRAME / 2 / Math.tan((STEP / 2) * (Math.PI / 180));
const REACH = 15; // frames drawn on each side of the front one
const SKEW = Math.atan(RISE / FRAME);
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

// Every film the club has screened on one coiled strip, oldest to newest. Drag to run it.
// CSS 3D rather than WebGL: posters come from hosts that may not allow them as textures.
// Hidden from screen readers except the controls: the ranking below lists the same films.
export const FilmReel: React.FC<{ movies: Movie[]; sleeved: (m: Movie) => boolean; onPick: (m: Movie) => void }> = ({ movies, sleeved, onPick }) => {
  const films = [...movies].sort((a, b) => (a.watchedDate ?? '').localeCompare(b.watchedDate ?? ''));
  const last = films.length - 1;
  const stageRef = useRef<HTMLDivElement>(null);
  const coilRef = useRef<HTMLDivElement>(null);
  const run = useRef({ at: Math.max(0, last - 14), to: last, raf: 0, last });
  const [front, setFront] = useState(last);
  run.current.last = last;

  const place = () => {
    const at = run.current.at;
    [...coilRef.current!.children].forEach((el, i) => {
      const frame = el as HTMLElement, d = i - at;
      const seen = Math.abs(d) <= REACH;
      frame.style.display = seen ? '' : 'none';
      if (!seen) return;
      frame.style.transform = `translateY(${d * RISE}px) rotateY(${d * STEP}deg) translateZ(${RADIUS}px) skewY(${SKEW}rad)`;
      frame.style.opacity = String(Math.min(1, (REACH - Math.abs(d)) / 5));
      frame.style.setProperty('--shade', (0.42 * (1 - Math.cos((d * STEP * Math.PI) / 180))).toFixed(3));
    });
    setFront(Math.round(clamp(at, run.current.last)));
  };

  // Ease to a frame and stop there; nothing runs while the strip is still
  const rollTo = (to: number, ms = 130) => {
    const r = run.current;
    r.to = clamp(Math.round(to), r.last);
    cancelAnimationFrame(r.raf);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      r.at = r.to;
      return place();
    }
    let before = performance.now();
    r.raf = requestAnimationFrame(function tick(now) {
      r.at += (r.to - r.at) * (1 - Math.exp(-Math.max(0, now - before) / ms));
      before = now;
      if (Math.abs(r.to - r.at) < 0.002) r.at = r.to;
      else r.raf = requestAnimationFrame(tick);
      place();
    });
  };

  useLayoutEffect(place, [movies]);
  useEffect(() => {
    // The strip winds on to the newest film the first time it is seen
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      rollTo(run.current.last, 420);
    }, { threshold: 0.4 });
    seen.observe(stageRef.current!);
    return () => { seen.disconnect(); cancelAnimationFrame(run.current.raf); };
  }, []);

  const grab = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const stage = stageRef.current!, r = run.current;
    const hit = (e.target as HTMLElement).closest<HTMLElement>('.reel-frame');
    const index = hit ? [...coilRef.current!.children].indexOf(hit) : -1;
    const from = e.clientX, start = r.at;
    let x = from, when = e.timeStamp, speed = 0, dragged = false, tap = true;
    cancelAnimationFrame(r.raf);
    stage.setPointerCapture(e.pointerId);
    const off = new AbortController();
    stage.addEventListener('pointermove', (m) => {
      dragged ||= Math.abs(m.clientX - from) > 6;
      tap &&= !dragged && Math.abs(m.clientY - e.clientY) <= 6;
      if (!dragged) return;
      speed = (m.clientX - x) / Math.max(1, m.timeStamp - when);
      x = m.clientX;
      when = m.timeStamp;
      r.at = Math.min(r.last + 0.4, Math.max(-0.4, start - (x - from) / FRAME));
      place();
    }, { signal: off.signal });
    // The browser took a vertical swipe to scroll the page: not a tap on a frame
    stage.addEventListener('pointercancel', () => { off.abort(); rollTo(r.at); }, { signal: off.signal });
    stage.addEventListener('lostpointercapture', (up) => {
      off.abort();
      if (dragged) return rollTo(r.at - (up.timeStamp - when < 80 ? speed * 3 : 0), 260);
      if (!tap) return rollTo(r.at);
      if (index >= 0 && index === Math.round(r.at)) onPick(films[index]);
      rollTo(index >= 0 ? index : r.at);
    }, { signal: off.signal });
  };

  const film = films[clamp(front, last)];
  const score = computeAverage(film);
  return (
    <div className="mb-10">
      <div ref={stageRef} className="reel-stage" onPointerDown={grab} aria-hidden="true">
        <div ref={coilRef} className="reel-coil" style={{ transform: `translateZ(${-RADIUS}px) rotateX(-5deg)` }}>
          {films.map((m) => (
            <div key={m.id} className="reel-frame">
              <img src={m.posterUrl} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" />
              {sleeved(m) && <span className="witness-sleeve" />}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3">
        <button className="btn btn-sm" onClick={() => rollTo(run.current.to - 1)} disabled={front === 0} aria-label="Phim trước đó">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button className="w-[min(60vw,340px)] text-center hover:text-accent" onClick={() => onPick(film)} aria-label={`Xem ${film.title} trong bảng vàng`}>
          <span className="block font-bold truncate">{film.title}</span>
          <span className="block num text-[12px] text-ink-3">
            {film.watchedDate ? `Chiếu ${film.watchedDate}` : 'Đã chiếu'}{score !== null && ` · ${score.toFixed(2)}`}
          </span>
        </button>
        <button className="btn btn-sm" onClick={() => rollTo(run.current.to + 1)} disabled={front === last} aria-label="Phim sau đó">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Movie } from '../types/cinema';
import { computeAverage } from '../utils/judging';

const FRAME = 112; // px, matches .reel-frame width
const STEP = 20; // degrees between frames: 18 to a turn
const RISE = 11; // px climbed per frame, so the strip coils instead of closing into a ring
const RADIUS = FRAME / 2 / Math.tan((STEP / 2) * (Math.PI / 180));
const REACH = 15; // frames drawn on each side of the front one
const PACE = 4000; // ms per frame when the strip drifts by itself
const REST = 2500; // ms it stays put before drifting again
const SKEW = Math.atan(RISE / FRAME);
const mod = (n: number, size: number) => ((n % size) + size) % size;

// Every film the club has screened on one endless strip: after the newest comes the oldest again.
// CSS 3D rather than WebGL: posters come from hosts that may not allow them as textures.
// Hidden from screen readers except the controls: the ranking below lists the same films.
export const FilmReel: React.FC<{ movies: Movie[]; sleeved: (m: Movie) => boolean; onPick: (m: Movie) => void }> = ({ movies, sleeved, onPick }) => {
  const films = [...movies].sort((a, b) => (a.watchedDate ?? '').localeCompare(b.watchedDate ?? ''));
  const count = films.length;
  // A short list repeats, so the loop has no gap in view
  const strip = Array.from({ length: Math.ceil((2 * REACH + 1) / count) }, () => films).flat();
  const stageRef = useRef<HTMLDivElement>(null);
  const coilRef = useRef<HTMLDivElement>(null);
  const run = useRef({ at: count - 15, to: count - 1, raf: 0, count, timer: 0, drifting: false, seen: false, wound: false, hover: false, paused: false });
  const [front, setFront] = useState(count - 1);
  const [paused, setPaused] = useState(false);
  run.current.count = count;

  // Frames from the front one to frame i, the short way round the loop
  const away = (i: number) => {
    const size = coilRef.current!.children.length;
    return mod(i - run.current.at + size / 2, size) - size / 2;
  };

  const place = () => {
    [...coilRef.current!.children].forEach((el, i) => {
      const frame = el as HTMLElement, d = away(i);
      const seen = Math.abs(d) <= REACH;
      frame.style.display = seen ? '' : 'none';
      if (!seen) return;
      frame.style.transform = `translateY(${d * RISE}px) rotateY(${d * STEP}deg) translateZ(${RADIUS}px) skewY(${SKEW}rad)`;
      frame.style.opacity = String(Math.min(1, (REACH - Math.abs(d)) / 5));
      frame.style.setProperty('--shade', (0.42 * (1 - Math.cos((d * STEP * Math.PI) / 180))).toFixed(3));
    });
    setFront(mod(Math.round(run.current.at), run.current.count));
  };

  const halt = () => {
    const r = run.current;
    cancelAnimationFrame(r.raf);
    clearTimeout(r.timer);
    r.drifting = false;
  };

  // Drift slowly while on screen and nobody is touching it
  const drift = () => {
    const r = run.current;
    if (!r.seen || r.hover || r.paused || r.at !== r.to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    halt();
    r.drifting = true;
    let before = performance.now();
    r.raf = requestAnimationFrame(function tick(now) {
      r.at += Math.min(100, Math.max(0, now - before)) / PACE;
      r.to = Math.round(r.at);
      before = now;
      place();
      r.raf = requestAnimationFrame(tick);
    });
  };
  const rest = () => {
    clearTimeout(run.current.timer);
    run.current.timer = window.setTimeout(drift, REST);
  };
  const settle = () => { if (run.current.drifting) rollTo(run.current.at); };

  // Ease to a frame, stop there, then go back to drifting
  const rollTo = (to: number, ms = 130) => {
    const r = run.current;
    halt();
    r.to = Math.round(to);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      r.at = r.to;
      return place();
    }
    let before = performance.now();
    r.raf = requestAnimationFrame(function tick(now) {
      r.at += (r.to - r.at) * (1 - Math.exp(-Math.max(0, now - before) / ms));
      before = now;
      if (Math.abs(r.to - r.at) < 0.002) { r.at = r.to; rest(); }
      else r.raf = requestAnimationFrame(tick);
      place();
    });
  };

  useLayoutEffect(place, [movies]);
  useEffect(() => {
    // The strip winds on to the newest film the first time it is seen
    const seen = new IntersectionObserver(([entry]) => {
      const r = run.current;
      r.seen = entry.isIntersecting;
      if (!r.seen) return settle();
      if (r.wound) return rest();
      r.wound = true;
      rollTo(r.count - 1, 420);
    }, { threshold: 0.4 });
    seen.observe(stageRef.current!);
    return () => { seen.disconnect(); halt(); };
  }, []);

  const grab = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const stage = stageRef.current!, r = run.current;
    const hit = (e.target as HTMLElement).closest<HTMLElement>('.reel-frame');
    const index = hit ? [...coilRef.current!.children].indexOf(hit) : -1;
    const from = e.clientX, start = r.at;
    let x = from, when = e.timeStamp, speed = 0, dragged = false, tap = true;
    halt();
    stage.setPointerCapture(e.pointerId);
    const off = new AbortController();
    stage.addEventListener('pointermove', (m) => {
      dragged ||= Math.abs(m.clientX - from) > 6;
      tap &&= !dragged && Math.abs(m.clientY - e.clientY) <= 6;
      if (!dragged) return;
      speed = (m.clientX - x) / Math.max(1, m.timeStamp - when);
      x = m.clientX;
      when = m.timeStamp;
      r.at = start - (x - from) / FRAME;
      place();
    }, { signal: off.signal });
    // The browser took a vertical swipe to scroll the page: not a tap on a frame
    stage.addEventListener('pointercancel', () => { off.abort(); rollTo(r.at); }, { signal: off.signal });
    stage.addEventListener('lostpointercapture', (up) => {
      off.abort();
      if (dragged) return rollTo(r.at - (up.timeStamp - when < 80 ? speed * 3 : 0), 260);
      if (!tap) return rollTo(r.at);
      const steps = index >= 0 ? Math.round(away(index)) : 0;
      if (index >= 0 && steps === 0) onPick(strip[index]);
      rollTo(r.at + steps);
    }, { signal: off.signal });
  };

  const film = films[Math.min(front, count - 1)];
  const score = computeAverage(film);
  return (
    <div
      className="relative mb-10"
      onPointerEnter={() => { run.current.hover = true; settle(); }}
      onPointerLeave={() => { run.current.hover = false; rest(); }}
    >
      <div ref={stageRef} className="reel-stage" onPointerDown={grab} aria-hidden="true">
        <div ref={coilRef} className="reel-coil" style={{ transform: `translateZ(${-RADIUS}px) rotateX(-5deg)` }}>
          {strip.map((m, i) => (
            <div key={i} className="reel-frame">
              <img src={m.posterUrl} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" />
              {sleeved(m) && <span className="witness-sleeve" />}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3">
        <button className="btn btn-sm" onClick={() => rollTo(run.current.to - 1)} aria-label="Phim trước đó">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button className="w-[min(60vw,340px)] text-center hover:text-accent" onClick={() => onPick(film)} aria-label={`Xem ${film.title} trong bảng vàng`}>
          <span className="block font-bold truncate">{film.title}</span>
          <span className="block num text-[12px] text-ink-3">
            {film.watchedDate ? `Chiếu ${film.watchedDate}` : 'Đã chiếu'}{score !== null && ` · ${score.toFixed(2)}`}
          </span>
        </button>
        <button className="btn btn-sm" onClick={() => rollTo(run.current.to + 1)} aria-label="Phim sau đó">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      <button
        className="btn btn-sm absolute right-0 top-0 motion-reduce:hidden"
        onClick={() => {
          run.current.paused = !paused;
          setPaused(!paused);
          if (paused) rest(); else settle();
        }}
        aria-label={paused ? 'Cho cuộn phim tự quay' : 'Dừng cuộn phim tự quay'}
      >
        {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
      </button>
    </div>
  );
};

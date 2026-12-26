import React, { useEffect, useRef, useState } from 'react';
import { Movie } from '../types/cinema';
import { sounds } from '../utils/soundEffects';
import { startShader } from '../utils/shader';

const COUNT_FROM = 900, COUNT_MS = 850, REVEAL = COUNT_FROM + 3 * COUNT_MS, END = REVEAL + 4200;
const ROOM_WAIT = 2500; // slow network: play the flat show instead of keeping the club in the dark

// Projector light from above the screen: a cone of drifting smoke with dust glinting in it
const BEAM = `
uniform float time, power, width, height;
void main() {
  vec2 p = gl_FragCoord.xy / height;
  p.x -= 0.5 * width / height;
  float drop = 1.06 - p.y;
  float reach = min(0.62, 0.52 * width / height);
  float across = abs(p.x) / (0.03 + drop * reach);
  float cone = smoothstep(1.0, 0.55, across) * smoothstep(1.0, 0.15, drop);
  float smoke = 0.55 * noise(vec2(p.x * 5.0 + time * 0.12, p.y * 6.0 - time * 0.18))
              + 0.45 * noise(vec2(p.x * 14.0 - time * 0.2, p.y * 12.0 + time * 0.15));
  float rays = 0.65 + 0.35 * noise(vec2(p.x / (0.05 + drop) * 9.0, time * 0.5));
  float light = cone * (0.10 + 0.55 * smoke * smoke) * rays * (0.92 + 0.08 * noise(vec2(time * 14.0, 2.0)));
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float cell = 0.045 + n * 0.022;
    vec2 g = (p + vec2(sin(time * 0.3 + n) * 0.04, time * (0.012 + n * 0.008))) / cell;
    vec2 id = floor(g);
    float r = hash(id + n * 11.0);
    vec2 at = 0.25 + 0.5 * vec2(hash(id + 3.0), hash(id + 5.0));
    float mote = smoothstep(0.0024, 0.0004, length(fract(g) - at) * cell);
    light += step(0.6, r) * mote * cone * (0.35 + 0.65 * sin(time * 1.7 + r * 60.0) * sin(time * 1.7 + r * 60.0));
  }
  light = min(light * power, 1.0);
  gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * light, light);
}`;

// "Chốt phim": lights down, film leader 3-2-1, then the chosen film on the silver screen.
// Presentation only: the pick is already saved, so closing early loses nothing.
export const Premiere: React.FC<{ movie: Movie; onDone: () => void }> = ({ movie, onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const roomRef = useRef<HTMLCanvasElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [count, setCount] = useState(reduced ? 0 : 4); // 4 = dark room, 3-2-1 = leader, 0 = the film
  const [stage, setStage] = useState<'loading' | 'room' | 'flat'>(reduced ? 'flat' : 'loading');
  const theatreRef = useRef<typeof import('../utils/theatre') | null>(null);

  useEffect(() => {
    if (reduced) return;
    const settle = (next: 'room' | 'flat') => setStage((now) => (now === 'loading' ? next : now));
    const timer = setTimeout(() => settle('flat'), ROOM_WAIT);
    import('../utils/theatre').then((theatre) => { theatreRef.current = theatre; settle('room'); }, () => settle('flat'));
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDoneRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (stage === 'loading') return;
    let closeRoom: (() => void) | undefined;
    if (stage === 'room') {
      try {
        closeRoom = theatreRef.current!.openTheatre(roomRef.current!, screenRef.current!, COUNT_FROM, REVEAL);
      } catch {
        setStage('flat'); // no WebGL
        return;
      }
    }
    const timers = [setTimeout(() => onDoneRef.current(), reduced ? 3000 : END)];
    if (!reduced) {
      sounds.startProjectorWhir();
      [3, 2, 1].forEach((n, i) => timers.push(setTimeout(() => { setCount(n); sounds.playVintageSwitch(); }, COUNT_FROM + i * COUNT_MS)));
      timers.push(setTimeout(() => { setCount(0); sounds.playVintageWinnerFanfare(); }, REVEAL));
    }
    return () => {
      closeRoom?.();
      timers.forEach(clearTimeout);
      sounds.stopProjectorWhir();
    };
  }, [stage]);

  useEffect(() => {
    if (reduced || stage !== 'flat') return;
    const canvas = canvasRef.current!;
    // Soft light needs few pixels
    canvas.width = Math.round(window.innerWidth / 1.5);
    canvas.height = Math.round(window.innerHeight / 1.5);
    const gl = canvas.getContext('webgl');
    const paint = gl && startShader(gl, BEAM);
    if (!gl || !paint) return; // no beam: the rest of the show still plays
    gl.viewport(0, 0, canvas.width, canvas.height);
    const start = performance.now();
    let raf = requestAnimationFrame(function draw(now) {
      const t = Math.max(0, now - start);
      paint({ time: t / 1000, width: canvas.width, height: canvas.height, power: Math.min(1, Math.max(0, (t - 500) / 400)) });
      raf = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(raf);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [stage]);

  return (
    <div className="premiere fixed inset-0 z-[80] overflow-hidden text-night-ink" role="dialog" aria-modal="true" aria-label={`Đã chốt phim: ${movie.title}`} onClick={onDone}>
      <div ref={screenRef} className={`premiere-screen ${stage === 'room' ? 'is-room' : ''} ${count === 4 ? '' : 'is-lit'}`}>
        {count > 0 && count < 4 && (
          <div key={count} className="leader" aria-hidden="true">
            <span className="leader-sweep" />
            <span className="leader-ring" />
            <span className="leader-ring is-inner" />
            <span className="leader-num">{count}</span>
          </div>
        )}
        {count === 0 && (
          <div className="premiere-film">
            <img src={movie.posterUrl} alt="" referrerPolicy="no-referrer" className="premiere-backdrop" />
            <img src={movie.posterUrl} alt={movie.title} referrerPolicy="no-referrer" className="premiere-poster" />
            <div className="premiere-title">
              <span className="jp">ケッテイ</span>
              <p className="display">{movie.title}</p>
              <span className="num">{movie.year} · {movie.durationMinutes} phút</span>
            </div>
          </div>
        )}
      </div>
      {stage === 'room' && <canvas ref={roomRef} className="premiere-room" aria-hidden="true" />}
      {stage === 'flat' && !reduced && <canvas ref={canvasRef} className="premiere-beam" aria-hidden="true" />}
      {stage === 'flat' && <div className="premiere-seats" aria-hidden="true" />}
      <button ref={closeRef} type="button" onClick={onDone} className="absolute top-4 right-4 px-3 py-2 rounded-md text-[13px] font-semibold text-night-ink/60 hover:text-night-ink">
        Bỏ qua
      </button>
    </div>
  );
};

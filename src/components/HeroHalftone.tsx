import React, { useEffect, useRef } from 'react';
import { startShader } from '../utils/shader';

const FRAME_MS = 1000 / 30;

// Manga screentone in the theme's accent: dots swell and shrink as slow waves pass under them.
// Faint behind the headline (left), full on the right.
const HALFTONE = `
uniform float time, width, height, scale, wide, r, g, b;
void main() {
  vec2 px = gl_FragCoord.xy / scale;
  vec2 size = vec2(width, height) / scale;
  float cell = 13.0;
  mat2 turn = mat2(0.7071, 0.7071, -0.7071, 0.7071);
  vec2 q = turn * px / cell;
  vec2 mid = (floor(q) + 0.5) * cell * turn;
  vec2 p = mid / 420.0;
  float bend = noise(p * 1.6 + time * 0.05);
  float wave = 0.5 + 0.5 * sin(p.x * 3.2 - p.y * 4.4 + bend * 5.0 - time * 0.55);
  float tone = wave * (0.45 + 0.55 * noise(p * 2.6 - time * 0.08));
  vec2 uv = mid / size;
  tone *= mix(0.2, mix(0.04, 1.0, smoothstep(0.35, 0.85, uv.x)), wide);
  tone *= smoothstep(0.0, 0.3, uv.y) * smoothstep(1.0, 0.85, uv.y);
  float radius = 0.62 * sqrt(tone);
  float soft = 0.75 / (cell * scale);
  float dot = smoothstep(radius + soft, radius - soft, length(fract(q) - 0.5)) * step(0.08, radius);
  float alpha = dot * 0.34;
  gl_FragColor = vec4(vec3(r, g, b) * alpha, alpha);
}`;

export const HeroHalftone: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl');
    const paint = gl && startShader(gl, HALFTONE);
    if (!gl || !paint) return; // plain paper, as before
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ink = getComputedStyle(canvas); // live: follows theme changes
    const scale = Math.min(window.devicePixelRatio, 1.5);
    let visible = true, raf = 0, last = -FRAME_MS;

    const draw = (now: number) => {
      const [r, g, b] = ink.color.match(/[\d.]+/g)!.map((n) => Number(n) / 255);
      paint({ time: reduced ? 4 : now / 1000, width: canvas.width, height: canvas.height, scale, wide: window.innerWidth >= 1024 ? 1 : 0, r, g, b });
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 4) return;
      last = now;
      draw(now);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (visible && !reduced) raf = requestAnimationFrame(loop);
    };

    const sized = new ResizeObserver(() => {
      canvas.style.width = `${document.documentElement.clientWidth}px`; // 100vw would add a sideways scroll
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw(performance.now());
    });
    sized.observe(canvas.parentElement!);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
    seen.observe(canvas);
    // A still picture does not follow the theme by itself
    const themed = new MutationObserver(() => draw(performance.now()));
    if (reduced) themed.observe(document.documentElement, { attributes: true });

    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
      seen.disconnect();
      themed.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <canvas ref={ref} className="hero-halftone text-accent" aria-hidden="true" />;
};

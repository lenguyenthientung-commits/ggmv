import React, { useEffect, useRef, useState } from 'react';
import { sounds } from '../utils/soundEffects';
import { startShader } from '../utils/shader';

const JOKER = '/assets/joker.webp';
const HAND = 3; // rule 2.3, same as VETO_CARDS_PER_MONTH in server.ts

// One judge's hand: live jokers fanned out, burnt ones left as empty scorched slots
export const VetoHand: React.FC<{ judge: string; count: number; disabled: boolean; onVeto: () => void }> = ({ judge, count, disabled, onVeto }) => (
  <button
    type="button"
    onClick={onVeto}
    disabled={disabled || count <= 0}
    className="veto-hand"
    aria-label={`${judge} đốt một lá joker để veto, còn ${count} lá`}
  >
    <span className="flex justify-center" aria-hidden="true">
      {Array.from({ length: HAND }, (_, i) => (
        <span key={i} className={`veto-card ${i < count ? '' : 'is-burnt'} ${i === count - 1 ? 'is-next' : ''}`} style={{ rotate: `${(i - 1) * 10}deg`, translate: `0 ${Math.abs(i - 1) * 4}px` }}>
          {i < count && <img src={JOKER} alt="" />}
        </span>
      ))}
    </span>
    <span className="mt-3 block text-[13px] font-bold">{judge}</span>
    <span className="num block text-[11px] text-night-ink/60">{count > 0 ? `Còn ${count} lá` : 'Hết bài'}</span>
  </button>
);

// The stage is drawn at 1.5x; the card sits in its centre (332 x 504)
const STAGE_W = 720, STAGE_H = 960;
const IGNITE = 950, BURNT = 3100, MELT = 2100, MELTED = 4100, END = 4900;

// Fire: every pixel looks down a turbulent path for burning paper; what it finds is its heat,
// and heat is coloured like a hot body (dark red, orange, yellow, white).
const FRAGMENT = `
uniform sampler2D card, poster;
uniform float time, front, power, cold, shown, melt, lamp;
const vec2 SIZE = vec2(332.0, 504.0);

// When each point of the paper burns, 0 to 1: bottom to top with a ragged front
float order(vec2 q) {
  return 0.52 * q.y / SIZE.y + 0.30 * noise(q / 85.0 + 7.0) + 0.13 * noise(q / 30.0 + 31.0) + 0.05 * noise(q / 9.0);
}
float inside(vec2 q) {
  vec2 e = min(q, SIZE - q);
  return smoothstep(0.0, 3.0, min(e.x, e.y));
}

// The poster jams in the projector gate: it browns, blisters, and melts open from the middle onto the bare lamp
vec4 film(vec2 q) {
  const vec2 FRAME = vec2(440.0, 660.0);
  float on = step(0.0, q.x) * step(q.x, FRAME.x) * step(0.0, q.y) * step(q.y, FRAME.y);
  float reach = 0.62 * length((q - FRAME * 0.5) / FRAME * vec2(1.0, 1.25))
              + 0.26 * noise(q / 75.0 + 11.0) + 0.09 * noise(q / 24.0 + time * 0.5) + 0.03 * noise(q / 8.0);
  float d = reach - melt;
  float near = smoothstep(0.22, 0.0, d) * step(0.001, melt);
  vec2 warp = vec2(noise(q / 40.0 + time * 0.7), noise(q / 40.0 + 60.0 - time * 0.7)) - 0.5;
  vec3 c = texture2D(poster, (q + warp * 70.0 * near) / FRAME).rgb * 0.8;
  float blister = smoothstep(0.5, 0.8, 0.6 * noise(q / 19.0 + time * 0.9) + 0.4 * noise(q.yx / 8.0 - time * 0.6));
  c = mix(c, c * vec3(1.3, 0.62, 0.22) + vec3(0.10, 0.03, 0.0), near);
  c += vec3(0.6, 0.28, 0.05) * blister * near * smoothstep(0.02, 0.08, d);
  c = mix(c, vec3(0.05, 0.015, 0.0), smoothstep(0.055, 0.012, d) * step(0.001, melt));
  // The lamp is a round glow, so no poster-shaped slab is left once the film is gone
  float glow = lamp * smoothstep(0.52, 0.52 * lamp - 0.35, length((q - FRAME * 0.5) / FRAME));
  vec3 bulb = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.95, 0.82), smoothstep(0.0, -0.14, d)) * glow;
  float open = smoothstep(0.004, -0.004, d) * step(0.001, melt);
  return vec4(mix(c, bulb, open), mix(1.0, glow, open)) * on * shown;
}

void main() {
  vec2 p = gl_FragCoord.xy - vec2(194.0, 228.0);

  float heat = 0.0;
  float sway = noise(vec2(p.x / 75.0, p.y / 120.0 - time * 2.6)) - 0.5;
  float lick = noise(vec2(p.x / 26.0 + 50.0, p.y / 48.0 - time * 5.0)) - 0.5;
  float jitter = hash(gl_FragCoord.xy + time);
  for (int i = 0; i < 16; i++) {
    float k = (float(i) + jitter) / 16.0;
    float h = k * 250.0;
    vec2 q = p - vec2((sway * 0.8 + lick * 0.35) * h, h);
    float d = order(q) - front;
    heat += inside(q) * smoothstep(-0.07, -0.005, d) * smoothstep(0.05, 0.0, d) * (1.0 - k);
  }
  heat *= 0.30;
  float tongues = noise(vec2(p.x / 38.0, p.y / 75.0 - time * 4.2)) * 0.6
                + noise(vec2(p.x / 15.0, p.y / 32.0 - time * 7.0)) * 0.4;
  float c = clamp(heat * (0.35 + 1.5 * tongues) - 0.10 * tongues, 0.0, 1.0) * power;
  c = pow(c, 0.8);
  vec3 fire = vec3(1.7 * c, 1.35 * c * c, 0.9 * c * c * c * c);
  fire = mix(fire, fire.bgr, cold); // the last joker burns blue

  float d = order(p) - front;
  vec4 paper = texture2D(card, p / SIZE);
  float on = step(0.0, p.x) * step(p.x, SIZE.x) * step(0.0, p.y) * step(p.y, SIZE.y);
  float alpha = paper.a * on * smoothstep(-0.004, 0.002, d);
  vec3 col = paper.rgb;
  float fine = noise(p / 5.0);
  col = mix(col, col * vec3(0.72, 0.45, 0.22), smoothstep(0.17, 0.07, d + fine * 0.03)); // scorched
  col = mix(col, vec3(0.035, 0.025, 0.02) * (0.6 + fine), smoothstep(0.085, 0.035, d + fine * 0.025)); // charred
  col += mix(vec3(1.0, 0.32, 0.05), vec3(0.05, 0.4, 1.0), cold) * smoothstep(0.014, 0.0, d) * (0.6 + 0.9 * noise(p / 12.0 + time * 3.0)); // glowing rim
  col *= 1.0 + mix(vec3(0.35, 0.12, 0.0), vec3(0.0, 0.12, 0.35), cold) * smoothstep(0.35, 0.05, d) * power * (0.6 + 0.4 * noise(vec2(time * 9.0, 3.0))); // firelight
  col *= 1.0 - 0.75 * smoothstep(0.05, 0.6, c); // flames hide the paper, or they wash out on white

  // Smoke above the flames, then sparks carried by the same sway
  float smoke = noise(vec2(p.x / 90.0 + sway, p.y / 110.0 - time * 1.1)) * noise(vec2(p.x / 40.0, p.y / 55.0 - time * 1.6));
  float fireY = clamp((front - 0.24) / 0.52, 0.0, 1.0) * SIZE.y;
  smoke *= 0.30 * power * smoothstep(20.0, 200.0, p.y - fireY) * smoothstep(230.0, 60.0, abs(p.x - 166.0));

  vec3 sparks = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float cell = 34.0 + n * 14.0;
    vec2 g = vec2(p.x + sway * 46.0 + n * 17.0, p.y - time * (190.0 + n * 85.0)) / cell;
    vec2 id = floor(g);
    float r = hash(id + n * 9.0);
    vec2 at = 0.25 + 0.5 * vec2(hash(id + 3.0), hash(id + 5.0));
    float dist = length((fract(g) - at) * vec2(1.0, 0.65)) * cell;
    sparks += step(0.80, r) * smoothstep(2.6, 0.4, dist) * (0.5 + 0.5 * sin(time * 24.0 + r * 90.0)) * vec3(1.6, 0.75, 0.2);
  }
  sparks = mix(sparks, sparks.bgr, cold);
  sparks *= power * smoothstep(-20.0, 40.0, p.y - fireY) * smoothstep(420.0, 120.0, p.y - fireY) * smoothstep(210.0, 120.0, abs(p.x - 166.0));

  vec2 edge = min(gl_FragCoord.xy, vec2(${STAGE_W}.0, ${STAGE_H}.0) - gl_FragCoord.xy);
  float fade = smoothstep(0.0, 90.0, min(edge.x, edge.y));
  vec3 light = (fire + sparks) * fade;
  smoke *= fade * (1.0 - alpha);
  vec4 back = film(gl_FragCoord.xy - vec2(140.0, 170.0)) * (1.0 - alpha);
  back.rgb *= 1.0 - 0.75 * smoothstep(0.05, 0.6, c);
  vec3 rgb = min(col * alpha + back.rgb + vec3(0.42, 0.38, 0.36) * smoke + light, 1.0);
  gl_FragColor = vec4(rgb, clamp(max(alpha + back.a + smoke, max(light.r, max(light.g, light.b))), 0.0, 1.0));
}`;

// The vetoed film's poster cropped to its frame; null (joker burns alone) if it cannot be read in time
const loadPoster = (url: string) => new Promise<HTMLCanvasElement | null>((resolve) => {
  setTimeout(() => resolve(null), 1500);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onerror = () => resolve(null);
  img.onload = () => {
    const frame = document.createElement('canvas');
    frame.width = 440;
    frame.height = 660;
    const scale = Math.max(440 / img.width, 660 / img.height);
    frame.getContext('2d')!.drawImage(img, (440 - img.width * scale) / 2, (660 - img.height * scale) / 2, img.width * scale, img.height * scale);
    resolve(frame);
  };
  img.src = url;
});

// Full-screen moment: the joker flies in and burns, the vetoed film melts behind it, then onDone fires once
export const VetoBurn: React.FC<{ judge: string; left: number; posterUrl: string; onDone: () => void }> = ({ judge, left, posterUrl, onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  // No fire: reduced motion, or a device without WebGL
  const [still, setStill] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (still) {
      const timer = setTimeout(() => onDoneRef.current(), 1400);
      return () => clearTimeout(timer);
    }

    const gl = canvasRef.current!.getContext('webgl');
    let raf = 0;
    let gone = false;
    const posterReady = loadPoster(posterUrl);
    const img = new Image();
    img.onerror = () => setStill(true); // the veto is already spent: never block the re-spin
    img.onload = async () => {
      const poster = await posterReady;
      if (gone) return;
      const paint = gl && startShader(gl, FRAGMENT, { card: img, ...(poster && { poster }) });
      if (!paint) return setStill(true);
      const start = performance.now();
      let lit = false;
      const draw = (now: number) => {
        const t = Math.max(0, now - start);
        const ramp = (from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
        paint({
          time: t / 1000,
          front: 0.05 + 0.95 * ramp(IGNITE, BURNT),
          power: ramp(IGNITE, IGNITE + 270) * (1 - ramp(BURNT, BURNT + 700)),
          cold: left === 0 ? 1 : 0,
          shown: poster ? ramp(600, 900) : 0,
          melt: 1.05 * ramp(MELT, MELTED) ** 1.5,
          lamp: 1 - ramp(MELTED - 300, END - 100),
        });
        if (t >= IGNITE && !lit) {
          lit = true;
          sounds.playCardBurn();
        }
        if (t < END) raf = requestAnimationFrame(draw);
        else onDoneRef.current();
      };
      raf = requestAnimationFrame(draw);
    };
    img.src = JOKER;

    return () => {
      gone = true;
      img.onload = img.onerror = null;
      cancelAnimationFrame(raf);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [still]);

  return (
    <div className="fixed inset-0 z-[70] overflow-hidden overlay-enter bg-[rgb(8_7_6/0.92)] text-night-ink flex flex-col items-center justify-center" role="status">
      {still
        ? <img src={JOKER} alt="" className="w-[222px] mb-28 opacity-40" />
        : <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="veto-stage w-[480px] h-[640px] max-w-none shrink-0" aria-hidden="true" />}
      <div className="-mt-24 px-4 text-center">
        <p className="display text-[clamp(30px,6vw,52px)]">{judge} đốt joker!</p>
        <p className="num mt-2 text-[13px] text-night-ink/70">{left > 0 ? `Còn ${left} lá tháng này` : 'Hết sạch bài tháng này'}</p>
      </div>
    </div>
  );
};

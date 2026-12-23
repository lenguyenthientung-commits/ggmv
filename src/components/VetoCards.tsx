import React, { useEffect, useRef } from 'react';
import { sounds } from '../utils/soundEffects';

const JOKER = '/assets/joker.svg';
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

// Card pixels and stage pixels (shown at 2/3 size, so it stays sharp on high-DPI screens)
const W = 360, H = 504, STAGE_W = 720, STAGE_H = 960;
const LEFT = (STAGE_W - W) / 2, TOP = (STAGE_H - H) / 2;
const ENTER = 450, IGNITE = 800, BURNT = 2700, END = 3300;

// Order in which each pixel burns, 0 to 1: bottom to top, with a ragged noisy front
function burnField(): Float32Array {
  const field = new Float32Array(W * H);
  for (const [cell, weight] of [[90, 0.3], [34, 0.15], [11, 0.07]]) {
    const cols = Math.ceil(W / cell) + 2;
    const grid = Array.from({ length: cols * (Math.ceil(H / cell) + 2) }, Math.random);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++) {
      const gy = Math.floor(y / cell), fy = smooth(y / cell - gy);
      for (let x = 0; x < W; x++) {
        const gx = Math.floor(x / cell), fx = smooth(x / cell - gx);
        const i = gy * cols + gx;
        const top = grid[i] + (grid[i + 1] - grid[i]) * fx;
        const bottom = grid[i + cols] + (grid[i + cols + 1] - grid[i + cols]) * fx;
        field[y * W + x] += weight * (top + (bottom - top) * fy);
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) field[y * W + x] += 0.48 * (1 - y / H);
  return field;
}

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; flame: boolean }

// Full-screen moment: the joker flies in, burns away, then onDone fires once
export const VetoBurn: React.FC<{ judge: string; left: number; onDone: () => void }> = ({ judge, left, onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) {
      const timer = setTimeout(() => onDoneRef.current(), 1400);
      return () => clearTimeout(timer);
    }

    const ctx = canvasRef.current!.getContext('2d')!;
    const card = document.createElement('canvas');
    card.width = W;
    card.height = H;
    const cardCtx = card.getContext('2d', { willReadFrequently: true })!;
    const field = burnField();
    const sparks: Spark[] = [];
    let raf = 0;

    const img = new Image();
    img.onerror = () => onDoneRef.current(); // the veto is already spent: never block the re-spin
    img.onload = () => {
      cardCtx.drawImage(img, 0, 0, W, H);
      const source = cardCtx.getImageData(0, 0, W, H).data;
      const frame = cardCtx.createImageData(W, H);
      const start = performance.now();
      let last = start;
      let lit = false;

      const draw = (now: number) => {
        const t = now - start;
        const dt = Math.min(now - last, 50) / 1000;
        last = now;
        ctx.clearRect(0, 0, STAGE_W, STAGE_H);

        if (t >= IGNITE && !lit) {
          lit = true;
          sounds.playCardBurn();
        }

        if (t < BURNT) {
          if (lit) {
            const front = -0.12 + 1.12 * ((t - IGNITE) / (BURNT - IGNITE));
            const out = frame.data;
            for (let i = 0, p = 0; i < field.length; i++, p += 4) {
              const d = field[i] - front; // distance ahead of the fire
              if (d < 0 || source[p + 3] === 0) { out[p + 3] = 0; continue; }
              out[p + 3] = source[p + 3];
              if (d < 0.022) {
                out[p] = 255; out[p + 1] = 225 - d * 6000; out[p + 2] = 120 - d * 5000;
                if (Math.random() < 0.004) {
                  const flame = Math.random() < 0.6;
                  sparks.push({
                    x: LEFT + (i % W), y: TOP + Math.floor(i / W),
                    vx: (Math.random() - 0.5) * (flame ? 40 : 180), vy: -(flame ? 110 : 160) - Math.random() * 190,
                    age: 0, life: flame ? 0.3 + Math.random() * 0.4 : 0.6 + Math.random() * 0.9,
                    size: flame ? 22 + Math.random() * 34 : 2 + Math.random() * 3.5, flame,
                  });
                }
              } else {
                const keep = Math.min(1, (d - 0.022) / 0.13); // charred paper ahead of the fire
                out[p] = source[p] * keep; out[p + 1] = source[p + 1] * keep * keep; out[p + 2] = source[p + 2] * keep * keep;
              }
            }
            cardCtx.putImageData(frame, 0, 0);
          }
          const k = 1 - Math.pow(1 - Math.min(1, t / ENTER), 3);
          const shake = lit ? Math.sin(t / 28) * 1.6 : 0;
          ctx.save();
          ctx.globalAlpha = k;
          ctx.translate(STAGE_W / 2 + shake, STAGE_H / 2 + (1 - k) * 260);
          ctx.rotate((1 - k) * -0.7);
          ctx.scale(Math.cos((1 - k) * Math.PI) * (0.5 + 0.5 * k), 0.5 + 0.5 * k);
          ctx.drawImage(card, -W / 2, -H / 2);
          ctx.restore();
        }

        ctx.globalCompositeOperation = 'lighter';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.age += dt;
          if (s.age >= s.life) { sparks.splice(i, 1); continue; }
          s.x += (s.vx + Math.sin(now / 90 + i) * 30) * dt;
          s.y += s.vy * dt;
          const fade = 1 - s.age / s.life;
          const r = s.flame ? s.size * (0.35 + 0.65 * fade) : s.size;
          if (s.flame) {
            const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
            glow.addColorStop(0, `rgba(255, ${Math.round(90 + 110 * fade)}, 40, ${0.42 * fade})`);
            glow.addColorStop(1, 'rgba(200, 30, 0, 0)');
            ctx.fillStyle = glow;
          } else {
            ctx.fillStyle = `rgba(255, ${Math.round(110 + 110 * fade)}, 60, ${fade})`;
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';

        if (t < END) raf = requestAnimationFrame(draw);
        else onDoneRef.current();
      };
      raf = requestAnimationFrame(draw);
    };
    img.src = JOKER;

    return () => {
      img.onload = img.onerror = null;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] overflow-hidden overlay-enter bg-[rgb(8_7_6/0.88)] text-night-ink flex flex-col items-center justify-center" role="status">
      {reduced
        ? <img src={JOKER} alt="" className="w-[240px] mb-28 opacity-40" />
        : <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="w-[480px] h-[640px] max-w-none shrink-0" aria-hidden="true" />}
      <div className="-mt-24 px-4 text-center">
        <p className="display text-[clamp(30px,6vw,52px)]">{judge} đốt joker!</p>
        <p className="num mt-2 text-[13px] text-night-ink/70">{left > 0 ? `Còn ${left} lá tháng này` : 'Hết sạch bài tháng này'}</p>
      </div>
    </div>
  );
};

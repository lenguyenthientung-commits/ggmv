import React, { useEffect, useRef } from 'react';

const clamp = (n: number) => Math.max(-1, Math.min(1, n));
const NEAR = 170; // px from the face: tail speeds up

// The flat sprite cut into three moving parts. Points are sprite units (100 x 120).
const HEAD = '-5,-5 67,-5 67,25 62.8,31 64.3,38 64,48 60.5,52.5 54,58.8 47,58.6 18,58.6 13.5,58.6 6,54 -5,45';
const TAIL = '66.5,24 105,24 105,67 83,67 78,60 70,54 62.5,51 62.5,36 63.8,34';
const BODY = '-5,62 6.5,60 8.2,56.8 11,56.6 14,58 18,52 48,52 52,59 56,57.2 59.8,53 62,50 69,50 75,52.5 79.6,57.8 84.6,64.5 85.3,66 88,71 105,75 105,125 -5,125';
const Part: React.FC<{ id: string; points: string }> = ({ id, points }) => (
  <>
    <clipPath id={id}><polygon points={points} /></clipPath>
    <image href="/assets/shiba/shiba-plain.png" width="100" height="120" clipPath={`url(#${id})`} />
  </>
);

// Shiba at the door: watches the pointer, wags when it comes near, squints when petted, hops when clicked
export const ShibaPet: React.FC<{ className?: string }> = ({ className = '' }) => {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const pet = ref.current!;
      const box = pet.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width * 0.32);
      const dy = e.clientY - (box.top + box.height * 0.3);
      pet.style.setProperty('--look-x', clamp(dx / 320).toFixed(3));
      pet.style.setProperty('--look-y', clamp(dy / 260).toFixed(3));
      pet.classList.toggle('is-near', Math.hypot(dx, dy) < NEAR);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true }); // touch: look at the tap
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  const hop = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current!.firstElementChild!.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.08, 0.88)', offset: 0.18 },
        { transform: 'translateY(-26px) scale(0.96, 1.05)', offset: 0.5 },
        { transform: 'scale(1.06, 0.92)', offset: 0.82 },
        { transform: 'none' },
      ],
      { duration: 480, easing: 'ease-out' },
    );
  };

  return (
    <button ref={ref} type="button" onClick={hop} className={`shiba-pet ${className}`} aria-label="Xoa đầu Shiba">
      <svg viewBox="0 0 100 120" aria-hidden="true">
        <g className="shiba-tail"><Part id="shiba-tail" points={TAIL} /></g>
        {/* outline colour behind the neck, so a tilted head never opens a gap */}
        <ellipse cx="33" cy="52" rx="23" ry="7" fill="#260f08" />
        <path d="M62.5 45 L53 57" stroke="#260f08" strokeWidth="4" />
        <Part id="shiba-body" points={BODY} />
        <g className="shiba-head">
          <Part id="shiba-head" points={HEAD} />
          {[[19.8, 33.9], [42.7, 36]].map(([x, y]) => (
            <g key={x}>
              <ellipse cx={x} cy={y} rx="3.8" ry="4.3" fill="#260f08" />
              <circle className="shiba-glint" cx={x} cy={y - 0.6} r="1.5" fill="#fff" />
              <g className="shiba-shut">
                <ellipse cx={x} cy={y} rx="4.5" ry="4.9" fill="#fba530" />
                <path d={`M${x - 3.6} ${y + 1.2} Q${x} ${y - 4} ${x + 3.6} ${y + 1.2}`} fill="none" stroke="#260f08" strokeWidth="1.9" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>
      </svg>
    </button>
  );
};

import React from 'react';

// The club's mascot: one sprite for every appearance, with outfits drawn on top (viewBox units match the sprite).
const LINE = { stroke: '#260f08', strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

interface ShibaProps {
  size?: number;
  outfit?: 'plain' | 'usher' | 'lobby';
  look?: { x: number; y: number }; // -1..1, where the usher's eyes point
  className?: string;
}

const UsherOutfit: React.FC<{ look: { x: number; y: number } }> = ({ look }) => (
  <>
    {/* Eyes repainted over the sprite's so the glint can follow the pointer */}
    {[[19.8, 33.9], [42.7, 36]].map(([x, y]) => (
      <g key={x}>
        <ellipse cx={x} cy={y} rx="3.7" ry="4.2" fill="#260f08" />
        <circle cx={x + 0.4 + look.x * 1.5} cy={y - 1.3 + look.y * 1.3} r="1.4" fill="#fff" />
      </g>
    ))}
    <g {...LINE}>
      <path d="M27 13.5 Q27 1.5 38 1.5 Q49 1.5 49 14.5 Z" fill="#c8201f" />
      <path d="M34 2.5 Q31.5 7 32 13 M42 2.5 Q44.5 7 44 13.5" fill="none" strokeWidth="1" />
      <circle cx="38" cy="1" r="1.6" fill="#f6c453" />
      <path d="M25.5 12.5 Q38 9.5 50.5 13.5 L50 17.5 Q38 13.5 26 16.5 Z" fill="#f6c453" />
      <path d="M29 63.5 L17.5 57.5 Q15.5 64 18 70.5 Z M31 63.5 L42.5 57.5 Q44.5 64 42 70.5 Z" fill="#c8201f" />
      <rect x="26.8" y="60.3" width="6.4" height="6.6" rx="1.8" fill="#c8201f" />
    </g>
  </>
);

const LobbyOutfit: React.FC = () => (
  <g {...LINE}>
    <path d="M10 59 Q20 63 31 63 Q46 63 54 58 L62.5 51 Q73 50.5 80 58.5 Q86.5 68 85 79 Q70 85 54.5 81 L52 90 Q45 94 37.5 90 L35 87 L27.5 88 Q20 92 13.8 89.5 Q10 80 10.5 69 Q7 64 10 59 Z" fill="#6d3fb0" />
    <path d="M13.8 89.5 Q20 92 27.5 88 L27.2 84.5 Q20 88 12.8 85.5 Z M37.5 90 Q45 94 52 90 L53 86 Q45 90 36.8 86 Z" fill="#fdebcf" />
    <path d="M55 81 L56.5 73" fill="none" />
    <path d="M10 58.5 Q20 63 31 63 Q46 63 54 58 L55 63 Q45 69 33 68.5 L30.5 72 L28 68.5 Q18 68 9.5 64 Z" fill="#fdebcf" />
    <circle cx="31" cy="76.5" r="1.7" fill="#f6c453" strokeWidth="1" />
    <circle cx="31" cy="82.5" r="1.7" fill="#f6c453" strokeWidth="1" />
    <path d="M28 12.5 L25.5 3 Q38 -4 51.5 4 L48.5 13.5 Z" fill="#6d3fb0" />
    <path d="M27 9 Q38 5.5 49.5 10 L49 14 Q38 9.5 27.5 13 Z" fill="#fdebcf" strokeWidth="1.2" />
    <path d="M26 13 Q38 9 50.5 14 Q50 18 47 18.5 Q38 14 29 17 Q26 16.5 26 13 Z" fill="#4d2a80" />
  </g>
);

export const Shiba: React.FC<ShibaProps> = ({ size = 88, outfit = 'plain', look = { x: 0, y: 0 }, className = '' }) => (
  <span className={`relative block ${className}`} style={{ width: size }} aria-hidden="true">
    <img src="/assets/shiba/shiba-plain.png" alt="" width={size} height={size * 1.2} draggable={false} className="block w-full h-auto" />
    {outfit !== 'plain' && (
      <svg viewBox="0 0 100 120" className="absolute inset-0 w-full h-full overflow-visible">
        {outfit === 'usher' ? <UsherOutfit look={look} /> : <LobbyOutfit />}
      </svg>
    )}
  </span>
);

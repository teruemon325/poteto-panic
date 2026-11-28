import { useId } from 'react';
import type { PotatoKind } from './game';

const BODY = 'M20,50 C20,30 40,20 60,20 C80,20 90,40 90,60 C90,80 70,90 40,90 C20,90 10,70 20,50';

// Four-point sparkle centred on (x, y).
const sparkle = (x: number, y: number, r: number) =>
  `M${x},${y - r} L${x + r * 0.3},${y - r * 0.3} L${x + r},${y} L${x + r * 0.3},${y + r * 0.3} ` +
  `L${x},${y + r} L${x - r * 0.3},${y + r * 0.3} L${x - r},${y} L${x - r * 0.3},${y - r * 0.3} Z`;

export function PotatoArt({ kind, className }: { kind: PotatoKind; className?: string }) {
  const gradientId = useId();

  if (kind === 'golden') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF6B0" />
            <stop offset="45%" stopColor="#FFC400" />
            <stop offset="100%" stopColor="#E08E00" />
          </linearGradient>
        </defs>
        <path d={BODY} fill={`url(#${gradientId})`} stroke="#B8860B" strokeWidth="4" />
        <ellipse cx="45" cy="38" rx="14" ry="6" fill="#fff" opacity="0.7" transform="rotate(-25 45 38)" />
        <circle cx="65" cy="62" r="3" fill="#B8860B" opacity="0.5" />
        <circle cx="42" cy="74" r="3" fill="#B8860B" opacity="0.5" />
        <path d={sparkle(86, 18, 11)} fill="#FFF" stroke="#FFC400" strokeWidth="2" />
        <path d={sparkle(14, 80, 8)} fill="#FFF" stroke="#FFC400" strokeWidth="2" />
      </svg>
    );
  }

  if (kind === 'rotten') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        {/* stink lines */}
        <path d="M38,16 q-5,-4 0,-8 q5,-4 0,-8" fill="none" stroke="#6B8E23" strokeWidth="3" strokeLinecap="round" />
        <path d="M58,14 q-5,-4 0,-8 q5,-4 0,-8" fill="none" stroke="#6B8E23" strokeWidth="3" strokeLinecap="round" />
        <path d={BODY} fill="#8B6B4A" stroke="#4E3B28" strokeWidth="4" />
        <circle cx="72" cy="70" r="8" fill="#7CB342" opacity="0.85" />
        <circle cx="30" cy="68" r="6" fill="#7CB342" opacity="0.85" />
        <circle cx="66" cy="32" r="5" fill="#9C6BB5" opacity="0.8" />
        {/* x_x face */}
        <path d="M38,46 l8,8 M46,46 l-8,8 M60,46 l8,8 M68,46 l-8,8" stroke="#2B1D12" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M42,70 q5,-5 10,0 q5,5 10,0" fill="none" stroke="#2B1D12" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path d={BODY} fill="#FFD700" stroke="#DAA520" strokeWidth="4" />
      <circle cx="35" cy="45" r="3" fill="#DAA520" opacity="0.6" />
      <circle cx="65" cy="35" r="3" fill="#DAA520" opacity="0.6" />
      <circle cx="75" cy="65" r="3" fill="#DAA520" opacity="0.6" />
      <circle cx="45" cy="75" r="3" fill="#DAA520" opacity="0.6" />
    </svg>
  );
}

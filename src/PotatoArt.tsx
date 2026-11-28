import { useId } from 'react';
import type { VarietyId } from './varieties';

const BODY = 'M20,50 C20,30 40,20 60,20 C80,20 90,40 90,60 C90,80 70,90 40,90 C20,90 10,70 20,50';
const LONG_BODY = 'M14,60 C10,44 26,30 50,28 C74,26 92,36 90,52 C88,68 70,76 48,76 C28,76 16,72 14,60';
const SMALL_BODY = 'M28,52 C28,36 42,28 56,28 C72,28 80,42 80,56 C80,72 66,80 50,80 C34,80 28,68 28,52';

// Four-point sparkle centred on (x, y).
const sparkle = (x: number, y: number, r: number) =>
  `M${x},${y - r} L${x + r * 0.3},${y - r * 0.3} L${x + r},${y} L${x + r * 0.3},${y + r * 0.3} ` +
  `L${x},${y + r} L${x - r * 0.3},${y + r * 0.3} L${x - r},${y} L${x - r * 0.3},${y - r * 0.3} Z`;

const Eyes = ({ fill, spots }: { fill: string; spots: [number, number][] }) => (
  <>{spots.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="3" fill={fill} opacity="0.6" />)}</>
);

export function PotatoArt({ kind, className }: { kind: VarietyId; className?: string }) {
  const id = useId();

  switch (kind) {
    case 'golden':
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF6B0" />
              <stop offset="45%" stopColor="#FFC400" />
              <stop offset="100%" stopColor="#E08E00" />
            </linearGradient>
          </defs>
          <path d={BODY} fill={`url(#${id})`} stroke="#B8860B" strokeWidth="4" />
          <ellipse cx="45" cy="38" rx="14" ry="6" fill="#fff" opacity="0.7" transform="rotate(-25 45 38)" />
          <circle cx="65" cy="62" r="3" fill="#B8860B" opacity="0.5" />
          <circle cx="42" cy="74" r="3" fill="#B8860B" opacity="0.5" />
          <path d={sparkle(86, 18, 11)} fill="#FFF" stroke="#FFC400" strokeWidth="2" />
          <path d={sparkle(14, 80, 8)} fill="#FFF" stroke="#FFC400" strokeWidth="2" />
        </svg>
      );

    case 'rotten':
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

    case 'mayqueen':
      // Long and smooth, pale skin.
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <path d={LONG_BODY} fill="#F6DDA8" stroke="#C9A05A" strokeWidth="4" transform="rotate(-18 50 52)" />
          <ellipse cx="38" cy="44" rx="10" ry="4" fill="#fff" opacity="0.5" transform="rotate(-30 38 44)" />
          <Eyes fill="#B98A3E" spots={[[30, 58], [52, 50], [70, 44], [58, 64]]} />
        </svg>
      );

    case 'kitaakari':
      // Round and yellow with red-ringed eyes; cut side shows the yellow inside.
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <path d={BODY} fill="#EFCB7A" stroke="#B98A3E" strokeWidth="4" />
          <path d="M58,22 C78,22 89,40 89,58 L60,58 Z" fill="#FFE45C" stroke="#B98A3E" strokeWidth="3" strokeLinejoin="round" />
          {[[35, 48], [42, 74], [70, 72]].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="5" fill="#E35D6A" opacity="0.55" />
              <circle cx={cx} cy={cy} r="2.5" fill="#8C3B2E" />
            </g>
          ))}
        </svg>
      );

    case 'murasaki':
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <path d={BODY} fill="#5B2A86" stroke="#2E1247" strokeWidth="4" />
          <ellipse cx="46" cy="38" rx="13" ry="5" fill="#fff" opacity="0.35" transform="rotate(-25 46 38)" />
          <Eyes fill="#C9A7E8" spots={[[35, 55], [65, 40], [75, 66], [45, 76]]} />
        </svg>
      );

    case 'inca':
      // Small, chestnut-sweet; the cut shows deep orange flesh.
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <path d={SMALL_BODY} fill="#C8975A" stroke="#7A5428" strokeWidth="4" />
          <path d="M56,30 C70,30 80,42 80,56 L56,56 Z" fill="#FFA62B" stroke="#7A5428" strokeWidth="3" strokeLinejoin="round" />
          <Eyes fill="#6B4520" spots={[[38, 50], [46, 70], [66, 70]]} />
          <path d={sparkle(84, 24, 8)} fill="#FFF" stroke="#FFA62B" strokeWidth="2" />
        </svg>
      );

    case 'legend':
      // Rainbow-shimmering potato with a crown.
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE0F0" />
              <stop offset="35%" stopColor="#FFD36E" />
              <stop offset="65%" stopColor="#9BE7C4" />
              <stop offset="100%" stopColor="#A5B4FC" />
            </linearGradient>
          </defs>
          <path d={BODY} transform="translate(0 6)" fill={`url(#${id})`} stroke="#B45309" strokeWidth="4" />
          <ellipse cx="45" cy="46" rx="14" ry="6" fill="#fff" opacity="0.75" transform="rotate(-25 45 46)" />
          {/* crown */}
          <path d="M38,26 L40,8 L50,18 L58,4 L64,18 L74,8 L74,28 Z" fill="#FACC15" stroke="#B45309" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="58" cy="18" r="3" fill="#EF4444" />
          <path d={sparkle(14, 30, 9)} fill="#FFF" stroke="#F472B6" strokeWidth="2" />
          <path d={sparkle(90, 84, 9)} fill="#FFF" stroke="#60A5FA" strokeWidth="2" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
          <path d={BODY} fill="#FFD700" stroke="#DAA520" strokeWidth="4" />
          <Eyes fill="#DAA520" spots={[[35, 45], [65, 35], [75, 65], [45, 75]]} />
        </svg>
      );
  }
}

// Speaker portraits for story dialogue.
export function CrowArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <ellipse cx="50" cy="60" rx="32" ry="30" fill="#1F2937" />
      <path d="M22,60 C10,50 10,76 26,80" fill="#111827" />
      <path d="M78,60 C90,50 90,76 74,80" fill="#111827" />
      {/* crown */}
      <path d="M32,32 L34,14 L44,24 L50,10 L56,24 L66,14 L68,32 Z" fill="#FACC15" stroke="#92400E" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="40" cy="52" r="7" fill="#fff" />
      <circle cx="60" cy="52" r="7" fill="#fff" />
      <circle cx="42" cy="53" r="3.5" fill="#111" />
      <circle cx="58" cy="53" r="3.5" fill="#111" />
      <path d="M33,42 L46,47 M67,42 L54,47" stroke="#111" strokeWidth="3" strokeLinecap="round" />
      <path d="M42,62 L58,62 L50,76 Z" fill="#F59E0B" stroke="#92400E" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CrowArt } from '../PotatoArt';
import { SPEAKER_NAMES, type Line, type Speaker } from '../story';

const AVATARS: Record<Exclude<Speaker, 'narrator' | 'crow'>, string> = {
  grandma: '👵',
  villager: '🧑‍🌾',
  kid: '👦',
};

function Avatar({ speaker }: { speaker: Speaker }) {
  if (speaker === 'narrator') return null;
  return (
    <div className="shrink-0 w-16 h-16 rounded-full bg-white border-4 border-orange-200 flex items-center justify-center text-4xl shadow">
      {speaker === 'crow' ? <CrowArt className="w-12 h-12" /> : AVATARS[speaker]}
    </div>
  );
}

// Story scene: one line at a time; tap anywhere on the box to go on.
export function DialogScreen({ heading, lines, goal, finalLabel, onDone, onAdvance }: {
  heading: string;
  lines: Line[];
  goal?: string;
  finalLabel: string;
  onDone: () => void;
  onAdvance?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const line = lines[index];
  const isLast = index === lines.length - 1;

  const next = () => {
    if (isLast) return;
    onAdvance?.();
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      // A focused button already reacts to Enter/Space by itself.
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (isLast) onDone(); else next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    // Tapping anywhere on the scene also goes to the next line.
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 bg-black/10" onClick={next}>
      <div className="flex items-start justify-between">
        <motion.p
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white/90 rounded-full px-4 py-1.5 text-sm font-black text-orange-600 shadow"
        >
          {heading}
        </motion.p>
        {!isLast && (
          <button
            // Jump to the last line, so the goal and the start button are still shown.
            onClick={(e) => { e.stopPropagation(); setIndex(lines.length - 1); }}
            className="bg-white/80 rounded-full px-3 py-1.5 text-xs font-bold text-gray-500 shadow hover:bg-white"
          >
            スキップ ▶▶
          </button>
        )}
      </div>

      <div className="w-full max-w-md mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -8, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={`bg-white rounded-3xl shadow-2xl p-5 ${isLast ? '' : 'cursor-pointer'}`}
          >
            <div className="flex gap-3 items-start">
              <Avatar speaker={line.speaker} />
              <div className="flex-1 min-w-0">
                {line.speaker !== 'narrator' && (
                  <p className="text-sm font-black text-orange-500 mb-1">{SPEAKER_NAMES[line.speaker]}</p>
                )}
                <p className={`leading-relaxed ${line.speaker === 'narrator' ? 'text-gray-600 italic' : 'text-gray-800 font-bold'}`}>
                  {line.text}
                </p>
              </div>
            </div>
            {isLast ? (
              <div className="mt-4">
                {goal && (
                  <p className="mb-3 bg-orange-50 border-2 border-orange-200 rounded-2xl py-2 px-3 font-bold text-orange-700 text-sm">
                    🎯 目標：{goal}
                  </p>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); onDone(); }}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-3 rounded-2xl shadow-md active:scale-95 transition-transform"
                >
                  {finalLabel}
                </button>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-3">
                {/* How far along the scene is */}
                <span className="flex gap-1.5 shrink-0" aria-label={`${index + 1} / ${lines.length}`}>
                  {lines.map((_, i) => (
                    <span key={i} className={`w-2 h-2 rounded-full ${i <= index ? 'bg-orange-400' : 'bg-gray-200'}`} />
                  ))}
                </span>
                <button
                  autoFocus
                  onClick={(e) => { e.stopPropagation(); next(); }}
                  className="flex-1 bg-orange-100 hover:bg-orange-200 text-orange-600 font-black py-3 rounded-2xl border-2 border-orange-300 active:scale-95 transition-transform flex items-center justify-center gap-2"
                >
                  つぎへ
                  <motion.span
                    aria-hidden="true"
                    animate={{ x: [0, 5, 0] }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    ▶
                  </motion.span>
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

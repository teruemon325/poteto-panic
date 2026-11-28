import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';

// Dimmed full-area overlay with a centered white card.
export function Panel({ children, dim = 'bg-black/40', className = '' }: {
  children: ReactNode;
  dim?: string;
  className?: string;
}) {
  return (
    <div className={`absolute inset-0 ${dim} backdrop-blur-sm flex items-center justify-center z-30 p-4`}>
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={`relative bg-white p-6 sm:p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function BackButton({ onClick, label = 'もどる' }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="absolute left-3 top-3 flex items-center gap-0.5 text-sm font-bold text-gray-400 hover:text-pink-500 px-2 py-1 rounded-lg"
    >
      <ChevronLeft size={18} /> {label}
    </button>
  );
}

export function Stars({ count, max = 3, className = 'text-xl' }: { count: number; max?: number; className?: string }) {
  return (
    <span className={`tracking-tight ${className}`} aria-label={`星${count}つ`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < count ? 'text-yellow-400' : 'text-gray-300'}>★</span>
      ))}
    </span>
  );
}

// Keep timing and hit validation independent of React rendering and exit animations.
export const GAME_DURATION_MS = 30_000;

// Taps landing on the result screen right after time-up are ignored for this long,
// so a player still tapping potatoes doesn't hit "retry" or "change level" by accident.
export const GAME_OVER_INPUT_LOCK_MS = 800;

// Normal difficulty speeds up once this many seconds remain.
export const SPEED_UP_AT_SECONDS = 15;

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyRule {
  spawnRate: number;
  lifetime: number;
  size: number;
  speedUp?: { spawnRate: number; lifetime: number };
}

export const DIFFICULTY_RULES: Record<Difficulty, DifficultyRule> = {
  easy: { spawnRate: 1000, lifetime: 2000, size: 80 },
  normal: { spawnRate: 800, lifetime: 1500, size: 70, speedUp: { spawnRate: 550, lifetime: 1100 } },
  hard: { spawnRate: 300, lifetime: 600, size: 50 },
};

export function remainingSeconds(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function collectPotato(
  targets: Map<number, number>,
  id: number,
  deadline: number,
  now: number,
) {
  const expiresAt = targets.get(id);
  targets.delete(id);
  return expiresAt !== undefined && now < expiresAt && now < deadline;
}

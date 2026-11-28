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

// Highest score a round can accept. Must match the limits in firestore.rules
// (checked by game.test.ts) and stay at or above maxPossibleScore().
export const MAX_SCORE: Record<Difficulty, number> = { easy: 30, normal: 50, hard: 100 };

// Each potato scores at most once, so the number of spawns bounds the score.
export function maxPossibleScore(rule: DifficultyRule) {
  if (!rule.speedUp) return Math.floor((GAME_DURATION_MS - 1) / rule.spawnRate);
  const speedUpAt = GAME_DURATION_MS - SPEED_UP_AT_SECONDS * 1000;
  return Math.floor((speedUpAt - 1) / rule.spawnRate) +
    Math.floor((GAME_DURATION_MS - speedUpAt - 1) / rule.speedUp.spawnRate);
}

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

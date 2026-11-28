// Keep timing, scoring and hit validation independent of React rendering and exit animations.
export const GAME_DURATION_MS = 30_000;

// Taps landing on the result screen right after time-up are ignored for this long,
// so a player still tapping potatoes doesn't hit "retry" or "change level" by accident.
export const GAME_OVER_INPUT_LOCK_MS = 800;

// "3, 2, 1" before each round; each number stays on screen this long.
export const COUNTDOWN_FROM = 3;
export const COUNTDOWN_STEP_MS = 800;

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

// --- Targets -----------------------------------------------------------------

export type PotatoKind = 'normal' | 'golden' | 'rotten';

export const KIND_POINTS: Record<PotatoKind, number> = { normal: 1, golden: 3, rotten: -2 };
export const GOLDEN_CHANCE = 0.08;
export const ROTTEN_CHANCE = 0.15;

// `roll` is a uniform random number in [0, 1).
export function pickKind(roll: number): PotatoKind {
  if (roll < GOLDEN_CHANCE) return 'golden';
  if (roll < GOLDEN_CHANCE + ROTTEN_CHANCE) return 'rotten';
  return 'normal';
}

// --- Combo -------------------------------------------------------------------

// Good hits closer together than this keep the combo going.
export const COMBO_WINDOW_MS = 1500;

export interface ComboState {
  count: number;
  lastHitAt: number;
}

export const NO_COMBO: ComboState = { count: 0, lastHitAt: -Infinity };

export function comboBonus(count: number) {
  if (count >= 10) return 2;
  if (count >= 5) return 1;
  return 0;
}

export interface HitResult {
  points: number;
  combo: ComboState;
}

// A good potato extends (or restarts) the combo and earns its bonus;
// a rotten one costs points and breaks the combo.
export function scoreHit(kind: PotatoKind, combo: ComboState, now: number): HitResult {
  if (kind === 'rotten') return { points: KIND_POINTS.rotten, combo: NO_COMBO };
  const count = now - combo.lastHitAt <= COMBO_WINDOW_MS ? combo.count + 1 : 1;
  return { points: KIND_POINTS[kind] + comboBonus(count), combo: { count, lastHitAt: now } };
}

// Scores never go below zero.
export function applyPoints(score: number, points: number) {
  return Math.max(0, score + points);
}

// --- Timing ------------------------------------------------------------------

export function remainingSeconds(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

// A potato fades out over this long once its time is up...
export const EXIT_ANIMATION_MS = 150;
// ...and a tap still counts while it is visibly fading (plus one cleanup tick),
// so a potato that is still on screen never swallows a tap.
export const EXPIRY_GRACE_MS = 200;

// `targets` maps each potato id to the time it starts disappearing.
export function collectPotato(
  targets: Map<number, number>,
  id: number,
  deadline: number,
  now: number,
) {
  const expiresAt = targets.get(id);
  targets.delete(id);
  return expiresAt !== undefined && now < expiresAt + EXPIRY_GRACE_MS && now < deadline;
}

// Keep timing and hit validation independent of React rendering and exit animations.
export const GAME_DURATION_MS = 30_000;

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

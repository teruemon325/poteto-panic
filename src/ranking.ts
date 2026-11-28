// On-device ranking: scores live in this browser's localStorage, so no server or API key is needed.
import { DIFFICULTY_RULES, type Difficulty } from './game';

export const RANKING_SIZE = 10; // per difficulty
const SCORES_KEY = 'poteto-panic:scores:v1';
const BEST_KEY = 'poteto-panic:best:v1';

export interface ScoreEntry {
  id: string;
  playerName: string;
  score: number;
  difficulty: Difficulty;
  date: string; // YYYY-MM-DD, local time
}

export type BestScores = Record<Difficulty, number>;

const DIFFICULTIES = Object.keys(DIFFICULTY_RULES) as Difficulty[];

const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === 'string' && Object.hasOwn(DIFFICULTY_RULES, value);

const isScore = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

export function isScoreEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.id === 'string' &&
    typeof e.playerName === 'string' &&
    isScore(e.score) &&
    isDifficulty(e.difficulty) &&
    typeof e.date === 'string';
}

// Keeps the top RANKING_SIZE of each difficulty, highest first; ties keep the earlier record ahead.
function trimPerDifficulty(entries: ScoreEntry[]) {
  const sorted = [...entries].sort((a, b) => b.score - a.score); // stable sort
  const counts: Partial<Record<Difficulty, number>> = {};
  return sorted.filter((e) => {
    counts[e.difficulty] = (counts[e.difficulty] ?? 0) + 1;
    return counts[e.difficulty]! <= RANKING_SIZE;
  });
}

export function insertScore(ranking: ScoreEntry[], entry: ScoreEntry) {
  return trimPerDifficulty([...ranking, entry]);
}

export function rankingFor(ranking: ScoreEntry[], difficulty: Difficulty) {
  return ranking.filter((e) => e.difficulty === difficulty);
}

export function parseRanking(raw: string | null): ScoreEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? trimPerDifficulty(data.filter(isScoreEntry)) : [];
  } catch {
    return [];
  }
}

export function localDateString(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Storage can be unavailable (private mode, blocked site data); reads fall back to empty.
export function loadRanking(): ScoreEntry[] {
  try {
    return parseRanking(localStorage.getItem(SCORES_KEY));
  } catch {
    return [];
  }
}

// Throws when the browser refuses to store data, so the caller can tell the player.
export function saveToRanking(entry: Omit<ScoreEntry, 'id' | 'date'>) {
  const full: ScoreEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: localDateString(),
  };
  const ranking = insertScore(loadRanking(), full);
  localStorage.setItem(SCORES_KEY, JSON.stringify(ranking));
  return { ranking, saved: full, ranked: ranking.some((e) => e.id === full.id) };
}

// --- Personal best (every finished round counts, saved or not) ---------------

export function parseBest(raw: string | null, ranking: ScoreEntry[] = []): BestScores {
  const best: BestScores = { easy: 0, normal: 0, hard: 0 };
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (typeof data === 'object' && data !== null) {
      for (const d of DIFFICULTIES) {
        const value = (data as Record<string, unknown>)[d];
        if (isScore(value)) best[d] = value;
      }
    }
  } catch {
    // Ignore broken data and fall back to the ranking.
  }
  // Records saved before personal bests existed still count.
  for (const e of ranking) best[e.difficulty] = Math.max(best[e.difficulty], e.score);
  return best;
}

export function loadBest(): BestScores {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BEST_KEY);
  } catch {
    // Unavailable storage: no previous best.
  }
  return parseBest(raw, loadRanking());
}

export function recordBest(difficulty: Difficulty, score: number) {
  const best = loadBest();
  const previous = best[difficulty];
  const isNew = score > previous;
  if (isNew) {
    best[difficulty] = score;
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
    } catch {
      // The celebration still shows; the record just won't be remembered.
    }
  }
  return { previous, isNew };
}

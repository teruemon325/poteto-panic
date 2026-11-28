// On-device ranking: scores live in this browser's localStorage, so no server or API key is needed.
import { DIFFICULTY_RULES, type Difficulty } from './game';

export const RANKING_SIZE = 10;
const SCORES_KEY = 'poteto-panic:scores:v1';
const NAME_KEY = 'poteto-panic:player-name';

export interface ScoreEntry {
  id: string;
  playerName: string;
  score: number;
  difficulty: Difficulty;
  date: string; // YYYY-MM-DD, local time
}

export function isScoreEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.id === 'string' &&
    typeof e.playerName === 'string' &&
    Number.isInteger(e.score) && (e.score as number) >= 0 &&
    typeof e.difficulty === 'string' && Object.hasOwn(DIFFICULTY_RULES, e.difficulty) &&
    typeof e.date === 'string';
}

// Highest score first; on a tie the earlier record keeps its place.
export function insertScore(ranking: ScoreEntry[], entry: ScoreEntry, size = RANKING_SIZE) {
  const index = ranking.findIndex((e) => e.score < entry.score);
  const next = [...ranking];
  next.splice(index === -1 ? next.length : index, 0, entry);
  return next.slice(0, size);
}

export function parseRanking(raw: string | null): ScoreEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isScoreEntry)
      .sort((a, b) => b.score - a.score)
      .slice(0, RANKING_SIZE);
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

export function loadPlayerName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Remembering the name is only a convenience.
  }
}

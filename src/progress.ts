// Things the player collects over time on this device: 図鑑 entries, story stars and titles.
import { CHAPTERS } from './story';
import { VARIETY_ORDER, type VarietyId } from './varieties';

const ZUKAN_KEY = 'poteto-panic:zukan:v1';
const STORY_KEY = 'poteto-panic:story:v1';

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Progress just isn't remembered; play goes on.
  }
}

// --- 図鑑 -----------------------------------------------------------------------

export function parseZukan(raw: string | null): VarietyId[] {
  try {
    const data: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(data)) return [];
    return VARIETY_ORDER.filter((id) => data.includes(id));
  } catch {
    return [];
  }
}

export const loadZukan = () => parseZukan(read(ZUKAN_KEY));

// Records varieties met this round; returns the ones that are new to the collection.
export function addToZukan(found: Iterable<VarietyId>) {
  const known = new Set(loadZukan());
  const added = VARIETY_ORDER.filter((id) => !known.has(id) && [...found].includes(id));
  if (added.length) write(ZUKAN_KEY, JSON.stringify([...known, ...added]));
  return { zukan: VARIETY_ORDER.filter((id) => known.has(id) || added.includes(id)), added };
}

// --- Story progress -----------------------------------------------------------

export type StoryStars = Record<number, number>; // chapter id -> best stars (0-3)

export function parseStoryStars(raw: string | null): StoryStars {
  const stars: StoryStars = {};
  try {
    const data: unknown = raw ? JSON.parse(raw) : {};
    if (typeof data !== 'object' || data === null) return stars;
    for (const chapter of CHAPTERS) {
      const value = (data as Record<string, unknown>)[chapter.id];
      if (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 3) {
        stars[chapter.id] = value as number;
      }
    }
  } catch {
    // Broken data: start the story over.
  }
  return stars;
}

export const loadStoryStars = () => parseStoryStars(read(STORY_KEY));

export function recordStoryStars(chapterId: number, stars: number) {
  const all = loadStoryStars();
  const previous = all[chapterId] ?? 0;
  if (stars > previous) {
    all[chapterId] = stars;
    write(STORY_KEY, JSON.stringify(all));
  }
  return { stars: all, previous, firstClear: previous === 0 && stars > 0 };
}

export function isChapterUnlocked(stars: StoryStars, chapterId: number) {
  return chapterId === 1 || (stars[chapterId - 1] ?? 0) > 0;
}

export const totalStars = (stars: StoryStars) => Object.values(stars).reduce((a, b) => a + b, 0);

export const isStoryComplete = (stars: StoryStars) => CHAPTERS.every((c) => (stars[c.id] ?? 0) > 0);

// --- 称号 (titles) ----------------------------------------------------------------

export const TITLES: { min: number; name: string }[] = [
  { min: 0, name: 'たねいも' },
  { min: 10, name: 'じゃがいも見習い' },
  { min: 25, name: '畑のお手伝い' },
  { min: 40, name: '収穫名人' },
  { min: 60, name: 'ほくほくマスター' },
  { min: 85, name: 'じゃがいも博士' },
  { min: 110, name: 'ポテトの神' },
];

export function titleFor(score: number) {
  let index = 0;
  TITLES.forEach((t, i) => { if (score >= t.min) index = i; });
  const next = TITLES[index + 1];
  return {
    name: TITLES[index].name,
    next: next ? { name: next.name, pointsNeeded: next.min - score } : null,
  };
}

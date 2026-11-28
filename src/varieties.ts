// Potato varieties: what can pop out of the ground, what each is worth, and the 図鑑 (collection) text.

export type VarietyId =
  | 'danshaku' | 'golden' | 'rotten' | 'mayqueen' | 'kitaakari' | 'murasaki' | 'inca' | 'legend';

export interface Variety {
  id: VarietyId;
  name: string;
  points: number;
  description: string;
  popupColor: string; // Tailwind text color for the floating points
}

// Collection order (also the order rolls are checked in pickVariety).
export const VARIETY_ORDER: VarietyId[] = [
  'danshaku', 'golden', 'rotten', 'mayqueen', 'kitaakari', 'murasaki', 'inca', 'legend',
];

export const VARIETIES: Record<VarietyId, Variety> = {
  danshaku: {
    id: 'danshaku', name: '男爵いも', points: 1, popupColor: 'text-pink-500',
    description: 'ほくほくの定番。コロッケにぴったり。',
  },
  golden: {
    id: 'golden', name: '金のじゃがいも', points: 3, popupColor: 'text-yellow-500',
    description: 'キラキラ光る縁起もの。めったに採れない。',
  },
  rotten: {
    id: 'rotten', name: 'くさったいも', points: -2, popupColor: 'text-red-600',
    description: '雨で傷んでしまった。さわるとマイナス！',
  },
  mayqueen: {
    id: 'mayqueen', name: 'メークイン', points: 2, popupColor: 'text-amber-600',
    description: '細長くて煮くずれしにくい。カレーに大人気。',
  },
  kitaakari: {
    id: 'kitaakari', name: 'きたあかり', points: 2, popupColor: 'text-orange-500',
    description: '中が黄色くて甘い。芽のまわりの赤い色が目印。',
  },
  murasaki: {
    id: 'murasaki', name: '紫いも', points: 3, popupColor: 'text-purple-600',
    description: '中まできれいな紫色の、めずらしいじゃがいも。',
  },
  inca: {
    id: 'inca', name: 'インカのめざめ', points: 4, popupColor: 'text-orange-600',
    description: '栗のように甘い、小さな高級いも。',
  },
  legend: {
    id: 'legend', name: '伝説のいも', points: 10, popupColor: 'text-fuchsia-600',
    description: '王冠をかぶった幻のじゃがいも。見られたらラッキー！',
  },
};

export const isBadVariety = (id: VarietyId) => VARIETIES[id].points < 0;

// Chance of each special variety per spawn; whatever is left over is 男爵いも.
export type SpawnTable = Partial<Record<Exclude<VarietyId, 'danshaku'>, number>>;

// Free play: rare varieties show up now and then. 伝説のいも is story-only.
export const FREE_SPAWN_TABLE: SpawnTable = {
  golden: 0.08, rotten: 0.15, mayqueen: 0.025, kitaakari: 0.025, murasaki: 0.012, inca: 0.008,
};

// `roll` is a uniform random number in [0, 1).
export function pickVariety(roll: number, table: SpawnTable): VarietyId {
  let edge = 0;
  for (const id of VARIETY_ORDER) {
    if (id === 'danshaku') continue;
    edge += table[id] ?? 0;
    if (roll < edge) return id;
  }
  return 'danshaku';
}

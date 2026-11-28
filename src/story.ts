// Story mode 「ほくほく村のポテトパニック」: chapters, dialogue, goals and star ratings.
import type { RoundConfig } from './game';
import type { VarietyId } from './varieties';

export type Speaker = 'narrator' | 'grandma' | 'villager' | 'kid' | 'crow';

export interface Line {
  speaker: Speaker;
  text: string;
}

export type Goal =
  | { type: 'score'; target: number }
  | { type: 'golden'; target: number }
  | { type: 'scoreNoRotten'; target: number };

export type ThemeId = 'farm' | 'rain' | 'sunset' | 'mountain' | 'legend';

export interface Chapter {
  id: number;
  title: string;
  theme: ThemeId;
  intro: Line[];
  outro: Line[];
  goal: Goal;
  // Score needed for ★2 and ★3 (clearing the goal gives ★1).
  stars: [number, number];
  round: RoundConfig;
  newVarieties: VarietyId[];
}

export const SPEAKER_NAMES: Record<Speaker, string> = {
  narrator: '',
  grandma: 'おばあちゃん',
  villager: '村のおじさん',
  kid: '村の子ども',
  crow: 'カラス大王',
};

export const CHAPTERS: Chapter[] = [
  {
    id: 1,
    title: 'おばあちゃんの畑',
    theme: 'farm',
    intro: [
      { speaker: 'narrator', text: '北の小さな村「ほくほく村」。ある朝、畑のじゃがいもが いっせいに地面から飛び出しはじめた！' },
      { speaker: 'grandma', text: 'あれまぁ、じゃがいもが跳ねとる！' },
      { speaker: 'grandma', text: 'このままじゃ、みんなどこかへ転がっていってしまうよ。手伝っておくれ！' },
    ],
    outro: [
      { speaker: 'grandma', text: 'ありがとうねぇ、助かったよ。' },
      { speaker: 'grandma', text: 'それにしても、どうしてじゃがいもが跳ねだしたんだろうねぇ……' },
      { speaker: 'villager', text: 'おーい！ となりの畑で、金色に光るいもを見たって話だぞ！' },
    ],
    goal: { type: 'score', target: 15 },
    stars: [30, 45],
    round: { spawnRate: 1000, lifetime: 2000, size: 80, table: {} },
    newVarieties: ['danshaku'],
  },
  {
    id: 2,
    title: 'となりの畑',
    theme: 'farm',
    intro: [
      { speaker: 'villager', text: 'ここがうちの畑だ。見てくれ、この騒ぎ！' },
      { speaker: 'villager', text: 'さっきから、ときどき金色のいもが顔を出すんだよ。' },
      { speaker: 'villager', text: 'あれはめったに採れない縁起もの。逃がさずつかまえてくれ！' },
    ],
    outro: [
      { speaker: 'villager', text: 'ほんとうに金のじゃがいもだ……！' },
      { speaker: 'villager', text: '昔からの言い伝えでな、「金のいもが出るとき、山で何かが目をさます」っていうんだ。' },
      { speaker: 'grandma', text: 'おや、空がくもってきたよ。ひと雨きそうだねぇ。' },
    ],
    goal: { type: 'golden', target: 3 },
    stars: [32, 48],
    round: {
      spawnRate: 900, lifetime: 1800, size: 75, table: { golden: 0.15 },
      featured: [{ variety: 'golden', atSecondsLeft: 27 }],
    },
    newVarieties: ['golden'],
  },
  {
    id: 3,
    title: '雨の日の畑',
    theme: 'rain',
    intro: [
      { speaker: 'grandma', text: '雨でいもが傷みはじめてしまった……' },
      { speaker: 'grandma', text: 'くさったいもは さわっちゃだめだよ。いいいもだけを えらんでおくれ。' },
      { speaker: 'kid', text: 'あっ、細長いいもがいる！ あれはメークインだよ！' },
    ],
    outro: [
      { speaker: 'grandma', text: 'よくがんばったねぇ。いいいもばかりだよ。' },
      { speaker: 'kid', text: 'ねえねえ、さっき黒くて大きな鳥が 山のほうへ飛んでいったよ！' },
      { speaker: 'grandma', text: '日が暮れる前に、夕焼けの丘まで行ってみようかね。' },
    ],
    goal: { type: 'scoreNoRotten', target: 20 },
    stars: [25, 32],
    round: {
      spawnRate: 800, lifetime: 1600, size: 72, table: { golden: 0.05, rotten: 0.3, mayqueen: 0.06 },
      featured: [{ variety: 'mayqueen', atSecondsLeft: 22 }],
    },
    newVarieties: ['rotten', 'mayqueen'],
  },
  {
    id: 4,
    title: '夕焼けの丘',
    theme: 'sunset',
    intro: [
      { speaker: 'narrator', text: '夕焼けの丘。いもたちは、日が沈む前に山へ逃げようとしている！' },
      { speaker: 'kid', text: '急いで！ 後半はもっと速くなるよ！' },
    ],
    outro: [
      { speaker: 'kid', text: '見て！ 足あとがある……大きな鳥の足あとだ！' },
      { speaker: 'villager', text: '足あとは、山の上の畑へ続いているな。' },
      { speaker: 'villager', text: 'あそこには、めずらしいいもが育つって噂だが……' },
    ],
    goal: { type: 'score', target: 30 },
    stars: [45, 65],
    round: {
      spawnRate: 800, lifetime: 1500, size: 70, speedUp: { spawnRate: 550, lifetime: 1100 },
      table: { golden: 0.08, rotten: 0.15, kitaakari: 0.06 },
      featured: [{ variety: 'kitaakari', atSecondsLeft: 22 }],
    },
    newVarieties: ['kitaakari'],
  },
  {
    id: 5,
    title: '山の上の畑',
    theme: 'mountain',
    intro: [
      { speaker: 'villager', text: 'ここが山の上の畑だ。空気がひんやりしてるな。' },
      { speaker: 'villager', text: '紫色のいもが見えるか？ 中まで紫の、めずらしい品種だ。' },
      { speaker: 'crow', text: 'カァ～……ここまで来るとはな……' },
    ],
    outro: [
      { speaker: 'crow', text: 'カァッカッカ！ よくぞここまで来た！' },
      { speaker: 'crow', text: 'いもを跳ねさせていたのは、このカラス大王さまよ！' },
      { speaker: 'crow', text: '伝説のいもがほしければ、わしの畑で勝負だ！' },
    ],
    goal: { type: 'score', target: 35 },
    stars: [50, 70],
    round: {
      spawnRate: 600, lifetime: 1200, size: 65,
      table: { golden: 0.08, rotten: 0.2, mayqueen: 0.03, kitaakari: 0.03, murasaki: 0.06 },
      featured: [{ variety: 'murasaki', atSecondsLeft: 22 }],
    },
    newVarieties: ['murasaki'],
  },
  {
    id: 6,
    title: '伝説の畑',
    theme: 'legend',
    intro: [
      { speaker: 'crow', text: 'ここがわしの自慢の畑。伝説のいもが眠る場所よ。' },
      { speaker: 'crow', text: 'いもたちを目ざめさせたのは、伝説のいもを見つけるためだったのだ！' },
      { speaker: 'grandma', text: 'いたずらはそこまでだよ！ さあ、最後の収穫だ！' },
    ],
    outro: [
      { speaker: 'crow', text: 'カ、カァ……まいった！ おまえさんの収穫の腕には かなわん。' },
      { speaker: 'crow', text: '伝説のいもは、いちばんがんばった者のところに現れる……言い伝えは本当だったのだな。' },
      { speaker: 'grandma', text: 'いもたちも、すっかり落ち着いたねぇ。' },
      { speaker: 'grandma', text: 'さあ、村に帰って みんなで ほくほくのじゃがいも料理を食べようか！' },
      { speaker: 'narrator', text: 'こうして、ほくほく村のポテトパニックは幕を閉じた。' },
      { speaker: 'narrator', text: '～ おしまい ～' },
    ],
    goal: { type: 'score', target: 40 },
    stars: [60, 85],
    round: {
      spawnRate: 450, lifetime: 900, size: 60,
      table: { golden: 0.1, rotten: 0.22, mayqueen: 0.03, kitaakari: 0.03, murasaki: 0.03, inca: 0.05 },
      featured: [
        { variety: 'inca', atSecondsLeft: 25 },
        { variety: 'legend', atSecondsLeft: 12 },
      ],
    },
    newVarieties: ['inca', 'legend'],
  },
];

export const MAX_STARS = CHAPTERS.length * 3;

export interface RoundStats {
  score: number;
  golden: number;
  rottenTouches: number;
}

export function goalText(goal: Goal) {
  switch (goal.type) {
    case 'score': return `${goal.target}点以上とろう`;
    case 'golden': return `金のじゃがいもを${goal.target}つ集めよう`;
    case 'scoreNoRotten': return `くさったいもにさわらずに${goal.target}点とろう`;
  }
}

// Short progress label for the in-round HUD.
export function goalProgress(goal: Goal, stats: RoundStats) {
  switch (goal.type) {
    case 'score': return `${Math.min(stats.score, goal.target)} / ${goal.target}点`;
    case 'golden': return `金のじゃがいも ${Math.min(stats.golden, goal.target)} / ${goal.target}`;
    case 'scoreNoRotten':
      return stats.rottenTouches > 0
        ? 'くさったいもにさわってしまった…'
        : `${Math.min(stats.score, goal.target)} / ${goal.target}点・くさったいも 0回`;
  }
}

export function isGoalCleared(goal: Goal, stats: RoundStats) {
  switch (goal.type) {
    case 'score': return stats.score >= goal.target;
    case 'golden': return stats.golden >= goal.target;
    case 'scoreNoRotten': return stats.rottenTouches === 0 && stats.score >= goal.target;
  }
}

// Once a no-rotten goal is broken, nothing in the rest of the round can save it.
export function isGoalFailed(goal: Goal, stats: RoundStats) {
  return goal.type === 'scoreNoRotten' && stats.rottenTouches > 0;
}

export function starsFor(chapter: Chapter, stats: RoundStats) {
  if (!isGoalCleared(chapter.goal, stats)) return 0;
  const [two, three] = chapter.stars;
  return stats.score >= three ? 3 : stats.score >= two ? 2 : 1;
}

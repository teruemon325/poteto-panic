import { useState } from 'react';
import { BookOpen, Gamepad2, Library, Lock, Medal, Volume2, VolumeX } from 'lucide-react';
import type { Difficulty } from '../game';
import { PotatoArt } from '../PotatoArt';
import { isChapterUnlocked, isStoryComplete, totalStars, type StoryStars } from '../progress';
import { rankingFor, RANKING_SIZE, type BestScores, type ScoreEntry } from '../ranking';
import { CHAPTERS, goalText, MAX_STARS, type Chapter } from '../story';
import { VARIETIES, VARIETY_ORDER, type VarietyId } from '../varieties';
import { BackButton, Panel, Stars } from './common';

export const DIFFICULTY_LABELS: Record<Difficulty, { label: string; color: string }> = {
  easy: { label: 'かんたん', color: 'bg-green-500' },
  normal: { label: 'ふつう', color: 'bg-yellow-500' },
  hard: { label: 'むずかしい', color: 'bg-red-500' },
};
const DIFFICULTIES = Object.keys(DIFFICULTY_LABELS) as Difficulty[];

const formatPoints = (points: number) => (points > 0 ? `+${points}` : `${points}`);

// --- Home -------------------------------------------------------------------------

export function HomeScreen(props: {
  titleName: string;
  storyStars: StoryStars;
  zukanCount: number;
  isMuted: boolean;
  onSoundCheck: () => void;
  onStory: () => void;
  onFree: () => void;
  onZukan: () => void;
  onRanking: () => void;
}) {
  const stars = totalStars(props.storyStars);
  const [checked, setChecked] = useState(false);
  return (
    <Panel>
      <h2 className="text-4xl font-black text-pink-500 mb-1">ポテトパニック！</h2>
      <p className="text-sm text-gray-500 mb-5">いまの称号：<span className="font-bold text-gray-700">{props.titleName}</span></p>

      <div className="flex flex-col gap-3">
        <button
          onClick={props.onStory}
          className="w-full bg-gradient-to-r from-orange-400 to-pink-500 text-white rounded-2xl py-4 px-5 shadow-md active:scale-95 transition-transform text-left flex items-center gap-4"
        >
          <BookOpen className="shrink-0" size={32} />
          <span className="flex-1">
            <span className="block text-xl font-black">ストーリー</span>
            <span className="block text-xs opacity-90">ほくほく村のポテトパニック</span>
          </span>
          <span className="text-sm font-bold">★{stars}/{MAX_STARS}</span>
        </button>
        <button
          onClick={props.onFree}
          className="w-full bg-gradient-to-r from-sky-400 to-blue-500 text-white rounded-2xl py-4 px-5 shadow-md active:scale-95 transition-transform text-left flex items-center gap-4"
        >
          <Gamepad2 className="shrink-0" size={32} />
          <span className="flex-1">
            <span className="block text-xl font-black">フリープレイ</span>
            <span className="block text-xs opacity-90">30秒で記録にチャレンジ</span>
          </span>
        </button>
        <div className="grid grid-cols-2 gap-3 mt-1">
          <button
            onClick={props.onZukan}
            className="bg-pink-50 hover:bg-pink-100 text-pink-600 font-bold py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors"
          >
            <Library size={20} /> 図鑑 <span className="text-xs text-pink-400">{props.zukanCount}/{VARIETY_ORDER.length}</span>
          </button>
          <button
            onClick={props.onRanking}
            className="bg-pink-50 hover:bg-pink-100 text-pink-600 font-bold py-3 rounded-2xl flex items-center justify-center gap-2 transition-colors"
          >
            <Medal size={20} /> ランキング
          </button>
        </div>
        <button
          onClick={() => { props.onSoundCheck(); setChecked(true); }}
          className={`w-full py-2.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${props.isMuted
            ? 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}
        >
          {props.isMuted
            ? <><VolumeX size={18} /> 音がオフです（タップでオンにする）</>
            : <><Volume2 size={18} /> 音を確認する</>}
        </button>
        {checked && !props.isMuted && (
          <p role="status" className="text-xs text-gray-500 leading-relaxed">
            🎵 ピロリロン♪と聞こえたらOK！<br />
            聞こえないときは、本体の音量ボタンで音量を上げてね
          </p>
        )}
      </div>
    </Panel>
  );
}

// --- Free play level select ----------------------------------------------------------

export function FreeSelectScreen({ bests, onStart, onBack }: {
  bests: BestScores;
  onStart: (level: Difficulty) => void;
  onBack: () => void;
}) {
  return (
    <Panel>
      <BackButton onClick={onBack} />
      <h2 className="text-2xl font-black text-blue-500 mb-3 mt-4">フリープレイ</h2>
      <p className="text-gray-600 mb-4 leading-relaxed text-sm">
        30秒で、出てきたじゃがいもをタップ！
      </p>
      <ul className="grid grid-cols-3 gap-2 mb-2 text-xs font-bold text-gray-600">
        {(['danshaku', 'golden', 'rotten'] as VarietyId[]).map((id) => (
          <li key={id} className="bg-pink-50 rounded-2xl py-2 flex flex-col items-center gap-1">
            <PotatoArt kind={id} className="w-10 h-10" />
            <span>{id === 'rotten' ? 'くさったいも' : VARIETIES[id].name}</span>
            <span className={VARIETIES[id].popupColor}>{formatPoints(VARIETIES[id].points)}点</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-500 mb-5">
        🔥 続けて取るとコンボボーナス！<br />✨ めずらしいいもが出ることも……
      </p>
      <div className="flex flex-col gap-3">
        {DIFFICULTIES.map((level) => (
          <button
            key={level}
            onClick={() => onStart(level)}
            className={`w-full ${DIFFICULTY_LABELS[level].color} hover:opacity-90 text-white font-bold py-3 rounded-2xl transition-transform active:scale-95 shadow-md`}
          >
            {DIFFICULTY_LABELS[level].label}
            {bests[level] > 0 && <span className="ml-2 text-xs font-normal opacity-90">ベスト {bests[level]}</span>}
          </button>
        ))}
      </div>
    </Panel>
  );
}

// --- Story chapter select ----------------------------------------------------------

export function StoryMapScreen({ stars, onSelect, onBack }: {
  stars: StoryStars;
  onSelect: (chapter: Chapter) => void;
  onBack: () => void;
}) {
  const complete = isStoryComplete(stars);
  return (
    <Panel>
      <BackButton onClick={onBack} />
      <h2 className="text-2xl font-black text-orange-500 mt-4">ストーリー</h2>
      <p className="text-sm text-gray-500 mb-1">ほくほく村のポテトパニック</p>
      <p className="text-sm font-bold text-gray-600 mb-4">★ {totalStars(stars)} / {MAX_STARS}</p>
      {complete && (
        <p className="mb-4 bg-gradient-to-r from-yellow-300 to-orange-400 text-white font-black rounded-2xl py-2">
          🎉 全章クリア！ おめでとう！
        </p>
      )}
      <ol className="flex flex-col gap-2 text-left">
        {CHAPTERS.map((chapter) => {
          const unlocked = isChapterUnlocked(stars, chapter.id);
          const got = stars[chapter.id] ?? 0;
          return (
            <li key={chapter.id}>
              <button
                disabled={!unlocked}
                onClick={() => onSelect(chapter)}
                className={`w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3 transition-transform ${unlocked
                  ? 'bg-orange-50 hover:bg-orange-100 active:scale-[0.98]'
                  : 'bg-gray-100 cursor-not-allowed'}`}
              >
                <span className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-black ${unlocked ? 'bg-orange-400 text-white' : 'bg-gray-300 text-gray-500'}`}>
                  {unlocked ? chapter.id : <Lock size={18} />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block font-bold ${unlocked ? 'text-gray-800' : 'text-gray-400'}`}>
                    第{chapter.id}章 {unlocked ? chapter.title : '？？？'}
                  </span>
                  <span className="block text-xs text-gray-500 truncate">
                    {unlocked ? `🎯 ${goalText(chapter.goal)}` : '前の章をクリアすると遊べます'}
                  </span>
                </span>
                {unlocked && <Stars count={got} className="text-lg shrink-0" />}
              </button>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

// --- 図鑑 -------------------------------------------------------------------------------

export function ZukanScreen({ zukan, onBack }: { zukan: VarietyId[]; onBack: () => void }) {
  return (
    <Panel>
      <BackButton onClick={onBack} />
      <h2 className="text-2xl font-black text-pink-500 mt-4">じゃがいも図鑑</h2>
      <p className="text-sm font-bold text-gray-500 mb-4">{zukan.length} / {VARIETY_ORDER.length} 種類</p>
      <ul className="grid grid-cols-2 gap-2 text-left">
        {VARIETY_ORDER.map((id, i) => {
          const found = zukan.includes(id);
          const v = VARIETIES[id];
          return (
            <li key={id} className={`rounded-2xl p-3 ${found ? 'bg-pink-50' : 'bg-gray-100'}`}>
              <div className="flex items-center gap-2 mb-1">
                <PotatoArt kind={id} className={`w-12 h-12 shrink-0 ${found ? '' : 'brightness-0 opacity-20'}`} />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-400">No.{i + 1}</p>
                  <p className={`font-bold text-sm leading-tight ${found ? 'text-gray-800' : 'text-gray-400'}`}>{found ? v.name : '？？？'}</p>
                  {found && <p className={`text-xs font-bold ${v.popupColor}`}>{formatPoints(v.points)}点</p>}
                </div>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug">{found ? v.description : 'まだ出会っていない'}</p>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-gray-400 mt-3">画面に出てきたいもが図鑑に登録されます</p>
    </Panel>
  );
}

// --- Ranking ----------------------------------------------------------------------------

export function RankingScreen({ ranking, tab, onTab, lastSavedId, onBack }: {
  ranking: ScoreEntry[];
  tab: Difficulty;
  onTab: (level: Difficulty) => void;
  lastSavedId: string;
  onBack: () => void;
}) {
  const list = rankingFor(ranking, tab);
  return (
    <Panel>
      <BackButton onClick={onBack} />
      <h3 className="text-xl font-bold text-gray-700 mb-1 mt-4 flex items-center justify-center gap-2">
        <Medal className="text-yellow-500" /> この端末のランキング
      </h3>
      <p className="text-[10px] text-gray-400 mb-3">※フリープレイのスコアがこのブラウザだけに保存されます（レベルごとに上位{RANKING_SIZE}件）</p>
      <div role="tablist" aria-label="レベル" className="flex gap-1 mb-3">
        {DIFFICULTIES.map((level) => (
          <button
            key={level}
            role="tab"
            aria-selected={tab === level}
            onClick={() => onTab(level)}
            className={`flex-1 py-2 rounded-xl text-sm font-bold transition-colors ${tab === level
              ? `${DIFFICULTY_LABELS[level].color} text-white shadow`
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
          >
            {DIFFICULTY_LABELS[level].label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="bg-pink-50 rounded-2xl p-4 text-left">
        {list.length > 0 ? (
          <ol className="space-y-2">
            {list.map((hs, idx) => (
              <li key={hs.id} className={`flex justify-between items-center border-b border-pink-100 pb-1 ${hs.id === lastSavedId ? 'bg-yellow-100 rounded-lg px-1' : ''}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-pink-400 font-mono w-6 shrink-0">{idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `${idx + 1}.`}</span>
                  <span className="font-bold text-gray-700 truncate max-w-[140px]">{hs.playerName}</span>
                  <span className="text-[10px] text-gray-400 shrink-0">{hs.date.slice(5).replace('-', '/')}</span>
                </div>
                <span className="font-black text-pink-600">{hs.score}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-center text-gray-400 py-4">「{DIFFICULTY_LABELS[tab].label}」のスコアはまだありません</p>
        )}
      </div>
    </Panel>
  );
}

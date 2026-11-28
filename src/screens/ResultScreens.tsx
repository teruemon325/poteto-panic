import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Share2, User, X } from 'lucide-react';
import type { Difficulty } from '../game';
import { PotatoArt } from '../PotatoArt';
import { titleFor } from '../progress';
import { RANKING_SIZE } from '../ranking';
import { goalProgress, goalText, isGoalCleared, type Chapter, type RoundStats } from '../story';
import { VARIETIES, type VarietyId } from '../varieties';
import { Stars } from './common';
import { DIFFICULTY_LABELS } from './MenuScreens';

export interface ResultStats extends RoundStats {
  harvested: number;
  maxCombo: number;
}

function Overlay({ children, celebrate }: { children: ReactNode; celebrate: boolean }) {
  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-30 p-4">
      {celebrate && <Confetti />}
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative bg-white p-6 sm:p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full"
      >
        {children}
      </motion.div>
    </div>
  );
}

function Confetti() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => (
        <motion.div
          key={i}
          className="absolute w-2 h-3 rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: ['#f472b6', '#facc15', '#60a5fa', '#34d399', '#fb923c'][i % 5],
          }}
          initial={{ y: -20, rotate: 0, opacity: 1 }}
          animate={{ y: '110vh', rotate: 720, opacity: [1, 1, 0] }}
          transition={{ duration: 2.2 + (i % 5) * 0.3, delay: (i % 7) * 0.12, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}

function ScoreBlock({ score, stats }: { score: number; stats: ResultStats }) {
  const title = titleFor(score);
  return (
    <div className="py-2">
      <p className="text-gray-500 text-sm tracking-widest mb-1">スコア</p>
      <p className="text-6xl font-black text-gray-800">{score}</p>
      <p className="text-sm text-gray-500 mt-1">収穫 {stats.harvested}個 ・ 最大コンボ {stats.maxCombo}</p>
      <p className="mt-2 text-sm">
        称号：<span className="font-black text-pink-600">{title.name}</span>
      </p>
      {title.next && (
        <p className="text-xs text-gray-400">あと{title.next.pointsNeeded}点で「{title.next.name}」</p>
      )}
    </div>
  );
}

function NewZukan({ ids }: { ids: VarietyId[] }) {
  if (ids.length === 0) return null;
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.3 }}
      className="mb-4 bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-3"
    >
      <p className="text-sm font-black text-emerald-700 mb-2">📚 図鑑に新しく登録！</p>
      <ul className="flex flex-wrap justify-center gap-3">
        {ids.map((id) => (
          <li key={id} className="flex flex-col items-center text-xs font-bold text-gray-700">
            <PotatoArt kind={id} className="w-10 h-10" />
            {VARIETIES[id].name}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

// --- Free play ------------------------------------------------------------------------

export function FreeResult(props: {
  difficulty: Difficulty;
  score: number;
  stats: ResultStats;
  best: { previous: number; isNew: boolean };
  newZukan: VarietyId[];
  isSaved: boolean;
  savedOutsideRanking: boolean;
  saveError: string;
  playerName: string;
  onPlayerName: (name: string) => void;
  onSave: () => void;
  onShowRanking: () => void;
  onShareX: () => void;
  onShareLine: () => void;
  onShareNative?: () => void;
  onRetry: () => void;
  onLevels: () => void;
}) {
  const { score, best } = props;
  const label = DIFFICULTY_LABELS[props.difficulty].label;
  return (
    <Overlay celebrate={best.isNew}>
      <h2 className="text-4xl font-black text-red-500 mb-1">Time Up!</h2>
      <p className="text-gray-500 font-bold">フリープレイ・{label}</p>
      <ScoreBlock score={score} stats={props.stats} />

      {best.isNew ? (
        <motion.p
          role="status"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: [0.5, 1.15, 1], opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="my-3 inline-block bg-gradient-to-r from-yellow-300 to-orange-400 text-white font-black px-5 py-2 rounded-full shadow"
        >
          🎉 自己ベスト更新！{best.previous > 0 && <span className="text-sm font-bold">（前回 {best.previous}）</span>}
        </motion.p>
      ) : (
        <p className="my-3 text-sm text-gray-500">自己ベスト: <span className="font-bold text-gray-700">{best.previous}</span></p>
      )}

      <NewZukan ids={props.newZukan} />

      <div className="mb-4 bg-pink-50 p-4 rounded-2xl border border-pink-100">
        {props.isSaved ? (
          <div>
            <p role="status" className="text-pink-600 font-bold py-2">
              {props.savedOutsideRanking
                ? `保存しました（「${label}」の上位${RANKING_SIZE}件には届きませんでした）`
                : 'スコアを保存しました！'}
            </p>
            <button onClick={props.onShowRanking} className="text-pink-600 font-bold underline">ランキングを見る</button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-pink-200 relative">
              <User className="text-pink-400" size={20} />
              <input
                type="text"
                value={props.playerName}
                onChange={(e) => props.onPlayerName(e.target.value.slice(0, 20))}
                aria-label="プレイヤー名"
                maxLength={20}
                placeholder="プレイヤー名を入力"
                className="min-w-0 flex-1 outline-none text-gray-700 font-bold pr-8"
              />
              {props.playerName && (
                <button
                  aria-label="プレイヤー名を消す"
                  onClick={() => props.onPlayerName('')}
                  className="absolute right-2 text-gray-400 hover:text-pink-500 transition-colors"
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <button
              onClick={props.onSave}
              disabled={score === 0}
              className="bg-pink-500 text-white font-bold py-2 rounded-xl hover:bg-pink-600 transition-colors disabled:opacity-50"
            >
              スコアを保存する
            </button>
          </div>
        )}
        {props.saveError && <p role="alert" className="mt-3 text-sm text-red-600">{props.saveError}</p>}
      </div>

      {score > 0 && (
        <div className="mb-4">
          <p className="text-xs text-gray-500 mb-2">結果をシェア</p>
          <div className="flex gap-2 justify-center">
            <button onClick={props.onShareX} className="flex-1 bg-black text-white font-bold py-2 rounded-xl hover:opacity-85 transition-opacity">
              Xでポスト
            </button>
            <button onClick={props.onShareLine} className="flex-1 bg-[#06C755] text-white font-bold py-2 rounded-xl hover:opacity-85 transition-opacity">
              LINEで送る
            </button>
            {props.onShareNative && (
              <button
                onClick={props.onShareNative}
                aria-label="ほかのアプリでシェア"
                title="ほかのアプリでシェア"
                className="px-3 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 transition-colors"
              >
                <Share2 size={20} />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button
          onClick={props.onRetry}
          className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-lg"
        >
          <RotateCcw /> 同じレベルでリトライ
        </button>
        <button
          onClick={props.onLevels}
          className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-2xl transition-transform active:scale-95"
        >
          レベルを選び直す
        </button>
      </div>
    </Overlay>
  );
}

// --- Story ----------------------------------------------------------------------------

export function StoryResult(props: {
  chapter: Chapter;
  score: number;
  stats: ResultStats;
  stars: number;
  previousStars: number;
  newZukan: VarietyId[];
  onContinue: () => void;
  onRetry: () => void;
  onMap: () => void;
}) {
  const { chapter, stats } = props;
  const cleared = isGoalCleared(chapter.goal, stats);
  const improved = cleared && props.previousStars > 0 && props.stars > props.previousStars;
  return (
    <Overlay celebrate={cleared}>
      <p className="text-sm font-bold text-orange-500">第{chapter.id}章 {chapter.title}</p>
      <h2 className={`text-4xl font-black mb-1 ${cleared ? 'text-orange-500' : 'text-gray-500'}`}>
        {cleared ? 'クリア！' : 'ざんねん…'}
      </h2>
      <motion.div
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.15 }}
      >
        <Stars count={props.stars} className="text-5xl" />
      </motion.div>
      {improved && <p className="text-xs font-bold text-orange-500">星が増えた！（前回 ★{props.previousStars}）</p>}
      <p className={`mt-2 mb-1 rounded-2xl py-2 px-3 text-sm font-bold ${cleared ? 'bg-orange-50 text-orange-700' : 'bg-gray-100 text-gray-600'}`}>
        🎯 {goalText(chapter.goal)}：{cleared ? '達成！' : goalProgress(chapter.goal, stats)}
      </p>
      {!cleared && (
        <p className="text-sm text-gray-500 mb-1">おばあちゃん「おしい！ もう一回やってみようかね」</p>
      )}
      {cleared && props.stars < 3 && (
        <p className="text-xs text-gray-400">★{props.stars + 1}は{chapter.stars[props.stars - 1]}点以上</p>
      )}

      <ScoreBlock score={props.score} stats={stats} />
      <NewZukan ids={props.newZukan} />

      <div className="flex flex-col gap-3 mt-2">
        {cleared && (
          <button
            onClick={props.onContinue}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-4 rounded-2xl shadow-lg active:scale-95 transition-transform"
          >
            おはなしのつづきへ ▶
          </button>
        )}
        <button
          onClick={props.onRetry}
          className={`w-full font-bold py-3 rounded-2xl flex items-center justify-center gap-2 transition-transform active:scale-95 ${cleared ? 'bg-blue-50 text-blue-600 hover:bg-blue-100' : 'bg-blue-500 text-white hover:bg-blue-600 shadow-lg py-4'}`}
        >
          <RotateCcw size={20} /> もう一度
        </button>
        <button
          onClick={props.onMap}
          className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-2xl transition-transform active:scale-95"
        >
          章をえらぶ
        </button>
      </div>
    </Overlay>
  );
}

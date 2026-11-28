/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, Trophy, RotateCcw, Volume2, VolumeX, User, Medal, X, Share2 } from 'lucide-react';
import { soundEngine } from './audio';
import {
  GAME_DURATION_MS, GAME_OVER_INPUT_LOCK_MS, SPEED_UP_AT_SECONDS, DIFFICULTY_RULES,
  COUNTDOWN_FROM, COUNTDOWN_STEP_MS, COMBO_WINDOW_MS, NO_COMBO, KIND_POINTS,
  EXIT_ANIMATION_MS, EXPIRY_GRACE_MS,
  remainingSeconds, collectPotato, pickKind, scoreHit, applyPoints, comboBonus,
  type Difficulty, type PotatoKind,
} from './game';
import {
  loadRanking, saveToRanking, rankingFor, loadBest, recordBest, RANKING_SIZE,
  type ScoreEntry, type BestScores,
} from './ranking';
import { loadPlayerName, savePlayerName, loadMuted, saveMuted } from './prefs';
import { PotatoArt } from './PotatoArt';

interface PotatoTarget {
  id: number;
  kind: PotatoKind;
  x: number;
  y: number;
  size: number;
  expiresAt: number; // starts fading out at this time (performance.now())
}

// Feedback for a collected potato: a "pop" of the potato plus floating points.
interface ScorePopup {
  id: number;
  potato: PotatoTarget;
  text: string;
}

type GameState = 'start' | 'countdown' | 'playing' | 'gameover';

const DEFAULT_PLAYER_NAME = 'ゲストポテト';

const DIFFICULTY_SETTINGS = {
  easy: { ...DIFFICULTY_RULES.easy, label: 'かんたん', color: 'bg-green-500' },
  normal: { ...DIFFICULTY_RULES.normal, label: 'ふつう', color: 'bg-yellow-500' },
  hard: { ...DIFFICULTY_RULES.hard, label: 'むずかしい', color: 'bg-red-500' },
};
const DIFFICULTIES = Object.keys(DIFFICULTY_SETTINGS) as Difficulty[];

const KIND_LABELS: Record<PotatoKind, string> = {
  normal: 'じゃがいもを収穫',
  golden: '金のじゃがいもを収穫',
  rotten: 'くさったじゃがいも（さわるとマイナス）',
};

const POPUP_COLORS: Record<PotatoKind, string> = {
  normal: 'text-pink-500',
  golden: 'text-yellow-500',
  rotten: 'text-red-600',
};

const formatPoints = (points: number) => (points > 0 ? `+${points}` : `${points}`);

export default function App() {
  const [gameState, setGameState] = useState<GameState>('start');
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [showGo, setShowGo] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [potatoes, setPotatoes] = useState<PotatoTarget[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [isSpeedUp, setIsSpeedUp] = useState(false);
  const [isMuted, setIsMuted] = useState(loadMuted);

  // In-round feedback
  const [comboCount, setComboCount] = useState(0);
  const [popups, setPopups] = useState<ScorePopup[]>([]);
  const [flashKey, setFlashKey] = useState(0);

  // Result of the last round
  const [roundStats, setRoundStats] = useState({ harvested: 0, maxCombo: 0 });
  const [bestResult, setBestResult] = useState({ previous: 0, isNew: false });
  const [bests, setBests] = useState<BestScores>(loadBest);

  // On-device ranking state
  const [ranking, setRanking] = useState<ScoreEntry[]>(loadRanking);
  const [rankingTab, setRankingTab] = useState<Difficulty>('normal');
  const [saveError, setSaveError] = useState('');
  const [isScoreSaved, setIsScoreSaved] = useState(false);
  const [savedOutsideRanking, setSavedOutsideRanking] = useState(false);
  const [lastSavedId, setLastSavedId] = useState('');
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showConfirmExit, setShowConfirmExit] = useState(null as null | (() => void));
  const [playerName, setPlayerName] = useState(() => loadPlayerName() || DEFAULT_PLAYER_NAME);

  const gameAreaRef = useRef<HTMLDivElement>(null);
  const potatoIdCounter = useRef(0);
  const popupIdCounter = useRef(0);

  const gameDeadline = useRef(0);
  const activeTargets = useRef(new Map<number, number>());
  const resultInputLockedUntil = useRef(0);
  // Scoring lives in refs so rapid taps never read a stale render.
  const scoreRef = useRef(0);
  const comboRef = useRef(NO_COMBO);
  const comboResetTimer = useRef(0);
  const statsRef = useRef({ harvested: 0, maxCombo: 0 });

  const petals = useMemo(() => Array.from({ length: 20 }, () => ({
    left: Math.random() * 100,
    top: Math.random() * 100,
    drift: Math.random() * 50 - 25,
    duration: Math.random() * 5 + 5,
    delay: Math.random() * 5,
  })), []);

  const isResultInputLocked = () => performance.now() < resultInputLockedUntil.current;

  const saveScore = () => {
    if (isResultInputLocked() || score === 0 || isScoreSaved) return;
    const name = playerName.trim() || DEFAULT_PLAYER_NAME;
    try {
      const result = saveToRanking({ playerName: name, score, difficulty });
      savePlayerName(name);
      setRanking(result.ranking);
      setLastSavedId(result.saved.id);
      setSavedOutsideRanking(!result.ranked);
      setIsScoreSaved(true);
      setSaveError('');
    } catch {
      setSaveError('この端末ではスコアを保存できませんでした。ブラウザの設定（プライベートモードなど）を確認してください。');
    }
  };

  // Audio & Sound Handling
  useEffect(() => {
    soundEngine.setMuted(isMuted);
  }, [isMuted]);

  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    saveMuted(nextMute);
  };

  // Global interaction to unlock audio
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
    };
    window.addEventListener('click', unlock);
    window.addEventListener('touchstart', unlock);
    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  // Stop BGM and pending timers on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopBgm();
      clearTimeout(comboResetTimer.current);
    };
  }, []);

  // Start Game: reset everything, then count down "3, 2, 1"
  const startGame = (selectedDifficulty: Difficulty) => {
    soundEngine.unlock();
    setDifficulty(selectedDifficulty);
    setRankingTab(selectedDifficulty);
    scoreRef.current = 0;
    comboRef.current = NO_COMBO;
    statsRef.current = { harvested: 0, maxCombo: 0 };
    clearTimeout(comboResetTimer.current);
    setScore(0);
    setComboCount(0);
    setPopups([]);
    setFlashKey(0);
    setTimeLeft(30);
    setPotatoes([]);
    setIsSpeedUp(false);
    setIsScoreSaved(false);
    setSavedOutsideRanking(false);
    setLastSavedId('');
    setSaveError('');
    setShowLeaderboard(false);
    activeTargets.current.clear();
    setCountdown(COUNTDOWN_FROM);
    setGameState('countdown');
  };

  // Countdown: one beep per number, then the round begins
  useEffect(() => {
    if (gameState !== 'countdown') return;
    if (countdown === 0) {
      gameDeadline.current = performance.now() + GAME_DURATION_MS;
      setGameState('playing');
      setShowGo(true);
      soundEngine.playStart();
      soundEngine.startBgm();
      return;
    }
    soundEngine.playCount();
    const t = window.setTimeout(() => setCountdown((c) => c - 1), COUNTDOWN_STEP_MS);
    return () => clearTimeout(t);
  }, [gameState, countdown]);

  useEffect(() => {
    if (!showGo) return;
    const t = window.setTimeout(() => setShowGo(false), 600);
    return () => clearTimeout(t);
  }, [showGo]);

  // Timer logic
  useEffect(() => {
    if (gameState !== 'playing') return;

    const updateTimer = () => {
      const seconds = remainingSeconds(gameDeadline.current, performance.now());
      setTimeLeft(seconds);
      if (seconds === 0) {
        gameDeadline.current = 0;
        resultInputLockedUntil.current = performance.now() + GAME_OVER_INPUT_LOCK_MS;
        activeTargets.current.clear();
        clearTimeout(comboResetTimer.current);
        setPotatoes([]);
        setComboCount(0);
        setShowGo(false);

        const best = recordBest(difficulty, scoreRef.current);
        setBestResult(best);
        setBests(loadBest());
        setRoundStats({ ...statsRef.current });
        setRankingTab(difficulty);
        setGameState('gameover');
        soundEngine.stopBgm();
        if (best.isNew) soundEngine.playNewRecord();
        else soundEngine.playGameOver();
      }
    };
    const timer = window.setInterval(updateTimer, 100);
    document.addEventListener('visibilitychange', updateTimer);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', updateTimer);
    };
  }, [gameState, difficulty]);

  // Potato generation logic
  useEffect(() => {
    if (gameState !== 'playing') return;

    // Determine current settings (Normal gets harder in second half)
    const baseSettings = DIFFICULTY_SETTINGS[difficulty];
    const speedUp = timeLeft <= SPEED_UP_AT_SECONDS ? baseSettings.speedUp : undefined;

    const currentSpawnRate = speedUp?.spawnRate ?? baseSettings.spawnRate;
    const currentLifetime = speedUp?.lifetime ?? baseSettings.lifetime;

    if (speedUp && !isSpeedUp) {
      setIsSpeedUp(true);
    }

    const spawnPotato = () => {
      if (!gameAreaRef.current || performance.now() >= gameDeadline.current) return;

      const rect = gameAreaRef.current.getBoundingClientRect();
      const size = baseSettings.size;
      const newPotato: PotatoTarget = {
        id: potatoIdCounter.current++,
        kind: pickKind(Math.random()),
        x: Math.random() * Math.max(0, rect.width - size),
        y: Math.random() * Math.max(0, rect.height - size),
        size,
        expiresAt: performance.now() + currentLifetime,
      };

      activeTargets.current.set(newPotato.id, newPotato.expiresAt);
      setPotatoes((prev) => [...prev, newPotato]);
    };

    const spawnInterval = setInterval(spawnPotato, currentSpawnRate);

    // Expired potatoes start fading out; taps during the fade still count (EXPIRY_GRACE_MS).
    const cleanupInterval = setInterval(() => {
      const now = performance.now();
      for (const [id, expiresAt] of activeTargets.current) {
        if (now >= expiresAt + EXPIRY_GRACE_MS) activeTargets.current.delete(id);
      }
      setPotatoes((prev) => {
        const next = prev.filter((p) => now < p.expiresAt);
        return next.length === prev.length ? prev : next;
      });
    }, 50);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(cleanupInterval);
    };
  }, [gameState, difficulty, timeLeft <= SPEED_UP_AT_SECONDS]);

  const handlePotatoClick = useCallback((potato: PotatoTarget) => {
    const now = performance.now();
    if (!collectPotato(activeTargets.current, potato.id, gameDeadline.current, now)) return;

    const hit = scoreHit(potato.kind, comboRef.current, now);
    comboRef.current = hit.combo;
    scoreRef.current = applyPoints(scoreRef.current, hit.points);
    setScore(scoreRef.current);
    setPotatoes((prev) => prev.filter((p) => p.id !== potato.id));

    if (potato.kind !== 'rotten') {
      statsRef.current.harvested++;
      statsRef.current.maxCombo = Math.max(statsRef.current.maxCombo, hit.combo.count);
    }

    // The combo badge disappears once the combo window runs out.
    setComboCount(hit.combo.count);
    clearTimeout(comboResetTimer.current);
    comboResetTimer.current = window.setTimeout(() => setComboCount(0), COMBO_WINDOW_MS);

    const popup: ScorePopup = {
      id: popupIdCounter.current++,
      potato,
      text: formatPoints(hit.points),
    };
    setPopups((prev) => [...prev, popup]);
    window.setTimeout(() => setPopups((prev) => prev.filter((p) => p.id !== popup.id)), 700);

    if (potato.kind === 'rotten') {
      setFlashKey((k) => k + 1);
      soundEngine.playRotten();
    } else if (potato.kind === 'golden') {
      soundEngine.playGolden();
    } else {
      soundEngine.playPop();
    }
  }, []);

  const handleExitGameOver = (action: () => void) => {
    if (isResultInputLocked()) return;
    if (score > 0 && !isScoreSaved) {
      setShowConfirmExit(() => action);
    } else {
      action();
    }
  };

  // Sharing
  const gameUrl = `${window.location.origin}${window.location.pathname}`;
  const shareText = `ポテトパニック！【${DIFFICULTY_SETTINGS[difficulty].label}】で${score}点とれたよ🥔` +
    (roundStats.maxCombo >= 5 ? ` 最大${roundStats.maxCombo}コンボ！` : '') + '\n#ポテトパニック';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const openShare = (url: string) => {
    if (isResultInputLocked()) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const shareNative = () => {
    if (isResultInputLocked()) return;
    navigator.share({ title: 'ポテトパニック！', text: shareText, url: gameUrl }).catch(() => {
      // The player closed the share sheet; nothing to do.
    });
  };

  const comboBonusNow = comboBonus(comboCount);
  const tabRanking = rankingFor(ranking, rankingTab);

  return (
    <div className="flex flex-col h-dvh font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md p-4 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-2">
          <Trophy className="text-yellow-500 w-6 h-6" />
          <span className="text-xl font-bold text-gray-700">スコア: {score}</span>
        </div>
        <h1 className="text-2xl font-black text-pink-500 tracking-tighter hidden sm:block">
          ポテトパニック！
        </h1>
        <div className="flex items-center gap-4">
          <button
            onClick={toggleMute}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            aria-pressed={isMuted}
            aria-label={isMuted ? 'ミュート解除' : 'ミュート'}
            title={isMuted ? 'ミュート解除' : 'ミュート'}
          >
            {isMuted ? <VolumeX className="text-gray-400" /> : <Volume2 className="text-pink-500" />}
          </button>
          <div className="flex items-center gap-2">
            <Timer className={`${timeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-blue-500'} w-6 h-6`} />
            <span className={`text-xl font-mono font-bold ${timeLeft <= 5 ? 'text-red-500' : 'text-gray-700'}`}>
              {timeLeft}s
            </span>
          </div>
        </div>
      </header>

      {/* Main Game Area */}
      <main
        ref={gameAreaRef}
        className="flex-1 relative overflow-hidden bg-[#ffe4e1] cursor-pointer"
      >
        {/* Background Decoration (Sakura Petals) */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          {petals.map((petal, i) => (
            <motion.div
              key={i}
              className="absolute w-4 h-4 bg-pink-300 rounded-full"
              style={{
                left: `${petal.left}%`,
                top: `${petal.top}%`,
              }}
              animate={{
                y: [0, 100],
                x: [0, petal.drift],
                rotate: [0, 360],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: petal.duration,
                repeat: Infinity,
                ease: "linear",
                delay: petal.delay,
              }}
            />
          ))}
        </div>

        {/* Red flash when a rotten potato is tapped */}
        {flashKey > 0 && (
          <motion.div
            key={flashKey}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 bg-red-500 pointer-events-none z-10"
          />
        )}

        {/* Speed Up Indicator: sits below the potatoes (z-20) so it never hides a target */}
        <AnimatePresence>
          {gameState === 'playing' && isSpeedUp && timeLeft > SPEED_UP_AT_SECONDS - 3 && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1.2, opacity: 0.85 }}
              exit={{ scale: 2, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
            >
              <div className="bg-red-500 text-white px-8 py-4 rounded-full font-black text-4xl shadow-2xl rotate-[-5deg] border-4 border-white">
                SPEED UP!!
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Combo badge: also below the potatoes */}
        <AnimatePresence>
          {gameState === 'playing' && comboCount >= 3 && (
            <motion.div
              key="combo"
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="absolute top-3 inset-x-0 flex justify-center pointer-events-none z-10"
            >
              <motion.div
                key={comboCount}
                initial={{ scale: 1.3 }}
                animate={{ scale: 1 }}
                className="bg-orange-500 text-white px-4 py-1 rounded-full font-black shadow-lg border-2 border-white"
              >
                🔥 {comboCount} コンボ{comboBonusNow > 0 && <span className="ml-1 text-yellow-200">ボーナス+{comboBonusNow}</span>}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {potatoes.map((potato) => (
            <motion.button
              type="button"
              aria-label={KIND_LABELS[potato.kind]}
              data-kind={potato.kind}
              key={potato.id}
              // Appear almost instantly at a tappable size, and fade out quickly so a
              // disappearing potato never sits invisibly on top of a new one.
              initial={{ scale: 0.5, opacity: 0, rotate: -15 }}
              animate={{ scale: 1, opacity: 1, rotate: 0, transition: { duration: 0.1, ease: 'easeOut' } }}
              exit={{ scale: 0.6, opacity: 0, transition: { duration: EXIT_ANIMATION_MS / 1000 } }}
              className={`absolute cursor-pointer z-20 touch-manipulation rounded-full focus-visible:outline-4 focus-visible:outline-blue-600 ${potato.kind === 'golden' ? 'drop-shadow-[0_0_12px_rgba(255,200,0,0.9)]' : ''}`}
              style={{
                left: potato.x,
                top: potato.y,
                width: potato.size,
                height: potato.size,
              }}
              // Count the tap the moment the finger touches; onClick covers keyboard use.
              // A potato only scores once, so getting both events is harmless.
              onPointerDown={() => handlePotatoClick(potato)}
              onClick={() => handlePotatoClick(potato)}
            >
              <PotatoArt kind={potato.kind} className="w-full h-full drop-shadow-xl" />
            </motion.button>
          ))}
        </AnimatePresence>

        {/* Collected potato "pop" and floating "+1 / +3 / -2" (never block taps) */}
        {popups.map(({ id, potato, text }) => (
          <div key={id} className="contents" aria-hidden="true">
            <motion.div
              initial={{ scale: 1, opacity: 0.9 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="absolute pointer-events-none"
              style={{ left: potato.x, top: potato.y, width: potato.size, height: potato.size, zIndex: 21, filter: 'brightness(1.4)' }}
            >
              <PotatoArt kind={potato.kind} className="w-full h-full" />
            </motion.div>
            <motion.div
              initial={{ opacity: 1, y: 0, x: '-50%' }}
              animate={{ opacity: 0, y: -45, x: '-50%' }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className={`absolute pointer-events-none font-black text-2xl ${POPUP_COLORS[potato.kind]}`}
              style={{ left: potato.x + potato.size / 2, top: potato.y, zIndex: 25, textShadow: '0 0 4px #fff, 0 0 2px #fff' }}
            >
              {text}
            </motion.div>
          </div>
        ))}

        {/* Countdown "3, 2, 1, スタート！" */}
        <AnimatePresence>
          {(gameState === 'countdown' || showGo) && (
            <motion.div
              key="countdown-layer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 flex items-center justify-center pointer-events-none z-30 ${gameState === 'countdown' ? 'bg-black/20' : ''}`}
              role="status"
              aria-live="assertive"
            >
              <motion.div
                key={gameState === 'countdown' ? countdown : 'go'}
                initial={{ scale: 2.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                className={`font-black drop-shadow-[0_4px_0_rgba(255,255,255,0.9)] ${gameState === 'countdown' ? 'text-9xl text-pink-500' : 'text-6xl text-orange-500'}`}
              >
                {gameState === 'countdown' ? countdown : 'スタート！'}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Start Overlay */}
        {gameState === 'start' && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-30 p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white p-6 sm:p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full"
            >
              <h2 className="text-3xl font-black text-pink-500 mb-4">
                ポテトパニック！
              </h2>

              {showLeaderboard ? (
                <div className="mb-2">
                  <h3 className="text-xl font-bold text-gray-700 mb-1 flex items-center justify-center gap-2">
                    <Medal className="text-yellow-500" /> この端末のランキング
                  </h3>
                  <p className="text-[10px] text-gray-400 mb-3 text-center">※スコアはこのブラウザだけに保存されます（レベルごとに上位{RANKING_SIZE}件）</p>
                  <div role="tablist" aria-label="レベル" className="flex gap-1 mb-3">
                    {DIFFICULTIES.map((level) => (
                      <button
                        key={level}
                        role="tab"
                        aria-selected={rankingTab === level}
                        onClick={() => setRankingTab(level)}
                        className={`flex-1 py-2 rounded-xl text-sm font-bold transition-colors ${rankingTab === level
                          ? `${DIFFICULTY_SETTINGS[level].color} text-white shadow`
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                      >
                        {DIFFICULTY_SETTINGS[level].label}
                      </button>
                    ))}
                  </div>
                  <div role="tabpanel" className="bg-pink-50 rounded-2xl p-4 text-left">
                    {tabRanking.length > 0 ? (
                      <ol className="space-y-2">
                        {tabRanking.map((hs, idx) => (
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
                      <p className="text-center text-gray-400 py-4">「{DIFFICULTY_SETTINGS[rankingTab].label}」のスコアはまだありません</p>
                    )}
                  </div>
                  <button
                    onClick={() => setShowLeaderboard(false)}
                    className="mt-4 text-pink-500 font-bold hover:underline"
                  >
                    戻る
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-gray-600 mb-4 leading-relaxed">
                    じゃがいもが大量発生！<br/>
                    30秒で、出てきたじゃがいもをタップ！
                  </p>

                  <ul className="grid grid-cols-3 gap-2 mb-2 text-xs font-bold text-gray-600">
                    {(['normal', 'golden', 'rotten'] as PotatoKind[]).map((kind) => (
                      <li key={kind} className="bg-pink-50 rounded-2xl py-2 flex flex-col items-center gap-1">
                        <PotatoArt kind={kind} className="w-10 h-10" />
                        <span>{kind === 'normal' ? 'じゃがいも' : kind === 'golden' ? '金のじゃがいも' : 'くさったいも'}</span>
                        <span className={kind === 'rotten' ? 'text-red-600' : kind === 'golden' ? 'text-yellow-600' : 'text-pink-500'}>
                          {formatPoints(KIND_POINTS[kind])}点
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-gray-500 mb-5">🔥 テンポよく続けて取るとコンボボーナス！</p>

                  <div className="flex flex-col gap-3">
                    {DIFFICULTIES.map((level) => (
                      <button
                        key={level}
                        onClick={() => startGame(level)}
                        className={`w-full ${DIFFICULTY_SETTINGS[level].color} hover:opacity-90 text-white font-bold py-3 rounded-2xl transition-transform active:scale-95 shadow-md`}
                      >
                        {DIFFICULTY_SETTINGS[level].label}
                        {bests[level] > 0 && <span className="ml-2 text-xs font-normal opacity-90">ベスト {bests[level]}</span>}
                      </button>
                    ))}
                    <button
                      onClick={() => setShowLeaderboard(true)}
                      className="mt-1 text-pink-500 font-bold flex items-center justify-center gap-2 hover:bg-pink-50 py-2 rounded-xl transition-colors"
                    >
                      <Medal size={20} /> ランキングを見る
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameState === 'gameover' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-30 p-4">
            {/* Confetti for a new personal best */}
            {bestResult.isNew && (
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
            )}
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="relative bg-white p-6 sm:p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full"
            >
              <h2 className="text-4xl font-black text-red-500 mb-1">Time Up!</h2>
              <p className="text-gray-500 font-bold">レベル: {DIFFICULTY_SETTINGS[difficulty].label}</p>
              <div className="py-3">
                <p className="text-gray-500 text-sm tracking-widest mb-1">スコア</p>
                <p className="text-6xl font-black text-gray-800">{score}</p>
                <p className="text-sm text-gray-500 mt-1">
                  収穫 {roundStats.harvested}個 ・ 最大コンボ {roundStats.maxCombo}
                </p>
              </div>

              {bestResult.isNew ? (
                <motion.p
                  role="status"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: [0.5, 1.15, 1], opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  className="mb-4 inline-block bg-gradient-to-r from-yellow-300 to-orange-400 text-white font-black px-5 py-2 rounded-full shadow"
                >
                  🎉 自己ベスト更新！{bestResult.previous > 0 && <span className="text-sm font-bold">（前回 {bestResult.previous}）</span>}
                </motion.p>
              ) : (
                <p className="mb-4 text-sm text-gray-500">自己ベスト: <span className="font-bold text-gray-700">{bestResult.previous}</span></p>
              )}

              {/* Score Saving Section */}
              <div className="mb-4 bg-pink-50 p-4 rounded-2xl border border-pink-100">
                {isScoreSaved ? (
                  <div>
                    <p role="status" className="text-pink-600 font-bold py-2">
                      {savedOutsideRanking
                        ? `保存しました（「${DIFFICULTY_SETTINGS[difficulty].label}」の上位${RANKING_SIZE}件には届きませんでした）`
                        : 'スコアを保存しました！'}
                    </p>
                    <button onClick={() => { setShowLeaderboard(true); setGameState('start'); }} className="text-pink-600 font-bold underline">ランキングを見る</button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-pink-200 relative">
                      <User className="text-pink-400" size={20} />
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value.slice(0, 20))}
                        aria-label="プレイヤー名"
                        maxLength={20}
                        placeholder="プレイヤー名を入力"
                        className="min-w-0 flex-1 outline-none text-gray-700 font-bold pr-8"
                      />
                      {playerName && (
                        <button
                          aria-label="プレイヤー名を消す"
                          onClick={() => { if (!isResultInputLocked()) setPlayerName(''); }}
                          className="absolute right-2 text-gray-400 hover:text-pink-500 transition-colors"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                    <button
                      onClick={saveScore}
                      disabled={score === 0}
                      className="bg-pink-500 text-white font-bold py-2 rounded-xl hover:bg-pink-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      スコアを保存する
                    </button>
                  </div>
                )}
                {saveError && <p role="alert" className="mt-3 text-sm text-red-600">{saveError}</p>}
              </div>

              {/* Share */}
              {score > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-gray-500 mb-2">結果をシェア</p>
                  <div className="flex gap-2 justify-center">
                    <button
                      onClick={() => openShare(`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(gameUrl)}`)}
                      className="flex-1 bg-black text-white font-bold py-2 rounded-xl hover:opacity-85 transition-opacity"
                    >
                      Xでポスト
                    </button>
                    <button
                      onClick={() => openShare(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(gameUrl)}&text=${encodeURIComponent(shareText)}`)}
                      className="flex-1 bg-[#06C755] text-white font-bold py-2 rounded-xl hover:opacity-85 transition-opacity"
                    >
                      LINEで送る
                    </button>
                    {canNativeShare && (
                      <button
                        onClick={shareNative}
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
                  onClick={() => handleExitGameOver(() => startGame(difficulty))}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-lg"
                >
                  <RotateCcw />
                  同じレベルでリトライ
                </button>
                <button
                  onClick={() => handleExitGameOver(() => setGameState('start'))}
                  className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-2xl transition-transform active:scale-95"
                >
                  レベルを選び直す
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Confirmation Modal */}
        {showConfirmExit && (
            <div role="dialog" aria-modal="true" aria-labelledby="confirm-exit-title" className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-white p-6 rounded-3xl shadow-2xl text-center max-w-xs w-full"
              >
                <h3 id="confirm-exit-title" className="text-xl font-bold text-gray-800 mb-2">確認</h3>
                <p className="text-gray-600 mb-6">スコアが保存されていません。移動してもよろしいですか？</p>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => {
                      showConfirmExit();
                      setShowConfirmExit(null);
                    }}
                    className="w-full bg-red-500 text-white font-bold py-3 rounded-xl hover:bg-red-600 transition-colors"
                  >
                    保存せずに移動する
                  </button>
                  <button
                    onClick={() => setShowConfirmExit(null)}
                    className="w-full bg-gray-100 text-gray-700 font-bold py-3 rounded-xl hover:bg-gray-200 transition-colors"
                  >
                    キャンセル
                  </button>
                </div>
              </motion.div>
            </div>
        )}
      </main>

      {/* Footer / Instructions */}
      <footer className="bg-white/50 p-2 text-center text-xs text-gray-500">
        じゃがいもをタップ！ くさったじゃがいもはさわらないでね
      </footer>
    </div>
  );
}

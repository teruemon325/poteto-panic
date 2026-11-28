/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Home, Timer, Trophy, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from './audio';
import {
  GAME_DURATION_MS, GAME_OVER_INPUT_LOCK_MS, SPEED_UP_AT_SECONDS, DIFFICULTY_RULES,
  COUNTDOWN_FROM, COUNTDOWN_STEP_MS, COMBO_WINDOW_MS, NO_COMBO, EXIT_ANIMATION_MS, EXPIRY_GRACE_MS,
  FEATURED_LIFETIME_FACTOR, remainingSeconds, collectPotato, scoreHit, applyPoints, comboBonus,
  type Difficulty, type FeaturedSpawn, type RoundConfig,
} from './game';
import {
  loadRanking, saveToRanking, loadBest, recordBest,
  type ScoreEntry, type BestScores,
} from './ranking';
import { loadPlayerName, savePlayerName, loadMuted, saveMuted } from './prefs';
import {
  addToZukan, loadStoryStars, loadZukan, recordStoryStars, titleFor, type StoryStars,
} from './progress';
import {
  CHAPTERS, goalProgress, goalText, isGoalFailed, starsFor, type Chapter,
} from './story';
import { FREE_SPAWN_TABLE, VARIETIES, isBadVariety, pickVariety, type VarietyId } from './varieties';
import { THEMES } from './themes';
import { PotatoArt } from './PotatoArt';
import {
  DIFFICULTY_LABELS, FreeSelectScreen, HomeScreen, RankingScreen, StoryMapScreen, ZukanScreen,
} from './screens/MenuScreens';
import { DialogScreen } from './screens/DialogScreen';
import { FreeResult, StoryResult, type ResultStats } from './screens/ResultScreens';

interface PotatoTarget {
  id: number;
  kind: VarietyId;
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

type Screen = 'home' | 'free' | 'story' | 'zukan' | 'ranking' | 'intro' | 'outro';
type Phase = 'menu' | 'countdown' | 'playing' | 'result';
type Round = { mode: 'free'; difficulty: Difficulty } | { mode: 'story'; chapter: Chapter };

const DEFAULT_PLAYER_NAME = 'ゲストポテト';
const EMPTY_STATS: ResultStats = { score: 0, golden: 0, rottenTouches: 0, harvested: 0, maxCombo: 0 };

const formatPoints = (points: number) => (points > 0 ? `+${points}` : `${points}`);

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [phase, setPhase] = useState<Phase>('menu');
  const [round, setRound] = useState<Round>({ mode: 'free', difficulty: 'normal' });
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [showGo, setShowGo] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [potatoes, setPotatoes] = useState<PotatoTarget[]>([]);
  const [isSpeedUp, setIsSpeedUp] = useState(false);
  const [isMuted, setIsMuted] = useState(loadMuted);

  // In-round feedback
  const [comboCount, setComboCount] = useState(0);
  const [popups, setPopups] = useState<ScorePopup[]>([]);
  const [flashKey, setFlashKey] = useState(0);
  const [goalStats, setGoalStats] = useState({ golden: 0, rottenTouches: 0 });

  // Result of the last round
  const [roundStats, setRoundStats] = useState<ResultStats>(EMPTY_STATS);
  const [bestResult, setBestResult] = useState({ previous: 0, isNew: false });
  const [storyResult, setStoryResult] = useState({ stars: 0, previous: 0 });
  const [newZukan, setNewZukan] = useState<VarietyId[]>([]);

  // Saved on this device
  const [bests, setBests] = useState<BestScores>(loadBest);
  const [zukan, setZukan] = useState<VarietyId[]>(loadZukan);
  const [storyStars, setStoryStars] = useState<StoryStars>(loadStoryStars);
  const [ranking, setRanking] = useState<ScoreEntry[]>(loadRanking);
  const [rankingTab, setRankingTab] = useState<Difficulty>('normal');
  const [saveError, setSaveError] = useState('');
  const [isScoreSaved, setIsScoreSaved] = useState(false);
  const [savedOutsideRanking, setSavedOutsideRanking] = useState(false);
  const [lastSavedId, setLastSavedId] = useState('');
  const [showConfirmExit, setShowConfirmExit] = useState<(() => void) | null>(null);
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
  const statsRef = useRef<ResultStats>({ ...EMPTY_STATS });
  const seenRef = useRef(new Set<VarietyId>());
  const featuredRef = useRef<FeaturedSpawn[]>([]);

  const config: RoundConfig = useMemo(
    () => (round.mode === 'free'
      ? { ...DIFFICULTY_RULES[round.difficulty], table: FREE_SPAWN_TABLE }
      : round.chapter.round),
    [round],
  );

  const inStoryScene = round.mode === 'story' && (phase !== 'menu' || screen === 'intro' || screen === 'outro');
  const theme = THEMES[inStoryScene && round.mode === 'story' ? round.chapter.theme : 'home'];

  const particles = useMemo(() => Array.from({ length: 20 }, () => ({
    left: Math.random() * 100,
    top: Math.random() * 100,
    drift: Math.random() * 50 - 25,
    duration: Math.random() * 5 + 5,
    delay: Math.random() * 5,
  })), []);
  const raindrops = useMemo(() => Array.from({ length: 40 }, (_, i) => ({
    left: (i * 53) % 100,
    delay: (i % 10) * 0.12,
    duration: 0.7 + (i % 4) * 0.12,
  })), []);

  const isResultInputLocked = () => performance.now() < resultInputLockedUntil.current;
  // Wraps result-screen actions so taps right after time-up are ignored.
  const guard = (fn: () => void) => () => { if (!isResultInputLocked()) fn(); };

  const saveScore = () => {
    if (round.mode !== 'free' || score === 0 || isScoreSaved) return;
    const name = playerName.trim() || DEFAULT_PLAYER_NAME;
    try {
      const result = saveToRanking({ playerName: name, score, difficulty: round.difficulty });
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

  const setMuted = (muted: boolean) => {
    setIsMuted(muted);
    saveMuted(muted);
    // Apply right away (inside the tap), so the confirmation sound below can play.
    soundEngine.setMuted(muted);
  };

  const toggleMute = () => {
    const nextMute = !isMuted;
    setMuted(nextMute);
    if (!nextMute) {
      soundEngine.unlock();
      soundEngine.playBlip();
    }
  };

  // Home screen sound check: turns sound back on if needed and plays a short chime.
  const soundCheck = () => {
    if (isMuted) setMuted(false);
    soundEngine.unlock();
    soundEngine.playTest();
  };

  // Global interaction to unlock audio
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
    };
    // Browsers only allow audio to start from these "user activation" events
    // (iOS Safari needs touchend/click; touchstart alone is not enough).
    const events = ['pointerdown', 'touchend', 'click', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, unlock, { capture: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, unlock, { capture: true }));
    };
  }, []);

  // Stop BGM and pending timers on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopBgm();
      clearTimeout(comboResetTimer.current);
    };
  }, []);

  // --- Navigation ---------------------------------------------------------------

  const goTo = (next: Screen) => {
    setPhase('menu');
    setScreen(next);
    // The header shows the round in progress; menus and story scenes start clean.
    setScore(0);
    setTimeLeft(30);
  };

  // Focus changes can scroll even an overflow-hidden box; keep the play area pinned.
  useEffect(() => {
    if (gameAreaRef.current) gameAreaRef.current.scrollTop = 0;
  }, [screen, phase]);

  // Reset everything for a new round, then count down "3, 2, 1".
  const startRound = (next: Round) => {
    soundEngine.unlock();
    setRound(next);
    if (next.mode === 'free') setRankingTab(next.difficulty);
    const nextConfig = next.mode === 'free' ? null : next.chapter.round;
    featuredRef.current = [...(nextConfig?.featured ?? [])];
    scoreRef.current = 0;
    comboRef.current = NO_COMBO;
    statsRef.current = { ...EMPTY_STATS };
    seenRef.current = new Set();
    clearTimeout(comboResetTimer.current);
    setScore(0);
    setGoalStats({ golden: 0, rottenTouches: 0 });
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
    setNewZukan([]);
    activeTargets.current.clear();
    setCountdown(COUNTDOWN_FROM);
    setPhase('countdown');
  };

  const openChapter = (chapter: Chapter) => {
    setRound({ mode: 'story', chapter });
    goTo('intro');
  };

  // --- Round flow ------------------------------------------------------------------

  // Countdown: one beep per number, then the round begins
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown === 0) {
      gameDeadline.current = performance.now() + GAME_DURATION_MS;
      setPhase('playing');
      setShowGo(true);
      soundEngine.playGo();
      soundEngine.startBgm();
      return;
    }
    soundEngine.playCount();
    const t = window.setTimeout(() => setCountdown((c) => c - 1), COUNTDOWN_STEP_MS);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  useEffect(() => {
    if (!showGo) return;
    const t = window.setTimeout(() => setShowGo(false), 600);
    return () => clearTimeout(t);
  }, [showGo]);

  // Timer logic and end of round
  useEffect(() => {
    if (phase !== 'playing') return;

    const finishRound = () => {
      gameDeadline.current = 0;
      resultInputLockedUntil.current = performance.now() + GAME_OVER_INPUT_LOCK_MS;
      activeTargets.current.clear();
      clearTimeout(comboResetTimer.current);
      setPotatoes([]);
      setComboCount(0);
      setShowGo(false);
      soundEngine.stopBgm();

      const stats: ResultStats = { ...statsRef.current, score: scoreRef.current };
      setRoundStats(stats);
      const zukanResult = addToZukan(seenRef.current);
      setZukan(zukanResult.zukan);
      setNewZukan(zukanResult.added);

      if (round.mode === 'free') {
        const best = recordBest(round.difficulty, stats.score);
        setBestResult(best);
        setBests(loadBest());
        if (best.isNew) soundEngine.playNewRecord(); else soundEngine.playGameOver();
      } else {
        const stars = starsFor(round.chapter, stats);
        const saved = recordStoryStars(round.chapter.id, stars);
        setStoryStars(saved.stars);
        setStoryResult({ stars, previous: saved.previous });
        if (stars > 0) soundEngine.playNewRecord(); else soundEngine.playGameOver();
      }
      setPhase('result');
    };

    const updateTimer = () => {
      const seconds = remainingSeconds(gameDeadline.current, performance.now());
      setTimeLeft(seconds);
      if (seconds === 0) finishRound();
    };
    const timer = window.setInterval(updateTimer, 100);
    document.addEventListener('visibilitychange', updateTimer);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', updateTimer);
    };
  }, [phase, round]);

  // Potato generation logic
  useEffect(() => {
    if (phase !== 'playing') return;

    // Some rounds speed up in the second half
    const speedUp = timeLeft <= SPEED_UP_AT_SECONDS ? config.speedUp : undefined;
    const currentSpawnRate = speedUp?.spawnRate ?? config.spawnRate;
    const currentLifetime = speedUp?.lifetime ?? config.lifetime;

    if (speedUp && !isSpeedUp) {
      setIsSpeedUp(true);
    }

    const spawnPotato = () => {
      const now = performance.now();
      if (!gameAreaRef.current || now >= gameDeadline.current) return;

      // A featured variety appears once its moment comes, and stays a little longer.
      const secondsLeft = (gameDeadline.current - now) / 1000;
      const due = featuredRef.current.findIndex((f) => secondsLeft <= f.atSecondsLeft);
      const featured = due >= 0 ? featuredRef.current.splice(due, 1)[0] : undefined;
      const kind = featured?.variety ?? pickVariety(Math.random(), config.table);
      const lifetime = featured ? currentLifetime * FEATURED_LIFETIME_FACTOR : currentLifetime;

      const rect = gameAreaRef.current.getBoundingClientRect();
      const size = config.size;
      const newPotato: PotatoTarget = {
        id: potatoIdCounter.current++,
        kind,
        x: Math.random() * Math.max(0, rect.width - size),
        y: Math.random() * Math.max(0, rect.height - size),
        size,
        expiresAt: now + lifetime,
      };

      seenRef.current.add(kind);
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
  }, [phase, config, timeLeft <= SPEED_UP_AT_SECONDS]);

  const handlePotatoClick = useCallback((potato: PotatoTarget) => {
    const now = performance.now();
    if (!collectPotato(activeTargets.current, potato.id, gameDeadline.current, now)) return;

    const variety = VARIETIES[potato.kind];
    const hit = scoreHit(variety.points, comboRef.current, now);
    comboRef.current = hit.combo;
    scoreRef.current = applyPoints(scoreRef.current, hit.points);
    setScore(scoreRef.current);
    setPotatoes((prev) => prev.filter((p) => p.id !== potato.id));

    const stats = statsRef.current;
    if (isBadVariety(potato.kind)) {
      stats.rottenTouches++;
    } else {
      stats.harvested++;
      stats.maxCombo = Math.max(stats.maxCombo, hit.combo.count);
      if (potato.kind === 'golden') stats.golden++;
    }
    setGoalStats({ golden: stats.golden, rottenTouches: stats.rottenTouches });

    // The combo badge disappears once the combo window runs out.
    setComboCount(hit.combo.count);
    clearTimeout(comboResetTimer.current);
    comboResetTimer.current = window.setTimeout(() => setComboCount(0), COMBO_WINDOW_MS);

    const popup: ScorePopup = { id: popupIdCounter.current++, potato, text: formatPoints(hit.points) };
    setPopups((prev) => [...prev, popup]);
    window.setTimeout(() => setPopups((prev) => prev.filter((p) => p.id !== popup.id)), 700);

    if (isBadVariety(potato.kind)) {
      setFlashKey((k) => k + 1);
      soundEngine.playRotten();
    } else if (variety.points >= 3) {
      soundEngine.playGolden();
    } else {
      soundEngine.playPop();
    }
  }, []);

  const handleExitFreeResult = (action: () => void) => () => {
    if (isResultInputLocked()) return;
    if (score > 0 && !isScoreSaved) {
      setShowConfirmExit(() => action);
    } else {
      action();
    }
  };

  // Sharing (free play)
  const gameUrl = `${window.location.origin}${window.location.pathname}`;
  const shareText = round.mode === 'free'
    ? `ポテトパニック！【${DIFFICULTY_LABELS[round.difficulty].label}】で${score}点！ 称号「${titleFor(score).name}」🥔` +
      (roundStats.maxCombo >= 5 ? ` 最大${roundStats.maxCombo}コンボ！` : '') + '\n#ポテトパニック'
    : '';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const openShare = (url: string) => guard(() => { window.open(url, '_blank', 'noopener,noreferrer'); });

  const comboBonusNow = comboBonus(comboCount);
  const homeTitle = titleFor(Math.max(bests.easy, bests.normal, bests.hard)).name;
  const isPlaying = phase === 'playing';
  const goal = round.mode === 'story' ? round.chapter.goal : null;
  const hudStats = { score, ...goalStats };

  return (
    <div className="flex flex-col h-dvh font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md p-4 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-2">
          <Trophy className="text-yellow-500 w-6 h-6" />
          <span className="text-xl font-bold text-gray-700">スコア: {score}</span>
        </div>
        <h1 className="text-2xl font-black text-pink-500 tracking-tighter hidden sm:block">
          {round.mode === 'story' && inStoryScene ? `第${round.chapter.id}章 ${round.chapter.title}` : 'ポテトパニック！'}
        </h1>
        <div className="flex items-center gap-2 sm:gap-4">
          {phase === 'menu' && screen !== 'home' && screen !== 'intro' && screen !== 'outro' && (
            <button
              onClick={() => goTo('home')}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              aria-label="タイトルへ"
              title="タイトルへ"
            >
              <Home className="text-pink-500" />
            </button>
          )}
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
        className="flex-1 relative overflow-hidden cursor-pointer"
        // `clip` (where supported) also blocks programmatic scrolling, unlike `hidden`.
        style={{ background: theme.background, overflow: 'clip' }}
      >
        {/* Background particles */}
        <div className="absolute inset-0 pointer-events-none opacity-30">
          {particles.map((p, i) => (
            <motion.div
              key={i}
              className="absolute w-4 h-4 rounded-full"
              style={{ left: `${p.left}%`, top: `${p.top}%`, backgroundColor: theme.particle }}
              animate={{ y: [0, 100], x: [0, p.drift], rotate: [0, 360], opacity: [0, 1, 0] }}
              transition={{ duration: p.duration, repeat: Infinity, ease: 'linear', delay: p.delay }}
            />
          ))}
        </div>

        {/* Rain (story chapter 3) */}
        {theme.rain && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            {raindrops.map((d, i) => (
              <motion.div
                key={i}
                className="absolute w-0.5 h-6 bg-sky-500/40 rounded-full"
                style={{ left: `${d.left}%`, top: '-10%' }}
                animate={{ y: ['0vh', '110vh'] }}
                transition={{ duration: d.duration, repeat: Infinity, ease: 'linear', delay: d.delay }}
              />
            ))}
          </div>
        )}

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

        {/* Story goal (bottom), below the potatoes */}
        {goal && (phase === 'playing' || phase === 'countdown') && (
          <div className="absolute bottom-3 inset-x-0 flex justify-center pointer-events-none z-10 px-3">
            <div className={`rounded-full px-4 py-1.5 text-sm font-bold shadow border-2 ${isGoalFailed(goal, hudStats)
              ? 'bg-gray-100 text-gray-500 border-gray-200'
              : 'bg-white/90 text-orange-700 border-orange-200'}`}
            >
              🎯 {goalProgress(goal, hudStats)}
            </div>
          </div>
        )}

        {/* Speed Up Indicator: sits below the potatoes (z-20) so it never hides a target */}
        <AnimatePresence>
          {isPlaying && isSpeedUp && timeLeft > SPEED_UP_AT_SECONDS - 3 && (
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
          {isPlaying && comboCount >= 3 && (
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
              aria-label={isBadVariety(potato.kind)
                ? `${VARIETIES[potato.kind].name}（さわるとマイナス）`
                : `${VARIETIES[potato.kind].name}を収穫`}
              data-kind={potato.kind}
              key={potato.id}
              // Appear almost instantly at a tappable size, and fade out quickly so a
              // disappearing potato never sits invisibly on top of a new one.
              initial={{ scale: 0.5, opacity: 0, rotate: -15 }}
              animate={{ scale: 1, opacity: 1, rotate: 0, transition: { duration: 0.1, ease: 'easeOut' } }}
              exit={{ scale: 0.6, opacity: 0, transition: { duration: EXIT_ANIMATION_MS / 1000 } }}
              className={`absolute cursor-pointer z-20 touch-manipulation rounded-full focus-visible:outline-4 focus-visible:outline-blue-600 ${VARIETIES[potato.kind].points >= 3 ? 'drop-shadow-[0_0_12px_rgba(255,200,0,0.9)]' : ''}`}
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
              className={`absolute pointer-events-none font-black text-2xl ${VARIETIES[potato.kind].popupColor}`}
              style={{ left: potato.x + potato.size / 2, top: potato.y, zIndex: 25, textShadow: '0 0 4px #fff, 0 0 2px #fff' }}
            >
              {text}
            </motion.div>
          </div>
        ))}

        {/* Countdown "3, 2, 1, スタート！" */}
        <AnimatePresence>
          {(phase === 'countdown' || showGo) && (
            <motion.div
              key="countdown-layer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none z-30 ${phase === 'countdown' ? 'bg-black/20' : ''}`}
              role="status"
              aria-live="assertive"
            >
              <motion.div
                key={phase === 'countdown' ? countdown : 'go'}
                initial={{ scale: 2.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                className={`font-black drop-shadow-[0_4px_0_rgba(255,255,255,0.9)] ${phase === 'countdown' ? 'text-9xl text-pink-500' : 'text-6xl text-orange-500'}`}
              >
                {phase === 'countdown' ? countdown : 'スタート！'}
              </motion.div>
              {phase === 'countdown' && goal && (
                <p className="bg-white/90 rounded-full px-4 py-1.5 font-bold text-orange-700 shadow">🎯 {goalText(goal)}</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Menus and story scenes */}
        {phase === 'menu' && screen === 'home' && (
          <HomeScreen
            titleName={homeTitle}
            storyStars={storyStars}
            zukanCount={zukan.length}
            isMuted={isMuted}
            onSoundCheck={soundCheck}
            onStory={() => goTo('story')}
            onFree={() => goTo('free')}
            onZukan={() => goTo('zukan')}
            onRanking={() => goTo('ranking')}
          />
        )}
        {phase === 'menu' && screen === 'free' && (
          <FreeSelectScreen
            bests={bests}
            onStart={(difficulty) => startRound({ mode: 'free', difficulty })}
            onBack={() => goTo('home')}
          />
        )}
        {phase === 'menu' && screen === 'story' && (
          <StoryMapScreen stars={storyStars} onSelect={openChapter} onBack={() => goTo('home')} />
        )}
        {phase === 'menu' && screen === 'zukan' && <ZukanScreen zukan={zukan} onBack={() => goTo('home')} />}
        {phase === 'menu' && screen === 'ranking' && (
          <RankingScreen
            ranking={ranking}
            tab={rankingTab}
            onTab={setRankingTab}
            lastSavedId={lastSavedId}
            onBack={() => goTo('home')}
          />
        )}
        {phase === 'menu' && screen === 'intro' && round.mode === 'story' && (
          <DialogScreen
            key={`intro-${round.chapter.id}`}
            heading={`第${round.chapter.id}章 ${round.chapter.title}`}
            lines={round.chapter.intro}
            goal={goalText(round.chapter.goal)}
            finalLabel="スタート！"
            onAdvance={() => soundEngine.playBlip()}
            onDone={() => startRound(round)}
          />
        )}
        {phase === 'menu' && screen === 'outro' && round.mode === 'story' && (
          <DialogScreen
            key={`outro-${round.chapter.id}`}
            heading={`第${round.chapter.id}章 ${round.chapter.title}`}
            lines={round.chapter.outro}
            finalLabel={round.chapter.id < CHAPTERS.length ? '次の章へ ▶' : 'ストーリーをとじる'}
            onAdvance={() => soundEngine.playBlip()}
            onDone={() => {
              const next = CHAPTERS.find((c) => c.id === round.chapter.id + 1);
              if (next) openChapter(next); else goTo('story');
            }}
          />
        )}

        {/* Results */}
        {phase === 'result' && round.mode === 'free' && (
          <FreeResult
            difficulty={round.difficulty}
            score={score}
            stats={roundStats}
            best={bestResult}
            newZukan={newZukan}
            isSaved={isScoreSaved}
            savedOutsideRanking={savedOutsideRanking}
            saveError={saveError}
            playerName={playerName}
            onPlayerName={(name) => { if (!isResultInputLocked()) setPlayerName(name); }}
            onSave={guard(saveScore)}
            onShowRanking={guard(() => goTo('ranking'))}
            onShareX={openShare(`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(gameUrl)}`)}
            onShareLine={openShare(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(gameUrl)}&text=${encodeURIComponent(shareText)}`)}
            onShareNative={canNativeShare ? guard(() => {
              navigator.share({ title: 'ポテトパニック！', text: shareText, url: gameUrl }).catch(() => {
                // The player closed the share sheet; nothing to do.
              });
            }) : undefined}
            onRetry={handleExitFreeResult(() => startRound(round))}
            onLevels={handleExitFreeResult(() => goTo('free'))}
          />
        )}
        {phase === 'result' && round.mode === 'story' && (
          <StoryResult
            chapter={round.chapter}
            score={score}
            stats={roundStats}
            stars={storyResult.stars}
            previousStars={storyResult.previous}
            newZukan={newZukan}
            onContinue={guard(() => goTo('outro'))}
            onRetry={guard(() => startRound(round))}
            onMap={guard(() => goTo('story'))}
          />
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
        じゃがいもをタップ！ くさったいもはさわらないでね
      </footer>
    </div>
  );
}

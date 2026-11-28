/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, Trophy, RotateCcw, Volume2, VolumeX, User, Medal, X } from 'lucide-react';
import { soundEngine } from './audio';
import {
  GAME_DURATION_MS, GAME_OVER_INPUT_LOCK_MS, SPEED_UP_AT_SECONDS, DIFFICULTY_RULES,
  remainingSeconds, collectPotato, type Difficulty,
} from './game';
import { 
  onAuthStateChanged, 
  signInAnonymously,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  where,
  onSnapshot, 
  serverTimestamp, 
  Timestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';

interface PotatoTarget {
  id: number;
  x: number;
  y: number;
  createdAt: number;
}

interface HighScore {
  id: string;
  playerName: string;
  score: number;
  difficulty: string;
  createdAt: Timestamp;
  userId: string;
}

const DIFFICULTY_SETTINGS = {
  easy: { ...DIFFICULTY_RULES.easy, label: 'かんたん', color: 'bg-green-500' },
  normal: { ...DIFFICULTY_RULES.normal, label: 'ふつう', color: 'bg-yellow-500' },
  hard: { ...DIFFICULTY_RULES.hard, label: 'むずかしい', color: 'bg-red-500' },
};

export default function App() {
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [potatoes, setPotatoes] = useState<PotatoTarget[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [isSpeedUp, setIsSpeedUp] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  // Firebase State
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState('');
  const [authAttempt, setAuthAttempt] = useState(0);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardAttempt, setLeaderboardAttempt] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isScoreSaved, setIsScoreSaved] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showConfirmExit, setShowConfirmExit] = useState(null as null | (() => void));
  const [playerName, setPlayerName] = useState('');
  
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const potatoIdCounter = useRef(0);

  const gameDeadline = useRef(0);
  const activeTargets = useRef(new Map<number, number>());
  const saveInFlight = useRef(false);
  const gameRound = useRef(0);
  const resultInputLockedUntil = useRef(0);
  const petals = useMemo(() => Array.from({ length: 20 }, () => ({
    left: Math.random() * 100,
    top: Math.random() * 100,
    drift: Math.random() * 50 - 25,
    duration: Math.random() * 5 + 5,
    delay: Math.random() * 5,
  })), []);

  // A slow or unavailable backend must not block local play.
  useEffect(() => {
    let cancelled = false;
    setAuthError('');
    const timeout = window.setTimeout(() => {
      if (!auth.currentUser) setAuthError('オンライン保存に接続できません。ゲームはそのまま遊べます。');
    }, 8000);
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (cancelled) return;
      setUser(currentUser);
      if (currentUser) {
        clearTimeout(timeout);
        setAuthError('');
        setPlayerName(name => name || 'ゲストポテト');
      } else {
        signInAnonymously(auth).catch(() => {
          if (!cancelled) {
            clearTimeout(timeout);
            setAuthError('オンライン保存に接続できません。ゲームはそのまま遊べます。');
          }
        });
      }
    });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      unsubscribe();
    };
  }, [authAttempt]);

  // Subscribe only while the leaderboard is visible.
  useEffect(() => {
    if (!showLeaderboard || gameState !== 'start') return;
    setLeaderboardLoading(true);
    setLeaderboardError('');
    setHighScores([]);
    const timeout = window.setTimeout(() => {
      setLeaderboardLoading(false);
      setLeaderboardError('ランキングに接続できません。時間をおいて再試行してください。');
    }, 8000);
    const today = new Date().toLocaleDateString('ja-JP', {
      year: 'numeric', month: '2-digit', day: '2-digit'
    }).replace(/\//g, '-');
    const q = query(collection(db, 'scores'), where('date', '==', today),
      orderBy('score', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, { includeMetadataChanges: true }, (snapshot) => {
      const scores: HighScore[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (typeof data.playerName === 'string' && Number.isFinite(data.score) &&
            Object.hasOwn(DIFFICULTY_SETTINGS, data.difficulty)) {
          scores.push({ ...data, id: doc.id } as HighScore);
        }
      });
      setHighScores(scores);
      if (!snapshot.metadata.fromCache) {
        clearTimeout(timeout);
        setLeaderboardLoading(false);
        setLeaderboardError('');
      }
    }, () => {
      clearTimeout(timeout);
      setLeaderboardLoading(false);
      setLeaderboardError('ランキングを取得できませんでした。再試行してください。');
    });
    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  }, [showLeaderboard, gameState, leaderboardAttempt]);

  const isResultInputLocked = () => performance.now() < resultInputLockedUntil.current;

  const saveScore = async () => {
    if (isResultInputLocked()) return;
    if (!user || score === 0 || saveInFlight.current || isScoreSaved) return;
    if (!navigator.onLine) {
      setSaveError('オフラインです。接続後にもう一度保存してください。');
      return;
    }
    saveInFlight.current = true;
    const round = gameRound.current;
    setSaveError('');
    
    setIsSaving(true);
    try {
      const today = new Date().toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).replace(/\//g, '-');

      const scoreData = {
        playerName: playerName.trim() || '名無しのポテト',
        score: score,
        difficulty: difficulty,
        date: today,
        createdAt: serverTimestamp(),
        userId: user.uid
      };
      
      await addDoc(collection(db, 'scores'), scoreData);
      if (round === gameRound.current) setIsScoreSaved(true);
    } catch {
      if (round === gameRound.current) {
        setSaveError('保存できませんでした。接続を確認して、もう一度お試しください。');
      }
    } finally {
      // A delayed response from an earlier round must not change the new game.
      if (round === gameRound.current) {
        saveInFlight.current = false;
        setIsSaving(false);
      }
    }
  };

  // Audio & Sound Handling
  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    soundEngine.setMuted(nextMute);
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

  // Stop BGM on component unmount
  useEffect(() => {
    return () => {
      soundEngine.stopBgm();
    };
  }, []);

  // Start Game
  const startGame = (selectedDifficulty: Difficulty) => {
    gameRound.current++;
    saveInFlight.current = false;
    setIsSaving(false);
    soundEngine.unlock();
    setDifficulty(selectedDifficulty);
    setScore(0);
    setTimeLeft(30);
    setPotatoes([]);
    setIsSpeedUp(false);
    setIsScoreSaved(false);
    setSaveError('');
    setShowLeaderboard(false);
    activeTargets.current.clear();
    gameDeadline.current = performance.now() + GAME_DURATION_MS;
    setGameState('playing');
    
    // Play start jingle and launch background music
    soundEngine.playStart();
    soundEngine.startBgm();
  };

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
        setPotatoes([]);
        setGameState('gameover');
        soundEngine.stopBgm();
        soundEngine.playGameOver();
      }
    };
    const timer = window.setInterval(updateTimer, 100);
    document.addEventListener('visibilitychange', updateTimer);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', updateTimer);
    };
  }, [gameState]);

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
      const x = Math.random() * Math.max(0, rect.width - size);
      const y = Math.random() * Math.max(0, rect.height - size);
      
      const newPotato: PotatoTarget = {
        id: potatoIdCounter.current++,
        x,
        y,
        createdAt: performance.now(),
      };
      
      activeTargets.current.set(newPotato.id, newPotato.createdAt + currentLifetime);
      setPotatoes((prev) => [...prev, newPotato]);
    };

    const spawnInterval = setInterval(spawnPotato, currentSpawnRate);

    // Cleanup old potatoes based on dynamic lifetime
    const cleanupInterval = setInterval(() => {
      const now = performance.now();
      for (const [id, expiresAt] of activeTargets.current) {
        if (now >= expiresAt) activeTargets.current.delete(id);
      }
      setPotatoes((prev) => prev.filter((p) => activeTargets.current.has(p.id)));
    }, 100);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(cleanupInterval);
    };
  }, [gameState, difficulty, timeLeft <= SPEED_UP_AT_SECONDS]);

  const handlePotatoClick = useCallback((id: number) => {
    if (!collectPotato(activeTargets.current, id, gameDeadline.current, performance.now())) return;
    setScore((prev) => prev + 1);
    setPotatoes((prev) => prev.filter((p) => p.id !== id));
    soundEngine.playPop();
  }, []);

  const handleExitGameOver = (action: () => void) => {
    if (isResultInputLocked()) return;
    if (score > 0 && !isScoreSaved) {
      setShowConfirmExit(() => action);
    } else {
      action();
    }
  };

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
            title={isMuted ? "ミュート解除" : "ミュート"}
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

        {/* Speed Up Indicator: sits below the potatoes (z-20) so it never hides a target */}
        <AnimatePresence>
          {isSpeedUp && timeLeft > SPEED_UP_AT_SECONDS - 3 && (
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

        <AnimatePresence>
          {potatoes.map((potato) => (
            <motion.button
              type="button"
              aria-label="じゃがいもを収穫"
              key={potato.id}
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 1.5, opacity: 0, filter: 'brightness(1.5)' }}
              className="absolute cursor-pointer z-20 touch-manipulation rounded-full focus-visible:outline-4 focus-visible:outline-blue-600"
              style={{ 
                left: potato.x, 
                top: potato.y,
                width: DIFFICULTY_SETTINGS[difficulty].size,
                height: DIFFICULTY_SETTINGS[difficulty].size
              }}
              onClick={() => handlePotatoClick(potato.id)}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
            >
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl">
                <path 
                  d="M20,50 C20,30 40,20 60,20 C80,20 90,40 90,60 C90,80 70,90 40,90 C20,90 10,70 20,50" 
                  fill="#FFD700" 
                  stroke="#DAA520" 
                  strokeWidth="4"
                />
                <circle cx="35" cy="45" r="3" fill="#DAA520" opacity="0.6" />
                <circle cx="65" cy="35" r="3" fill="#DAA520" opacity="0.6" />
                <circle cx="75" cy="65" r="3" fill="#DAA520" opacity="0.6" />
                <circle cx="45" cy="75" r="3" fill="#DAA520" opacity="0.6" />
              </svg>
            </motion.button>
          ))}
        </AnimatePresence>

        {/* Start Overlay */}
        {gameState === 'start' && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-30 p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full"
            >
              <h2 className="text-3xl font-black text-pink-500 mb-4">
                ポテトパニック！
              </h2>
              
              {showLeaderboard ? (
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-gray-700 mb-1 flex items-center justify-center gap-2">
                    <Medal className="text-yellow-500" /> 今日のランキング
                  </h3>
                  <p className="text-[10px] text-gray-400 mb-4 text-center">※毎日リセットされます</p>
                  <div className="bg-pink-50 rounded-2xl p-4 text-left">
                    {leaderboardLoading && <p role="status" className="text-center text-gray-500 py-2">ランキングを読み込み中...</p>}
                    {leaderboardError && (
                      <div role="status" className="text-center text-sm text-gray-600 py-2">
                        <p>{leaderboardError}</p>
                        <button onClick={() => setLeaderboardAttempt(n => n + 1)} className="mt-2 text-pink-600 font-bold underline">再試行</button>
                      </div>
                    )}
                    {highScores.length > 0 ? (
                      <div className="space-y-2">
                        {highScores.map((hs, idx) => (
                          <div key={hs.id} className="flex justify-between items-center border-b border-pink-100 pb-1">
                            <div className="flex items-center gap-2">
                              <span className="text-pink-400 font-mono w-4">{idx + 1}.</span>
                              <span className="font-bold text-gray-700 truncate max-w-[120px]">{hs.playerName}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded text-white ${DIFFICULTY_SETTINGS[hs.difficulty as Difficulty].color}`}>
                                {DIFFICULTY_SETTINGS[hs.difficulty as Difficulty].label}
                              </span>
                            </div>
                            <span className="font-black text-pink-600">{hs.score}</span>
                          </div>
                        ))}
                      </div>
                    ) : !leaderboardLoading && !leaderboardError ? (
                      <p className="text-center text-gray-400 py-4">まだスコアがありません</p>
                    ) : null}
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
                  <p className="text-gray-600 mb-6 leading-relaxed">
                    じゃがいもが大量発生！<br/>
                    30秒で、出てきたじゃがいもをタップ！<br/>
                    レベルを選んでスタートしよう！
                  </p>
                  
                  <div className="flex flex-col gap-3">
                    {(Object.keys(DIFFICULTY_SETTINGS) as Difficulty[]).map((level) => (
                      <button
                        key={level}
                        onClick={() => startGame(level)}
                        className={`w-full ${DIFFICULTY_SETTINGS[level].color} hover:opacity-90 text-white font-bold py-3 rounded-2xl transition-transform active:scale-95 shadow-md`}
                      >
                        {DIFFICULTY_SETTINGS[level].label}
                      </button>
                    ))}
                    <button 
                      onClick={() => setShowLeaderboard(true)}
                      className="mt-2 text-pink-500 font-bold flex items-center justify-center gap-2 hover:bg-pink-50 py-2 rounded-xl transition-colors"
                    >
                      <Medal size={20} /> リーダーボードを見る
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
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="bg-white p-8 rounded-3xl shadow-2xl text-center w-full max-w-md overflow-y-auto max-h-full"
            >
              <h2 className="text-4xl font-black text-red-500 mb-2">Time Up!</h2>
              <p className="text-gray-500 font-bold">レベル: {DIFFICULTY_SETTINGS[difficulty].label}</p>
              <div className="py-4">
                <p className="text-gray-500 text-sm uppercase tracking-widest mb-1">収穫した数</p>
                <p className="text-6xl font-black text-gray-800">{score}</p>
              </div>

              {/* Score Saving Section */}
              <div className="mb-6 bg-pink-50 p-4 rounded-2xl border border-pink-100">
                {isScoreSaved ? (
                  <div>
                    <p role="status" className="text-pink-600 font-bold py-2">スコアを保存しました！</p>
                    <button onClick={() => { setShowLeaderboard(true); setGameState('start'); }} className="text-pink-600 font-bold underline">今日のランキングを見る</button>
                  </div>
                ) : user ? (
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
                      disabled={isSaving || score === 0}
                      className="bg-pink-500 text-white font-bold py-2 rounded-xl hover:bg-pink-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isSaving ? '保存中...' : 'スコアを保存する'}
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-2">
                    {authError ? (
                      <div role="status" className="text-sm text-gray-600">
                        <p>{authError}</p>
                        <button onClick={() => setAuthAttempt(n => n + 1)} className="mt-2 text-pink-600 font-bold underline">接続を再試行</button>
                      </div>
                    ) : <p role="status" className="text-sm text-gray-500 animate-pulse">認証を準備中...</p>}
                  </div>
                )}
                {saveError && <p role="alert" className="mt-3 text-sm text-red-600">{saveError}</p>}
              </div>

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
        制限時間内にできるだけ多くのじゃがいもをタップしよう！
      </footer>
    </div>
  );
}

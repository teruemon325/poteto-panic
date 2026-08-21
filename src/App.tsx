/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, Trophy, Play, RotateCcw, Volume2, VolumeX, User, LogIn, LogOut, Medal, X } from 'lucide-react';
import { Howl, Howler } from 'howler';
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
  Timestamp,
  getDocFromServer,
  doc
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

type Difficulty = 'easy' | 'normal' | 'hard';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const DIFFICULTY_SETTINGS = {
  easy: { spawnRate: 1000, lifetime: 2000, size: 80, label: 'かんたん', color: 'bg-green-500' },
  normal: { spawnRate: 800, lifetime: 1500, size: 70, label: 'ふつう', color: 'bg-yellow-500' },
  hard: { spawnRate: 300, lifetime: 600, size: 50, label: 'むずかしい', color: 'bg-red-500' },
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
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isScoreSaved, setIsScoreSaved] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showConfirmExit, setShowConfirmExit] = useState(null as null | (() => void));
  const [playerName, setPlayerName] = useState('');
  
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const potatoIdCounter = useRef(0);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      // Only set initial name if it's currently empty AND we haven't set it yet for this user
      if (currentUser && !playerName) {
        setPlayerName('ゲストポテト');
      }
    });
    return () => unsubscribe();
  }, []); // Remove playerName from dependencies to prevent re-filling when user clears it

  // Auto-login anonymously if not authenticated
  useEffect(() => {
    if (isAuthReady && !user) {
      signInAnonymously(auth).catch(error => {
        console.error("Anonymous sign-in failed. Please enable it in Firebase Console:", error);
      });
    }
  }, [isAuthReady, user]);

  // Test Connection
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();
  }, []);

  // Leaderboard Listener
  useEffect(() => {
    // Get today's date in YYYY-MM-DD format (local time)
    const today = new Date().toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).replace(/\//g, '-');

    const q = query(
      collection(db, 'scores'),
      where('date', '==', today),
      orderBy('score', 'desc'),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const scores: HighScore[] = [];
      snapshot.forEach((doc) => {
        scores.push({ id: doc.id, ...doc.data() } as HighScore);
      });
      setHighScores(scores);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'scores');
    });

    return () => unsubscribe();
  }, []);

  const saveScore = async () => {
    if (!user || score === 0 || isSaving) return;
    
    setIsSaving(true);
    try {
      const today = new Date().toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).replace(/\//g, '-');

      const scoreData = {
        playerName: playerName || user.displayName || '名無しのポテト',
        score: score,
        difficulty: difficulty,
        date: today,
        createdAt: serverTimestamp(),
        userId: user.uid
      };
      
      await addDoc(collection(db, 'scores'), scoreData);
      setIsScoreSaved(true);
      setShowLeaderboard(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'scores');
    } finally {
      setIsSaving(false);
    }
  };

  // Audio refs
  const popSfxRef = useRef<Howl | null>(null);

  // Initialize Audio
  useEffect(() => {
    // SFX
    popSfxRef.current = new Howl({
      src: [
        'https://www.soundjay.com/buttons/sounds/button-3.mp3',
        'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3'
      ],
      volume: 0.5,
      html5: false,
      preload: true,
      pool: 10,
    });

    return () => {
      popSfxRef.current?.unload();
    };
  }, []);

  // Helper to ensure audio context is active
  const resumeAudio = useCallback(() => {
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume().catch(console.error);
    }
  }, []);

  // Synthesized fallback sound (Web Audio API) - Brighter version
  const playFallbackPop = useCallback(() => {
    try {
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, ctx.currentTime); // Higher frequency for brightness
      osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.1);
      
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {
      // Silent
    }
  }, []);

  const playPopSound = useCallback(() => {
    if (isMuted) return;
    resumeAudio();
    
    if (popSfxRef.current && popSfxRef.current.state() === 'loaded') {
      popSfxRef.current.play();
    } else {
      playFallbackPop();
    }
  }, [isMuted, resumeAudio, playFallbackPop]);

  // Mute logic
  useEffect(() => {
    Howler.mute(isMuted);
  }, [isMuted]);

  // Global interaction to unlock audio
  useEffect(() => {
    const unlock = () => {
      resumeAudio();
    };
    window.addEventListener('click', unlock);
    window.addEventListener('touchstart', unlock);
    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, [resumeAudio]);

  // Start Game
  const startGame = (selectedDifficulty: Difficulty) => {
    resumeAudio();
    setDifficulty(selectedDifficulty);
    setScore(0);
    setTimeLeft(30);
    setPotatoes([]);
    setIsSpeedUp(false);
    setIsScoreSaved(false);
    setGameState('playing');
    
    // Play sound to unlock context
    playPopSound();
  };

  // Timer logic
  useEffect(() => {
    if (gameState !== 'playing') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setGameState('gameover');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState]);

  // Potato generation logic
  useEffect(() => {
    if (gameState !== 'playing') return;

    // Determine current settings (Normal gets harder in second half)
    const baseSettings = DIFFICULTY_SETTINGS[difficulty];
    const isNormalSecondHalf = difficulty === 'normal' && timeLeft <= 15;
    
    const currentSpawnRate = isNormalSecondHalf ? 550 : baseSettings.spawnRate;
    const currentLifetime = isNormalSecondHalf ? 1100 : baseSettings.lifetime;

    if (isNormalSecondHalf && !isSpeedUp) {
      setIsSpeedUp(true);
    }

    const spawnPotato = () => {
      if (!gameAreaRef.current) return;
      
      const rect = gameAreaRef.current.getBoundingClientRect();
      const size = baseSettings.size;
      const x = Math.random() * (rect.width - size);
      const y = Math.random() * (rect.height - size);
      
      const newPotato: PotatoTarget = {
        id: potatoIdCounter.current++,
        x,
        y,
        createdAt: Date.now(),
      };
      
      setPotatoes((prev) => [...prev, newPotato]);
    };

    const spawnInterval = setInterval(spawnPotato, currentSpawnRate);

    // Cleanup old potatoes based on dynamic lifetime
    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      setPotatoes((prev) => prev.filter((p) => now - p.createdAt < currentLifetime));
    }, 100);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(cleanupInterval);
    };
  }, [gameState, difficulty, timeLeft <= 15]);

  const handlePotatoClick = useCallback((id: number) => {
    setScore((prev) => prev + 1);
    setPotatoes((prev) => prev.filter((p) => p.id !== id));
    playPopSound();
  }, [playPopSound]);

  const handleExitGameOver = (action: () => void) => {
    if (score > 0 && !isScoreSaved) {
      setShowConfirmExit(() => action);
    } else {
      action();
    }
  };

  return (
    <div className="flex flex-col h-screen font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md p-4 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-2">
          <Trophy className="text-yellow-500 w-6 h-6" />
          <span className="text-xl font-bold text-gray-700">スコア: {score}</span>
        </div>
        <h1 className="text-2xl font-black text-pink-500 tracking-tighter hidden sm:block leading-tight">
          展勝地<br />ポテトパニック！
        </h1>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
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
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-4 h-4 bg-pink-300 rounded-full"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{
                y: [0, 100],
                x: [0, Math.random() * 50 - 25],
                rotate: [0, 360],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: Math.random() * 5 + 5,
                repeat: Infinity,
                ease: "linear",
                delay: Math.random() * 5,
              }}
            />
          ))}
        </div>

        {/* Speed Up Indicator */}
        <AnimatePresence>
          {isSpeedUp && timeLeft > 12 && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 1 }}
              exit={{ scale: 3, opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-40"
            >
              <div className="bg-red-500 text-white px-8 py-4 rounded-full font-black text-4xl shadow-2xl rotate-[-5deg] border-4 border-white">
                SPEED UP!!
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {potatoes.map((potato) => (
            <motion.div
              key={potato.id}
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 1.5, opacity: 0, filter: 'brightness(1.5)' }}
              className="absolute cursor-pointer z-20"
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
            </motion.div>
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
              <h2 className="text-3xl font-black text-pink-500 mb-4 leading-tight">
                展勝地<br />ポテトパニック！
              </h2>
              
              {showLeaderboard ? (
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-gray-700 mb-1 flex items-center justify-center gap-2">
                    <Medal className="text-yellow-500" /> 今日のランキング
                  </h3>
                  <p className="text-[10px] text-gray-400 mb-4 text-center">※毎日リセットされます</p>
                  <div className="bg-pink-50 rounded-2xl p-4 text-left">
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
                    ) : (
                      <p className="text-center text-gray-400 py-4">まだスコアがありません</p>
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
                  <p className="text-gray-600 mb-6 leading-relaxed">
                    桜舞う展勝地にじゃがいもが大量発生！<br/>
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
                  <div className="text-pink-600 font-bold flex items-center justify-center gap-2 py-2">
                    <Trophy size={20} /> スコアを保存しました！
                  </div>
                ) : user ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-pink-200 relative">
                      <User className="text-pink-400" size={20} />
                      <input 
                        type="text" 
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value.slice(0, 20))}
                        placeholder="プレイヤー名を入力"
                        className="flex-1 outline-none text-gray-700 font-bold pr-8"
                      />
                      {playerName && (
                        <button 
                          onClick={() => setPlayerName('')}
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
                    <p className="text-sm text-gray-500 animate-pulse">認証を準備中...</p>
                  </div>
                )}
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
        <AnimatePresence>
          {showConfirmExit && (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white p-6 rounded-3xl shadow-2xl text-center max-w-xs w-full"
              >
                <h3 className="text-xl font-bold text-gray-800 mb-2">確認</h3>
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
        </AnimatePresence>
      </main>

      {/* Footer / Instructions */}
      <footer className="bg-white/50 p-2 text-center text-xs text-gray-500">
        制限時間内にできるだけ多くのじゃがいもをタップしよう！
      </footer>
    </div>
  );
}

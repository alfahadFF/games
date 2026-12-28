import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// Supports #37 تحدي سرعة البديهة (Stroop & Reflex) AND #40 تحدي الذاكرة (Pattern Sequence)
export const ReactionReflexGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [task, setTask] = useState<{ word: string; colorHex: string; correctIdx: number }>({
    word: 'أحمر',
    colorHex: '#2563EB',
    correctIdx: 1,
  });

  const PAL = [
    { name: 'أحمر', hex: '#DC2626' },
    { name: 'أزرق', hex: '#2563EB' },
    { name: 'أخضر', hex: '#16A34A' },
    { name: 'أصفر', hex: '#EAB308' },
  ];

  const nextTask = useCallback(() => {
    const wordIdx = Math.floor(Math.random() * 4);
    const colorIdx = Math.floor(Math.random() * 4);
    setTask({
      word: PAL[wordIdx].name,
      colorHex: PAL[colorIdx].hex,
      correctIdx: colorIdx,
    });
  }, []);

  const startGame = useCallback(() => {
    setRound(1);
    setScore(0);
    setStreak(0);
    nextTask();
    setGameState('PLAYING');
    sound.click();
  }, [nextTask]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const answer = (idx: number) => {
    if (gameState !== 'PLAYING') return;
    let nextScore = score;
    if (idx === task.correctIdx) {
      const nextStreak = streak + 1;
      nextScore = score + 50 + nextStreak * 10;
      setScore(nextScore);
      setStreak(nextStreak);
      sound.success();
    } else {
      setStreak(0);
      sound.error();
    }

    if (round >= 12) {
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(nextScore);
    } else {
      setRound((r) => r + 1);
      nextTask();
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">تحدي سرعة البديهة</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            انتبه! اختر «لون الخط» الحقيقي للكلمة وليس معناها المكتوب بأقصى سرعة عبر ١٢ جولة.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ التحدي
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أعلى نتيجة: {toArabicDigits(bestScore)}</p>
          )}
        </div>
      </div>
    );
  }

  if (gameState === 'GAME_OVER') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[440px] flex flex-col items-center justify-center text-center gap-4">
        <h3 className="text-2xl font-extrabold text-white">اكتمل التحدي!</h3>
        <p className="text-4xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(score)} نقطة</p>
        <button
          type="button"
          onClick={startGame}
          className="px-7 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          العب مرة أخرى
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 max-w-xl mx-auto space-y-8 text-center">
      <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span>الجولة {toArabicDigits(round)} / ١٢</span>
        <span className="text-emerald-400 font-bold">سلسلة: {toArabicDigits(streak)}</span>
        <span>النقاط: <strong className="font-mono text-[#E9AE3B]">{toArabicDigits(score)}</strong></span>
      </div>

      <div className="py-8 bg-[#0B1117] rounded-2xl border border-white/10 space-y-2">
        <p className="text-xs text-slate-400">ما هو لون الحبر المكتوب به هذه الكلمة؟</p>
        <p style={{ color: task.colorHex }} className="text-5xl sm:text-6xl font-display font-extrabold">
          {task.word}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {PAL.map((p, idx) => (
          <button
            key={p.name}
            type="button"
            onClick={() => answer(idx)}
            className="py-3.5 rounded-xl bg-[#1A2430] hover:bg-[#243242] border border-white/10 text-white font-bold text-base"
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
};

export const MemorySequenceGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userIdx, setUserIdx] = useState(0);
  const [showing, setShowing] = useState(false);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [level, setLevel] = useState(1);

  const PADS = [
    { label: '١', bg: '#C82829', freq: 330 },
    { label: '٢', bg: '#16A34A', freq: 440 },
    { label: '٣', bg: '#2563EB', freq: 523 },
    { label: '٤', bg: '#D99B26', freq: 659 },
  ];

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const playSequence = useCallback((seq: number[]) => {
    setShowing(true);
    seq.forEach((pad, idx) => {
      window.setTimeout(() => {
        setActivePad(pad);
        sound.tileMerge(pad + 1);
        window.setTimeout(() => setActivePad(null), 320);
      }, idx * 540 + 300);
    });
    timerRef.current = window.setTimeout(() => {
      setShowing(false);
    }, seq.length * 540 + 420);
  }, []);

  const startGame = useCallback(() => {
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setUserIdx(0);
    setLevel(1);
    setGameState('PLAYING');
    playSequence(first);
  }, [playSequence]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const handlePad = (idx: number) => {
    if (showing || gameState !== 'PLAYING') return;
    setActivePad(idx);
    sound.tileMerge(idx + 1);
    window.setTimeout(() => setActivePad(null), 180);

    if (sequence[userIdx] !== idx) {
      sound.gameOver();
      setGameState('GAME_OVER');
      onGameComplete((level - 1) * 50);
      return;
    }

    if (userIdx + 1 === sequence.length) {
      const nextLevel = level + 1;
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setLevel(nextLevel);
      setSequence(nextSeq);
      setUserIdx(0);
      sound.success();
      playSequence(nextSeq);
    } else {
      setUserIdx((u) => u + 1);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">تحدي الذاكرة المتسلسل</h2>
          <p className="text-sm sm:text-base text-slate-300">
            راقب تسلسل الألوان والنغمات ثم أعد الضغط عليها بنفس الترتيب! يزداد التسلسل خطوة في كل مستوى.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ التحدي
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أعلى نتيجة: {toArabicDigits(bestScore)}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 max-w-md mx-auto space-y-6 text-center relative">
      <div className="flex items-center justify-between text-sm tabular-nums">
        <span>المستوى: <strong className="text-[#E9AE3B]">{toArabicDigits(level)}</strong></span>
        <span className="text-slate-300">{showing ? 'راقب التسلسل...' : 'دورك للتكرار!'}</span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {PADS.map((p, idx) => (
          <button
            key={idx}
            type="button"
            disabled={showing}
            onClick={() => handlePad(idx)}
            style={{ backgroundColor: p.bg }}
            className={`aspect-square rounded-2xl font-display text-3xl font-extrabold text-white shadow-lg transition-all duration-150 ${
              activePad === idx ? 'brightness-135 scale-95 ring-4 ring-white' : 'opacity-80 hover:opacity-100'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-xs w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهت السلسلة!</h3>
            <p className="text-sm text-slate-300">وصلت إلى المستوى {toArabicDigits(level)}</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              حاول مجدداً
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

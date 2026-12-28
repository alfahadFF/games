import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

export type MathMode = 'arithmetic' | 'multiplication' | 'shopping';

interface MathQ {
  prompt: string;
  options: number[];
  answer: number;
}

const SHOP_ITEMS = [
  { name: 'تفاحة', price: 3 },
  { name: 'عصير', price: 5 },
  { name: 'دفتر', price: 7 },
  { name: 'قلم', price: 2 },
  { name: 'كرة', price: 12 },
  { name: 'كتاب', price: 15 },
];

function genQuestion(mode: MathMode): MathQ {
  let prompt = '';
  let answer = 0;

  if (mode === 'arithmetic') {
    const a = 3 + Math.floor(Math.random() * 18);
    const b = 2 + Math.floor(Math.random() * 14);
    const add = Math.random() > 0.4;
    if (add) {
      prompt = `${toArabicDigits(a)} + ${toArabicDigits(b)} = ؟`;
      answer = a + b;
    } else {
      const big = Math.max(a, b);
      const small = Math.min(a, b);
      prompt = `${toArabicDigits(big)} − ${toArabicDigits(small)} = ؟`;
      answer = big - small;
    }
  } else if (mode === 'multiplication') {
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    prompt = `${toArabicDigits(a)} × ${toArabicDigits(b)} = ؟`;
    answer = a * b;
  } else {
    const x = SHOP_ITEMS[Math.floor(Math.random() * SHOP_ITEMS.length)];
    const y = SHOP_ITEMS[Math.floor(Math.random() * SHOP_ITEMS.length)];
    prompt = `اشتريت ${x.name} (${toArabicDigits(x.price)} ر) و${y.name} (${toArabicDigits(y.price)} ر). كم المجموع؟`;
    answer = x.price + y.price;
  }

  const opts = new Set<number>([answer]);
  while (opts.size < 4) {
    const delta = (Math.floor(Math.random() * 7) - 3) || 2;
    const cand = Math.max(1, answer + delta);
    opts.add(cand);
  }
  return {
    prompt,
    options: Array.from(opts).sort(() => Math.random() - 0.5),
    answer,
  };
}

export const KidsMathSuiteGame: React.FC<GameComponentProps & { mode: MathMode }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [q, setQ] = useState<MathQ>(() => genQuestion(mode));
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const startGame = useCallback(() => {
    setRound(1);
    setScore(0);
    setPicked(null);
    setQ(genQuestion(mode));
    setGameState('PLAYING');
    sound.click();
  }, [mode]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const choose = (val: number) => {
    if (picked !== null) return;
    setPicked(val);
    const ok = val === q.answer;
    const ns = score + (ok ? 25 : 0);
    setScore(ns);
    onScoreUpdate?.(ns);
    if (ok) sound.success();
    else sound.error();

    window.setTimeout(() => {
      if (round >= 8) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ns, ns >= 125);
      } else {
        setRound((r) => r + 1);
        setPicked(null);
        setQ(genQuestion(mode));
      }
    }, 700);
  };

  const title =
    mode === 'arithmetic'
      ? 'تحدي الحساب'
      : mode === 'multiplication'
        ? 'تحدي جدول الضرب'
        : 'تحدي التسوق والحساب';

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">{title}</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'shopping'
              ? 'ساعد طفلك في حساب قيمة المشتريات من المتجر الصغير عبر ٨ مسائل ممتعة.'
              : 'أجيبوا معاً على ٨ مسائل سريعة واهزموا التحدي بنجاح!'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ التحدي
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 min-h-[460px] flex flex-col justify-between gap-6 relative">
      <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span>المسألة {toArabicDigits(round)} / ٨</span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      <div className="max-w-lg w-full mx-auto text-center space-y-6">
        <div className="bg-[#0B1117] border border-white/10 rounded-xl p-6">
          <h3 dir="rtl" className="text-2xl sm:text-3xl font-extrabold text-white leading-relaxed">
            {q.prompt}
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {q.options.map((opt) => {
            const isCorrect = opt === q.answer;
            let cls = 'bg-[#1A2430] border-white/12 hover:border-[#D99B26] text-white';
            if (picked !== null) {
              if (isCorrect) cls = 'bg-emerald-600/30 border-emerald-400 text-emerald-200';
              else if (picked === opt) cls = 'bg-rose-600/30 border-rose-400 text-rose-200';
              else cls = 'bg-[#1A2430] border-white/5 text-slate-400 opacity-50';
            }
            return (
              <button
                key={opt}
                type="button"
                disabled={picked !== null}
                onClick={() => choose(opt)}
                className={`p-5 rounded-xl border text-2xl font-mono font-extrabold tabular-nums transition-all ${cls}`}
              >
                {toArabicDigits(opt)}
              </button>
            );
          })}
        </div>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">عبقري الحساب!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">النتيجة: {toArabicDigits(score)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              تحدٍّ جديد
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

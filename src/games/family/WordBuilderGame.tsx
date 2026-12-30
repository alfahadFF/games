import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const ROUNDS = [
  {
    letters: ['ق', 'ل', 'م', 'س', 'ع', 'ب', 'ا'],
    validWords: ['قلم', 'علم', 'ملعب', 'لعب', 'سبع', 'قمع', 'عسل', 'سلم', 'قلب', 'مسبع', 'بقل', 'لبس', 'سلب', 'ملع'],
  },
  {
    letters: ['ب', 'ح', 'ر', 'ش', 'م', 'س', 'ي'],
    validWords: ['بحر', 'شمس', 'سحر', 'حبر', 'ربح', 'شرب', 'رمش', 'مشي', 'سمح', 'حرم', 'برش', 'شمع', 'سير', 'بشر'],
  },
  {
    letters: ['ك', 'ت', 'ا', 'ب', 'ن', 'و', 'ر'],
    validWords: ['كتاب', 'نور', 'تراب', 'ركب', 'كتب', 'نار', 'تور', 'بنك', 'كبر', 'برك', 'راتب', 'كون', 'رون'],
  },
];

export const WordBuilderGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [feedback, setFeedback] = useState('');

  const startGame = useCallback(() => {
    setRoundIdx(Math.floor(Math.random() * ROUNDS.length));
    setPickedIndices([]);
    setFoundWords([]);
    setScore(0);
    setTimeLeft(60);
    setFeedback('');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || timeLeft !== 0) return;
    setGameState('GAME_OVER');
    sound.victory();
    onGameComplete(score);
  }, [gameState, onGameComplete, score, timeLeft]);

  const cur = ROUNDS[roundIdx];
  const currentWord = pickedIndices.map((i) => cur.letters[i]).join('');

  const submitWord = () => {
    if (currentWord.length < 3) {
      sound.error();
      setFeedback('اختر ٣ حروف على الأقل');
      return;
    }
    if (foundWords.includes(currentWord)) {
      sound.error();
      setFeedback('كلمة مكررة!');
      setPickedIndices([]);
      return;
    }
    if (cur.validWords.includes(currentWord)) {
      const pts = currentWord.length * 20;
      setFoundWords((w) => [currentWord, ...w]);
      setScore((s) => s + pts);
      setPickedIndices([]);
      setFeedback(`ممتاز! +${toArabicDigits(pts)} نقطة`);
      sound.success();
    } else {
      sound.error();
      setFeedback('حاول تكوين كلمة أخرى من القائمة');
      setPickedIndices([]);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">تكوين الكلمات</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            ركّب أكبر عدد ممكن من الكلمات العربية الصحيحة باستخدام الحروف السبعة خلال ٦٠ ثانية.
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-xl mx-auto space-y-6 text-center relative">
      <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span>النقاط: <strong className="font-mono text-[#E9AE3B]">{toArabicDigits(score)}</strong></span>
        <span>الكلمات: <strong className="text-white">{toArabicDigits(foundWords.length)}</strong></span>
        <span className="font-mono text-lg font-bold text-white">{toArabicDigits(timeLeft)} ث</span>
      </div>

      <div className="min-h-[64px] rounded-xl bg-[#0B1117] border border-white/10 flex items-center justify-center text-3xl font-extrabold text-[#E9AE3B] tracking-wide">
        {currentWord || 'اضغط الحروف لتكوين كلمة'}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {cur.letters.map((ch, idx) => {
          const used = pickedIndices.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={used}
              onClick={() => {
                sound.click();
                setPickedIndices((p) => [...p, idx]);
              }}
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl font-display text-2xl font-extrabold border transition-transform ${
                used
                  ? 'bg-white/5 border-white/5 text-white/25'
                  : 'bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border-[#D99B26]/40 text-white hover:-translate-y-1'
              }`}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={submitWord}
          className="px-6 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg text-sm"
        >
          تأكيد الكلمة
        </button>
        <button
          type="button"
          onClick={() => {
            sound.click();
            setPickedIndices([]);
          }}
          className="px-5 py-2.5 bg-[#1A2430] hover:bg-[#243242] text-slate-200 font-bold rounded-lg text-sm border border-white/10"
        >
          مسح
        </button>
        <button
          type="button"
          onClick={() => {
            setRoundIdx((r) => (r + 1) % ROUNDS.length);
            setPickedIndices([]);
          }}
          className="px-4 py-2.5 bg-[#1A2430] text-slate-300 font-bold rounded-lg text-xs border border-white/10"
        >
          تغيير الحروف
        </button>
      </div>

      {feedback && <p className="text-xs font-bold text-[#E9AE3B]">{feedback}</p>}

      {foundWords.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-emerald-300">
          {foundWords.map((w) => (
            <span key={w} className="px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/30 font-bold">
              {w}
            </span>
          ))}
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهى الوقت!</h3>
            <p className="text-4xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(score)} نقطة</p>
            <p className="text-xs text-slate-300">كوّنت {toArabicDigits(foundWords.length)} كلمات صحيحة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

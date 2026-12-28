import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const PROVERBS = [
  { prompt: 'الطيور على أشكالها ...', options: ['تقع', 'تطير', 'تغني', 'تبني'], answer: 0 },
  { prompt: 'من جدّ وجد ومن زرع ...', options: ['فرح', 'حصد', 'ربح', 'ارتاح'], answer: 1 },
  { prompt: 'الصديق وقت ...', options: ['السفر', 'الفرح', 'الضيق', 'العمل'], answer: 2 },
  { prompt: 'خير الكلام ما قلّ و...', options: ['انتشر', 'دلّ', 'كثُر', 'سَهُل'], answer: 1 },
  { prompt: 'درهم وقاية خير من قنطار ...', options: ['ذهب', 'دواء', 'علاج', 'مال'], answer: 2 },
  { prompt: 'في التأني السلامة وفي العجلة ...', options: ['الندامة', 'الخسارة', 'التعب', 'الحيرة'], answer: 0 },
  { prompt: 'ربّ أخٍ لم تلده ...', options: ['أرضك', 'أمك', 'قريتك', 'الأيام'], answer: 1 },
  { prompt: 'إذا هبت رياحك فـ...', options: ['انتظرها', 'اغتنمها', 'اتركها', 'راقبها'], answer: 1 },
];

const PICTURE_RIDDLES: { title: string; svg: React.ReactNode; options: string[]; answer: number }[] = [
  {
    title: 'ما اسم هذا المعلم الشهير؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect width="220" height="140" rx="12" fill="#0F1F33" />
        <polygon points="45,120 110,25 175,120" fill="#D99B26" />
        <polygon points="110,25 175,120 140,120" fill="#B47A16" />
        <circle cx="178" cy="36" r="14" fill="#FEF3C7" />
      </svg>
    ),
    options: ['الأهرامات', 'برج إيفل', 'البتراء', 'تاج محل'],
    answer: 0,
  },
  {
    title: 'أي كوكب يظهر في الصورة بحلقاته المميزة؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect width="220" height="140" rx="12" fill="#09111E" />
        <circle cx="110" cy="70" r="32" fill="#E9AE3B" />
        <ellipse cx="110" cy="70" rx="68" ry="15" fill="none" stroke="#FDE68A" strokeWidth="5" transform="rotate(-16 110 70)" />
      </svg>
    ),
    options: ['المريخ', 'زحل', 'عطارد', 'المشتري'],
    answer: 1,
  },
  {
    title: 'ما نوع هذا المثلث الهندسي متساوي الأضلاع؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect width="220" height="140" rx="12" fill="#101A24" />
        <polygon points="110,22 52,116 168,116" fill="#1D7A4C" stroke="#34D399" strokeWidth="3" />
      </svg>
    ),
    options: ['معيّن', 'مثلث', 'سداسي', 'مستطيل'],
    answer: 1,
  },
  {
    title: 'ما هي هذه الأداة الملاحية القديمة؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect width="220" height="140" rx="12" fill="#101822" />
        <circle cx="110" cy="70" r="44" fill="#1E293B" stroke="#D99B26" strokeWidth="4" />
        <polygon points="110,34 118,70 110,70" fill="#DC2626" />
        <polygon points="110,106 102,70 110,70" fill="#F8FAFC" />
      </svg>
    ),
    options: ['المجهر', 'البوصلة', 'التلسكوب', 'الساعة الرملية'],
    answer: 1,
  },
  {
    title: 'ما رمز هذا العنصر الطبيعي؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect width="220" height="140" rx="12" fill="#0E1B2B" />
        <path d="M110 22 Q145 72 145 92 A35 35 0 0 1 75 92 Q75 72 110 22 Z" fill="#38BDF8" />
      </svg>
    ),
    options: ['قطرة ماء', 'لهب', 'ورقة شجر', 'حجر'],
    answer: 0,
  },
  {
    title: 'أي شكل يمثل العلم الوطني لليابان؟',
    svg: (
      <svg viewBox="0 0 220 140" className="w-48 h-32 mx-auto">
        <rect x="20" y="20" width="180" height="100" rx="6" fill="#FFFFFF" />
        <circle cx="110" cy="70" r="28" fill="#BC002D" />
      </svg>
    ),
    options: ['كوريا', 'اليابان', 'الصين', 'فيتنام'],
    answer: 1,
  },
];

export const VisualProverbsQuizGame: React.FC<GameComponentProps & { mode: 'proverbs' | 'pictures' }> = ({
  mode,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const isProverbs = mode === 'proverbs';
  const listLen = isProverbs ? PROVERBS.length : PICTURE_RIDDLES.length;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const startGame = useCallback(() => {
    setIdx(0);
    setScore(0);
    setPicked(null);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const choose = (optIdx: number, answerIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    const nextScore = optIdx === answerIdx ? score + 100 : score;
    if (optIdx === answerIdx) {
      setScore(nextScore);
      sound.success();
    } else {
      sound.error();
    }

    window.setTimeout(() => {
      if (idx + 1 >= listLen) {
        setGameState('GAME_OVER');
        sound.victory();
        onGameComplete(nextScore);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 750);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">
            {isProverbs ? 'تخمين الأمثال العربية' : 'تحدي الصور المرئي'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {isProverbs
              ? 'أكمل الأمثال والحكم العربية الشهيرة باختيار الكلمة الناقصة الصحيحة.'
              : 'تعرّف على المعالم والرموز والأشكال الهندسية من خلال الصور المرسومة.'}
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
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[420px] flex flex-col items-center justify-center text-center gap-4">
        <h3 className="text-3xl font-extrabold text-white">أحسنت!</h3>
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

  const item = isProverbs ? PROVERBS[idx] : PICTURE_RIDDLES[idx];

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-2xl mx-auto space-y-6 text-center">
      <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span>السؤال {toArabicDigits(idx + 1)} / {toArabicDigits(listLen)}</span>
        <span>النقاط: <strong className="font-mono text-[#E9AE3B]">{toArabicDigits(score)}</strong></span>
      </div>

      {!isProverbs && 'svg' in item && <div>{item.svg}</div>}
      <h3 className="text-2xl font-extrabold text-white">
        {isProverbs ? (item as typeof PROVERBS[number]).prompt : (item as typeof PICTURE_RIDDLES[number]).title}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {item.options.map((opt, i) => {
          let cls = 'bg-[#0B1117] hover:bg-[#1A2430] border-white/10 text-white';
          if (picked !== null) {
            if (i === item.answer) cls = 'bg-emerald-900/60 border-emerald-500 text-emerald-100';
            else if (i === picked) cls = 'bg-rose-900/60 border-rose-500 text-rose-100';
          }
          return (
            <button
              key={i}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(i, item.answer)}
              className={`${cls} py-3.5 px-4 rounded-xl border font-bold text-base transition-colors`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
};

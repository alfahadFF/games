import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const STORIES = [
  {
    title: 'رحلة البذرة الصغيرة',
    steps: [
      'زرعنا البذرة في التربة الدافئة',
      'سقيناها بالماء النقي كل صباح',
      'نبتت ساق خضراء وأوراق لطيفة',
      'أزهرت الشجرة وأثمرت فاكهة لذيذة',
    ],
  },
  {
    title: 'صباح الذهاب إلى المدرسة',
    steps: [
      'استيقظ سامي باكراً ورتب سريره',
      'تناول وجبة إفطار صحية مع عائلته',
      'حمل حقيبته وركب الحافلة بانتظام',
      'وصل إلى الفصل واستمتع بتعلم درس جديد',
    ],
  },
];

interface FlagItem {
  country: string;
  render: () => React.ReactNode;
}

const FLAGS: FlagItem[] = [
  {
    country: 'المملكة العربية السعودية',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect width="120" height="80" fill="#15803D" />
        <line x1="30" y1="54" x2="90" y2="54" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <circle cx="60" cy="34" r="10" fill="none" stroke="#fff" strokeWidth="3" />
      </svg>
    ),
  },
  {
    country: 'الإمارات العربية المتحدة',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect x="30" y="0" width="90" height="26.6" fill="#15803D" />
        <rect x="30" y="26.6" width="90" height="26.7" fill="#FFFFFF" />
        <rect x="30" y="53.3" width="90" height="26.7" fill="#111827" />
        <rect x="0" y="0" width="30" height="80" fill="#DC2626" />
      </svg>
    ),
  },
  {
    country: 'دولة الكويت',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect y="0" width="120" height="26.6" fill="#15803D" />
        <rect y="26.6" width="120" height="26.7" fill="#FFFFFF" />
        <rect y="53.3" width="120" height="26.7" fill="#DC2626" />
        <polygon points="0,0 32,26.6 32,53.3 0,80" fill="#111827" />
      </svg>
    ),
  },
  {
    country: 'دولة قطر',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect width="120" height="80" fill="#881337" />
        <polygon points="0,0 32,0 44,10 32,20 44,30 32,40 44,50 32,60 44,70 32,80 0,80" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    country: 'مصر',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect y="0" width="120" height="26.6" fill="#DC2626" />
        <rect y="26.6" width="120" height="26.7" fill="#FFFFFF" />
        <rect y="53.3" width="120" height="26.7" fill="#111827" />
        <circle cx="60" cy="40" r="7" fill="#D97706" />
      </svg>
    ),
  },
  {
    country: 'المغرب',
    render: () => (
      <svg viewBox="0 0 120 80" className="w-40 h-26 rounded-lg border border-white/20">
        <rect width="120" height="80" fill="#B91C1C" />
        <polygon points="60,22 65,36 80,36 68,45 73,59 60,50 47,59 52,45 40,36 55,36" fill="none" stroke="#15803D" strokeWidth="3" />
      </svg>
    ),
  },
];

export const StoryAndFlagsGame: React.FC<GameComponentProps & { mode: 'story' | 'flags' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Story state
  const [storyIdx, setStoryIdx] = useState(0);
  const [shuffledSteps, setShuffledSteps] = useState<{ origIdx: number; text: string }[]>([]);
  const [ordered, setOrdered] = useState<number[]>([]);

  // Flags state
  const [flagIdx, setFlagIdx] = useState(0);
  const [flagOptions, setFlagOptions] = useState<string[]>([]);
  const [pickedFlag, setPickedFlag] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const loadStory = useCallback((idx: number) => {
    const st = STORIES[idx % STORIES.length];
    setShuffledSteps(
      st.steps.map((text, origIdx) => ({ origIdx, text })).sort(() => Math.random() - 0.5)
    );
    setOrdered([]);
  }, []);

  const loadFlag = useCallback((idx: number) => {
    const target = FLAGS[idx % FLAGS.length];
    const others = FLAGS.filter((f) => f.country !== target.country)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((f) => f.country);
    setFlagOptions([target.country, ...others].sort(() => Math.random() - 0.5));
    setPickedFlag(null);
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    setStoryIdx(0);
    setFlagIdx(0);
    if (mode === 'story') loadStory(0);
    else loadFlag(0);
    setGameState('PLAYING');
    sound.click();
  }, [loadFlag, loadStory, mode]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const pickStoryStep = (origIdx: number) => {
    if (origIdx !== ordered.length) {
      sound.error();
      return;
    }
    sound.pop();
    const next = [...ordered, origIdx];
    setOrdered(next);
    if (next.length === 4) {
      const ns = score + 60;
      setScore(ns);
      onScoreUpdate?.(ns);
      sound.success();
      window.setTimeout(() => {
        if (storyIdx + 1 >= STORIES.length) {
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(ns, true);
        } else {
          const ni = storyIdx + 1;
          setStoryIdx(ni);
          loadStory(ni);
        }
      }, 700);
    }
  };

  const pickCountry = (name: string) => {
    if (pickedFlag) return;
    setPickedFlag(name);
    const target = FLAGS[flagIdx % FLAGS.length];
    const ok = name === target.country;
    const ns = score + (ok ? 30 : 0);
    setScore(ns);
    onScoreUpdate?.(ns);
    if (ok) sound.success();
    else sound.error();

    window.setTimeout(() => {
      if (flagIdx + 1 >= FLAGS.length) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ns, ns >= 120);
      } else {
        const ni = flagIdx + 1;
        setFlagIdx(ni);
        loadFlag(ni);
      }
    }, 800);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'story' ? 'ترتيب أحداث القصة' : 'تحدي الأعلام والدول'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'story'
              ? 'اقرأ البطاقات مع طفلك ورتبا أحداث القصة بالتسلسل المنطقي من البداية حتى النهاية.'
              : 'تعرّفا على أعلام الدول العربية الشقيقة واختر اسم الدولة المطابق لكل علم.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 min-h-[460px] flex flex-col justify-between gap-6 relative">
      <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span>
          {mode === 'story'
            ? STORIES[storyIdx % STORIES.length].title
            : `العلم ${toArabicDigits(flagIdx + 1)} / ${toArabicDigits(FLAGS.length)}`}
        </span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      {mode === 'story' ? (
        <div className="max-w-xl w-full mx-auto space-y-4">
          <p className="text-xs text-slate-400 text-center">
            اضغط الخطوة رقم {toArabicDigits(ordered.length + 1)} بالترتيب الصحيح:
          </p>
          <div className="space-y-2.5">
            {shuffledSteps.map((s) => {
              const pos = ordered.indexOf(s.origIdx);
              return (
                <button
                  key={s.origIdx}
                  type="button"
                  disabled={pos !== -1}
                  onClick={() => pickStoryStep(s.origIdx)}
                  className={`w-full p-4 rounded-xl border text-right font-bold flex items-center justify-between transition-all ${
                    pos !== -1
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                      : 'bg-[#0B1117] border-white/12 hover:border-[#D99B26] text-white'
                  }`}
                >
                  <span>{s.text}</span>
                  {pos !== -1 && (
                    <span className="text-xs font-mono text-emerald-300">الخطوة {toArabicDigits(pos + 1)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="max-w-lg w-full mx-auto text-center space-y-6">
          <div className="flex justify-center">{FLAGS[flagIdx % FLAGS.length].render()}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {flagOptions.map((country) => {
              const isCorrect = country === FLAGS[flagIdx % FLAGS.length].country;
              let cls = 'bg-[#1A2430] border-white/12 hover:border-[#D99B26] text-white';
              if (pickedFlag) {
                if (isCorrect) cls = 'bg-emerald-600/30 border-emerald-400 text-emerald-200';
                else if (pickedFlag === country) cls = 'bg-rose-600/30 border-rose-400 text-rose-200';
                else cls = 'bg-[#1A2430] border-white/5 text-slate-400 opacity-50';
              }
              return (
                <button
                  key={country}
                  type="button"
                  disabled={Boolean(pickedFlag)}
                  onClick={() => pickCountry(country)}
                  className={`p-3.5 rounded-xl border font-bold text-sm transition-all ${cls}`}
                >
                  {country}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنتم!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              جولة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

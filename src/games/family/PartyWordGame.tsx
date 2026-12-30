import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

export type PartyMode = 'charades' | 'whoami' | 'taboo';

const CHARADES_DECK = [
  { word: 'قيادة السيارة', hint: 'حركة يومية' },
  { word: 'صيد السمك', hint: 'هواية' },
  { word: 'خبز البيتزا', hint: 'مطبخ' },
  { word: 'ركوب الخيل', hint: 'رياضة' },
  { word: 'العزف على العود', hint: 'موسيقى' },
  { word: 'التصوير بالكاميرا', hint: 'فن' },
  { word: 'السباحة في البحر', hint: 'رياضة' },
  { word: 'حارس المرمى', hint: 'كرة قدم' },
  { word: 'طبيب الأسنان', hint: 'مهنة' },
  { word: 'تسلق الجبال', hint: 'مغامرة' },
  { word: 'قراءة الجريدة', hint: 'عادة' },
  { word: 'كي الملابس', hint: 'منزل' },
  { word: 'القفز بالمظلة', hint: 'مغامرة' },
  { word: 'لعب الشطرنج', hint: 'ألعاب' },
];

const WHOAMI_DECK = [
  { word: 'ابن بطوطة', hint: 'رحالة عربي شهير جاب العالم ٢٩ عاماً' },
  { word: 'المتنبي', hint: 'شاعر عربي ملقب بـ «مالئ الدنيا وشاغل الناس»' },
  { word: 'الزرافة', hint: 'أطول حيوان بري على وجه الأرض' },
  { word: 'برج خليفة', hint: 'أطول ناطحة سحاب في العالم' },
  { word: 'القهوة العربية', hint: 'مشروب الضيافة العربية بالهيل والزعفران' },
  { word: 'الأخطبوط', hint: 'كائن بحري يمتلك ٨ أذرع و٣ قلوب' },
  { word: 'الخوارزمي', hint: 'مؤسس علم الجبر ومصدر كلمة لوغاريتم' },
  { word: 'الصقر', hint: 'طائر جارح يُعد رمزاً للتراث الخليجي' },
  { word: 'البتراء', hint: 'المدينة الوردية المنحوتة في صخور الأردن' },
  { word: 'الطائرة', hint: 'وسيلة نقل اخترعها الإنسان للتحليق' },
];

const TABOO_DECK = [
  { word: 'الصحراء', forbidden: ['رمال', 'جمل', 'حارة', 'كثبان'] },
  { word: 'كرة القدم', forbidden: ['هدف', 'ملعب', 'حارس', 'مباراة'] },
  { word: 'المستشفى', forbidden: ['طبيب', 'مريض', 'دواء', 'علاج'] },
  { word: 'المدرسة', forbidden: ['معلم', 'طالب', 'فصل', 'درس'] },
  { word: 'البحر', forbidden: ['ماء', 'سمك', 'موج', 'شاطئ'] },
  { word: 'الشمس', forbidden: ['نار', 'نهار', 'سماء', 'ضوء'] },
  { word: 'الهاتف', forbidden: ['اتصال', 'شاشة', 'تطبيق', 'رسالة'] },
  { word: 'المطار', forbidden: ['طائرة', 'سفر', 'تذكرة', 'حقيبة'] },
  { word: 'الكتاب', forbidden: ['ورق', 'قراءة', 'صفحة', 'مكتبة'] },
  { word: 'المطر', forbidden: ['سحاب', 'ماء', 'شتاء', 'مظلة'] },
];

export const PartyWordGame: React.FC<GameComponentProps & { mode: PartyMode }> = ({
  mode,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [teamScores, setTeamScores] = useState<[number, number]>([0, 0]);
  const [activeTeam, setActiveTeam] = useState<0 | 1>(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(true);
  const [roundNum, setRoundNum] = useState(1);

  const deckLen = mode === 'charades' ? CHARADES_DECK.length : mode === 'whoami' ? WHOAMI_DECK.length : TABOO_DECK.length;

  const startGame = useCallback(() => {
    setTeamScores([0, 0]);
    setActiveTeam(0);
    setTimeLeft(60);
    setCardIdx(Math.floor(Math.random() * deckLen));
    setRevealed(mode !== 'whoami');
    setRoundNum(1);
    setGameState('PLAYING');
    sound.click();
  }, [deckLen, mode]);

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
    sound.gameOver();
    if (roundNum >= 4) {
      setGameState('GAME_OVER');
      onGameComplete(Math.max(teamScores[0], teamScores[1]) * 50);
    } else {
      setGameState('ROUND_SUMMARY');
    }
  }, [gameState, onGameComplete, roundNum, teamScores, timeLeft]);

  const nextCard = () => setCardIdx((i) => (i + 1) % deckLen);

  const scorePoint = () => {
    sound.success();
    setTeamScores((prev) => {
      const next: [number, number] = [...prev];
      next[activeTeam] += 1;
      return next;
    });
    nextCard();
  };

  const skipCard = () => {
    sound.click();
    nextCard();
  };

  const penaltyTaboo = () => {
    sound.error();
    setTeamScores((prev) => {
      const next: [number, number] = [...prev];
      next[activeTeam] = Math.max(0, next[activeTeam] - 1);
      return next;
    });
    nextCard();
  };

  const titles = {
    charades: { title: 'تمثيل الكلمات', desc: 'مثّل الكلمة بالإشارات دون نطق أي حرف ليخمنها فريقك خلال ٦٠ ثانية!' },
    whoami: { title: 'من أنا؟', desc: 'امسك الهاتف موجهاً لأصدقائك أو أخفِ البطاقة واسأل أسئلة بنعم/لا لمعرفة الشخصية أو الشيء!' },
    taboo: { title: 'الكلمة الممنوعة', desc: 'اشرح الكلمة الرئيسية لفريقك دون استخدام أي من الكلمات الأربع الممنوعة!' },
  }[mode];

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">{titles.title}</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{titles.desc}</p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ الجلسة (٦٠ ثانية)
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center gap-5">
        <h3 className="text-2xl font-extrabold text-white">انتهى وقت الفريق {activeTeam === 0 ? 'الأول' : 'الثاني'}!</h3>
        <div className="flex items-center gap-8 tabular-nums">
          <div>
            <p className="text-xs text-slate-400">الفريق الأول</p>
            <p className="text-3xl font-mono font-bold text-[#E9AE3B]">{toArabicDigits(teamScores[0])}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">الفريق الثاني</p>
            <p className="text-3xl font-mono font-bold text-sky-400">{toArabicDigits(teamScores[1])}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTeam(activeTeam === 0 ? 1 : 0);
            setRoundNum((r) => r + 1);
            setTimeLeft(60);
            nextCard();
            setGameState('PLAYING');
          }}
          className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          دور الفريق {activeTeam === 0 ? 'الثاني' : 'الأول'}
        </button>
      </div>
    );
  }

  if (gameState === 'GAME_OVER') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center gap-5">
        <h3 className="text-3xl font-extrabold text-white">
          {teamScores[0] === teamScores[1]
            ? 'تعادل رائع!'
            : teamScores[0] > teamScores[1]
              ? 'فاز الفريق الأول!'
              : 'فاز الفريق الثاني!'}
        </h3>
        <div className="flex items-center gap-8 tabular-nums">
          <div>
            <p className="text-xs text-slate-400">الفريق الأول</p>
            <p className="text-4xl font-mono font-bold text-[#E9AE3B]">{toArabicDigits(teamScores[0])}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">الفريق الثاني</p>
            <p className="text-4xl font-mono font-bold text-sky-400">{toArabicDigits(teamScores[1])}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="px-8 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          جلسة جديدة
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-2xl mx-auto space-y-6 text-center">
      <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className={activeTeam === 0 ? 'font-bold text-[#E9AE3B]' : 'text-slate-400'}>
          الفريق ١: {toArabicDigits(teamScores[0])}
        </span>
        <span className="font-mono text-xl font-extrabold text-white bg-[#0B1117] px-4 py-1.5 rounded-lg border border-white/10">
          {toArabicDigits(timeLeft)} ث
        </span>
        <span className={activeTeam === 1 ? 'font-bold text-sky-400' : 'text-slate-400'}>
          الفريق ٢: {toArabicDigits(teamScores[1])}
        </span>
      </div>

      {/* Card Body */}
      <div className="bg-[#0B1117] border border-[#D99B26]/35 rounded-2xl p-6 sm:p-8 space-y-4">
        {mode === 'charades' && (
          <>
            <p className="text-xs text-[#E9AE3B]">{CHARADES_DECK[cardIdx].hint}</p>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-white">
              {CHARADES_DECK[cardIdx].word}
            </h3>
          </>
        )}

        {mode === 'whoami' && (
          <>
            <p className="text-xs text-[#E9AE3B]">تلميح: {WHOAMI_DECK[cardIdx].hint}</p>
            {revealed ? (
              <h3 className="text-3xl sm:text-4xl font-extrabold text-white">
                {WHOAMI_DECK[cardIdx].word}
              </h3>
            ) : (
              <p className="text-lg text-slate-400 py-2">الكلمة مخفية عن اللاعب</p>
            )}
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              className="text-xs text-slate-300 underline"
            >
              {revealed ? 'إخفاء الإجابة' : 'إظهار الإجابة'}
            </button>
          </>
        )}

        {mode === 'taboo' && (
          <>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-[#E9AE3B]">
              {TABOO_DECK[cardIdx].word}
            </h3>
            <p className="text-xs text-rose-400 font-bold">ممنوع قول هذه الكلمات:</p>
            <div className="grid grid-cols-2 gap-2 max-w-xs mx-auto">
              {TABOO_DECK[cardIdx].forbidden.map((fw) => (
                <div key={fw} className="py-2 px-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-sm text-rose-200 font-bold">
                  {fw}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={scorePoint}
          className="px-7 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg"
        >
          تم التخمين (+١)
        </button>
        <button
          type="button"
          onClick={skipCard}
          className="px-6 py-3 bg-[#1A2430] hover:bg-[#243242] text-slate-200 font-bold rounded-lg border border-white/10"
        >
          تخطي
        </button>
        {mode === 'taboo' && (
          <button
            type="button"
            onClick={penaltyTaboo}
            className="px-6 py-3 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg"
          >
            نطق كلمة ممنوعة (-١)
          </button>
        )}
      </div>
    </div>
  );
};

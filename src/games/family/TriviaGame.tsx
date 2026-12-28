import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface QuizQ {
  q: string;
  options: string[];
  answer: number;
  category: string;
}

const GENERAL_QUESTIONS: QuizQ[] = [
  { q: 'ما هي أكبر قارة في العالم من حيث المساحة؟', options: ['آسيا', 'أفريقيا', 'أوروبا', 'أمريكا الشمالية'], answer: 0, category: 'جغرافيا' },
  { q: 'من هو العالم العربي مؤسس علم الجبر؟', options: ['ابن سينا', 'الخوارزمي', 'ابن الهيثم', 'البيروني'], answer: 1, category: 'تاريخ' },
  { q: 'كم عدد أضلاع الشكل السداسي؟', options: ['٥', '٦', '٧', '٨'], answer: 1, category: 'رياضيات' },
  { q: 'ما هو الغاز الأكثر وفرة في الغلاف الجوي للأرض؟', options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيليوم'], answer: 2, category: 'علوم' },
  { q: 'أين تقع مدينة البتراء الأثرية المنحوتة في الصخر؟', options: ['مصر', 'الأردن', 'عُمان', 'تونس'], answer: 1, category: 'حضارة' },
  { q: 'كم عدد لاعبي فريق كرة القدم الأساسي في الملعب؟', options: ['٩', '١٠', '١١', '١٢'], answer: 2, category: 'رياضة' },
  { q: 'ما هو أسرع حيوان بري على وجه الأرض؟', options: ['الأسد', 'الفهد', 'الغزال', 'الذئب'], answer: 1, category: 'طبيعة' },
  { q: 'ما هي العملة الرسمية للمملكة العربية السعودية؟', options: ['الدرهم', 'الدينار', 'الريال', 'الجنيه'], answer: 2, category: 'ثقافة' },
  { q: 'أي كوكب يُعرف بالكوكب الأحمر؟', options: ['الزهرة', 'المريخ', 'المشتري', 'عطارد'], answer: 1, category: 'فلك' },
  { q: 'ما هو العضو المسؤول عن ضخ الدم في جسم الإنسان؟', options: ['الرئة', 'الكبد', 'القلب', 'المعدة'], answer: 2, category: 'أحياء' },
];

const KIDS_QUESTIONS: QuizQ[] = [
  { q: 'كم يوماً في الأسبوع الواحد؟', options: ['٥ أيام', '٦ أيام', '٧ أيام', '٨ أيام'], answer: 2, category: 'معلومات' },
  { q: 'ما لون الموز الناضج؟', options: ['أزرق', 'أصفر', 'أبيض', 'رمادي'], answer: 1, category: 'طبيعة' },
  { q: 'أي حيوان يعطينا الحليب؟', options: ['البقرة', 'الأسد', 'التمساح', 'النسر'], answer: 0, category: 'حيوانات' },
  { q: 'كم عجلة للسيارة العادية؟', options: ['٢', '٣', '٤', '٦'], answer: 2, category: 'أشياء' },
  { q: 'من أين تشرق الشمس كل صباح؟', options: ['الشرق', 'الغرب', 'الشمال', 'الجنوب'], answer: 0, category: 'كون' },
  { q: 'أي طائر معروف بأنه يكرر الكلام؟', options: ['الحمامة', 'الببغاء', 'البطة', 'البومة'], answer: 1, category: 'طيور' },
  { q: 'كم أصبعاً في اليد الواحدة؟', options: ['٤', '٥', '٦', '١٠'], answer: 1, category: 'جسمي' },
  { q: 'ما هو الحيوان الضخم ذو الخرطوم الطويل؟', options: ['الزرافة', 'الفيل', 'الأرنب', 'القط'], answer: 1, category: 'حيوانات' },
  { q: 'ماذا نشرب لنحافظ على صحتنا يومياً؟', options: ['الماء', 'الرمل', 'الحبر', 'الملح'], answer: 0, category: 'صحة' },
  { q: 'أي فصل تتساقط فيه أوراق الأشجار؟', options: ['الصيف', 'الخريف', 'الربيع', 'الشتاء'], answer: 1, category: 'فصول' },
];

export const TriviaGame: React.FC<GameComponentProps & { kidsMode?: boolean }> = ({
  kidsMode = false,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);

  const startGame = useCallback(() => {
    const src = kidsMode ? KIDS_QUESTIONS : GENERAL_QUESTIONS;
    const shuffled = [...src].sort(() => Math.random() - 0.5).slice(0, 8);
    setQuestions(shuffled);
    setIdx(0);
    setScore(0);
    setPicked(null);
    setStreak(0);
    setGameState('PLAYING');
    sound.click();
  }, [kidsMode]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const answer = (choice: number) => {
    if (picked !== null) return;
    setPicked(choice);
    const current = questions[idx];
    const correct = choice === current.answer;
    const nextStreak = correct ? streak + 1 : 0;
    const delta = correct ? 20 + nextStreak * 5 : 0;
    const nextScore = score + delta;
    setStreak(nextStreak);
    setScore(nextScore);
    onScoreUpdate?.(nextScore);
    if (correct) sound.success();
    else sound.error();

    window.setTimeout(() => {
      if (idx + 1 >= questions.length) {
        setGameState('GAME_OVER');
        sound.victory();
        onGameComplete(nextScore, nextScore >= 100);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 850);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {kidsMode ? 'تحدي المعلومات للأطفال' : 'تحدي المعلومات'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {kidsMode
              ? 'أسئلة ممتعة وبسيطة للطفل بمشاركة الأب والأم في الطبيعة والحيوانات والأرقام.'
              : 'أجب عن ٨ أسئلة متنوعة في العلوم والتاريخ والجغرافيا واجمع أعلى سلسلة إجابات صحيحة.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ المسابقة
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  const q = questions[idx];

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 min-h-[500px] flex flex-col justify-between gap-6">
      <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-slate-300">
          السؤال {toArabicDigits(idx + 1)} من {toArabicDigits(questions.length)} · {q?.category}
        </span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      {gameState === 'PLAYING' && q && (
        <div className="max-w-2xl w-full mx-auto space-y-6">
          <h3 className="text-xl sm:text-2xl font-extrabold text-white text-center leading-relaxed">{q.q}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt, i) => {
              const isCorrect = i === q.answer;
              const isPicked = picked === i;
              let cls = 'bg-[#1A2430] border-white/10 hover:border-[#D99B26] text-white';
              if (picked !== null) {
                if (isCorrect) cls = 'bg-emerald-600/30 border-emerald-400 text-emerald-200';
                else if (isPicked) cls = 'bg-rose-600/30 border-rose-400 text-rose-200';
                else cls = 'bg-[#1A2430] border-white/5 text-slate-400 opacity-60';
              }
              return (
                <button
                  key={i}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => answer(i)}
                  className={`p-4 rounded-xl border text-right font-bold transition-all ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="max-w-md mx-auto text-center space-y-5 py-8">
          <h3 className="text-2xl font-extrabold text-white">انتهت المسابقة!</h3>
          <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">رصيدك النهائي: {toArabicDigits(score)} نقطة</p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            جولة جديدة
          </button>
        </div>
      )}

      <div className="text-center text-xs text-slate-500">سلسلة الإجابات الصحيحة: {toArabicDigits(streak)}</div>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const LETTERS = ['أ', 'ب', 'ت', 'ج', 'ح', 'د', 'ر', 'س', 'ع', 'ف', 'ق', 'ك', 'ل', 'م', 'ن'];

const SAMPLE_BANK: Record<string, { name: string; animal: string; plant: string; object: string; country: string }> = {
  أ: { name: 'أحمد', animal: 'أسد', plant: 'أرز', object: 'أريكة', country: 'الأردن' },
  ب: { name: 'بدر', animal: 'بطة', plant: 'برتقال', object: 'باب', country: 'البحرين' },
  ت: { name: 'تامر', animal: 'تمساح', plant: 'تفاح', object: 'تلفاز', country: 'تونس' },
  ج: { name: 'جاسم', animal: 'جمل', plant: 'جزر', object: 'جرس', country: 'جيبوتي' },
  ح: { name: 'حسن', animal: 'حصان', plant: 'حبق', object: 'حقيبة', country: 'حلب' },
  د: { name: 'دلال', animal: 'دب', plant: 'دراق', object: 'دفتر', country: 'دبي' },
  ر: { name: 'ريم', animal: 'رنة', plant: 'رمان', object: 'رمح', country: 'روسيا' },
  س: { name: 'سارة', animal: 'سمكة', plant: 'سبانخ', object: 'ساعة', country: 'السعودية' },
  ع: { name: 'عمر', animal: 'عصفور', plant: 'عنب', object: 'علم', country: 'عمان' },
  ف: { name: 'فهد', animal: 'فيل', plant: 'فراولة', object: 'فانوس', country: 'فرنسا' },
  ق: { name: 'قاسم', animal: 'قرد', plant: 'قمح', object: 'قلم', country: 'قطر' },
  ك: { name: 'كريم', animal: 'كلب', plant: 'كرز', object: 'كرسي', country: 'الكويت' },
  ل: { name: 'ليلى', animal: 'لبؤة', plant: 'ليمون', object: 'لوحة', country: 'لبنان' },
  م: { name: 'محمد', animal: 'ماعز', plant: 'موز', object: 'مفتاح', country: 'مصر' },
  ن: { name: 'نورة', animal: 'نمر', plant: 'نعناع', object: 'نافذة', country: 'نيجيريا' },
};

function normalizeAr(str: string): string {
  return str.trim().replace(/^[اإأآ]/, 'أ').replace(/^ال/, '');
}

function startsWithLetter(val: string, letter: string): boolean {
  const clean = normalizeAr(val);
  if (clean.length < 2) return false;
  if (letter === 'أ') return ['أ', 'ا', 'إ', 'آ'].includes(clean[0]) || val.trim().startsWith('ا');
  return clean[0] === letter;
}

export const CategoriesStopGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [letter, setLetter] = useState('س');
  const [inputs, setInputs] = useState({ name: '', animal: '', plant: '', object: '', country: '' });
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [breakdown, setBreakdown] = useState<{ label: string; user: string; bot: string; pts: number }[]>([]);

  const startRound = useCallback(() => {
    const l = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    setLetter(l);
    setInputs({ name: '', animal: '', plant: '', object: '', country: '' });
    setTimeLeft(60);
    setBreakdown([]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const submitRound = useCallback(() => {
    const bot = SAMPLE_BANK[letter] || SAMPLE_BANK['س'];
    const fields: { key: keyof typeof inputs; label: string }[] = [
      { key: 'name', label: 'اسم' },
      { key: 'animal', label: 'حيوان' },
      { key: 'plant', label: 'نبات' },
      { key: 'object', label: 'جماد' },
      { key: 'country', label: 'بلاد' },
    ];
    let total = 0;
    const rows = fields.map((f) => {
      const u = inputs[f.key].trim();
      const b = bot[f.key];
      let pts = 0;
      if (startsWithLetter(u, letter)) {
        pts = normalizeAr(u) === normalizeAr(b) ? 5 : 10;
      }
      total += pts;
      return { label: f.label, user: u || '—', bot: b, pts };
    });
    setBreakdown(rows);
    setScore(total);
    setGameState('GAME_OVER');
    sound.victory();
    onGameComplete(total);
  }, [inputs, letter, onGameComplete]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || timeLeft !== 0) return;
    submitRound();
  }, [gameState, submitRound, timeLeft]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">اسم · حيوان · نبات · جماد · بلاد</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            اكتب ٥ كلمات تبدأ بالحرف العشوائي خلال ٦٠ ثانية ثم اضغط «أوتوبيس كومبليت!» لمقارنة إجاباتك مع المنافس.
          </p>
          <button
            type="button"
            onClick={startRound}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            اسحب حرفاً وابدأ
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أعلى نتيجة: {toArabicDigits(bestScore)} من ٥٠</p>
          )}
        </div>
      </div>
    );
  }

  if (gameState === 'GAME_OVER') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-2xl mx-auto space-y-5">
        <div className="text-center space-y-1">
          <h3 className="text-2xl font-extrabold text-white">نتيجة الحرف «{letter}»</h3>
          <p className="text-4xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(score)} / ٥٠</p>
        </div>
        <div className="divide-y divide-white/8 border border-white/10 rounded-xl overflow-hidden text-xs sm:text-sm">
          {breakdown.map((row) => (
            <div key={row.label} className="grid grid-cols-4 gap-2 px-4 py-3 bg-[#0B1117]">
              <span className="font-bold text-slate-300">{row.label}</span>
              <span className="text-white">{row.user}</span>
              <span className="text-slate-400">المنافس: {row.bot}</span>
              <span className="font-mono font-bold text-[#E9AE3B] text-left tabular-nums">+{toArabicDigits(row.pts)}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={startRound}
          className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          حرف جديد
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-14 h-14 rounded-xl bg-[#D99B26] text-[#0B1117] font-display text-3xl font-extrabold flex items-center justify-center">
            {letter}
          </span>
          <div>
            <p className="text-xs text-slate-400">الحرف المطلوب</p>
            <p className="text-sm font-bold text-white">اكتب ٥ كلمات تبدأ بحرف {letter}</p>
          </div>
        </div>
        <span className="font-mono text-2xl font-extrabold text-[#E9AE3B] tabular-nums">
          {toArabicDigits(timeLeft)} ث
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {([
          ['name', 'اسم إنسان'],
          ['animal', 'حيوان'],
          ['plant', 'نبات'],
          ['object', 'جماد'],
          ['country', 'بلاد'],
        ] as [keyof typeof inputs, string][]).map(([key, label]) => (
          <label key={key} className="block space-y-1.5">
            <span className="text-xs font-bold text-slate-300">{label}</span>
            <input
              type="text"
              value={inputs[key]}
              onChange={(e) => setInputs((p) => ({ ...p, [key]: e.target.value }))}
              placeholder={`${label} بحرف ${letter}...`}
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1117] border border-white/12 text-white text-sm"
            />
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={submitRound}
        className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
      >
        أوتوبيس كومبليت! (احسب النقاط)
      </button>
    </div>
  );
};

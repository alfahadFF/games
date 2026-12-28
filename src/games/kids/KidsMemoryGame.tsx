import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface MemoryCard {
  uid: string;
  key: string;
  label: string;
  symbol: string;
  color: string;
  flipped: boolean;
  matched: boolean;
}

const PICTURE_PAIRS = [
  { key: 'sun', label: 'الشمس', symbol: '☀', color: '#F59E0B' },
  { key: 'moon', label: 'الهلال', symbol: '☾', color: '#38BDF8' },
  { key: 'star', label: 'النجمة', symbol: '★', color: '#EAB308' },
  { key: 'heart', label: 'القلب', symbol: '♥', color: '#F43F5E' },
  { key: 'flower', label: 'الزهرة', symbol: '✿', color: '#EC4899' },
  { key: 'leaf', label: 'الورقة', symbol: '❀', color: '#10B981' },
];

const VISUAL_GRID_PAIRS = [
  { key: 'diamond', label: 'معين', symbol: '◆', color: '#38BDF8' },
  { key: 'triangle', label: 'مثلث', symbol: '▲', color: '#F97316' },
  { key: 'square', label: 'مربع', symbol: '■', color: '#A855F7' },
  { key: 'circle', label: 'دائرة', symbol: '●', color: '#22C55E' },
  { key: 'crown', label: 'تاج', symbol: '♛', color: '#EAB308' },
  { key: 'anchor', label: 'مرساة', symbol: '⚓', color: '#14B8A6' },
  { key: 'spark', label: 'نور', symbol: '✦', color: '#F43F5E' },
  { key: 'note', label: 'نغمة', symbol: '♫', color: '#60A5FA' },
];

export const KidsMemoryGame: React.FC<GameComponentProps & { variant?: 'pictures' | 'visual_grid' }> = ({
  variant = 'pictures',
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [openIdx, setOpenIdx] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [turnRole, setTurnRole] = useState<'طفل' | 'الأم / الأب'>('طفل');
  const [score, setScore] = useState(0);
  const [previewing, setPreviewing] = useState(false);

  const lockRef = useRef(false);

  const startGame = useCallback(() => {
    const src = variant === 'visual_grid' ? VISUAL_GRID_PAIRS : PICTURE_PAIRS;
    const deck: MemoryCard[] = [...src, ...src]
      .sort(() => Math.random() - 0.5)
      .map((item, idx) => ({
        uid: `${item.key}-${idx}`,
        ...item,
        flipped: variant === 'visual_grid',
        matched: false,
      }));
    setCards(deck);
    setOpenIdx([]);
    setMoves(0);
    setScore(0);
    setTurnRole('طفل');
    lockRef.current = false;
    setGameState('PLAYING');
    sound.cardFlip();

    if (variant === 'visual_grid') {
      setPreviewing(true);
      window.setTimeout(() => {
        setCards((prev) => prev.map((c) => ({ ...c, flipped: false })));
        setPreviewing(false);
      }, 2200);
    } else {
      setPreviewing(false);
    }
  }, [variant]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const flipCard = (idx: number) => {
    if (lockRef.current || previewing || cards[idx].flipped || cards[idx].matched) return;
    sound.cardFlip();
    const next = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setCards(next);
    const nextOpen = [...openIdx, idx];
    setOpenIdx(nextOpen);

    if (nextOpen.length === 2) {
      lockRef.current = true;
      setMoves((m) => m + 1);
      const [a, b] = nextOpen;
      if (next[a].key === next[b].key) {
        sound.success();
        const updated = next.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        const nextScore = score + 25;
        setCards(updated);
        setOpenIdx([]);
        setScore(nextScore);
        onScoreUpdate?.(nextScore);
        lockRef.current = false;

        if (updated.every((c) => c.matched)) {
          const finalPts = Math.max(80, nextScore + Math.max(0, 20 - moves) * 5);
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(finalPts, true);
        }
      } else {
        window.setTimeout(() => {
          setCards((prev) => prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)));
          setOpenIdx([]);
          setTurnRole((r) => (r === 'طفل' ? 'الأم / الأب' : 'طفل'));
          lockRef.current = false;
        }, 650);
      }
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {variant === 'visual_grid' ? 'تحدي الذاكرة البصرية' : 'مطابقة الصور'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {variant === 'visual_grid'
              ? 'احفظ مواضع الأشكال الملونة خلال ثانيتين ثم افتح كل شكلين متطابقين بالتعاون مع والديك!'
              : 'اقلب بطاقتين في كل دور لاكتشاف الأزواج المتشابهة وتنمية الملاحظة مع العائلة.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-5 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="font-bold text-[#E9AE3B]">
          {previewing ? 'احفظ مواقع الأشكال...' : `الدور المشترك: ${turnRole}`}
        </span>
        <div className="flex items-center gap-4 text-slate-300">
          <span>المحاولات: {toArabicDigits(moves)}</span>
          <span>النقاط: {toArabicDigits(score)}</span>
        </div>
      </div>

      <div className={`grid gap-3 max-w-xl w-full mx-auto ${variant === 'visual_grid' ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'}`}>
        {cards.map((card, i) => (
          <button
            key={card.uid}
            type="button"
            disabled={card.flipped || card.matched || previewing}
            onClick={() => flipCard(i)}
            className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all duration-200 ${
              card.flipped || card.matched
                ? 'bg-[#FAF8F3] border-[#D99B26] scale-100'
                : 'bg-[#1A2430] border-white/15 hover:border-[#D99B26]/60'
            } ${card.matched ? 'opacity-80 ring-2 ring-emerald-400' : ''}`}
          >
            {card.flipped || card.matched ? (
              <>
                <span className="text-3xl sm:text-4xl" style={{ color: card.color }}>
                  {card.symbol}
                </span>
                <span className="text-xs font-bold text-[#111827]">{card.label}</span>
              </>
            ) : (
              <span className="text-2xl font-display font-bold text-[#E9AE3B]/60">؟</span>
            )}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنتم! طابقتما جميع الصور</h3>
            <p className="text-sm text-slate-300 tabular-nums">
              أنهيتم اللوحة في {toArabicDigits(moves)} محاولة
            </p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مجدداً
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

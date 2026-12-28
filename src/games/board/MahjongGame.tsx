import React, { useState, useEffect, useCallback } from 'react';
import { Lightbulb, Shuffle } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface MahjongTile {
  id: number;
  kind: string;
  symbol: string;
  color: string;
  row: number;
  col: number;
  layer: number;
  removed: boolean;
}

const SYMBOLS = [
  { kind: 'bamboo', symbol: '竹', color: '#15803D' },
  { kind: 'dragon_r', symbol: '中', color: '#B91C1C' },
  { kind: 'dragon_g', symbol: '發', color: '#047857' },
  { kind: 'wind_e', symbol: '東', color: '#1E3A8A' },
  { kind: 'wind_s', symbol: '南', color: '#1E3A8A' },
  { kind: 'wind_w', symbol: '西', color: '#1E3A8A' },
  { kind: 'wind_n', symbol: '北', color: '#1E3A8A' },
  { kind: 'lotus', symbol: '✿', color: '#BE185D' },
  { kind: 'sun', symbol: '☀', color: '#B45309' },
  { kind: 'moon', symbol: '☽', color: '#4338CA' },
  { kind: 'star', symbol: '★', color: '#D97706' },
  { kind: 'wave', symbol: '≈', color: '#0369A1' },
  { kind: 'gem', symbol: '♦', color: '#991B1B' },
  { kind: 'spade', symbol: '♠', color: '#111827' },
  { kind: 'club', symbol: '♣', color: '#065F46' },
  { kind: 'heart', symbol: '♥', color: '#DC2626' },
  { kind: 'crown', symbol: '♛', color: '#92400E' },
  { kind: 'spark', symbol: '❖', color: '#0F766E' },
];

function buildMahjongBoard(): MahjongTile[] {
  const slots: { row: number; col: number; layer: number }[] = [];
  // Layer 0: 6x8 = 48
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) slots.push({ row: r, col: c, layer: 0 });
  // Layer 1: 4x5 = 20
  for (let r = 1; r < 5; r++) for (let c = 1; c < 6; c++) slots.push({ row: r, col: c, layer: 1 });
  // Layer 2: 2x2 = 4 -> total 72 tiles (36 pairs)
  for (let r = 2; r < 4; r++) for (let c = 3; c < 5; c++) slots.push({ row: r, col: c, layer: 2 });

  const pairs: (typeof SYMBOLS)[number][] = [];
  for (let i = 0; i < slots.length / 2; i++) {
    const sym = SYMBOLS[i % SYMBOLS.length];
    pairs.push(sym, sym);
  }
  pairs.sort(() => Math.random() - 0.5);

  return slots.map((s, idx) => ({
    id: idx,
    kind: pairs[idx].kind,
    symbol: pairs[idx].symbol,
    color: pairs[idx].color,
    row: s.row,
    col: s.col,
    layer: s.layer,
    removed: false,
  }));
}

function isFreeTile(tile: MahjongTile, all: MahjongTile[]): boolean {
  if (tile.removed) return false;
  const active = all.filter((t) => !t.removed && t.id !== tile.id);
  const covered = active.some(
    (t) => t.layer === tile.layer + 1 && Math.abs(t.row - tile.row) < 1 && Math.abs(t.col - tile.col) < 1
  );
  if (covered) return false;
  const blockedLeft = active.some(
    (t) => t.layer === tile.layer && t.row === tile.row && t.col === tile.col - 1
  );
  const blockedRight = active.some(
    (t) => t.layer === tile.layer && t.row === tile.row && t.col === tile.col + 1
  );
  return !(blockedLeft && blockedRight);
}

export const MahjongGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [tiles, setTiles] = useState<MahjongTile[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hintIds, setHintIds] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);

  const startGame = useCallback(() => {
    setTiles(buildMahjongBoard());
    setSelectedId(null);
    setHintIds(null);
    setScore(0);
    setGameState('PLAYING');
    sound.cardFlip();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const remaining = tiles.filter((t) => !t.removed);

  const handleTileClick = (t: MahjongTile) => {
    if (!isFreeTile(t, tiles)) {
      sound.error();
      return;
    }
    setHintIds(null);
    if (selectedId === null) {
      sound.click();
      setSelectedId(t.id);
      return;
    }
    if (selectedId === t.id) {
      setSelectedId(null);
      return;
    }
    const first = tiles.find((x) => x.id === selectedId);
    if (first && first.kind === t.kind) {
      sound.success();
      const next = tiles.map((x) =>
        x.id === first.id || x.id === t.id ? { ...x, removed: true } : x
      );
      const nextScore = score + 20 + t.layer * 10;
      setTiles(next);
      setSelectedId(null);
      setScore(nextScore);
      if (next.every((x) => x.removed)) {
        setGameState('GAME_OVER');
        sound.victory();
        onGameComplete(nextScore);
      }
    } else {
      sound.click();
      setSelectedId(t.id);
    }
  };

  const showHint = () => {
    const free = remaining.filter((t) => isFreeTile(t, tiles));
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        if (free[i].kind === free[j].kind) {
          sound.click();
          setHintIds([free[i].id, free[j].id]);
          return;
        }
      }
    }
    sound.error();
  };

  const shuffleRemaining = () => {
    sound.cardFlip();
    const kinds = remaining.map((t) => ({ kind: t.kind, symbol: t.symbol, color: t.color })).sort(() => Math.random() - 0.5);
    let idx = 0;
    setTiles((prev) =>
      prev.map((t) => {
        if (t.removed) return t;
        const k = kinds[idx++];
        return { ...t, ...k };
      })
    );
    setSelectedId(null);
    setHintIds(null);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">ماهجونغ سوليتير</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            طابق كل قطعتين متشابهتين من القطع الحرة (التي لا يغطيها شيء ومفتوحة من أحد الجانبين) لإفراغ اللوحة بالكامل.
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
    <div className="felt-surface wood-rim rounded-xl p-4 sm:p-6 min-h-[540px] flex flex-col items-center gap-4 relative">
      <div className="w-full max-w-[600px] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
        <span>النقاط: <strong className="text-[#E9AE3B] font-mono">{toArabicDigits(score)}</strong></span>
        <span>المتبقي: <strong className="text-white font-mono">{toArabicDigits(remaining.length)}</strong></span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={showHint}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#072919] text-emerald-100 border border-white/15 text-xs font-bold"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#E9AE3B]" />
            تلميح
          </button>
          <button
            type="button"
            onClick={shuffleRemaining}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#072919] text-emerald-100 border border-white/15 text-xs font-bold"
          >
            <Shuffle className="w-3.5 h-3.5" />
            خلط
          </button>
        </div>
      </div>

      {/* Layered Board */}
      <div dir="ltr" className="relative w-full max-w-[560px] h-[390px] sm:h-[430px] select-none">
        {remaining
          .slice()
          .sort((a, b) => a.layer - b.layer || a.row - b.row || a.col - b.col)
          .map((t) => {
            const free = isFreeTile(t, tiles);
            const isSel = selectedId === t.id;
            const isHint = hintIds?.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTileClick(t)}
                style={{
                  left: `${8 + t.col * 10.6 - t.layer * 0.7}%`,
                  top: `${8 + t.row * 13.5 - t.layer * 1.4}%`,
                  zIndex: t.layer * 10 + t.row,
                  color: t.color,
                }}
                className={`absolute w-[10.2%] h-[13%] rounded-md bg-[#FAF8F3] border-b-4 border-r-3 border-[#B8AF9E] flex items-center justify-center text-lg sm:text-2xl font-bold shadow-md transition-transform ${
                  isSel
                    ? 'ring-3 ring-[#E9AE3B] -translate-y-1.5'
                    : isHint
                      ? 'ring-3 ring-emerald-400 -translate-y-1'
                      : free
                        ? 'hover:-translate-y-1 cursor-pointer'
                        : 'brightness-75 cursor-not-allowed'
                }`}
              >
                {t.symbol}
              </button>
            );
          })}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-30">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنت! أنهيت اللوحة</h3>
            <p className="text-3xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(score)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              لوحة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

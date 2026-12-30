import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, PlayingCard, Suit, SUIT_IS_RED } from '../cards/PlayingCard';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NUM: Record<string, number> = Object.fromEntries(RANKS.map((r, i) => [r, i + 1]));

interface SolCard extends CardData {
  faceUp: boolean;
}

function makeDeck(spider: boolean): SolCard[] {
  const deck: SolCard[] = [];
  let uid = 0;
  if (spider) {
    // 4 decks of spades (52 cards total for snappy playable spider round)
    for (let d = 0; d < 4; d++) {
      for (const r of RANKS) {
        deck.push({ id: `sp-${uid++}`, suit: 'spades', rank: r, faceUp: false });
      }
    }
  } else {
    for (const suit of ALL_SUITS) {
      for (const rank of RANKS) {
        deck.push({ id: `kl-${uid++}`, suit, rank, faceUp: false });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const SolitaireGame: React.FC<GameComponentProps & { variant: 'klondike' | 'spider' }> = ({
  variant,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [cols, setCols] = useState<SolCard[][]>([]);
  const [stock, setStock] = useState<SolCard[]>([]);
  const [waste, setWaste] = useState<SolCard[]>([]);
  const [foundations, setFoundations] = useState<Record<Suit, SolCard[]>>({
    spades: [],
    hearts: [],
    diamonds: [],
    clubs: [],
  });
  const [selected, setSelected] = useState<{ from: 'waste' | number; cardIdx?: number } | null>(null);
  const [score, setScore] = useState(0);
  const [completedSets, setCompletedSets] = useState(0);

  useMatchEvidence(
    {
      variant, gameState, cols, stock, waste, foundations, selected, score, completedSets,
    },
    variant === 'spider' ? 'حالة سبايدر' : 'حالة كلونديك'
  );

  const isSpider = variant === 'spider';

  const startGame = useCallback(() => {
    const deck = makeDeck(isSpider);
    const numCols = isSpider ? 6 : 7;
    const newCols: SolCard[][] = Array.from({ length: numCols }, () => []);
    let ptr = 0;
    if (isSpider) {
      for (let i = 0; i < 24; i++) {
        const c = { ...deck[ptr++], faceUp: i >= 18 };
        newCols[i % 6].push(c);
      }
    } else {
      for (let col = 0; col < 7; col++) {
        for (let r = 0; r <= col; r++) {
          newCols[col].push({ ...deck[ptr++], faceUp: r === col });
        }
      }
    }
    setCols(newCols);
    setStock(deck.slice(ptr).map((c) => ({ ...c, faceUp: true })));
    setWaste([]);
    setFoundations({ spades: [], hearts: [], diamonds: [], clubs: [] });
    setSelected(null);
    setScore(0);
    setCompletedSets(0);
    setGameState('PLAYING');
    sound.cardFlip();
  }, [isSpider]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const drawStock = () => {
    if (isSpider) {
      if (stock.length === 0) return;
      sound.cardFlip();
      const dealCount = Math.min(6, stock.length);
      const nextCols = cols.map((col, idx) =>
        idx < dealCount ? [...col, { ...stock[idx], faceUp: true }] : [...col]
      );
      setCols(nextCols);
      setStock(stock.slice(dealCount));
    } else {
      sound.cardFlip();
      if (stock.length === 0) {
        setStock([...waste].reverse());
        setWaste([]);
      } else {
        setWaste((w) => [...w, stock[0]]);
        setStock((s) => s.slice(1));
      }
    }
    setSelected(null);
  };

  const tryMoveToFoundation = (card: SolCard, fromCol: 'waste' | number) => {
    if (isSpider) return false;
    const pile = foundations[card.suit];
    const expectedNum = pile.length + 1;
    if (RANK_NUM[card.rank] !== expectedNum) return false;

    const nextFound = { ...foundations, [card.suit]: [...pile, card] };
    setFoundations(nextFound);
    if (fromCol === 'waste') {
      setWaste((w) => w.slice(0, -1));
    } else {
      const nextCols = cols.map((c, idx) => (idx === fromCol ? c.slice(0, -1) : [...c]));
      if (nextCols[fromCol].length > 0) {
        nextCols[fromCol][nextCols[fromCol].length - 1].faceUp = true;
      }
      setCols(nextCols);
    }
    const ns = score + 25;
    setScore(ns);
    onScoreUpdate?.(ns);
    sound.coin();

    if (ALL_SUITS.every((s) => nextFound[s].length === 13)) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(ns + 100, true);
    }
    return true;
  };

  const clickColumn = (colIdx: number, cardIdx?: number) => {
    const col = cols[colIdx];
    if (!selected) {
      if (col.length === 0) return;
      const idx = cardIdx ?? col.length - 1;
      if (!col[idx].faceUp) return;
      // Double check if top card goes straight to foundation
      if (idx === col.length - 1 && tryMoveToFoundation(col[idx], colIdx)) {
        return;
      }
      sound.click();
      setSelected({ from: colIdx, cardIdx: idx });
      return;
    }

    if (selected.from === colIdx) {
      setSelected(null);
      return;
    }

    // Attempt move
    let movingCards: SolCard[] = [];
    if (selected.from === 'waste') {
      if (waste.length === 0) { setSelected(null); return; }
      movingCards = [waste[waste.length - 1]];
    } else {
      const srcCol = cols[selected.from];
      const start = selected.cardIdx ?? srcCol.length - 1;
      movingCards = srcCol.slice(start);
    }

    const head = movingCards[0];
    const targetTop = col[col.length - 1];
    let legal = false;
    if (!targetTop) {
      legal = isSpider ? true : head.rank === 'K';
    } else if (isSpider) {
      legal = RANK_NUM[head.rank] === RANK_NUM[targetTop.rank] - 1;
    } else {
      legal =
        SUIT_IS_RED[head.suit] !== SUIT_IS_RED[targetTop.suit] &&
        RANK_NUM[head.rank] === RANK_NUM[targetTop.rank] - 1;
    }

    if (!legal) {
      sound.error();
      setSelected(null);
      return;
    }

    sound.cardPlay();
    const nextCols = cols.map((c) => [...c]);
    if (selected.from === 'waste') {
      setWaste((w) => w.slice(0, -1));
    } else {
      const start = selected.cardIdx ?? nextCols[selected.from].length - 1;
      nextCols[selected.from] = nextCols[selected.from].slice(0, start);
      if (nextCols[selected.from].length > 0) {
        nextCols[selected.from][nextCols[selected.from].length - 1].faceUp = true;
      }
    }
    nextCols[colIdx] = [...nextCols[colIdx], ...movingCards];

    // Check Spider K->A sequence completion
    if (isSpider && nextCols[colIdx].length >= 13) {
      const tail = nextCols[colIdx].slice(-13);
      if (tail.every((c, i) => c.faceUp && RANK_NUM[c.rank] === 13 - i)) {
        nextCols[colIdx] = nextCols[colIdx].slice(0, -13);
        if (nextCols[colIdx].length > 0) nextCols[colIdx][nextCols[colIdx].length - 1].faceUp = true;
        const nSets = completedSets + 1;
        setCompletedSets(nSets);
        const ns = score + 100;
        setScore(ns);
        onScoreUpdate?.(ns);
        sound.trickWin();
        if (nSets >= 4) {
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(ns + 100, true);
        }
      }
    }

    setCols(nextCols);
    setSelected(null);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {isSpider ? 'سبايدر سوليتير' : 'سوليتير'}
          </h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            {isSpider
              ? 'رتّب الأوراق تنازلياً من الملك (K) إلى الآس (A) لإكمال ٤ مجموعات كاملة.'
              : 'رتّب الأوراق بتناوب الألوان (أحمر وأسود) وارفع كل نوع بالترتيب إلى خانات الأساس.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="felt-surface wood-rim rounded-xl p-4 sm:p-6 min-h-[540px] flex flex-col gap-5 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#082517]/75 border border-white/10 rounded-lg px-4 py-2 text-xs sm:text-sm tabular-nums">
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={drawStock}
            className="px-3 py-1.5 bg-[#13293D] border border-[#D99B26]/60 rounded-lg text-[#E9AE3B] font-bold"
          >
            {isSpider ? `توزيع صف (${toArabicDigits(stock.length)})` : `سحب (${toArabicDigits(stock.length)})`}
          </button>
          {!isSpider && waste.length > 0 && (
            <PlayingCard
              card={waste[waste.length - 1]}
              size="sm"
              selected={selected?.from === 'waste'}
              onClick={() => {
                const top = waste[waste.length - 1];
                if (!tryMoveToFoundation(top, 'waste')) {
                  setSelected(selected?.from === 'waste' ? null : { from: 'waste' });
                }
              }}
            />
          )}
        </div>
        {!isSpider ? (
          <div className="flex items-center gap-1.5">
            {ALL_SUITS.map((s) => {
              const p = foundations[s];
              return (
                <div key={s} className="w-9 h-12 rounded border border-white/25 bg-[#082517] flex items-center justify-center text-xs font-bold text-emerald-200">
                  {p.length > 0 ? p[p.length - 1].rank : s === 'hearts' ? '♥' : s === 'diamonds' ? '♦' : s === 'clubs' ? '♣' : '♠'}
                </div>
              );
            })}
          </div>
        ) : (
          <span className="text-emerald-200">المجموعات المكتملة: {toArabicDigits(completedSets)} / ٤</span>
        )}
      </div>

      {/* Tableau Columns */}
      <div className={`grid gap-2 ${isSpider ? 'grid-cols-6' : 'grid-cols-7'}`}>
        {cols.map((col, colIdx) => (
          <div
            key={colIdx}
            onClick={() => col.length === 0 && clickColumn(colIdx)}
            className="min-h-[260px] rounded-lg border border-white/10 bg-[#082517]/40 p-1 flex flex-col items-center gap-1"
          >
            {col.length === 0 ? (
              <span className="text-[10px] text-emerald-200/40 mt-6">{isSpider ? 'فارغ' : 'K'}</span>
            ) : (
              col.map((c, cIdx) => {
                const isSel = selected?.from === colIdx && (selected.cardIdx ?? col.length - 1) <= cIdx;
                return (
                  <div key={c.id} className={cIdx > 0 ? '-mt-7 sm:-mt-10' : ''}>
                    <PlayingCard
                      card={c}
                      faceDown={!c.faceUp}
                      size="sm"
                      selected={isSel}
                      onClick={c.faceUp ? () => clickColumn(colIdx, cIdx) : undefined}
                    />
                  </div>
                );
              })
            )}
          </div>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أكملت السوليتير!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              لعبة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

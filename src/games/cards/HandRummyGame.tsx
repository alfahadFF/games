import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, CardHand, PlayingCard, Suit, useTouchWiggle } from './PlayingCard';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

export type RummyVariant = 'hand' | 'saudi_hand' | 'concan' | 'okey';

interface RummyItem {
  id: string;
  color: string;
  suit?: Suit;
  rank: string;
  num: number;
  isJoker?: boolean;
}

const COLORS = ['red', 'blue', 'black', 'amber'] as const;
const COLOR_HEX: Record<string, string> = {
  red: '#C82829',
  blue: '#1E5B9A',
  black: '#111827',
  amber: '#D97706',
};
const RANKS_52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function buildDeck(variant: RummyVariant): RummyItem[] {
  const items: RummyItem[] = [];
  let uid = 0;
  if (variant === 'okey') {
    for (let copy = 0; copy < 2; copy++) {
      for (const col of COLORS) {
        for (let n = 1; n <= 13; n++) {
          items.push({ id: `ok-${uid++}`, color: col, rank: String(n), num: n });
        }
      }
    }
    items.push({ id: `ok-${uid++}`, color: 'amber', rank: '★', num: 0, isJoker: true });
    items.push({ id: `ok-${uid++}`, color: 'red', rank: '★', num: 0, isJoker: true });
  } else {
    const copies = variant === 'hand' || variant === 'saudi_hand' ? 2 : 1;
    for (let c = 0; c < copies; c++) {
      for (const suit of ALL_SUITS) {
        RANKS_52.forEach((rank, idx) => {
          items.push({
            id: `rm-${uid++}`,
            color: suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black',
            suit,
            rank,
            num: idx + 1,
          });
        });
      }
    }
    items.push({ id: `rm-${uid++}`, color: 'amber', rank: '★', num: 0, isJoker: true });
    items.push({ id: `rm-${uid++}`, color: 'amber', rank: '★', num: 0, isJoker: true });
  }
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function isValidMeld(cards: RummyItem[]): boolean {
  if (cards.length < 3) return false;
  const nonJokers = cards.filter((c) => !c.isJoker);
  if (nonJokers.length === 0) return false;

  // Check Set (same number/rank, distinct suits/colors)
  const sameNum = nonJokers.every((c) => c.num === nonJokers[0].num);
  if (sameNum && cards.length <= 4) {
    const keys = new Set(nonJokers.map((c) => c.suit ?? c.color));
    if (keys.size === nonJokers.length) return true;
  }

  // Check Run (same suit/color, consecutive numbers)
  const sameGroup = nonJokers.every((c) => (c.suit ?? c.color) === (nonJokers[0].suit ?? nonJokers[0].color));
  if (sameGroup) {
    const sorted = [...nonJokers].sort((a, b) => a.num - b.num);
    let gaps = 0;
    for (let i = 1; i < sorted.length; i++) {
      const diff = sorted[i].num - sorted[i - 1].num;
      if (diff === 0) return false;
      gaps += diff - 1;
    }
    const jokers = cards.length - nonJokers.length;
    if (gaps <= jokers) return true;
  }

  return false;
}

export const HandRummyGame: React.FC<GameComponentProps & { variant?: RummyVariant }> = ({
  variant = 'hand',
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [deck, setDeck] = useState<RummyItem[]>([]);
  const [discard, setDiscard] = useState<RummyItem[]>([]);
  const [playerHand, setPlayerHand] = useState<RummyItem[]>([]);
  const [botHand, setBotHand] = useState<RummyItem[]>([]);
  const [tableMelds, setTableMelds] = useState<RummyItem[][]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [drawnThisTurn, setDrawnThisTurn] = useState(false);
  const [status, setStatus] = useState('');
  const [won, setWon] = useState(false);

  useMatchEvidence(
    {
      variant, gameState, deck, discard, playerHand, botHand, tableMelds,
      turn, drawnThisTurn, status, won,
    },
    'حالة هاند رمي'
  );

  const isOkey = variant === 'okey';
  const handSize = variant === 'concan' ? 10 : 14;

  const meta = {
    hand: { title: 'لعبة الهاند', desc: 'اسحب وارمِ وكوّن مجموعات (٣+ أوراق متشابهة الرقم أو متسلسلة من نفس النوع) لتنهي يدك قبل الخصم.' },
    saudi_hand: { title: 'هاند سعودي', desc: 'هاند سعودي مع جواكر مفتوحة ونزول فوري لأي مجموعة أو سيري مكتمل.' },
    concan: { title: 'كونكان', desc: 'لعبة الكونكان الشعبية السريعة بـ ١٠ أوراق فقط — نزّل مجموعاتك وأغلق الجولة.' },
    okey: { title: 'أوكي (Okey)', desc: 'لعبة الأحجار التركية الشهيرة! رتّب أحجارك المرقمة من ١ إلى ١٣ في سلاسل أو مجموعات من ٤ ألوان.' },
  }[variant];

  const startGame = useCallback(() => {
    const d = buildDeck(variant);
    const sortFn = (a: RummyItem, b: RummyItem) =>
      a.num !== b.num ? a.num - b.num : (a.suit ?? a.color).localeCompare(b.suit ?? b.color);

    setPlayerHand(d.slice(0, handSize).sort(sortFn));
    setBotHand(d.slice(handSize, handSize * 2).sort(sortFn));
    setDiscard([d[handSize * 2]]);
    setDeck(d.slice(handSize * 2 + 1));
    setTableMelds([]);
    setSelectedIds(new Set());
    setTurn('player');
    setDrawnThisTurn(false);
    setWon(false);
    setStatus('دورك — اسحب من الكومة أو من الأرض ثم تخلص من ورقة');
    setGameState('PLAYING');
    sound.cardFlip();
  }, [handSize, variant]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const drawFrom = useCallback((source: 'deck' | 'discard') => {
    if (turn !== 'player' || drawnThisTurn) return;
    if (source === 'deck') {
      let sourceDeck = deck;
      if (sourceDeck.length === 0 && discard.length > 1) {
        const top = discard[discard.length - 1];
        sourceDeck = discard.slice(0, -1).sort(() => Math.random() - 0.5);
        setDiscard([top]);
      }
      if (sourceDeck.length === 0) return;
      const picked = sourceDeck[0];
      setDeck(sourceDeck.slice(1));
      setPlayerHand((h) => [...h, picked]);
    } else {
      if (discard.length === 0) return;
      const picked = discard[discard.length - 1];
      setDiscard((d) => d.slice(0, -1));
      setPlayerHand((h) => [...h, picked]);
    }
    setDrawnThisTurn(true);
    setStatus('كوّن مجموعة (اختياري) أو حدد ورقة واحدة واضغط «رمي الورقة»');
    sound.cardDraw(source);
  }, [deck, discard, drawnThisTurn, turn]);

  const toggleSelect = (id: string) => {
    sound.click();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const meldSelected = () => {
    if (turn !== 'player' || !drawnThisTurn) return;
    const chosen = playerHand.filter((c) => selectedIds.has(c.id));
    if (!isValidMeld(chosen)) {
      sound.error();
      setStatus('المجموعة غير صالحة — اختر ٣+ بنفس الرقم أو متسلسلة من نفس اللون/النوع');
      return;
    }
    const rem = playerHand.filter((c) => !selectedIds.has(c.id));
    setPlayerHand(rem);
    setTableMelds((m) => [...m, chosen]);
    setSelectedIds(new Set());
    sound.trickWin();
    triggerMajorMoveFx({
      kind: 'meld',
      title: 'نزول متكامل!',
      subtitle: `${toArabicDigits(chosen.length)} أوراق على الطاولة`,
      color: '#34D399',
      accentColor: '#FDE68A',
    });
    if (rem.length === 0) {
      setWon(true);
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(250 + botHand.length * 15, true);
    } else {
      setStatus('نزلت المجموعة! الآن اختر ورقة لرميها');
    }
  };

  const discardSelected = () => {
    if (turn !== 'player' || !drawnThisTurn || selectedIds.size !== 1) return;
    const id = Array.from(selectedIds)[0];
    const card = playerHand.find((c) => c.id === id);
    if (!card) return;
    const rem = playerHand.filter((c) => c.id !== id);
    setPlayerHand(rem);
    setDiscard((d) => [...d, card]);
    setSelectedIds(new Set());
    setDrawnThisTurn(false);
    sound.cardPlay();

    if (rem.length === 0) {
      setWon(true);
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(300 + botHand.length * 15, true);
      return;
    }
    setTurn('bot');
    setStatus('دور الخصم...');
  };

  const sortMyHand = () => {
    sound.click();
    setPlayerHand((prev) =>
      [...prev].sort((a, b) => (a.num !== b.num ? a.num - b.num : (a.suit ?? a.color).localeCompare(b.suit ?? b.color)))
    );
  };

  // Bot turn
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 'bot') return;
    const t = window.setTimeout(() => {
      let curDeck = [...deck];
      let curHand = [...botHand];
      if (curDeck.length === 0 && discard.length > 1) {
        const top = discard[discard.length - 1];
        curDeck = discard.slice(0, -1).sort(() => Math.random() - 0.5);
        setDiscard([top]);
      }
      if (curDeck.length > 0) {
        curHand.push(curDeck.shift()!);
      }

      // Check if bot has any valid 3-card set
      let melded = false;
      const byNum: Record<number, RummyItem[]> = {};
      for (const c of curHand) {
        if (!c.isJoker) {
          byNum[c.num] = byNum[c.num] || [];
          byNum[c.num].push(c);
        }
      }
      for (const grp of Object.values(byNum)) {
        if (grp.length >= 3 && isValidMeld(grp.slice(0, 3))) {
          const usedIds = new Set(grp.slice(0, 3).map((x) => x.id));
          curHand = curHand.filter((c) => !usedIds.has(c.id));
          setTableMelds((m) => [...m, grp.slice(0, 3)]);
          melded = true;
          break;
        }
      }

      if (curHand.length === 0) {
        setBotHand([]);
        setDeck(curDeck);
        setWon(false);
        setGameState('GAME_OVER');
        sound.gameOver();
        onGameComplete(0, false);
        return;
      }

      const drop = curHand.pop()!;
      setBotHand(curHand);
      setDeck(curDeck);
      setDiscard((d) => [...d, drop]);
      sound.cardPlay();
      if (curHand.length === 0) {
        setWon(false);
        setGameState('GAME_OVER');
        sound.gameOver();
        onGameComplete(0, false);
        return;
      }
      setTurn('player');
      setStatus(melded ? 'الخصم نزل مجموعة! دورك الآن' : 'دورك — اسحب ورقة');
    }, 750);
    return () => window.clearTimeout(t);
  }, [botHand, deck, discard, gameState, onGameComplete, turn]);

  const renderTileOrCard = (item: RummyItem, selected: boolean, onClick?: () => void) => {
    if (isOkey) {
      return (
        <OkeyTileButton
          key={item.id}
          item={item}
          selected={selected}
          onClick={onClick}
        />
      );
    }
    const cardData: CardData = {
      id: item.id,
      suit: item.suit ?? 'spades',
      rank: item.rank,
    };
    return (
      <PlayingCard
        key={item.id}
        card={cardData}
        size="md"
        selected={selected}
        onClick={onClick}
      />
    );
  };

  const isHumanTurnActive = gameState === 'PLAYING' && turn === 'player';

  const handleTurnTimeout = useCallback(() => {
    if (!isHumanTurnActive) return;
    if (!drawnThisTurn) {
      drawFrom('deck');
      return;
    }
    if (playerHand.length === 0) return;
    const drop = playerHand[playerHand.length - 1];
    const rem = playerHand.slice(0, -1);
    setPlayerHand(rem);
    setDiscard((d) => [...d, drop]);
    setSelectedIds(new Set());
    setDrawnThisTurn(false);
    sound.cardPlay();
    if (rem.length === 0) {
      setWon(true);
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(300 + botHand.length * 15, true);
      return;
    }
    setTurn('bot');
    setStatus('انتهى الوقت — تم رمي ورقة تلقائياً · دور الخصم');
  }, [botHand.length, drawFrom, drawnThisTurn, isHumanTurnActive, onGameComplete, playerHand]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${turn}-${drawnThisTurn ? 'd' : 'p'}-${playerHand.length}`,
    onTimeout: handleTurnTimeout,
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">{meta.title}</h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">{meta.desc}</p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">
              أعلى نتيجة: {toArabicDigits(bestScore)} نقطة
            </p>
          )}
        </div>
      </div>
    );
  }

  const topDiscard = discard[discard.length - 1];

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-3 sm:p-6 min-h-[calc(100dvh-3rem)] md:min-h-[560px] flex flex-col justify-between gap-2.5 sm:gap-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-[#072919]/80 border border-white/10 rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm tabular-nums">
        <span>أوراقك: <strong className="text-[#E9AE3B]">{toArabicDigits(playerHand.length)}</strong></span>
        <span className="text-emerald-200/80">الكومة: {toArabicDigits(deck.length)}</span>
        <span>الخصم: <strong className="text-white">{toArabicDigits(botHand.length)}</strong></span>
      </div>

      {/* Bot Seat */}
      <div className="flex justify-center">
        <PlayerSeatFrame
          name="الخصم"
          isTurn={turn === 'bot'}
          timerProgress={turn === 'bot' ? 0.78 : 0}
          avatar="bot"
          subText={`${toArabicDigits(botHand.length)} ${isOkey ? 'حجر' : 'ورق'}`}
          compact
        />
      </div>

      {/* Draw & Discard + Table Melds */}
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            disabled={turn !== 'player' || drawnThisTurn || deck.length === 0}
            onClick={() => drawFrom('deck')}
            className={`w-16 h-24 rounded-lg bg-[#1B2B3A] border-2 border-[#D99B26] flex flex-col items-center justify-center text-xs font-bold text-[#E9AE3B] shadow-md ${
              turn === 'player' && !drawnThisTurn ? 'hover:-translate-y-1 ring-2 ring-[#E9AE3B]/60' : 'opacity-65'
            }`}
          >
            <span>اسحب</span>
            <span className="font-mono mt-1">{toArabicDigits(deck.length)}</span>
          </button>

          {topDiscard && (
            <div className="flex flex-col items-center gap-1">
              {renderTileOrCard(
                topDiscard,
                false,
                turn === 'player' && !drawnThisTurn ? () => drawFrom('discard') : undefined
              )}
              <span className="text-[11px] text-emerald-200/75">المطروح</span>
            </div>
          )}
        </div>

        {tableMelds.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-3 p-2.5 rounded-xl bg-[#072919]/65 border border-white/10 max-w-full">
            {tableMelds.map((meld, idx) => (
              <div key={idx} className="flex items-center -space-x-2 space-x-reverse bg-[#0B1117]/40 p-1.5 rounded-lg">
                {meld.map((c) => renderTileOrCard(c, false))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Player Hand ABOVE / IN FRONT OF Action Bar & Player Chair */}
      <div className="flex flex-col items-center gap-2 pt-1 border-t border-white/10">
        <CardHand count={playerHand.length} cardSize={isOkey ? 'okey' : 'md'}>
          {playerHand.map((item) =>
            renderTileOrCard(item, selectedIds.has(item.id), () => toggleSelect(item.id))
          )}
        </CardHand>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={sortMyHand}
            className="px-3 py-1.5 sm:py-2 text-xs font-bold bg-[#072919] hover:bg-[#051F13] text-emerald-100 border border-white/15 rounded-lg"
          >
            ترتيب اليد
          </button>
          <button
            type="button"
            disabled={turn !== 'player' || !drawnThisTurn || selectedIds.size < 3}
            onClick={meldSelected}
            className="px-3.5 py-1.5 sm:py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white rounded-lg"
          >
            تنزيل مجموعة ({toArabicDigits(selectedIds.size)})
          </button>
          <button
            type="button"
            disabled={turn !== 'player' || !drawnThisTurn || selectedIds.size !== 1}
            onClick={discardSelected}
            className="px-3.5 py-1.5 sm:py-2 text-xs font-bold bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-35 text-[#0B1117] rounded-lg"
          >
            رمي الورقة المحددة
          </button>
        </div>

        <PlayerSeatFrame
          name="أنت"
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={
            isHumanTurnActive
              ? drawnThisTurn
                ? 'كوّن أو ارمِ ورقة'
                : 'اسحب ورقة'
              : 'دور الخصم'
          }
          compact
        />
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {won ? `مبروك! أغلقت ${meta.title}` : 'سبقك الخصم وأغلق الجولة'}
            </h3>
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

const OkeyTileButton: React.FC<{
  item: RummyItem;
  selected: boolean;
  onClick?: () => void;
}> = ({ item, selected, onClick }) => {
  const { wiggling, triggerWiggle } = useTouchWiggle(Boolean(onClick));
  return (
    <button
      type="button"
      onPointerDown={triggerWiggle}
      onClick={onClick}
      style={{ color: COLOR_HEX[item.color] }}
      className={`w-10 h-14 sm:w-12 sm:h-[4.4rem] rounded-lg bg-[#FAF8F3] border-2 font-mono font-extrabold text-base sm:text-lg flex flex-col items-center justify-center shadow shrink-0 transition-transform touch-manipulation ${
        wiggling ? 'animate-card-wiggle z-40' : ''
      } ${
        selected
          ? '-translate-y-2.5 z-20 border-[#D99B26] ring-2 ring-[#E9AE3B]'
          : 'border-[#D6D0C4] hover:-translate-y-1.5 hover:z-30'
      }`}
    >
      <span>{item.rank}</span>
      <span className="w-2 h-2 rounded-full mt-1" style={{ backgroundColor: COLOR_HEX[item.color] }} />
    </button>
  );
};

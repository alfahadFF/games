import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import {
  ALL_SUITS,
  CardData,
  CardHand,
  PlayingCard,
  Suit,
  SUIT_NAMES_AR,
  SUIT_SYMBOLS,
} from './PlayingCard';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

type Seat = 0 | 1 | 2 | 3; // 0: أنت, 1: اليمين, 2: شريكك, 3: اليسار
type Mode = 'SUN' | 'HOKM';
type Phase = 'BID1' | 'BID2' | 'PLAYING' | 'TRICK_END';

const SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'اليمين',
  2: 'خويك',
  3: 'اليسار',
};

const BALOOT_RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const HOKM_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const SUN_PTS: Record<string, number> = { '7': 0, '8': 0, '9': 0, J: 2, Q: 3, K: 4, '10': 10, A: 11 };
const HOKM_PTS: Record<string, number> = { '7': 0, '8': 0, Q: 3, K: 4, '10': 10, A: 11, '9': 14, J: 20 };

function makeBalootDeck(): CardData[] {
  const deck: CardData[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of BALOOT_RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardStrength(c: CardData, lead: Suit, mode: Mode, trump: Suit | null): number {
  if (mode === 'HOKM' && trump && c.suit === trump) {
    return 100 + HOKM_ORDER.indexOf(c.rank);
  }
  if (c.suit === lead) {
    return 20 + SUN_ORDER.indexOf(c.rank);
  }
  return 0;
}

function cardAbnat(c: CardData, mode: Mode, trump: Suit | null): number {
  if (mode === 'HOKM' && trump && c.suit === trump) return HOKM_PTS[c.rank] ?? 0;
  return SUN_PTS[c.rank] ?? 0;
}

function sortHand(hand: CardData[], mode: Mode | null, trump: Suit | null): CardData[] {
  return [...hand].sort((a, b) => {
    const suitOrder = (s: Suit) => (s === trump ? -1 : ALL_SUITS.indexOf(s));
    const d = suitOrder(a.suit) - suitOrder(b.suit);
    if (d !== 0) return d;
    const order = mode === 'HOKM' && a.suit === trump ? HOKM_ORDER : SUN_ORDER;
    return order.indexOf(b.rank) - order.indexOf(a.rank);
  });
}

function detectProjects(hand: CardData[], mode: Mode, trump: Suit | null): { label: string; pts: number }[] {
  const found: { label: string; pts: number }[] = [];
  // Baloot (K+Q of trump in HOKM)
  if (mode === 'HOKM' && trump) {
    const hasK = hand.some((c) => c.suit === trump && c.rank === 'K');
    const hasQ = hand.some((c) => c.suit === trump && c.rank === 'Q');
    if (hasK && hasQ) found.push({ label: 'بلوت', pts: 2 });
  }
  // 4 of a kind (400 / 100)
  for (const r of ['A', 'K', 'Q', 'J', '10']) {
    if (hand.filter((c) => c.rank === r).length === 4) {
      found.push({
        label: r === 'A' && mode === 'SUN' ? 'أربعمئة' : 'مئة',
        pts: r === 'A' && mode === 'SUN' ? (mode === 'SUN' ? 40 : 10) : mode === 'SUN' ? 20 : 10,
      });
    }
  }
  // Sequences per suit
  const seqOrder = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  for (const s of ALL_SUITS) {
    const indices = hand
      .filter((c) => c.suit === s)
      .map((c) => seqOrder.indexOf(c.rank))
      .sort((a, b) => a - b);
    let run = 1;
    let bestRun = 1;
    for (let i = 1; i < indices.length; i++) {
      if (indices[i] === indices[i - 1] + 1) {
        run++;
        bestRun = Math.max(bestRun, run);
      } else {
        run = 1;
      }
    }
    if (bestRun >= 5) found.push({ label: 'مئة', pts: mode === 'SUN' ? 20 : 10 });
    else if (bestRun === 4) found.push({ label: 'خمسين', pts: mode === 'SUN' ? 10 : 5 });
    else if (bestRun === 3) found.push({ label: 'سرا', pts: mode === 'SUN' ? 4 : 2 });
  }
  return found.slice(0, 2);
}

export const BalootGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [usScore, setUsScore] = useState(0);
  const [themScore, setThemScore] = useState(0);
  const [roundNum, setRoundNum] = useState(1);
  const [hands, setHands] = useState<CardData[][]>([[], [], [], []]);
  const [remainingDeck, setRemainingDeck] = useState<CardData[]>([]);
  const [floorCard, setFloorCard] = useState<CardData | null>(null);
  const [phase, setPhase] = useState<Phase>('BID1');
  const [turn, setTurn] = useState<Seat>(0);
  const [dealer, setDealer] = useState<Seat>(3);
  const [bidStep, setBidStep] = useState(0);
  const [mode, setMode] = useState<Mode>('SUN');
  const [trump, setTrump] = useState<Suit | null>(null);
  const [buyerTeam, setBuyerTeam] = useState<'us' | 'them'>('us');
  const [trick, setTrick] = useState<{ seat: Seat; card: CardData }[]>([]);
  const [usAbnat, setUsAbnat] = useState(0);
  const [themAbnat, setThemAbnat] = useState(0);
  const [usProjects, setUsProjects] = useState(0);
  const [themProjects, setThemProjects] = useState(0);
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState<{ title: string; subtitle: string; usDelta: number; themDelta: number } | null>(null);

  useMatchEvidence(
    {
      gameState, usScore, themScore, roundNum, hands, remainingDeck, floorCard,
      phase, turn, dealer, bidStep, mode, trump, buyerTeam, trick,
      usAbnat, themAbnat, usProjects, themProjects, status, summary,
    },
    'حالة بلوت'
  );

  const trickTimerRef = useRef<number | null>(null);
  const clearTrickTimer = useCallback(() => {
    if (trickTimerRef.current !== null) {
      window.clearTimeout(trickTimerRef.current);
      trickTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTrickTimer(), [clearTrickTimer]);

  const dealRound = useCallback((nextDealer: Seat, currentUs: number, currentThem: number, rNum: number) => {
    clearTrickTimer();
    const deck = makeBalootDeck();
    const h: CardData[][] = [
      deck.slice(0, 5),
      deck.slice(5, 10),
      deck.slice(10, 15),
      deck.slice(15, 20),
    ];
    const floor = deck[20];
    const rest = deck.slice(21);
    const firstTurn = ((nextDealer + 1) % 4) as Seat;

    setHands(h.map((hand) => sortHand(hand, null, null)));
    setFloorCard(floor);
    setRemainingDeck(rest);
    setDealer(nextDealer);
    setTurn(firstTurn);
    setPhase('BID1');
    setBidStep(0);
    setTrick([]);
    setUsAbnat(0);
    setThemAbnat(0);
    setUsProjects(0);
    setThemProjects(0);
    setTrump(null);
    setSummary(null);
    setRoundNum(rNum);
    setUsScore(currentUs);
    setThemScore(currentThem);
    setStatus(`الجولة ${toArabicDigits(rNum)} — الشراء على الأرض (${floor.rank} ${SUIT_SYMBOLS[floor.suit]})`);
    setGameState('PLAYING');
    sound.cardFlip();
  }, [clearTrickTimer]);

  const startGame = useCallback(() => {
    dealRound(3, 0, 0, 1);
  }, [dealRound]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const finishBidding = useCallback(
    (buyer: Seat, chosenMode: Mode, chosenTrump: Suit | null) => {
      // Deal remaining 3 cards to each player (floor goes to buyer)
      const fullHands = hands.map((h) => [...h]);
      let poolIdx = 0;
      for (let offset = 0; offset < 4; offset++) {
        const s = ((dealer + 1 + offset) % 4) as Seat;
        if (s === buyer && floorCard) {
          fullHands[s].push(floorCard);
          fullHands[s].push(remainingDeck[poolIdx++], remainingDeck[poolIdx++]);
        } else {
          fullHands[s].push(remainingDeck[poolIdx++], remainingDeck[poolIdx++], remainingDeck[poolIdx++]);
        }
      }
      const sorted = fullHands.map((h) => sortHand(h, chosenMode, chosenTrump));
      const p0 = detectProjects(sorted[0], chosenMode, chosenTrump).reduce((a, b) => a + b.pts, 0);
      const p2 = detectProjects(sorted[2], chosenMode, chosenTrump).reduce((a, b) => a + b.pts, 0);
      const p1 = detectProjects(sorted[1], chosenMode, chosenTrump).reduce((a, b) => a + b.pts, 0);
      const p3 = detectProjects(sorted[3], chosenMode, chosenTrump).reduce((a, b) => a + b.pts, 0);

      setHands(sorted);
      setFloorCard(null);
      setMode(chosenMode);
      setTrump(chosenTrump);
      setBuyerTeam(buyer % 2 === 0 ? 'us' : 'them');
      setUsProjects(p0 + p2);
      setThemProjects(p1 + p3);
      if (buyer % 2 === 0) {
        triggerMajorMoveFx({
          kind: 'trump',
          title: chosenMode === 'SUN' ? 'إعلان الصن!' : 'إعلان الحكم!',
          subtitle:
            chosenMode === 'SUN'
              ? 'صن بدون حكم · هجوم مضاعف'
              : chosenTrump
                ? `الحكم: ${SUIT_NAMES_AR[chosenTrump]} ${SUIT_SYMBOLS[chosenTrump]}`
                : 'بداية الجولة',
          color: chosenMode === 'SUN' ? '#FDE047' : '#818CF8',
          accentColor: '#FDE68A',
        });
      }
      setPhase('PLAYING');
      const lead = ((dealer + 1) % 4) as Seat;
      setTurn(lead);
      sound.success();
      setStatus(
        `${SEAT_NAMES[buyer]} اشترى ${chosenMode === 'SUN' ? 'صن' : `حكم ${SUIT_NAMES_AR[chosenTrump!]}`}`
      );
    },
    [dealer, floorCard, hands, remainingDeck]
  );

  const handleBidAction = useCallback(
    (seat: Seat, choice: 'PASS' | 'SUN' | 'HOKM', chosenSuit?: Suit) => {
      if (choice === 'SUN') {
        finishBidding(seat, 'SUN', null);
        return;
      }
      if (choice === 'HOKM') {
        const s = chosenSuit ?? floorCard?.suit ?? 'spades';
        finishBidding(seat, 'HOKM', s);
        return;
      }
      sound.click();
      const nextStep = bidStep + 1;
      if (phase === 'BID1') {
        if (nextStep >= 4) {
          setPhase('BID2');
          setBidStep(0);
          setTurn(((dealer + 1) % 4) as Seat);
          setStatus('الدورة الثانية للمزايدة — صن أو حكم بلون آخر');
        } else {
          setBidStep(nextStep);
          setTurn(((seat + 1) % 4) as Seat);
        }
      } else {
        if (nextStep >= 4) {
          // Redraw round automatically if everyone passed twice
          setStatus('الكل بس — إعادة توزيع الورق');
          clearTrickTimer();
          trickTimerRef.current = window.setTimeout(() => {
            trickTimerRef.current = null;
            dealRound(((dealer + 1) % 4) as Seat, usScore, themScore, roundNum);
          }, 700);
        } else {
          setBidStep(nextStep);
          setTurn(((seat + 1) % 4) as Seat);
        }
      }
    },
    [bidStep, clearTrickTimer, dealRound, dealer, finishBidding, floorCard?.suit, phase, roundNum, themScore, usScore]
  );

  // Bot bidding
  useEffect(() => {
    if (gameState !== 'PLAYING' || (phase !== 'BID1' && phase !== 'BID2') || turn === 0) return;
    const t = window.setTimeout(() => {
      const h = hands[turn];
      const aces = h.filter((c) => c.rank === 'A' || c.rank === '10').length;
      const floorSuitCount = floorCard ? h.filter((c) => c.suit === floorCard.suit).length : 0;
      if (aces >= 3) {
        handleBidAction(turn, 'SUN');
      } else if (phase === 'BID1' && floorCard && (floorSuitCount >= 2 || h.some((c) => c.suit === floorCard.suit && c.rank === 'J'))) {
        handleBidAction(turn, 'HOKM', floorCard.suit);
      } else if (phase === 'BID2' && bidStep === 3 && Math.random() > 0.45) {
        const bestSuit = ALL_SUITS.find((s) => s !== floorCard?.suit) ?? 'hearts';
        handleBidAction(turn, 'HOKM', bestSuit);
      } else {
        handleBidAction(turn, 'PASS');
      }
    }, 550);
    return () => window.clearTimeout(t);
  }, [bidStep, floorCard, gameState, handleBidAction, hands, phase, turn]);

  const legalCards = useCallback(
    (hand: CardData[]): CardData[] => {
      if (trick.length === 0) return hand;
      const leadSuit = trick[0].card.suit;
      const follow = hand.filter((c) => c.suit === leadSuit);
      if (follow.length > 0) return follow;
      if (mode === 'HOKM' && trump && leadSuit !== trump) {
        const trumps = hand.filter((c) => c.suit === trump);
        if (trumps.length > 0) return trumps;
      }
      return hand;
    },
    [mode, trick, trump]
  );

  const playCard = useCallback(
    (seat: Seat, card: CardData) => {
      if (gameState !== 'PLAYING' || phase !== 'PLAYING' || turn !== seat || trick.length >= 4) return;
      sound.cardPlay();
      const nextHands = hands.map((h, i) => (i === seat ? h.filter((c) => c.id !== card.id) : h));
      const nextTrick = [...trick, { seat, card }];
      setHands(nextHands);
      setTrick(nextTrick);

      if (nextTrick.length < 4) {
        setTurn(((seat + 1) % 4) as Seat);
        return;
      }

      // Resolve trick
      setPhase('TRICK_END');
      const lead = nextTrick[0].card.suit;
      let winnerEntry = nextTrick[0];
      let bestStr = cardStrength(winnerEntry.card, lead, mode, trump);
      let pts = 0;
      for (const entry of nextTrick) {
        pts += cardAbnat(entry.card, mode, trump);
        const s = cardStrength(entry.card, lead, mode, trump);
        if (s > bestStr) {
          bestStr = s;
          winnerEntry = entry;
        }
      }
      const isLastTrick = nextHands[0].length === 0;
      if (isLastTrick) pts += 10; // Ard / Last trick bonus

      const winUs = winnerEntry.seat % 2 === 0;
      const nUsAb = usAbnat + (winUs ? pts : 0);
      const nThemAb = themAbnat + (!winUs ? pts : 0);
      setUsAbnat(nUsAb);
      setThemAbnat(nThemAb);

      if (winUs) {
        sound.trickWin();
        triggerMajorMoveFx({
          kind: 'trick_win',
          title: 'أكلة لفريقنا!',
          subtitle: 'تفوّق على الطاولة',
          color: '#F5C542',
          accentColor: '#34D399',
        });
      }

      clearTrickTimer();
      trickTimerRef.current = window.setTimeout(() => {
        trickTimerRef.current = null;
        setTrick([]);
        if (!isLastTrick) {
          setPhase('PLAYING');
          setTurn(winnerEntry.seat);
          setStatus(`أكل اللمة: ${SEAT_NAMES[winnerEntry.seat]}`);
          return;
        }

        // Convert Abnat to Baloot points
        const usPtsRaw = mode === 'SUN' ? Math.round((nUsAb * 2) / 10) : Math.round(nUsAb / 10);
        const themPtsRaw = mode === 'SUN' ? Math.round((nThemAb * 2) / 10) : Math.round(nThemAb / 10);
        const totalRound = (mode === 'SUN' ? 26 : 16) + usProjects + themProjects;

        let usDelta = usPtsRaw + usProjects;
        let themDelta = themPtsRaw + themProjects;
        let roundTitle = 'نهاية الصكة';
        if (buyerTeam === 'us' && usDelta < themDelta) {
          usDelta = 0;
          themDelta = totalRound;
          roundTitle = 'خسرنا الشراء — الخصم أخذ كامل الصكة';
        } else if (buyerTeam === 'them' && themDelta < usDelta) {
          themDelta = 0;
          usDelta = totalRound;
          roundTitle = 'كسبنا الصكة كاملة!';
        } else {
          roundTitle = usDelta >= themDelta ? 'صكة لصالح فريقنا' : 'صكة لصالح الخصم';
        }

        const nextUs = usScore + usDelta;
        const nextThem = themScore + themDelta;
        setUsScore(nextUs);
        setThemScore(nextThem);
        onScoreUpdate?.(nextUs);

        if (nextUs >= 152 || nextThem >= 152) {
          const won = nextUs >= nextThem;
          if (won) sound.victory();
          else sound.gameOver();
          setSummary({
            title: won ? 'مبروك الفوز في البلوت!' : 'انتهى الشوط لصالح الخصم',
            subtitle: `النتيجة النهائية: ${toArabicDigits(nextUs)} مقابل ${toArabicDigits(nextThem)}`,
            usDelta,
            themDelta,
          });
          setGameState('GAME_OVER');
          onGameComplete(nextUs, won);
        } else {
          setSummary({
            title: roundTitle,
            subtitle: `المشاريع: لنا ${toArabicDigits(usProjects)} · لهم ${toArabicDigits(themProjects)}`,
            usDelta,
            themDelta,
          });
          setGameState('ROUND_SUMMARY');
        }
      }, 850);
    },
    [buyerTeam, clearTrickTimer, gameState, hands, mode, onGameComplete, onScoreUpdate, phase, themAbnat, themProjects, themScore, trick, trump, turn, usAbnat, usProjects, usScore]
  );

  // Bot play
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'PLAYING' || turn === 0) return;
    const t = window.setTimeout(() => {
      const legal = legalCards(hands[turn]);
      if (legal.length === 0) return;
      const chosen = legal[Math.floor(Math.random() * Math.min(2, legal.length))];
      playCard(turn, chosen);
    }, 520);
    return () => window.clearTimeout(t);
  }, [gameState, hands, legalCards, phase, playCard, turn]);

  const isHumanTurnActive =
    gameState === 'PLAYING' &&
    turn === 0 &&
    (phase === 'BID1' || phase === 'BID2' || phase === 'PLAYING');

  const handleTurnTimeout = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0) return;
    if (phase === 'BID1' || phase === 'BID2') {
      handleBidAction(0, 'PASS');
      return;
    }
    if (phase === 'PLAYING') {
      const legal = legalCards(hands[0]);
      if (legal.length > 0) {
        playCard(0, legal[0]);
      }
    }
  }, [gameState, handleBidAction, hands, legalCards, phase, playCard, turn]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${roundNum}-${phase}-${bidStep}-${turn}-${hands[0].length}-${trick.length}`,
    onTimeout: handleTurnTimeout,
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E9AE3B]">شراكة · فريقان (أنت وخويك)</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">بلوت الجلسة</h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
              أشهر لعبة ورق خليجية بنظام الشراكة: شراء صن أو حكم، حساب المشاريع (سرا، خمسين، مئة، بلوت)، والمنافسة حتى ١٥٢ نقطة.
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">
              أعلى رصيد: {toArabicDigits(bestScore)} نقطة
            </p>
          )}
        </div>
      </div>
    );
  }

  const playerLegal = legalCards(hands[0]);

  return (
    <div className="baloot-table felt-surface wood-rim mx-2 sm:mx-0 rounded-xl min-h-[calc(100dvh-3.5rem)] md:min-h-[560px] flex flex-col relative">
      {/* Partner seat — top-center on the rim */}
      <div className="baloot-partner absolute top-1.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
        <PlayerSeatFrame
          name={SEAT_NAMES[2]}
          isTurn={turn === 2 && phase !== 'TRICK_END'}
          timerProgress={turn === 2 ? 0.78 : 0}
          avatar="partner"
          subText={`${toArabicDigits(hands[2].length)} ورق`}
          compact
        />
        <div className="hidden sm:flex items-center justify-center -space-x-4 space-x-reverse mt-1">
          {hands[2].slice(0, 6).map((c) => <PlayingCard key={c.id} faceDown size="sm" />)}
        </div>
      </div>

      {/* Score pill — top-left inside the felt */}
      <div className="baloot-score absolute top-2 left-2 z-20 pro-seat-capsule rounded-full px-2.5 py-1 flex items-center gap-2 tabular-nums text-xs whitespace-nowrap">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#E9AE3B]" />
          <strong className="text-[#E9AE3B] font-mono">{toArabicDigits(usScore)}</strong>
        </span>
        <span className="text-zinc-500">:</span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-white/70" />
          <strong className="text-white font-mono">{toArabicDigits(themScore)}</strong>
        </span>
        <span className="hidden sm:inline text-zinc-400">فريقنا : الخصم</span>
      </div>

      {/* Mode / round pill — top-right inside the felt */}
      <div className="hidden sm:block absolute top-2 right-2 z-20 pro-seat-capsule rounded-full px-2.5 py-1 tabular-nums text-xs whitespace-nowrap">
        {phase === 'PLAYING' || phase === 'TRICK_END' ? (
          <span className="text-emerald-200 font-bold">
            {mode === 'SUN' ? 'صن' : `حكم ${trump ? SUIT_SYMBOLS[trump] : ''}`}
            <span className="text-zinc-400 font-normal"> · أبنات {toArabicDigits(usAbnat)} — {toArabicDigits(themAbnat)}</span>
          </span>
        ) : (
          <span className="text-zinc-300">الجولة {toArabicDigits(roundNum)} · المزايدة</span>
        )}
      </div>

      {/* Side seats — sitting on the left/right rims */}
      <div className="baloot-seat-left absolute left-0 top-1/2 -translate-y-1/2 -translate-x-[30%] sm:-translate-x-[50%] z-20">
        <PlayerSeatFrame
          name={SEAT_NAMES[3]}
          isTurn={turn === 3 && phase !== 'TRICK_END'}
          timerProgress={turn === 3 ? 0.78 : 0}
          avatar="left"
          subText={`${toArabicDigits(hands[3].length)} ورق`}
          compact
        />
      </div>
      <div className="baloot-seat-right absolute right-0 top-1/2 -translate-y-1/2 translate-x-[30%] sm:translate-x-[50%] z-20">
        <PlayerSeatFrame
          name={SEAT_NAMES[1]}
          isTurn={turn === 1 && phase !== 'TRICK_END'}
          timerProgress={turn === 1 ? 0.78 : 0}
          avatar="right"
          subText={`${toArabicDigits(hands[1].length)} ورق`}
          compact
        />
      </div>

      {/* Center play area */}
      <div className="baloot-play-area flex-1 flex flex-col items-center justify-center gap-2.5 px-16 sm:px-28 pt-32 sm:pt-40 pb-56 sm:pb-64">
            {(phase === 'BID1' || phase === 'BID2') && floorCard && (
              <div className="bg-[#082517]/85 border border-white/12 rounded-xl p-2.5 sm:p-4 flex flex-col items-center gap-2.5 text-center">
                <div className="flex items-center gap-3">
                  <PlayingCard card={floorCard} size="md" highlight />
                  <p className="text-xs text-emerald-200 font-bold">ورقة الأرض</p>
                </div>
                {turn === 0 ? (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBidAction(0, 'SUN')}
                      className="px-4 py-2 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg text-xs"
                    >
                      صن
                    </button>
                    {phase === 'BID1' ? (
                      <button
                        type="button"
                        onClick={() => handleBidAction(0, 'HOKM', floorCard.suit)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs"
                      >
                        حكم {SUIT_SYMBOLS[floorCard.suit]}
                      </button>
                    ) : (
                      ALL_SUITS.filter((s) => s !== floorCard.suit).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleBidAction(0, 'HOKM', s)}
                          className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs"
                        >
                          حكم {SUIT_SYMBOLS[s]}
                        </button>
                      ))
                    )}
                    <button
                      type="button"
                      onClick={() => handleBidAction(0, 'PASS')}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs"
                    >
                      بس
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            {(phase === 'PLAYING' || phase === 'TRICK_END') && (
              <div className="flex flex-col items-center gap-2">
                <div className="grid grid-cols-4 gap-1 sm:gap-3 min-h-[78px] sm:min-h-[96px] items-center">
                  {trick.map((t) => (
                    <div key={t.card.id} className="flex flex-col items-center gap-1">
                      <PlayingCard card={t.card} size="md" animateLand />
                      <span className="text-[10px] sm:text-[11px] text-emerald-100/80">{SEAT_NAMES[t.seat]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
      </div>

      {/* Self zone — hand + seat sitting on the bottom rim */}
      <div className="baloot-self-zone absolute inset-x-0 bottom-1.5 z-20 flex flex-col items-center gap-1 px-2">
        <CardHand count={hands[0].length}>
          {hands[0].map((card) => {
            const isTurn = phase === 'PLAYING' && turn === 0;
            const isLegal = playerLegal.some((c) => c.id === card.id);
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                playable={isTurn && isLegal}
                disabled={isTurn && !isLegal}
                onClick={isTurn && isLegal ? () => playCard(0, card) : undefined}
              />
            );
          })}
        </CardHand>
        <PlayerSeatFrame
          name={SEAT_NAMES[0]}
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={
            isHumanTurnActive
              ? phase === 'PLAYING'
                ? 'دورك للعب'
                : 'دورك للشراء'
              : `دور ${SEAT_NAMES[turn]}`
          }
          compact
          showAchievements={false}
        />
      </div>

      {gameState === 'ROUND_SUMMARY' && summary && (
        <div className="absolute inset-0 bg-[#071C12]/88 backdrop-blur-xs flex items-center justify-center p-4 z-30 rounded-xl overflow-hidden">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-5 shadow-2xl">
            <h3 className="text-2xl font-extrabold text-white">{summary.title}</h3>
            <p className="text-sm text-slate-300">{summary.subtitle}</p>
            <div className="grid grid-cols-2 gap-3 text-sm tabular-nums">
              <div className="bg-[#0B1117] p-3 rounded-lg border border-white/8">
                <p className="text-slate-400">فريقنا (أنت وخويك)</p>
                <p className="text-xl font-bold text-[#E9AE3B]">+{toArabicDigits(summary.usDelta)}</p>
              </div>
              <div className="bg-[#0B1117] p-3 rounded-lg border border-white/8">
                <p className="text-slate-400">الخصم</p>
                <p className="text-xl font-bold text-white">+{toArabicDigits(summary.themDelta)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dealRound(((dealer + 1) % 4) as Seat, usScore, themScore, roundNum + 1)}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              الجولة التالية
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && summary && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-30 rounded-xl overflow-hidden">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-5 shadow-2xl">
            <h3 className="text-2xl font-extrabold text-white">{summary.title}</h3>
            <p className="text-sm text-slate-300">{summary.subtitle}</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

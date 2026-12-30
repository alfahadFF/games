import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Gavel, RotateCcw, Users } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import {
  ALL_SUITS,
  CardData,
  CardHand,
  PlayingCard,
  Suit,
  SUIT_IS_RED,
  SUIT_NAMES_AR,
  SUIT_SYMBOLS,
} from './PlayingCard';
import { PlayerSeatFrame, useTurnDecisionTimer } from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

// Authentic 4-Player Partnership International Pinochle (البناكل الحقيقية / العالمية)
// - 48 cards: 2 copies of 9, 10, J, Q, K, A across 4 suits (12 cards per player)
// - Rank strength: A > 10 > K > Q > J > 9
// - Bidding phase -> auction winner chooses Trump suit
// - Melding phase before tricks:
//     * Pinochle (Q♠ + J♦): 4 pts (Double Pinochle: 30 pts)
//     * Marriage (K + Q same suit): 4 pts (Trump) / 2 pts (non-Trump)
//     * Run (A, 10, K, Q, J of Trump): 15 pts
// - Trick-taking phase: 12 tricks (A/10/K = 1 pt each + last trick = 1 pt => 25 trick pts)
// - Winning target: 1000 (official) or 500 / 150 quick options

type PinochlePhase = 'BIDDING' | 'CHOOSE_TRUMP' | 'MELD_REVEAL' | 'PLAYING';

const PINOCHLE_RANKS_ASC = ['9', 'J', 'Q', 'K', '10', 'A'] as const;
const RANK_POWER: Record<string, number> = {
  '9': 0,
  J: 1,
  Q: 2,
  K: 3,
  '10': 4,
  A: 5,
};
// 25-point trick scale matching classic 4-pt Pinochle / 15-pt Run melds
const TRICK_PTS: Record<string, number> = {
  '9': 0,
  J: 0,
  Q: 0,
  K: 1,
  '10': 1,
  A: 1,
};

const SEAT_NAMES = ['أنت', 'اليمين', 'خويك', 'اليسار'];
const SUIT_ORDER: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };

interface MeldReport {
  points: number;
  items: string[];
}

function makePinochleDeck(): CardData[] {
  const deck: CardData[] = [];
  let uid = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const suit of ALL_SUITS) {
      for (const rank of PINOCHLE_RANKS_ASC) {
        deck.push({ id: `pn-${uid++}`, suit, rank });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortPinochleHand(hand: CardData[]): CardData[] {
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    return RANK_POWER[b.rank] - RANK_POWER[a.rank];
  });
}

function countRank(hand: CardData[], suit: Suit, rank: string): number {
  return hand.filter((c) => c.suit === suit && c.rank === rank).length;
}

function evaluateMelds(hand: CardData[], trump: Suit): MeldReport {
  let points = 0;
  const items: string[] = [];

  // Pinochle (Q♠ + J♦) = 4, Double Pinochle = 30
  const qs = countRank(hand, 'spades', 'Q');
  const jd = countRank(hand, 'diamonds', 'J');
  const pPairs = Math.min(qs, jd);
  if (pPairs === 2) {
    points += 30;
    items.push('بناكل مزدوج (+٣٠)');
  } else if (pPairs === 1) {
    points += 4;
    items.push('بناكل Q♠+J♦ (+٤)');
  }

  // Run in trump (A, 10, K, Q, J) = 15 (covers one trump marriage if separate; report clearly)
  const trumpRunCount = Math.min(
    countRank(hand, trump, 'A'),
    countRank(hand, trump, '10'),
    countRank(hand, trump, 'K'),
    countRank(hand, trump, 'Q'),
    countRank(hand, trump, 'J')
  );
  if (trumpRunCount > 0) {
    const runPts = trumpRunCount * 15;
    points += runPts;
    items.push(
      trumpRunCount === 2
        ? `تسلسل حكم مزدوج (+${toArabicDigits(runPts)})`
        : `تسلسل حكم (+${toArabicDigits(runPts)})`
    );
  }

  // Marriages (K + Q same suit): 4 pts in Trump (extra pairs not in run), 2 pts in non-Trump
  for (const suit of ALL_SUITS) {
    const kCount = countRank(hand, suit, 'K');
    const qCount = countRank(hand, suit, 'Q');
    const rawPairs = Math.min(kCount, qCount);
    const eligible = suit === trump ? Math.max(0, rawPairs - trumpRunCount) : rawPairs;
    if (eligible > 0) {
      const each = suit === trump ? 4 : 2;
      points += eligible * each;
      items.push(
        `زواج ${SUIT_SYMBOLS[suit]}${eligible > 1 ? ' ×٢' : ''} (+${toArabicDigits(eligible * each)})`
      );
    }
  }

  return { points, items };
}

function estimateBestTrumpAndBid(hand: CardData[]): { bestSuit: Suit; maxBid: number } {
  let bestSuit: Suit = 'spades';
  let bestScore = -1;
  for (const s of ALL_SUITS) {
    const m = evaluateMelds(hand, s).points;
    const suitStrength = hand
      .filter((c) => c.suit === s)
      .reduce((sum, c) => sum + TRICK_PTS[c.rank] * 1.6 + 0.5, 0);
    const score = m + suitStrength;
    if (score > bestScore) {
      bestScore = score;
      bestSuit = s;
    }
  }
  const trumpMeld = evaluateMelds(hand, bestSuit).points;
  const acesAndTens = hand.filter((c) => c.rank === 'A' || c.rank === '10').length;
  // Conservative realistic bot bid
  const maxBid = Math.max(20, Math.min(60, Math.floor((trumpMeld + acesAndTens * 2 + 8) / 2) * 2));
  return { bestSuit, maxBid };
}

export const PinochleGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [targetScore, setTargetScore] = useState<number>(1000);
  const [phase, setPhase] = useState<PinochlePhase>('BIDDING');

  const [hands, setHands] = useState<CardData[][]>([[], [], [], []]);
  const [scores, setScores] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [roundNo, setRoundNo] = useState<number>(1);
  const [turn, setTurn] = useState<number>(0);

  // Bidding
  const [highBid, setHighBid] = useState<number>(20);
  const [bidWinner, setBidWinner] = useState<number | null>(null);
  const [passedSeats, setPassedSeats] = useState<Set<number>>(new Set());
  const [trump, setTrump] = useState<Suit>('spades');

  // Melds & Tricks
  const [seatMelds, setSeatMelds] = useState<MeldReport[]>([]);
  const [meldTotals, setMeldTotals] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [trickPts, setTrickPts] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [trick, setTrick] = useState<{ seat: number; card: CardData }[]>([]);
  const [isResolvingTrick, setIsResolvingTrick] = useState<boolean>(false);
  const [status, setStatus] = useState<string>('');
  const [roundSummary, setRoundSummary] = useState<{
    bidTeam: 'A' | 'B';
    bidVal: number;
    madeBid: boolean;
    deltaA: number;
    deltaB: number;
  } | null>(null);

  useMatchEvidence(
    {
      gameState, targetScore, phase, hands, scores, roundNo, turn, highBid,
      bidWinner, passedSeats, trump, seatMelds, meldTotals, trickPts, trick,
      isResolvingTrick, status, roundSummary,
    },
    'حالة بينوكلي'
  );

  const timerRef = useRef<number | null>(null);
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTimer(), [clearTimer]);

  const teamOf = useCallback((seat: number): 'A' | 'B' => (seat % 2 === 0 ? 'A' : 'B'), []);

  const startRound = useCallback(
    (nextRound: number, resetMatch: boolean) => {
      clearTimer();
      const d = makePinochleDeck();
      const dealt: CardData[][] = [
        sortPinochleHand(d.slice(0, 12)),
        sortPinochleHand(d.slice(12, 24)),
        sortPinochleHand(d.slice(24, 36)),
        sortPinochleHand(d.slice(36, 48)),
      ];
      setHands(dealt);
      setHighBid(18);
      setBidWinner(null);
      setPassedSeats(new Set());
      setSeatMelds([]);
      setMeldTotals({ A: 0, B: 0 });
      setTrickPts({ A: 0, B: 0 });
      setTrick([]);
      setIsResolvingTrick(false);
      setRoundSummary(null);
      setRoundNo(nextRound);
      if (resetMatch) setScores({ A: 0, B: 0 });
      setPhase('BIDDING');
      setTurn(0);
      setStatus('المزايدة: اطلب ٢٠ نقطة فأكثر أو مرّر — الفائز يختار الحكم');
      setGameState('PLAYING');
      sound.cardFlip();
    },
    [clearTimer]
  );

  const startMatch = useCallback(() => {
    startRound(1, true);
  }, [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const enterMeldPhase = useCallback(
    (winnerSeat: number, chosenTrump: Suit, currentHands: CardData[][]) => {
      setTrump(chosenTrump);
      setBidWinner(winnerSeat);
      const reports = currentHands.map((h) => evaluateMelds(h, chosenTrump));
      const mA = reports[0].points + reports[2].points;
      const mB = reports[1].points + reports[3].points;
      setSeatMelds(reports);
      setMeldTotals({ A: mA, B: mB });
      setPhase('MELD_REVEAL');
      sound.trickWin();
      triggerMajorMoveFx({
        kind: 'meld',
        title: 'كشف المجموعات!',
        subtitle: `فريقنا +${toArabicDigits(mA)}`,
        color: '#34D399',
        accentColor: '#FDE68A',
      });
      setStatus(
        `الحكم ${SUIT_NAMES_AR[chosenTrump]} ${SUIT_SYMBOLS[chosenTrump]} — مجموعات فريقنا +${toArabicDigits(mA)} | الخصوم +${toArabicDigits(mB)}`
      );
    },
    []
  );

  const resolveBidAction = useCallback(
    (seat: number, bidValue: number | 'pass') => {
      let nextHigh = highBid;
      let nextWinner = bidWinner;
      const nextPassed = new Set(passedSeats);

      if (bidValue === 'pass') {
        nextPassed.add(seat);
        setStatus(`${SEAT_NAMES[seat]}: بس`);
      } else {
        nextHigh = bidValue;
        nextWinner = seat;
        sound.click();
        setStatus(`${SEAT_NAMES[seat]} زايد بـ ${toArabicDigits(bidValue)} نقطة!`);
      }

      setHighBid(nextHigh);
      setBidWinner(nextWinner);
      setPassedSeats(nextPassed);

      // Auction ends when 3 passed (or all 4 passed -> forced seat 0 at 20)
      if (nextPassed.size >= 4) {
        setHighBid(20);
        setBidWinner(0);
        setPhase('CHOOSE_TRUMP');
        setTurn(0);
        setStatus('مرّر الجميع — أنت الفائز بالمزايدة (٢٠) · اختر الحكم');
        return;
      }

      const activeSeats = [0, 1, 2, 3].filter((s) => !nextPassed.has(s));
      if (activeSeats.length === 1 && nextWinner !== null) {
        const w = nextWinner;
        setPhase('CHOOSE_TRUMP');
        setTurn(w);
        setStatus(
          w === 0
            ? `فزت بالمزايدة (${toArabicDigits(nextHigh)})! اختر نوع الحكم.`
            : `${SEAT_NAMES[w]} فاز بالمزايدة (${toArabicDigits(nextHigh)}) ويختار الحكم...`
        );
        return;
      }

      // Advance to next seat not passed
      let nxt = (seat + 1) % 4;
      while (nextPassed.has(nxt)) {
        nxt = (nxt + 1) % 4;
      }
      setTurn(nxt);
    },
    [bidWinner, highBid, passedSeats]
  );

  // Bot bidding & trump choice
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    if (phase === 'BIDDING' && turn !== 0) {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        const est = estimateBestTrumpAndBid(hands[turn]);
        const minNext = Math.max(20, highBid + 2);
        if (est.maxBid >= minNext) {
          resolveBidAction(turn, minNext);
        } else {
          resolveBidAction(turn, 'pass');
        }
      }, 520);
      return () => clearTimer();
    }
    if (phase === 'CHOOSE_TRUMP' && turn !== 0 && bidWinner === turn) {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        const est = estimateBestTrumpAndBid(hands[turn]);
        enterMeldPhase(turn, est.bestSuit, hands);
      }, 560);
      return () => clearTimer();
    }
  }, [bidWinner, clearTimer, enterMeldPhase, gameState, hands, highBid, phase, resolveBidAction, turn]);

  // Trick legal cards (follow lead suit; if void, play trump if able)
  const getLegalCards = useCallback(
    (hand: CardData[], currentTrick: { seat: number; card: CardData }[]): CardData[] => {
      if (currentTrick.length === 0) return hand;
      const leadSuit = currentTrick[0].card.suit;
      const sameSuit = hand.filter((c) => c.suit === leadSuit);
      if (sameSuit.length > 0) return sameSuit;
      const trumpCards = hand.filter((c) => c.suit === trump);
      if (trumpCards.length > 0) return trumpCards;
      return hand;
    },
    [trump]
  );

  const playCard = useCallback(
    (seat: number, card: CardData) => {
      if (gameState !== 'PLAYING' || phase !== 'PLAYING' || isResolvingTrick || turn !== seat) return;
      sound.cardPlay();
      const nextHands = hands.map((h, i) => (i === seat ? h.filter((c) => c.id !== card.id) : h));
      const nextTrick = [...trick, { seat, card }];
      setHands(nextHands);
      setTrick(nextTrick);

      if (nextTrick.length < 4) {
        setTurn((seat + 1) % 4);
        return;
      }

      setIsResolvingTrick(true);
      const leadSuit = nextTrick[0].card.suit;
      let winner = nextTrick[0];
      for (const play of nextTrick.slice(1)) {
        const wTrump = winner.card.suit === trump;
        const pTrump = play.card.suit === trump;
        if (pTrump && !wTrump) {
          winner = play;
        } else if (pTrump === wTrump && play.card.suit === winner.card.suit) {
          if (RANK_POWER[play.card.rank] > RANK_POWER[winner.card.rank]) {
            winner = play;
          }
        } else if (!wTrump && !pTrump && play.card.suit === leadSuit && winner.card.suit !== leadSuit) {
          winner = play;
        }
      }

      const isLastTrick = nextHands[0].length === 0;
      const pts =
        nextTrick.reduce((sum, t) => sum + TRICK_PTS[t.card.rank], 0) + (isLastTrick ? 1 : 0);
      const wTeam = teamOf(winner.seat);
      const nextTrickA = trickPts.A + (wTeam === 'A' ? pts : 0);
      const nextTrickB = trickPts.B + (wTeam === 'B' ? pts : 0);
      setTrickPts({ A: nextTrickA, B: nextTrickB });
      if (wTeam === 'A') {
        sound.trickWin();
        triggerMajorMoveFx({
          kind: 'trick_win',
          title: 'لمّة محسومة!',
          subtitle: `+${toArabicDigits(pts)} نقطة`,
          color: '#F5C542',
          accentColor: '#34D399',
        });
      }
      setStatus(
        `${SEAT_NAMES[winner.seat]} كسب اللمّة (+${toArabicDigits(pts)} نقطة)${isLastTrick ? ' · لمّة الختام!' : ''}`
      );

      clearTimer();
      timerRef.current = window.setTimeout(() => {
        setTrick([]);
        setIsResolvingTrick(false);
        if (isLastTrick) {
          // Settle round: bidding team must meet highBid with (meld + trickPts)
          const bidTeam = bidWinner !== null ? teamOf(bidWinner) : 'A';
          const rawA = meldTotals.A + nextTrickA;
          const rawB = meldTotals.B + nextTrickB;
          const bidTeamTotal = bidTeam === 'A' ? rawA : rawB;
          const madeBid = bidTeamTotal >= highBid;
          const deltaA = bidTeam === 'A' ? (madeBid ? rawA : -highBid) : rawA;
          const deltaB = bidTeam === 'B' ? (madeBid ? rawB : -highBid) : rawB;
          const nextScoreA = scores.A + deltaA;
          const nextScoreB = scores.B + deltaB;
          setScores({ A: nextScoreA, B: nextScoreB });
          onScoreUpdate?.(Math.max(0, nextScoreA));
          setRoundSummary({ bidTeam, bidVal: highBid, madeBid, deltaA, deltaB });

          if (nextScoreA >= targetScore || nextScoreB >= targetScore) {
            const won = nextScoreA >= nextScoreB;
            setGameState('GAME_OVER');
            if (won) sound.victory();
            else sound.gameOver();
            onGameComplete(Math.max(0, nextScoreA), won);
          } else {
            setGameState('ROUND_SUMMARY');
          }
        } else {
          setTurn(winner.seat);
        }
      }, 720);
    },
    [
      bidWinner,
      clearTimer,
      gameState,
      hands,
      highBid,
      isResolvingTrick,
      meldTotals.A,
      meldTotals.B,
      onGameComplete,
      onScoreUpdate,
      phase,
      scores.A,
      scores.B,
      targetScore,
      teamOf,
      trick,
      trickPts.A,
      trickPts.B,
      trump,
      turn,
    ]
  );

  // Bot trick play
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'PLAYING' || isResolvingTrick || turn === 0) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const legal = getLegalCards(hands[turn], trick);
      if (legal.length === 0) return;
      // Pick strongest legal card if winning, else lowest
      const sorted = [...legal].sort((a, b) => RANK_POWER[b.rank] - RANK_POWER[a.rank]);
      const chosen = trick.length === 0 ? sorted[0] : sorted[sorted.length - 1];
      playCard(turn, chosen);
    }, 520);
    return () => clearTimer();
  }, [clearTimer, gameState, getLegalCards, hands, isResolvingTrick, phase, playCard, trick, turn]);

  const humanTurnActive =
    gameState === 'PLAYING' && phase === 'PLAYING' && !isResolvingTrick && turn === 0;

  const legalIds = useMemo(() => {
    if (!humanTurnActive) return new Set<string>();
    return new Set(getLegalCards(hands[0], trick).map((c) => c.id));
  }, [getLegalCards, hands, humanTurnActive, trick]);

  const { progress } = useTurnDecisionTimer({
    active: humanTurnActive,
    turnKey: `${phase}-${turn}-${hands[0].length}-${trick.length}`,
    onTimeout: () => {
      if (!humanTurnActive) return;
      const legal = getLegalCards(hands[0], trick);
      if (legal.length > 0) playCard(0, legal[0]);
    },
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Users className="w-4 h-4 text-[#E9AE3B]" />
            <span>٤ لاعبين (شراكة) · ٤٨ ورقة (9 إلى A ×٢) · ١٢ ورقة لكل لاعب</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            البناكل العالمية (Pinochle)
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            زايد على نقاط فريقك واختر الحكم، ثم اكشف مجموعات البناكل والزواج والتسلسل قبل بدء أكل اللمّات!
            ترتيب القوة: <strong className="text-[#FDE68A] font-mono">A &gt; 10 &gt; K &gt; Q &gt; J &gt; 9</strong>.
          </p>

          <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#072919]/75 border border-white/10 rounded-xl p-3 tabular-nums">
            <div><strong className="text-[#FDE68A]">بناكل Q♠+J♦</strong><br /><span className="text-emerald-200/80">٤ نقاط (مزدوج ٣٠)</span></div>
            <div><strong className="text-white">الزواج K+Q</strong><br /><span className="text-emerald-200/80">٤ للحكم / ٢ للغير</span></div>
            <div><strong className="text-amber-300">تسلسل الحكم</strong><br /><span className="text-emerald-200/80">A-10-K-Q-J = ١٥</span></div>
          </div>

          <div className="inline-flex items-center gap-1 bg-[#072919]/85 border border-white/15 rounded-xl p-1 text-xs">
            <span className="px-2.5 text-emerald-200/80">الهدف للفوز:</span>
            {[150, 500, 1000].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTargetScore(t)}
                className={`px-3 py-1.5 rounded-lg font-mono font-bold transition-colors ${
                  targetScore === t ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                {toArabicDigits(t)}{t === 1000 ? ' (رسمي)' : ''}
              </button>
            ))}
          </div>

          <div>
            <button
              type="button"
              onClick={startMatch}
              className="px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
            >
              ابدأ البناكل العالمية
            </button>
          </div>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">
              أعلى نتيجة: {toArabicDigits(bestScore)} نقطة
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[600px] flex flex-col justify-between gap-2 relative">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            فريقنا: <strong className="text-[#E9AE3B] font-mono">{toArabicDigits(scores.A)}</strong>
            {phase === 'PLAYING' && (
              <span className="text-[10px] text-emerald-300 mr-1">
                (دمج {toArabicDigits(meldTotals.A)} + أكل {toArabicDigits(trickPts.A)})
              </span>
            )}
          </span>
          <span className="text-white/25">|</span>
          <span>
            الخصوم: <strong className="text-white font-mono">{toArabicDigits(scores.B)}</strong>
            {phase === 'PLAYING' && (
              <span className="text-[10px] text-slate-300 mr-1">
                (دمج {toArabicDigits(meldTotals.B)} + أكل {toArabicDigits(trickPts.B)})
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {phase !== 'BIDDING' && phase !== 'CHOOSE_TRUMP' && (
            <span className={`font-bold ${SUIT_IS_RED[trump] ? 'text-rose-300' : 'text-emerald-100'}`}>
              الحكم: {SUIT_SYMBOLS[trump]} {SUIT_NAMES_AR[trump]}
            </span>
          )}
          {bidWinner !== null && (
            <span className="text-[#FDE68A]">
              الطلب: {toArabicDigits(highBid)} ({SEAT_NAMES[bidWinner]})
            </span>
          )}
          <span className="text-emerald-200/70">الهدف {toArabicDigits(targetScore)}</span>
        </div>
      </div>

      {/* Partner (Seat 2) */}
      <div className="flex justify-center">
        <PlayerSeatFrame
          name="خويك (شريك)"
          isTurn={turn === 2 && !isResolvingTrick}
          timerProgress={turn === 2 ? 0.72 : 0}
          avatar="player"
          subText={`${toArabicDigits(hands[2]?.length ?? 0)} ورق`}
          compact
          showAchievements={false}
        />
      </div>

      {/* Middle Row: Right / Table Center / Left */}
      <div className="flex-1 flex items-center justify-between gap-2 sm:gap-4 my-1">
        <PlayerSeatFrame
          name="اليمين"
          isTurn={turn === 1 && !isResolvingTrick}
          timerProgress={turn === 1 ? 0.72 : 0}
          avatar="bot"
          subText={`${toArabicDigits(hands[1]?.length ?? 0)} ورق`}
          compact
          showAchievements={false}
        />

        {/* Dynamic Center Phase UI */}
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          {phase === 'BIDDING' && turn === 0 && (
            <div className="bg-[#0B1117]/92 border border-[#D99B26]/55 rounded-2xl p-4 max-w-sm w-full text-center space-y-3 shadow-xl">
              <div className="flex items-center justify-center gap-2 text-[#FDE68A] font-extrabold text-sm">
                <Gavel className="w-4 h-4" />
                <span>المزايدة — اختر طلبك</span>
              </div>
              <p className="text-[11px] text-slate-300">
                أعلى طلب حالي: <strong className="font-mono text-white">{highBid >= 20 ? toArabicDigits(highBid) : 'لا يوجد'}</strong>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[0, 2, 4, 6].map((inc) => {
                  const val = Math.max(20, highBid + (inc === 0 ? 2 : inc));
                  return (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => resolveBidAction(0, val)}
                      className="px-3.5 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-mono font-extrabold text-xs"
                    >
                      {toArabicDigits(val)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => resolveBidAction(0, 'pass')}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
                >
                  بس (تمرير)
                </button>
              </div>
            </div>
          )}

          {phase === 'CHOOSE_TRUMP' && turn === 0 && (
            <div className="bg-[#0B1117]/92 border border-[#D99B26]/55 rounded-2xl p-4 max-w-sm w-full text-center space-y-3 shadow-xl">
              <p className="text-sm font-extrabold text-[#FDE68A]">
                فزت بالمزايدة ({toArabicDigits(highBid)}) — اختر نوع الحكم
              </p>
              <div className="grid grid-cols-4 gap-2">
                {ALL_SUITS.map((suit) => (
                  <button
                    key={suit}
                    type="button"
                    onClick={() => enterMeldPhase(0, suit, hands)}
                    className={`py-2.5 px-2 rounded-xl border bg-[#131B24] hover:bg-[#1A2430] flex flex-col items-center gap-0.5 text-xs font-extrabold ${
                      SUIT_IS_RED[suit]
                        ? 'border-rose-400/40 text-rose-300'
                        : 'border-white/15 text-white'
                    }`}
                  >
                    <span className="text-lg">{SUIT_SYMBOLS[suit]}</span>
                    <span>{SUIT_NAMES_AR[suit]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {phase === 'MELD_REVEAL' && (
            <div className="bg-[#0B1117]/92 border border-[#D99B26]/55 rounded-2xl p-4 max-w-md w-full text-center space-y-3 shadow-xl">
              <div className="flex items-center justify-center gap-2 text-[#FDE68A] font-extrabold text-sm">
                <Award className="w-4 h-4" />
                <span>كشف المجموعات (Melds) قبل اللعب</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-right">
                {[0, 2, 1, 3].map((seat) => (
                  <div
                    key={seat}
                    className={`rounded-lg p-2 border ${
                      teamOf(seat) === 'A'
                        ? 'bg-emerald-950/40 border-emerald-500/35'
                        : 'bg-black/35 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-white">{SEAT_NAMES[seat]}</span>
                      <span className="font-mono text-[#FDE68A]">
                        +{toArabicDigits(seatMelds[seat]?.points ?? 0)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 mt-0.5">
                      {seatMelds[seat]?.items.length
                        ? seatMelds[seat].items.join(' · ')
                        : 'لا توجد تركيبات'}
                    </p>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhase('PLAYING');
                  setTurn(bidWinner ?? 0);
                  sound.cardFlip();
                  setStatus('بدأت اللمّات! A > 10 > K > Q > J > 9');
                }}
                className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs"
              >
                ابدأ أكل اللمّات
              </button>
            </div>
          )}

          {phase === 'PLAYING' && (
            <div className="flex items-center justify-center gap-2 sm:gap-4 min-h-[110px]">
              {trick.map((t) => (
                <div key={t.card.id} className="text-center space-y-1 animate-card-pop">
                  <PlayingCard card={t.card} size="md" />
                  <p className="text-[10px] text-emerald-100">{SEAT_NAMES[t.seat]}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <PlayerSeatFrame
          name="اليسار"
          isTurn={turn === 3 && !isResolvingTrick}
          timerProgress={turn === 3 ? 0.72 : 0}
          avatar="wise"
          subText={`${toArabicDigits(hands[3]?.length ?? 0)} ورق`}
          compact
          showAchievements={false}
        />
      </div>

      {/* Player Hand */}
      <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-white/10">
        <CardHand count={hands[0]?.length ?? 0} cardSize="sm">
          {(hands[0] ?? []).map((card) => {
            const isLegal = legalIds.has(card.id);
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                playable={humanTurnActive && isLegal}
                disabled={humanTurnActive && !isLegal}
                onClick={humanTurnActive && isLegal ? () => playCard(0, card) : undefined}
              />
            );
          })}
        </CardHand>
        <PlayerSeatFrame
          name="أنت"
          isTurn={humanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={humanTurnActive ? 'دورك للرمي' : phase === 'PLAYING' ? `دور ${SEAT_NAMES[turn]}` : 'تحضير الجولة'}
          compact
        />
      </div>

      {gameState === 'ROUND_SUMMARY' && roundSummary && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-sm w-full p-5 text-center space-y-4">
            <h3 className="font-display text-xl font-extrabold text-white">
              نهاية الجولة {toArabicDigits(roundNo)}
            </h3>
            <p className="text-xs text-slate-300">
              {roundSummary.bidTeam === 'A' ? 'فريقنا' : 'الخصوم'} طلب{' '}
              <strong className="font-mono text-[#FDE68A]">{toArabicDigits(roundSummary.bidVal)}</strong>{' '}
              — {roundSummary.madeBid ? 'وحقق الطلب بنجاح!' : 'ولم يحقق الطلب (خسر الطلب)!'}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="bg-[#0B1117] border border-emerald-500/30 rounded-xl p-3">
                <p className="font-bold text-emerald-300">فريقنا</p>
                <p className="font-mono text-lg font-extrabold text-[#FDE68A]">
                  {roundSummary.deltaA >= 0 ? '+' : ''}{toArabicDigits(roundSummary.deltaA)}
                </p>
              </div>
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3">
                <p className="font-bold text-slate-300">الخصوم</p>
                <p className="font-mono text-lg font-extrabold text-white">
                  {roundSummary.deltaB >= 0 ? '+' : ''}{toArabicDigits(roundSummary.deltaB)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => startRound(roundNo + 1, false)}
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-sm"
            >
              الجولة التالية
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="font-display text-2xl font-extrabold text-white">
              {scores.A >= scores.B ? 'فاز فريقنا بالبناكل العالمية!' : 'فاز فريق الخصوم'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#E9AE3B] tabular-nums">
              {toArabicDigits(scores.A)} مقابل {toArabicDigits(scores.B)}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>مباراة جديدة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

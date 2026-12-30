import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Layers, RotateCcw, Sparkles, Users } from 'lucide-react';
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
import { PlayerSeatFrame, useTurnDecisionTimer } from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

// Authentic Levantine Arabic Banakil (قوانين البناكل الرسمية)
// - 106 cards: 2 full 52-card decks (104) + 2 Jokers. 8 Benkels (all '2' cards).
// - Deal: 18 cards per player, player on dealer's right receives 19 cards and discards first WITHOUT drawing.
// - Turn direction: Counter-clockwise (0 -> 1 -> 2 -> 3 -> 0).
// - Melds:
//   * Runs of same suit (3..A, min 3 cards) OR Sets of '3' or 'A' only (min 3 cards).
//   * Wildcard cap: Max 1 Benkel (2) + Max 1 Joker per meld (NEVER 2 Benkels or 2 Jokers in the same meld).
//   * No minimum points required to lay down your first meld.
// - Layoffs:
//   * Allowed ONLY AFTER the player has laid down their own first meld (opened).
//   * Allowed ONLY on your own or your partner's melds (never opponents' melds).
// - Joker Swap:
//   * Any Joker on the table can be reclaimed by replacing it with the exact natural card it represents.
// - Benkel (2) Shift:
//   * A Benkel CANNOT be reclaimed/swapped; if you have its represented card, it shifts left or right along the run.
// - Scoring:
//   * 3–6 = 0.5, 7–K = 1, A = 1, Benkel (2) = 2, Joker = 4.
//   * Finishing player's team gets +20 + (team melds) - (remaining team hand cards).
//   * All-at-once ("تنزيلة كاملة" — going out in a single turn with zero prior melds):
//       +51 for winning team & 0 for opponent (if opponent laid down any melds)
//       +102 for winning team & 0 for opponent (if opponent laid down NO melds)
// - Match targets: 222 points (2v2 partnership) | 150 points (1v1 solo).

type BanakilMode = 'partnership' | 'solo';
type BanakilCard = CardData & { isJoker?: boolean };

interface BanakilMeld {
  id: string;
  team: 'A' | 'B';
  kind: 'run' | 'set';
  suit?: Suit;
  setRank?: '3' | 'A';
  cards: BanakilCard[];
  startVal?: number; // For runs: numeric rank (3..14) represented by cards[0]
}

interface PendingBenkelShift {
  meldId: string;
  cardId: string;
  benkelIndex: number;
  benkelCard: BanakilCard;
  replacementCard: BanakilCard;
  leftVal: number;
  rightVal: number;
}

interface RoundSummaryData {
  teamADelta: number;
  teamBDelta: number;
  tableA: number;
  handA: number;
  bonusA: number;
  tableB: number;
  handB: number;
  bonusB: number;
  finisher: string;
  handoutType: 'none' | '51' | '102';
}

const RANKS_52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RUN_VAL: Record<string, number> = {
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};
const VAL_TO_RANK: Record<number, string> = Object.fromEntries(
  Object.entries(RUN_VAL).map(([k, v]) => [v, k])
);

const isWild = (c: BanakilCard): boolean => Boolean(c.isJoker || c.rank === '2');

function countWilds(cards: BanakilCard[]): { benkels: number; jokers: number } {
  let benkels = 0;
  let jokers = 0;
  for (const c of cards) {
    if (c.isJoker) jokers++;
    else if (c.rank === '2') benkels++;
  }
  return { benkels, jokers };
}

function cardPoints(c: BanakilCard): number {
  if (c.isJoker) return 4;
  if (c.rank === '2') return 2;
  if (c.rank === 'A') return 1;
  if (['3', '4', '5', '6'].includes(c.rank)) return 0.5;
  return 1; // 7–K
}

function formatPts(val: number): string {
  const rounded = Math.round(val * 2) / 2;
  const s = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', '٫');
  return toArabicDigits(s);
}

function cardLabel(c: BanakilCard): string {
  if (c.isJoker) return 'جوكر ★';
  if (c.rank === '2') return `بنكل ${SUIT_SYMBOLS[c.suit]}`;
  return `${c.rank} ${SUIT_SYMBOLS[c.suit]}`;
}

function createBanakilDeck(): BanakilCard[] {
  const deck: BanakilCard[] = [];
  let uid = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const suit of ALL_SUITS) {
      for (const rank of RANKS_52) {
        deck.push({ id: `bn-${uid++}`, suit, rank });
      }
    }
  }
  deck.push({ id: `bn-jkr-${uid++}`, suit: 'hearts', rank: '★', isJoker: true });
  deck.push({ id: `bn-jkr-${uid++}`, suit: 'spades', rank: '★', isJoker: true });

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortHand(hand: BanakilCard[]): BanakilCard[] {
  const suitOrder: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...hand].sort((a, b) => {
    const wa = isWild(a) ? 1 : 0;
    const wb = isWild(b) ? 1 : 0;
    if (wa !== wb) return wa - wb;
    if (wa && wb) return (a.isJoker ? 1 : 0) - (b.isJoker ? 1 : 0);
    if (a.suit !== b.suit) return suitOrder[a.suit] - suitOrder[b.suit];
    return (RUN_VAL[a.rank] ?? 0) - (RUN_VAL[b.rank] ?? 0);
  });
}

function orderRunCards(cards: BanakilCard[]): { ordered: BanakilCard[]; startVal: number } {
  const naturals = cards.filter((c) => !isWild(c)).sort((a, b) => RUN_VAL[a.rank] - RUN_VAL[b.rank]);
  const wilds = cards.filter(isWild);
  if (naturals.length === 0) return { ordered: cards, startVal: 3 };

  const result: BanakilCard[] = [];
  let startVal = RUN_VAL[naturals[0].rank];
  let endVal = startVal;
  let wi = 0;

  for (let i = 0; i < naturals.length; i++) {
    if (i > 0) {
      const prev = RUN_VAL[naturals[i - 1].rank];
      const curr = RUN_VAL[naturals[i].rank];
      const gap = curr - prev - 1;
      for (let g = 0; g < gap && wi < wilds.length; g++) {
        result.push(wilds[wi++]);
        endVal++;
      }
    }
    result.push(naturals[i]);
    endVal = RUN_VAL[naturals[i].rank];
  }

  while (wi < wilds.length) {
    if (endVal < 14) {
      result.push(wilds[wi++]);
      endVal++;
    } else if (startVal > 3) {
      result.unshift(wilds[wi++]);
      startVal--;
    } else {
      break;
    }
  }

  return { ordered: result, startVal };
}

function validateBanakilMeld(cards: BanakilCard[]): {
  valid: boolean;
  kind?: 'run' | 'set';
  suit?: Suit;
  setRank?: '3' | 'A';
  ordered?: BanakilCard[];
  startVal?: number;
  reason?: string;
} {
  if (cards.length < 3) {
    return { valid: false, reason: 'المجموعة تحتاج ٣ أوراق على الأقل.' };
  }

  // Official Banakil wildcard limit: max 1 Benkel + max 1 Joker per meld
  const { benkels, jokers } = countWilds(cards);
  if (benkels > 1) {
    return { valid: false, reason: 'لا يمكن استخدام ورقتي بنكل (٢) في المجموعة نفسها!' };
  }
  if (jokers > 1) {
    return { valid: false, reason: 'لا يمكن استخدام ورقتي جوكر في المجموعة نفسها!' };
  }

  const naturals = cards.filter((c) => !isWild(c));
  const wildCount = benkels + jokers;
  if (naturals.length === 0) {
    return { valid: false, reason: 'لا يمكن إنزال بدائل (٢/جوكر) وحدها.' };
  }

  // Set rule: ONLY 3s or Aces allowed in Arabic Banakil
  const allSameRank = naturals.every((c) => c.rank === naturals[0].rank);
  if (allSameRank) {
    const r = naturals[0].rank;
    if (r === '3' || r === 'A') {
      return {
        valid: true,
        kind: 'set',
        setRank: r,
        ordered: [...naturals, ...cards.filter(isWild)],
      };
    }
    return {
      valid: false,
      reason: 'في البناكل: المجموعات المتشابهة مسموحة للثلاثات (٣) أو الآسات (A) فقط!',
    };
  }

  // Run rule: Same suit, ascending 3..A, wildcards fill gaps
  const firstSuit = naturals[0].suit;
  if (!naturals.every((c) => c.suit === firstSuit)) {
    return { valid: false, reason: 'المتسلسلة يجب أن تكون من نفس النوع (أو مجموعة ٣/A فقط).' };
  }
  const vals = naturals.map((c) => RUN_VAL[c.rank]).sort((a, b) => a - b);
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] === vals[i - 1]) {
      return { valid: false, reason: 'لا يمكن تكرار نفس الرقم في المتسلسلة.' };
    }
  }
  const span = vals[vals.length - 1] - vals[0] + 1;
  const gapsNeeded = span - naturals.length;
  if (gapsNeeded > wildCount || cards.length > 12) {
    return { valid: false, reason: 'الأوراق غير متسلسلة — أضف بنكل (٢) أو جوكر لسد الفراغ.' };
  }
  const { ordered, startVal } = orderRunCards(cards);
  return { valid: true, kind: 'run', suit: firstSuit, ordered, startVal };
}

/** Check if a single natural card can reclaim a Joker from a meld */
function findJokerSwapIndex(meld: BanakilMeld, card: BanakilCard): number {
  if (isWild(card)) return -1;
  const jIdx = meld.cards.findIndex((c) => Boolean(c.isJoker));
  if (jIdx < 0) return -1;

  if (meld.kind === 'set') {
    return card.rank === meld.setRank ? jIdx : -1;
  }
  // Run: card must match suit and exact rank represented by the Joker slot
  if (meld.suit !== card.suit || meld.startVal === undefined) return -1;
  const targetVal = meld.startVal + jIdx;
  return RUN_VAL[card.rank] === targetVal ? jIdx : -1;
}

/** Check if a single natural card matches a Benkel (2) slot in a run (shift, never swap!) */
function findBenkelShiftSlot(meld: BanakilMeld, card: BanakilCard): number {
  if (isWild(card) || meld.kind !== 'run' || meld.suit !== card.suit || meld.startVal === undefined) {
    return -1;
  }
  const bIdx = meld.cards.findIndex((c) => !c.isJoker && c.rank === '2');
  if (bIdx < 0) return -1;
  return RUN_VAL[card.rank] === meld.startVal + bIdx ? bIdx : -1;
}

function getRepresentedLabel(meld: BanakilMeld, index: number): string | undefined {
  const c = meld.cards[index];
  if (!isWild(c)) return undefined;
  if (meld.kind === 'set') {
    return meld.setRank ? `=${meld.setRank}` : undefined;
  }
  if (meld.startVal !== undefined) {
    const val = meld.startVal + index;
    const rank = VAL_TO_RANK[val];
    return rank ? `=${rank}` : undefined;
  }
  return undefined;
}

function findAutoMeld(hand: BanakilCard[]): BanakilCard[] | null {
  const wilds = hand.filter(isWild);
  const naturals = hand.filter((c) => !isWild(c));
  const oneWild = wilds[0]; // Never pick 2 same-type wildcards

  // Sets of A or 3
  for (const r of ['A', '3'] as const) {
    const matches = naturals.filter((c) => c.rank === r);
    if (matches.length >= 3) return matches.slice(0, 4);
    if (matches.length === 2 && oneWild) return [...matches, oneWild];
  }

  // Same-suit runs
  for (const suit of ALL_SUITS) {
    const suitCards = naturals
      .filter((c) => c.suit === suit)
      .sort((a, b) => RUN_VAL[a.rank] - RUN_VAL[b.rank]);
    const uniqueByVal: BanakilCard[] = [];
    for (const c of suitCards) {
      if (!uniqueByVal.some((u) => u.rank === c.rank)) uniqueByVal.push(c);
    }
    for (let i = 0; i < uniqueByVal.length; i++) {
      if (
        i + 2 < uniqueByVal.length &&
        RUN_VAL[uniqueByVal[i + 1].rank] === RUN_VAL[uniqueByVal[i].rank] + 1 &&
        RUN_VAL[uniqueByVal[i + 2].rank] === RUN_VAL[uniqueByVal[i].rank] + 2
      ) {
        return [uniqueByVal[i], uniqueByVal[i + 1], uniqueByVal[i + 2]];
      }
      if (
        oneWild &&
        i + 1 < uniqueByVal.length &&
        RUN_VAL[uniqueByVal[i + 1].rank] - RUN_VAL[uniqueByVal[i].rank] <= 2
      ) {
        return [uniqueByVal[i], uniqueByVal[i + 1], oneWild];
      }
    }
  }
  return null;
}

const SEAT_NAMES_TEAM = ['أنت', 'اليمين', 'خويك', 'اليسار'];
const SEAT_NAMES_SOLO = ['أنت', 'الخصم'];

export const BanakilGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<BanakilMode>('partnership');
  const [targetScore, setTargetScore] = useState<number>(222);

  const [deck, setDeck] = useState<BanakilCard[]>([]);
  const [discard, setDiscard] = useState<BanakilCard[]>([]);
  const [hands, setHands] = useState<BanakilCard[][]>([[], [], [], []]);
  const [melds, setMelds] = useState<BanakilMeld[]>([]);
  const [hasOpened, setHasOpened] = useState<boolean[]>([false, false, false, false]);
  const [openedBeforeTurn, setOpenedBeforeTurn] = useState<boolean[]>([false, false, false, false]);
  const [dealerSeat, setDealerSeat] = useState<number>(0);

  const [scores, setScores] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [roundNo, setRoundNo] = useState<number>(1);
  const [turn, setTurn] = useState<number>(0);
  const [mustDraw, setMustDraw] = useState<boolean>(false);
  const [pickedFromDiscardId, setPickedFromDiscardId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingShift, setPendingShift] = useState<PendingBenkelShift | null>(null);
  const [status, setStatus] = useState<string>('');
  const [roundSummary, setRoundSummary] = useState<RoundSummaryData | null>(null);

  useMatchEvidence(
    {
      gameState, playMode, targetScore, deck, discard, hands, melds, hasOpened,
      openedBeforeTurn, dealerSeat, scores, roundNo, turn, mustDraw,
      pickedFromDiscardId, pendingShift, status, roundSummary,
    },
    'حالة البناكل'
  );

  const isPartnership = playMode === 'partnership';
  const playerCount = isPartnership ? 4 : 2;
  const seatNames = isPartnership ? SEAT_NAMES_TEAM : SEAT_NAMES_SOLO;
  const teamOf = useCallback((seat: number): 'A' | 'B' => (seat % 2 === 0 ? 'A' : 'B'), []);

  const startRound = useCallback(
    (nextRoundNo: number, resetMatchScores: boolean, dealerOverride?: number) => {
      const count = isPartnership ? 4 : 2;
      const chosenDealer =
        dealerOverride !== undefined ? dealerOverride % count : Math.floor(Math.random() * count);
      const starterSeat = (chosenDealer + 1) % count; // Right of dealer receives 19 cards

      const d = createBanakilDeck();
      const newHands: BanakilCard[][] = [];
      let cursor = 0;
      for (let s = 0; s < count; s++) {
        const size = s === starterSeat ? 19 : 18;
        newHands.push(sortHand(d.slice(cursor, cursor + size)));
        cursor += size;
      }

      setDealerSeat(chosenDealer);
      setHands(newHands);
      setDeck(d.slice(cursor));
      setDiscard([]);
      setMelds([]);
      setHasOpened([false, false, false, false]);
      setOpenedBeforeTurn([false, false, false, false]);
      setSelectedIds(new Set());
      setPickedFromDiscardId(null);
      setPendingShift(null);
      setTurn(starterSeat);
      setMustDraw(false); // Starter holds 19 cards and discards first without drawing
      setRoundSummary(null);
      setRoundNo(nextRoundNo);
      if (resetMatchScores) {
        setScores({ A: 0, B: 0 });
      }
      setStatus(
        starterSeat === 0
          ? 'أنت على يمين الموزع ومعك ١٩ ورقة: نزّل مجموعاتك أو ارمِ ورقة دون سحب!'
          : `الموزع: ${seatNames[chosenDealer]} · ${seatNames[starterSeat]} يبدأ بـ ١٩ ورقة ويرمي أولاً.`
      );
      setGameState('PLAYING');
      sound.cardFlip();
    },
    [isPartnership, seatNames]
  );

  const startMatch = useCallback(() => {
    startRound(1, true);
  }, [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const finishRound = useCallback(
    (
      finalHands: BanakilCard[][],
      finalMelds: BanakilMeld[],
      finisherSeat: number | null,
      finisherOpenedBeforeTurn: boolean,
      finisherName: string
    ) => {
      const tableA = finalMelds
        .filter((m) => m.team === 'A')
        .reduce((sum, m) => sum + m.cards.reduce((s, c) => s + cardPoints(c), 0), 0);
      const tableB = finalMelds
        .filter((m) => m.team === 'B')
        .reduce((sum, m) => sum + m.cards.reduce((s, c) => s + cardPoints(c), 0), 0);

      let handA = 0;
      let handB = 0;
      for (let s = 0; s < playerCount; s++) {
        const penalty = finalHands[s].reduce((sum, c) => sum + cardPoints(c), 0);
        if (teamOf(s) === 'A') handA += penalty;
        else handB += penalty;
      }

      let teamADelta = 0;
      let teamBDelta = 0;
      let bonusA = 0;
      let bonusB = 0;
      let handoutType: 'none' | '51' | '102' = 'none';

      if (finisherSeat !== null) {
        const winTeam = teamOf(finisherSeat);
        const oppTeam: 'A' | 'B' = winTeam === 'A' ? 'B' : 'A';
        const oppHasMelds = finalMelds.some((m) => m.team === oppTeam);

        // Official All-At-Once Handout rule (+51 / +102)
        if (!finisherOpenedBeforeTurn) {
          handoutType = oppHasMelds ? '51' : '102';
          const handoutPts = oppHasMelds ? 51 : 102;
          if (winTeam === 'A') {
            teamADelta = handoutPts;
            bonusA = handoutPts;
            teamBDelta = 0;
          } else {
            teamBDelta = handoutPts;
            bonusB = handoutPts;
            teamADelta = 0;
          }
        } else {
          // Normal finish: finishing player's team gets +20 bonus
          if (winTeam === 'A') bonusA = 20;
          else bonusB = 20;
          teamADelta = Math.round((tableA + bonusA - handA) * 2) / 2;
          teamBDelta = Math.round((tableB + bonusB - handB) * 2) / 2;
        }
      } else {
        // Stock exhausted with no finisher
        teamADelta = Math.round((tableA - handA) * 2) / 2;
        teamBDelta = Math.round((tableB - handB) * 2) / 2;
      }

      const nextA = Math.round((scores.A + teamADelta) * 2) / 2;
      const nextB = Math.round((scores.B + teamBDelta) * 2) / 2;
      setScores({ A: nextA, B: nextB });
      onScoreUpdate?.(Math.max(0, Math.round(nextA)));
      setRoundSummary({
        teamADelta,
        teamBDelta,
        tableA,
        handA,
        bonusA,
        tableB,
        handB,
        bonusB,
        finisher: finisherName,
        handoutType,
      });

      if (nextA >= targetScore || nextB >= targetScore) {
        const won = nextA >= nextB;
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(Math.max(0, Math.round(nextA)), won);
      } else {
        setGameState('ROUND_SUMMARY');
        sound.trickWin(false);
        triggerMajorMoveFx({
          kind: 'power_move',
          title: 'انتهت جولة البناكل!',
          subtitle: 'احتساب النقاط والمجموعات',
          color: '#F5C542',
          accentColor: '#818CF8',
        });
      }
    },
    [onGameComplete, onScoreUpdate, playerCount, scores.A, scores.B, targetScore, teamOf]
  );

  // Human draw from stock
  const handleDrawDeck = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || !mustDraw) return;
    if (deck.length === 0) {
      finishRound(hands, melds, null, false, 'انتهت كومة الأوراق');
      return;
    }
    const picked = deck[0];
    setDeck((prev) => prev.slice(1));
    setHands((prev) => prev.map((h, i) => (i === 0 ? sortHand([...h, picked]) : h)));
    setOpenedBeforeTurn((prev) => prev.map((v, i) => (i === 0 ? hasOpened[0] : v)));
    setMustDraw(false);
    setPickedFromDiscardId(null);
    setPendingShift(null);
    sound.cardDraw('deck');
    setStatus(`سحبت ${cardLabel(picked)} — نزّل مجموعاتك أو ركّب أو ارمِ ورقة.`);
  }, [deck, finishRound, gameState, hands, hasOpened, melds, mustDraw, turn]);

  // Human draw top discard (must use immediately in a meld/layoff)
  const handleDrawDiscard = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || !mustDraw || discard.length === 0) return;
    const top = discard[discard.length - 1];
    setDiscard((prev) => prev.slice(0, -1));
    setHands((prev) => prev.map((h, i) => (i === 0 ? sortHand([...h, top]) : h)));
    setOpenedBeforeTurn((prev) => prev.map((v, i) => (i === 0 ? hasOpened[0] : v)));
    setMustDraw(false);
    setPickedFromDiscardId(top.id);
    setSelectedIds(new Set([top.id]));
    setPendingShift(null);
    sound.cardDraw('discard');
    setStatus(`أخذت ${cardLabel(top)} من الأرض — يجب إنزالها فوراً في مجموعة أو تركيبها!`);
  }, [discard, gameState, hasOpened, mustDraw, turn]);

  const toggleSelect = useCallback(
    (cardId: string) => {
      if (gameState !== 'PLAYING' || turn !== 0 || mustDraw || pendingShift) return;
      sound.click();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(cardId)) next.delete(cardId);
        else next.add(cardId);
        return next;
      });
    },
    [gameState, mustDraw, pendingShift, turn]
  );

  // Create a new meld (no minimum point requirement in official Banakil!)
  const handleMeldSelected = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || mustDraw || pendingShift) return;
    const chosen = hands[0].filter((c) => selectedIds.has(c.id));
    const check = validateBanakilMeld(chosen);
    if (!check.valid || !check.ordered || !check.kind) {
      sound.error();
      setStatus(check.reason ?? 'المجموعة غير صالحة.');
      return;
    }
    const newMeld: BanakilMeld = {
      id: `mld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      team: 'A',
      kind: check.kind,
      suit: check.suit,
      setRank: check.setRank,
      cards: check.ordered,
      startVal: check.startVal,
    };
    const nextHand = hands[0].filter((c) => !selectedIds.has(c.id));
    const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
    const nextMelds = [...melds, newMeld];
    const nextOpened = hasOpened.map((v, i) => (i === 0 ? true : v));
    setHands(nextHands);
    setMelds(nextMelds);
    setHasOpened(nextOpened);
    if (pickedFromDiscardId && selectedIds.has(pickedFromDiscardId)) {
      setPickedFromDiscardId(null);
    }
    setSelectedIds(new Set());
    sound.cardPlay();

    if (nextHand.length === 0) {
      finishRound(nextHands, nextMelds, 0, openedBeforeTurn[0], 'أنت');
      return;
    }
    setStatus(
      check.kind === 'set'
        ? `نزّلت مجموعة ${check.setRank === 'A' ? 'آسات' : 'ثلاثات'}! يمكنك الآن التركيب على مجموعات ${isPartnership ? 'فريقك' : 'يدك'}.`
        : `نزّلت متسلسلة ${check.suit ? SUIT_NAMES_AR[check.suit] : ''}!`
    );
  }, [finishRound, gameState, hands, hasOpened, isPartnership, melds, mustDraw, openedBeforeTurn, pendingShift, pickedFromDiscardId, selectedIds, turn]);

  // Apply Benkel shift direction (left or right along the run — NEVER returns Benkel to hand!)
  const applyBenkelShift = useCallback(
    (shift: PendingBenkelShift, direction: 'left' | 'right') => {
      const target = melds.find((m) => m.id === shift.meldId);
      if (!target || target.startVal === undefined) {
        setPendingShift(null);
        return;
      }
      const nextCards = [...target.cards];
      nextCards[shift.benkelIndex] = shift.replacementCard;
      let nextStart = target.startVal;
      if (direction === 'left') {
        nextCards.unshift(shift.benkelCard);
        nextStart = target.startVal - 1;
      } else {
        nextCards.push(shift.benkelCard);
      }

      const nextHand = hands[0].filter((c) => c.id !== shift.cardId);
      const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
      const nextMelds = melds.map((m) =>
        m.id === shift.meldId ? { ...m, cards: nextCards, startVal: nextStart } : m
      );
      setHands(nextHands);
      setMelds(nextMelds);
      if (pickedFromDiscardId === shift.cardId) setPickedFromDiscardId(null);
      setSelectedIds(new Set());
      setPendingShift(null);
      sound.cardPlay();

      if (nextHand.length === 0) {
        finishRound(nextHands, nextMelds, 0, openedBeforeTurn[0], 'أنت');
        return;
      }
      const targetRankLabel =
        direction === 'left'
          ? VAL_TO_RANK[shift.leftVal]
          : VAL_TO_RANK[shift.rightVal];
      setStatus(
        `تم وضع ${cardLabel(shift.replacementCard)} وتحريك البنكل ${direction === 'left' ? 'لليسار' : 'لليمين'} مكان (${targetRankLabel}).`
      );
    },
    [finishRound, hands, melds, openedBeforeTurn, pickedFromDiscardId]
  );

  // Click on ANY meld on the table:
  // 1) If 1 natural card matches a Joker in that meld -> Swap & take the Joker! (Allowed on any meld!)
  // 2) If it's your team's meld AND you have opened:
  //    a) If 1 natural card matches a Benkel (2) slot -> Shift Benkel left/right (NO swap!)
  //    b) Otherwise -> Regular layoff (subject to max 1 Benkel + 1 Joker cap)
  const handleMeldClick = useCallback(
    (meldId: string) => {
      if (gameState !== 'PLAYING' || turn !== 0 || mustDraw || pendingShift) return;
      const target = melds.find((m) => m.id === meldId);
      if (!target) return;
      const chosen = hands[0].filter((c) => selectedIds.has(c.id));
      if (chosen.length === 0) {
        sound.error();
        setStatus('اختر ورقة أولاً للتركيب أو استبدال الجوكر.');
        return;
      }

      // Case 1: Joker Swap (official rule — allowed on any meld on the table!)
      if (chosen.length === 1 && !isWild(chosen[0])) {
        const jIdx = findJokerSwapIndex(target, chosen[0]);
        if (jIdx >= 0) {
          const jokerCard = target.cards[jIdx];
          const nextCards = target.cards.map((c, idx) => (idx === jIdx ? chosen[0] : c));
          const nextMelds = melds.map((m) => (m.id === meldId ? { ...m, cards: nextCards } : m));
          const nextHand = sortHand([
            ...hands[0].filter((c) => c.id !== chosen[0].id),
            jokerCard,
          ]);
          const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
          setMelds(nextMelds);
          setHands(nextHands);
          if (pickedFromDiscardId === chosen[0].id) setPickedFromDiscardId(null);
          setSelectedIds(new Set([jokerCard.id]));
          sound.victory();
          setStatus(`استبدلت الجوكر ★ بـ ${cardLabel(chosen[0])} وأصبح الجوكر بيدك!`);
          return;
        }
      }

      // Reject laying off onto opponent melds
      if (target.team !== 'A') {
        sound.error();
        setStatus('لا يمكنك التركيب على مجموعات الخصم — يُسمح فقط باستبدال الجوكر بالورقة المطابقة!');
        return;
      }

      // Official rule: Must open (lay down your own first meld) before laying off onto partner's melds!
      if (!hasOpened[0]) {
        sound.error();
        setStatus('يجب أن تنزّل مجموعتك الأولى بنفسك أولاً قبل التركيب على مجموعات شريكك!');
        return;
      }

      // Case 2a: Benkel Shift (cannot reclaim Benkel — shift left or right along the run!)
      if (chosen.length === 1 && !isWild(chosen[0]) && target.kind === 'run' && target.startVal !== undefined) {
        const bIdx = findBenkelShiftSlot(target, chosen[0]);
        if (bIdx >= 0) {
          const endVal = target.startVal + target.cards.length - 1;
          const canLeft = target.startVal > 3;
          const canRight = endVal < 14;
          if (!canLeft && !canRight) {
            sound.error();
            setStatus('المتسلسلة مكتملة من ٣ إلى A — لا مكان لتحريك البنكل.');
            return;
          }
          const shiftObj: PendingBenkelShift = {
            meldId,
            cardId: chosen[0].id,
            benkelIndex: bIdx,
            benkelCard: target.cards[bIdx],
            replacementCard: chosen[0],
            leftVal: target.startVal - 1,
            rightVal: endVal + 1,
          };
          if (canLeft && canRight) {
            setPendingShift(shiftObj);
            sound.click();
            setStatus('لا يمكن أخذ البنكل! اختر اتجاه تحريكه: لليسار أم لليمين.');
            return;
          }
          applyBenkelShift(shiftObj, canLeft ? 'left' : 'right');
          return;
        }
      }

      // Case 2b: Regular layoff onto own/partner meld
      const merged = [...target.cards, ...chosen];
      const check = validateBanakilMeld(merged);
      if (!check.valid || !check.ordered) {
        sound.error();
        setStatus(check.reason ?? 'لا يمكن تركيب هذه الورقة هنا.');
        return;
      }
      const nextHand = hands[0].filter((c) => !selectedIds.has(c.id));
      const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
      const nextMelds = melds.map((m) =>
        m.id === meldId ? { ...m, cards: check.ordered!, startVal: check.startVal } : m
      );
      setHands(nextHands);
      setMelds(nextMelds);
      if (pickedFromDiscardId && selectedIds.has(pickedFromDiscardId)) {
        setPickedFromDiscardId(null);
      }
      setSelectedIds(new Set());
      sound.cardPlay();
      if (nextHand.length === 0) {
        finishRound(nextHands, nextMelds, 0, openedBeforeTurn[0], 'أنت');
        return;
      }
      setStatus('تم التركيب على المجموعة بنجاح!');
    },
    [
      applyBenkelShift,
      finishRound,
      gameState,
      hands,
      hasOpened,
      melds,
      mustDraw,
      openedBeforeTurn,
      pendingShift,
      pickedFromDiscardId,
      selectedIds,
      turn,
    ]
  );

  // Discard 1 selected card to end turn
  const handleDiscardSelected = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || mustDraw || pendingShift) return;
    if (pickedFromDiscardId) {
      sound.error();
      setStatus('يجب أولاً إنزال الورقة التي أخذتها من الأرض ضمن مجموعة أو تركيبها!');
      return;
    }
    if (selectedIds.size !== 1) {
      sound.error();
      setStatus('اختر ورقة واحدة فقط لرميها على الأرض.');
      return;
    }
    const id = Array.from(selectedIds)[0];
    const card = hands[0].find((c) => c.id === id);
    if (!card) return;
    const nextHand = hands[0].filter((c) => c.id !== id);
    const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
    setHands(nextHands);
    setDiscard((prev) => [...prev, card]);
    setSelectedIds(new Set());
    sound.cardPlay();

    if (nextHand.length === 0) {
      finishRound(nextHands, melds, 0, openedBeforeTurn[0], 'أنت');
      return;
    }
    const nextSeat = 1 % playerCount;
    setTurn(nextSeat);
    setMustDraw(true);
    setStatus(`رميت ${cardLabel(card)} · دور ${seatNames[nextSeat]}`);
  }, [finishRound, gameState, hands, melds, mustDraw, openedBeforeTurn, pendingShift, pickedFromDiscardId, playerCount, seatNames, selectedIds, turn]);

  // Bot turns (counter-clockwise, respecting 19-card start, wildcard cap, open-before-layoff, Joker swap & Benkel shift)
  const botTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0) return;
    botTimerRef.current = window.setTimeout(() => {
      const seat = turn;
      const team = teamOf(seat);
      const seatOpenedBefore = hasOpened[seat];
      let seatOpenedNow = seatOpenedBefore;
      let workingDeck = [...deck];
      let workingHand = [...hands[seat]];
      let workingMelds = [...melds];

      // Starter seat with 19 cards skips drawing
      if (mustDraw) {
        if (workingDeck.length === 0) {
          finishRound(hands, melds, null, false, 'انتهت كومة الأوراق');
          return;
        }
        workingHand.push(workingDeck.shift()!);
      }

      // 1) Try Joker swap on any meld on the table
      for (let mi = 0; mi < workingMelds.length; mi++) {
        const m = workingMelds[mi];
        const cardIdx = workingHand.findIndex((c) => !isWild(c) && findJokerSwapIndex(m, c) >= 0);
        if (cardIdx >= 0) {
          const natural = workingHand[cardIdx];
          const jIdx = findJokerSwapIndex(m, natural);
          const jokerCard = m.cards[jIdx];
          workingHand.splice(cardIdx, 1, jokerCard);
          const nextCards = m.cards.map((c, k) => (k === jIdx ? natural : c));
          workingMelds = workingMelds.map((mm, k) => (k === mi ? { ...mm, cards: nextCards } : mm));
        }
      }

      // 2) Attempt to create new melds (opens the player!)
      let auto = findAutoMeld(workingHand);
      while (auto && workingHand.length - auto.length >= 1) {
        const res = validateBanakilMeld(auto);
        if (!res.valid || !res.ordered || !res.kind) break;
        const autoIds = new Set(auto.map((c) => c.id));
        workingHand = workingHand.filter((c) => !autoIds.has(c.id));
        workingMelds = [
          ...workingMelds,
          {
            id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            team,
            kind: res.kind,
            suit: res.suit,
            setRank: res.setRank,
            cards: res.ordered,
            startVal: res.startVal,
          },
        ];
        seatOpenedNow = true;
        auto = findAutoMeld(workingHand);
      }

      // 3) Lay off onto own/partner melds ONLY if opened!
      if (seatOpenedNow) {
        let laidOff = true;
        while (laidOff && workingHand.length > 1) {
          laidOff = false;
          for (let mi = 0; mi < workingMelds.length; mi++) {
            const m = workingMelds[mi];
            if (m.team !== team) continue;
            // Regular layoff
            const idx = workingHand.findIndex(
              (c) => !isWild(c) && validateBanakilMeld([...m.cards, c]).valid
            );
            if (idx >= 0) {
              const card = workingHand.splice(idx, 1)[0];
              const res = validateBanakilMeld([...m.cards, card]);
              if (res.valid && res.ordered) {
                workingMelds = workingMelds.map((mm, k) =>
                  k === mi ? { ...mm, cards: res.ordered!, startVal: res.startVal } : mm
                );
                laidOff = true;
                break;
              }
            }
            // Benkel shift layoff
            if (m.kind === 'run' && m.startVal !== undefined) {
              const bHandIdx = workingHand.findIndex((c) => !isWild(c) && findBenkelShiftSlot(m, c) >= 0);
              if (bHandIdx >= 0) {
                const natural = workingHand[bHandIdx];
                const bSlot = findBenkelShiftSlot(m, natural);
                const endVal = m.startVal + m.cards.length - 1;
                if (m.startVal > 3 || endVal < 14) {
                  workingHand.splice(bHandIdx, 1);
                  const benkelCard = m.cards[bSlot];
                  const nextCards = [...m.cards];
                  nextCards[bSlot] = natural;
                  let nextStart = m.startVal;
                  if (endVal < 14) {
                    nextCards.push(benkelCard);
                  } else {
                    nextCards.unshift(benkelCard);
                    nextStart -= 1;
                  }
                  workingMelds = workingMelds.map((mm, k) =>
                    k === mi ? { ...mm, cards: nextCards, startVal: nextStart } : mm
                  );
                  laidOff = true;
                  break;
                }
              }
            }
          }
        }
      }

      // 4) Discard highest non-wild card to minimize hand penalty
      const sortedForDrop = [...workingHand].sort((a, b) => {
        const wa = isWild(a) ? 1 : 0;
        const wb = isWild(b) ? 1 : 0;
        if (wa !== wb) return wa - wb;
        return cardPoints(b) - cardPoints(a);
      });
      const dropped = sortedForDrop[0];
      workingHand = workingHand.filter((c) => c.id !== dropped.id);

      const nextHands = hands.map((h, i) => (i === seat ? sortHand(workingHand) : h));
      const nextOpened = hasOpened.map((v, i) => (i === seat ? seatOpenedNow : v));
      setDeck(workingDeck);
      setHands(nextHands);
      setMelds(workingMelds);
      setHasOpened(nextOpened);
      setDiscard((prev) => [...prev, dropped]);
      sound.cardPlay();

      if (workingHand.length === 0) {
        finishRound(nextHands, workingMelds, seat, seatOpenedBefore, seatNames[seat]);
        return;
      }
      const nextSeat = (seat + 1) % playerCount;
      setTurn(nextSeat);
      setMustDraw(true);
      if (nextSeat === 0) {
        setOpenedBeforeTurn((prev) => prev.map((v, i) => (i === 0 ? hasOpened[0] : v)));
      }
      setStatus(`${seatNames[seat]} رمى ${cardLabel(dropped)} · دور ${seatNames[nextSeat]}`);
    }, 680);

    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    };
  }, [deck, finishRound, gameState, hands, hasOpened, melds, mustDraw, playerCount, seatNames, teamOf, turn]);

  const humanTurnActive = gameState === 'PLAYING' && turn === 0;
  const { progress } = useTurnDecisionTimer({
    active: humanTurnActive && !pendingShift,
    turnKey: `${turn}-${hands[0].length}-${mustDraw ? 'd' : 'p'}`,
    onTimeout: () => {
      if (!humanTurnActive || pendingShift) return;
      if (mustDraw) {
        handleDrawDeck();
      } else if (!pickedFromDiscardId && hands[0].length > 0) {
        const nonWild = hands[0].find((c) => !isWild(c)) ?? hands[0][0];
        const nextHand = hands[0].filter((c) => c.id !== nonWild.id);
        const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
        setHands(nextHands);
        setDiscard((prev) => [...prev, nonWild]);
        setSelectedIds(new Set());
        if (nextHand.length === 0) finishRound(nextHands, melds, 0, openedBeforeTurn[0], 'أنت');
        else {
          setTurn(1 % playerCount);
          setMustDraw(true);
        }
      }
    },
  });

  const selectedCards = useMemo(
    () => hands[0].filter((c) => selectedIds.has(c.id)),
    [hands, selectedIds]
  );
  const canMeldSelected = useMemo(
    () => selectedCards.length >= 3 && validateBanakilMeld(selectedCards).valid,
    [selectedCards]
  );

  // Highlight melds where selected 1 natural card can swap a Joker or shift a Benkel
  const meldActionHints = useMemo(() => {
    const map: Record<string, 'joker' | 'benkel' | 'layoff'> = {};
    if (!humanTurnActive || mustDraw || selectedCards.length === 0) return map;
    for (const m of melds) {
      if (selectedCards.length === 1 && !isWild(selectedCards[0])) {
        if (findJokerSwapIndex(m, selectedCards[0]) >= 0) {
          map[m.id] = 'joker';
          continue;
        }
        if (m.team === 'A' && hasOpened[0] && findBenkelShiftSlot(m, selectedCards[0]) >= 0) {
          map[m.id] = 'benkel';
          continue;
        }
      }
      if (m.team === 'A' && hasOpened[0] && validateBanakilMeld([...m.cards, ...selectedCards]).valid) {
        map[m.id] = 'layoff';
      }
    }
    return map;
  }, [hasOpened, humanTurnActive, melds, mustDraw, selectedCards]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Layers className="w-4 h-4 text-[#E9AE3B]" />
            <span>١٠٦ أوراق · ٨ بناكل (٢) وجوكران · ١٨ ورقة (البادئ ١٩)</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            البناكل العربية (Banakil)
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            اجمع متسلسلات من نفس النوع أو مجموعات ٣ و A فقط (بحد أقصى بنكل واحد وجوكر واحد في المجموعة). ركّب على مجموعات شريكك بعد نزولك الأول، استبدل الجوكر بالورقة المطابقة، وحرّك البنكل يميناً أو يساراً دون أخذه!
          </p>

          {/* Mode Selector */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#072919]/85 border border-white/15 text-xs">
            <button
              type="button"
              onClick={() => {
                setPlayMode('partnership');
                setTargetScore(222);
              }}
              className={`px-4 py-2 rounded-lg font-bold transition-colors ${
                playMode === 'partnership'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 inline ml-1" />
              شراكة (٢ ضد ٢) — الهدف ٢٢٢
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayMode('solo');
                setTargetScore(150);
              }}
              className={`px-4 py-2 rounded-lg font-bold transition-colors ${
                playMode === 'solo'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              ١ ضد ١ (جديد) — الهدف ١٥٠
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-[#072919]/70 border border-white/10 rounded-xl p-3 tabular-nums">
            <div><strong className="text-white">٣ إلى ٦</strong><br /><span className="text-emerald-200/80">٠.٥ نقطة</span></div>
            <div><strong className="text-white">٧ إلى K و A</strong><br /><span className="text-emerald-200/80">١ نقطة</span></div>
            <div><strong className="text-[#FDE68A]">٢ (البنكل)</strong><br /><span className="text-emerald-200/80">نقطتان (يتحرك)</span></div>
            <div><strong className="text-amber-300">الجوكر ★</strong><br /><span className="text-emerald-200/80">٤ نقاط (يُستبدل)</span></div>
          </div>

          <div className="text-[11px] text-emerald-100/80 bg-[#072919]/55 border border-white/10 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>الإنهاء العادي: <strong className="text-[#FDE68A]">+٢٠</strong></span>
            <span>·</span>
            <span>تنزيلة كاملة (مع نزول الخصم): <strong className="text-[#FDE68A]">+٥١ / ٠</strong></span>
            <span>·</span>
            <span>تنزيلة كاملة (دون نزول الخصم): <strong className="text-[#FDE68A]">+١٠٢ / ٠</strong></span>
          </div>

          <button
            type="button"
            onClick={startMatch}
            className="px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
          >
            ابدأ البناكل العربية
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

  const topDiscard = discard.length > 0 ? discard[discard.length - 1] : null;
  const teamAMelds = melds.filter((m) => m.team === 'A');
  const teamBMelds = melds.filter((m) => m.team === 'B');

  return (
    <div className={`felt-surface wood-rim banakil-table ${isPartnership ? '' : 'banakil-table-solo'} rounded-xl p-3 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[600px] flex flex-col justify-between gap-3 relative`}>
      {/* Compact table HUD */}
      <div className="banakil-hud relative z-10 flex items-start justify-between gap-2 text-xs tabular-nums">
        <div className="pro-seat-capsule rounded-full px-3 py-1.5 flex items-center gap-2 whitespace-nowrap">
          <span className="text-zinc-400">{isPartnership ? 'فريقنا' : 'أنت'}</span>
          <strong className="text-[#F5C542] font-mono">{formatPts(scores.A)}</strong>
          <span className="text-zinc-600">:</span>
          <span className="text-zinc-400">{isPartnership ? 'الخصوم' : 'الخصم'}</span>
          <strong className="text-white font-mono">{formatPts(scores.B)}</strong>
        </div>
        <div className="pro-seat-capsule rounded-full px-3 py-1.5 text-zinc-300 whitespace-nowrap">
          <span>جولة {toArabicDigits(roundNo)}</span>
          <span className="hidden sm:inline text-zinc-500"> · الهدف {toArabicDigits(targetScore)}</span>
        </div>
      </div>

      {/* Opponents sitting around the table */}
      <div className="banakil-opponents relative z-10 flex items-start justify-center gap-1 sm:gap-4 flex-wrap">
        {Array.from({ length: playerCount - 1 }, (_, i) => i + 1).map((seat) => (
          <div key={seat} className={`banakil-opponent banakil-opponent-${seat} relative z-10 shrink-0`}>
            <PlayerSeatFrame
              name={seatNames[seat]}
              isTurn={turn === seat}
              timerProgress={turn === seat ? 0.75 : 0}
              avatar={teamOf(seat) === 'A' ? 'player' : 'bot'}
              subText={`${toArabicDigits(hands[seat]?.length ?? 0)} ورقة${teamOf(seat) === 'A' ? ' · شريكك' : ''}${hasOpened[seat] ? ' · نازل' : ''}`}
              compact
              showAchievements={false}
            />
          </div>
        ))}
      </div>

      {/* Table Area */}
      <div className="banakil-play-area flex-1 flex flex-col gap-2.5 justify-center min-w-0">
        {/* Draw & Discard Center */}
        <div className="flex items-center justify-center gap-5">
          <button
            type="button"
            disabled={!humanTurnActive || !mustDraw}
            onClick={handleDrawDeck}
            className={`w-16 h-24 rounded-lg bg-[#162C44] border-2 text-xs font-extrabold flex flex-col items-center justify-center transition-all ${
              humanTurnActive && mustDraw
                ? 'border-[#F5C542] text-[#FDE68A] shadow-[0_0_16px_rgba(245,197,66,0.35)] hover:-translate-y-0.5 cursor-pointer'
                : 'border-white/20 text-slate-400 opacity-70 cursor-not-allowed'
            }`}
          >
            <span>سحب</span>
            <span className="font-mono mt-1">{toArabicDigits(deck.length)}</span>
          </button>

          <button
            type="button"
            disabled={!humanTurnActive || !mustDraw || !topDiscard}
            onClick={handleDrawDiscard}
            title="أخذ ورقة الأرض بشرط إنزالها فوراً"
            className={`rounded-lg transition-all ${
              humanTurnActive && mustDraw && topDiscard
                ? 'ring-2 ring-[#E9AE3B] hover:-translate-y-0.5 cursor-pointer'
                : 'opacity-85 cursor-default'
            }`}
          >
            {topDiscard ? (
              <PlayingCard
                card={topDiscard}
                size="md"
                badge={topDiscard.isJoker ? 'جوكر' : topDiscard.rank === '2' ? 'بنكل' : undefined}
              />
            ) : (
              <div className="w-12 h-[4.4rem] sm:w-16 sm:h-[5.75rem] rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center text-[10px] text-emerald-200/60">
                الأرض
              </div>
            )}
          </button>
        </div>

        {/* Melds Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {/* Team A Melds */}
          <div className="bg-[#072919]/65 border border-emerald-400/25 rounded-xl p-2.5 space-y-1.5 min-h-[96px]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-extrabold text-emerald-300">
                مجموعات {isPartnership ? 'فريقنا' : 'يدك'} {hasOpened[0] ? '(اضغط للتركيب)' : '(انزل أولاً للتركيب)'}
              </span>
              <span className="font-mono text-[#FDE68A]">
                {formatPts(
                  teamAMelds.reduce((sum, m) => sum + m.cards.reduce((s, c) => s + cardPoints(c), 0), 0)
                )}{' '}
                نقطة
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {teamAMelds.length === 0 ? (
                <p className="text-[11px] text-emerald-200/50">لا توجد مجموعات منزّلة بعد.</p>
              ) : (
                teamAMelds.map((m) => {
                  const hint = meldActionHints[m.id];
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMeldClick(m.id)}
                      className={`relative flex items-center -space-x-3 space-x-reverse p-1 rounded-lg border transition-colors ${
                        hint === 'joker'
                          ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/70 cursor-pointer'
                          : hint === 'benkel'
                          ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/70 cursor-pointer'
                          : hint === 'layoff'
                          ? 'border-[#E9AE3B] bg-[#D99B26]/15 hover:bg-[#D99B26]/25 cursor-pointer'
                          : 'border-white/10 bg-black/20'
                      }`}
                    >
                      {m.cards.map((c, idx) => (
                        <PlayingCard
                          key={c.id}
                          card={c}
                          size="sm"
                          badge={getRepresentedLabel(m, idx)}
                        />
                      ))}
                      {hint && (
                        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0B1117] border border-amber-400/70 text-[9px] font-extrabold text-[#FDE68A] whitespace-nowrap z-30">
                          {hint === 'joker' ? 'خذ الجوكر!' : hint === 'benkel' ? 'حرّك البنكل' : 'تركيب'}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Team B Melds (No layoffs, ONLY Joker Swap!) */}
          <div className="bg-black/25 border border-white/10 rounded-xl p-2.5 space-y-1.5 min-h-[96px]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-300">
                مجموعات الخصم (استبدال الجوكر فقط)
              </span>
              <span className="font-mono text-slate-300">
                {formatPts(
                  teamBMelds.reduce((sum, m) => sum + m.cards.reduce((s, c) => s + cardPoints(c), 0), 0)
                )}{' '}
                نقطة
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {teamBMelds.length === 0 ? (
                <p className="text-[11px] text-slate-400/70">لم ينزّل الخصم مجموعات بعد.</p>
              ) : (
                teamBMelds.map((m) => {
                  const hint = meldActionHints[m.id];
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMeldClick(m.id)}
                      className={`relative flex items-center -space-x-3 space-x-reverse p-1 rounded-lg border transition-colors ${
                        hint === 'joker'
                          ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/70 cursor-pointer'
                          : 'border-white/10 bg-black/20 cursor-default'
                      }`}
                    >
                      {m.cards.map((c, idx) => (
                        <PlayingCard
                          key={c.id}
                          card={c}
                          size="sm"
                          badge={getRepresentedLabel(m, idx)}
                        />
                      ))}
                      {hint === 'joker' && (
                        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0B1117] border border-amber-400 text-[9px] font-extrabold text-[#FDE68A] whitespace-nowrap z-30">
                          استبدال الجوكر!
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Benkel Shift Direction Prompt */}
        {pendingShift && (
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2 bg-[#0B1117]/90 border border-sky-400/60 rounded-xl px-4 py-2 text-xs">
            <ArrowLeftRight className="w-4 h-4 text-sky-400" />
            <span className="text-sky-100 font-bold">اختر اتجاه تحريك البنكل (٢):</span>
            <button
              type="button"
              onClick={() => applyBenkelShift(pendingShift, 'left')}
              className="px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B1117] font-extrabold"
            >
              يسار (مكان {VAL_TO_RANK[pendingShift.leftVal]})
            </button>
            <button
              type="button"
              onClick={() => applyBenkelShift(pendingShift, 'right')}
              className="px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B1117] font-extrabold"
            >
              يمين (مكان {VAL_TO_RANK[pendingShift.rightVal]})
            </button>
            <button
              type="button"
              onClick={() => setPendingShift(null)}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-300"
            >
              إلغاء
            </button>
          </div>
        )}
      </div>

      {/* Player Hand & Action Bar */}
      <div className="banakil-self-zone relative z-10 flex flex-col items-center gap-2 pt-2">
        {humanTurnActive && !mustDraw && !pendingShift && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <button
              type="button"
              disabled={!canMeldSelected}
              onClick={handleMeldSelected}
              className={`px-3.5 py-1.5 rounded-lg font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                canMeldSelected
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>إنزال مجموعة ({toArabicDigits(selectedCards.length)})</span>
            </button>

            <button
              type="button"
              disabled={selectedCards.length !== 1 || Boolean(pickedFromDiscardId)}
              onClick={handleDiscardSelected}
              className={`px-3.5 py-1.5 rounded-lg font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                selectedCards.length === 1 && !pickedFromDiscardId
                  ? 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                  : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>رمي الورقة المحددة</span>
            </button>

            {selectedCards.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/15 text-slate-300"
              >
                إلغاء التحديد
              </button>
            )}
          </div>
        )}

        <CardHand count={hands[0]?.length ?? 0} cardSize="md">
          {(hands[0] ?? []).map((card) => {
            const selected = selectedIds.has(card.id);
            const dim = humanTurnActive && mustDraw;
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                selected={selected}
                playable={humanTurnActive && !mustDraw && !pendingShift}
                disabled={dim}
                badge={card.isJoker ? 'جوكر' : card.rank === '2' ? 'بنكل' : undefined}
                onClick={humanTurnActive && !mustDraw && !pendingShift ? () => toggleSelect(card.id) : undefined}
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
          subText={
            humanTurnActive
              ? mustDraw
                ? 'اسحب من الكومة أو الأرض'
                : hasOpened[0]
                ? 'نزّل أو ركّب ثم ارمِ ورقة'
                : 'لم تنزل بعد — اجمع ٣ أوراق أو ارمِ ورقة'
              : `دور ${seatNames[turn]}`
          }
          compact
        />
      </div>

      {/* Round Summary Modal */}
      {gameState === 'ROUND_SUMMARY' && roundSummary && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-30 rounded-xl overflow-hidden">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-md w-full p-5 space-y-4 text-center">
            <h3 className="font-display text-xl font-extrabold text-white">
              نهاية الجولة {toArabicDigits(roundNo)} ({roundSummary.finisher})
            </h3>
            {roundSummary.handoutType !== 'none' && (
              <div className="inline-block px-3 py-1 rounded-lg bg-[#D99B26]/20 border border-[#D99B26] text-xs font-extrabold text-[#FDE68A]">
                تنزيلة كاملة دفعة واحدة! (+{toArabicDigits(Number(roundSummary.handoutType))} للفائز و ٠ للخصم)
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="bg-[#0B1117] border border-emerald-500/30 rounded-xl p-3 space-y-1">
                <p className="font-bold text-emerald-300">{isPartnership ? 'فريقنا' : 'أنت'}</p>
                {roundSummary.handoutType === 'none' ? (
                  <>
                    <p className="text-slate-400">الطاولة: +{formatPts(roundSummary.tableA)}</p>
                    {roundSummary.bonusA > 0 && (
                      <p className="text-[#FDE68A]">مكافأة الإنهاء: +{toArabicDigits(roundSummary.bonusA)}</p>
                    )}
                    <p className="text-rose-300">اليد: −{formatPts(roundSummary.handA)}</p>
                  </>
                ) : (
                  <p className="text-slate-400">حسم التنزيلة الكاملة</p>
                )}
                <p className="font-mono text-base font-extrabold text-[#FDE68A]">
                  {roundSummary.teamADelta >= 0 ? '+' : ''}
                  {formatPts(roundSummary.teamADelta)}
                </p>
              </div>
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3 space-y-1">
                <p className="font-bold text-slate-200">{isPartnership ? 'الخصوم' : 'الخصم'}</p>
                {roundSummary.handoutType === 'none' ? (
                  <>
                    <p className="text-slate-400">الطاولة: +{formatPts(roundSummary.tableB)}</p>
                    {roundSummary.bonusB > 0 && (
                      <p className="text-[#FDE68A]">مكافأة الإنهاء: +{toArabicDigits(roundSummary.bonusB)}</p>
                    )}
                    <p className="text-rose-300">اليد: −{formatPts(roundSummary.handB)}</p>
                  </>
                ) : (
                  <p className="text-slate-400">حسم التنزيلة الكاملة</p>
                )}
                <p className="font-mono text-base font-extrabold text-white">
                  {roundSummary.teamBDelta >= 0 ? '+' : ''}
                  {formatPts(roundSummary.teamBDelta)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => startRound(roundNo + 1, false, dealerSeat + 1)}
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-sm"
            >
              الجولة التالية
            </button>
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-30 rounded-xl overflow-hidden">
          <div className="bg-[#131B24] border border-white/12 rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="font-display text-2xl font-extrabold text-white">
              {scores.A >= scores.B ? 'مبروك! فزت بالبناكل العربية' : 'فاز الخصم بالبناكل'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#E9AE3B] tabular-nums">
              {formatPts(scores.A)} مقابل {formatPts(scores.B)}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>لعب مباراة جديدة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

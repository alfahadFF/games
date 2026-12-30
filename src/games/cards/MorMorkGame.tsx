import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, RotateCcw, Sparkles, Users } from 'lucide-react';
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

// Authentic Mor / Mork (لعبة مور / مورك)
// - 4 players (2 partnerships: Team A vs Team B)
// - 106 cards: 2 full 52-card decks + 2 Jokers
// - Deal: 11 cards per player (12 for starter who discards first without drawing)
// - Two face-down "Mor" piles of 11 cards each on the table
// - When a partner finishes their initial 11 cards, they draw one Mor pile (+11 cards) and keep playing
// - Round CANNOT end until a team has drawn a Mor AND finished its cards
// - Bonus: +100 pts per Mor pile pulled (+200 if team pulls both!) + melded card pts - hand pts
// - Target: 1000 or 1500 pts

type MorCard = CardData & { isJoker?: boolean };
interface MorMeld {
  id: string;
  team: 'A' | 'B';
  kind: 'run' | 'set';
  cards: MorCard[];
}

const RANKS_52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NUM: Record<string, number> = {
  A: 1,
  '2': 2,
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
};

function morCardPts(c: MorCard): number {
  if (c.isJoker) return 25;
  if (c.rank === 'A') return 15;
  if (['8', '9', '10', 'J', 'Q', 'K'].includes(c.rank)) return 10;
  return 5;
}

function createMorDeck(): MorCard[] {
  const deck: MorCard[] = [];
  let uid = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const suit of ALL_SUITS) {
      for (const rank of RANKS_52) {
        deck.push({ id: `mr-${uid++}`, suit, rank });
      }
    }
  }
  deck.push({ id: `mr-jkr-${uid++}`, suit: 'hearts', rank: '★', isJoker: true });
  deck.push({ id: `mr-jkr-${uid++}`, suit: 'spades', rank: '★', isJoker: true });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortMorHand(hand: MorCard[]): MorCard[] {
  const order: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...hand].sort((a, b) => {
    if (Boolean(a.isJoker) !== Boolean(b.isJoker)) return a.isJoker ? 1 : -1;
    if (a.suit !== b.suit) return order[a.suit] - order[b.suit];
    return (RANK_NUM[a.rank] ?? 0) - (RANK_NUM[b.rank] ?? 0);
  });
}

function validateMorMeld(cards: MorCard[]): { valid: boolean; kind?: 'run' | 'set'; ordered?: MorCard[]; reason?: string } {
  if (cards.length < 3) return { valid: false, reason: 'المجموعة تحتاج ٣ أوراق على الأقل.' };
  const naturals = cards.filter((c) => !c.isJoker);
  const jokers = cards.filter((c) => c.isJoker);
  if (naturals.length === 0) return { valid: false, reason: 'لا يمكن إنزال الجواكر وحدها.' };

  // Set (same rank)
  if (naturals.every((c) => c.rank === naturals[0].rank)) {
    return { valid: true, kind: 'set', ordered: [...naturals, ...jokers] };
  }

  // Run (same suit, consecutive, Joker fills gaps)
  const suit = naturals[0].suit;
  if (!naturals.every((c) => c.suit === suit)) {
    return { valid: false, reason: 'اختر أوراقاً متشابهة الرقم أو متسلسلة من نفس النوع.' };
  }
  const sorted = [...naturals].sort((a, b) => RANK_NUM[a.rank] - RANK_NUM[b.rank]);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].rank === sorted[i - 1].rank) {
      return { valid: false, reason: 'لا يمكن تكرار نفس الرقم داخل السلسلة.' };
    }
  }
  const gaps = RANK_NUM[sorted[sorted.length - 1].rank] - RANK_NUM[sorted[0].rank] + 1 - sorted.length;
  if (gaps > jokers.length) {
    return { valid: false, reason: 'الأوراق غير متسلسلة.' };
  }
  const ordered: MorCard[] = [];
  let ji = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0) {
      const gap = RANK_NUM[sorted[i].rank] - RANK_NUM[sorted[i - 1].rank] - 1;
      for (let g = 0; g < gap && ji < jokers.length; g++) ordered.push(jokers[ji++]);
    }
    ordered.push(sorted[i]);
  }
  while (ji < jokers.length) ordered.push(jokers[ji++]);
  return { valid: true, kind: 'run', ordered };
}

function findAutoMorMeld(hand: MorCard[]): MorCard[] | null {
  const naturals = hand.filter((c) => !c.isJoker);
  const jokers = hand.filter((c) => c.isJoker);

  // Check sets
  const byRank = new Map<string, MorCard[]>();
  for (const c of naturals) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }
  for (const arr of byRank.values()) {
    if (arr.length >= 3) return arr.slice(0, 4);
    if (arr.length === 2 && jokers.length >= 1) return [...arr, jokers[0]];
  }

  // Check runs
  for (const suit of ALL_SUITS) {
    const uniq: MorCard[] = [];
    for (const c of naturals.filter((x) => x.suit === suit).sort((a, b) => RANK_NUM[a.rank] - RANK_NUM[b.rank])) {
      if (!uniq.some((u) => u.rank === c.rank)) uniq.push(c);
    }
    for (let i = 0; i < uniq.length; i++) {
      if (
        i + 2 < uniq.length &&
        RANK_NUM[uniq[i + 1].rank] === RANK_NUM[uniq[i].rank] + 1 &&
        RANK_NUM[uniq[i + 2].rank] === RANK_NUM[uniq[i].rank] + 2
      ) {
        return [uniq[i], uniq[i + 1], uniq[i + 2]];
      }
    }
  }
  return null;
}

const SEAT_NAMES = ['أنت', 'اليمين', 'خويك', 'اليسار'];

export const MorMorkGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [targetScore, setTargetScore] = useState<number>(1000);
  const [deck, setDeck] = useState<MorCard[]>([]);
  const [discard, setDiscard] = useState<MorCard[]>([]);
  const [morPiles, setMorPiles] = useState<MorCard[][]>([[], []]);
  const [morTakenBy, setMorTakenBy] = useState<('A' | 'B')[]>([]);
  const [hands, setHands] = useState<MorCard[][]>([[], [], [], []]);
  const [melds, setMelds] = useState<MorMeld[]>([]);
  const [scores, setScores] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [roundNo, setRoundNo] = useState<number>(1);
  const [turn, setTurn] = useState<number>(0);
  const [mustDraw, setMustDraw] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string>('');
  const [roundSummary, setRoundSummary] = useState<{
    deltaA: number;
    deltaB: number;
    morA: number;
    morB: number;
    reason: string;
  } | null>(null);

  useMatchEvidence(
    {
      gameState, targetScore, deck, discard, morPiles, morTakenBy, hands, melds,
      scores, roundNo, turn, mustDraw, status, roundSummary,
    },
    'حالة مور مورك'
  );

  const teamOf = useCallback((seat: number): 'A' | 'B' => (seat % 2 === 0 ? 'A' : 'B'), []);

  const startRound = useCallback((nextRound: number, resetMatch: boolean) => {
    const d = createMorDeck();
    let cursor = 0;
    // Two Mor piles of 11 cards each
    const mor1 = d.slice(cursor, cursor + 11);
    cursor += 11;
    const mor2 = d.slice(cursor, cursor + 11);
    cursor += 11;

    // 11 cards each, 12 to starter (seat 0)
    const dealt: MorCard[][] = [];
    for (let s = 0; s < 4; s++) {
      const sz = s === 0 ? 12 : 11;
      dealt.push(sortMorHand(d.slice(cursor, cursor + sz)));
      cursor += sz;
    }

    setMorPiles([mor1, mor2]);
    setMorTakenBy([]);
    setHands(dealt);
    setDeck(d.slice(cursor));
    setDiscard([]);
    setMelds([]);
    setSelectedIds(new Set());
    setTurn(0);
    setMustDraw(false); // Starter has 12 cards -> discard without drawing
    setRoundSummary(null);
    setRoundNo(nextRound);
    if (resetMatch) setScores({ A: 0, B: 0 });
    setStatus('معك ١٢ ورقة: يمكنك إنزال مجموعاتك ثم رمي ورقة — يوجد كومتان "مور" (١١ ورقة لكل كومة)!');
    setGameState('PLAYING');
    sound.cardFlip();
  }, []);

  const startMatch = useCallback(() => startRound(1, true), [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const finishRound = useCallback(
    (finalHands: MorCard[][], finalMelds: MorMeld[], takenBy: ('A' | 'B')[], reason: string) => {
      const tableA = finalMelds.filter((m) => m.team === 'A').reduce((s, m) => s + m.cards.reduce((cs, c) => cs + morCardPts(c), 0), 0);
      const tableB = finalMelds.filter((m) => m.team === 'B').reduce((s, m) => s + m.cards.reduce((cs, c) => cs + morCardPts(c), 0), 0);
      const handA = morCardSum(finalHands[0]) + morCardSum(finalHands[2]);
      const handB = morCardSum(finalHands[1]) + morCardSum(finalHands[3]);
      const morA = takenBy.filter((t) => t === 'A').length * 100;
      const morB = takenBy.filter((t) => t === 'B').length * 100;
      const deltaA = tableA + morA - handA;
      const deltaB = tableB + morB - handB;
      const nextA = scores.A + deltaA;
      const nextB = scores.B + deltaB;
      setScores({ A: nextA, B: nextB });
      onScoreUpdate?.(Math.max(0, nextA));
      setRoundSummary({ deltaA, deltaB, morA, morB, reason });

      if (nextA >= targetScore || nextB >= targetScore) {
        const won = nextA >= nextB;
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(Math.max(0, nextA), won);
      } else {
        setGameState('ROUND_SUMMARY');
        sound.trickWin(false);
      }
    },
    [onGameComplete, onScoreUpdate, scores.A, scores.B, targetScore]
  );

  // Check if emptying hand triggers taking a Mor pile or ending round
  const applyEmptyHandCheck = useCallback(
    (
      seat: number,
      nextHands: MorCard[][],
      nextMelds: MorMeld[],
      currentPiles: MorCard[][],
      currentTaken: ('A' | 'B')[]
    ): { ended: boolean; hands: MorCard[][]; piles: MorCard[][]; taken: ('A' | 'B')[] } => {
      if (nextHands[seat].length > 0) {
        return { ended: false, hands: nextHands, piles: currentPiles, taken: currentTaken };
      }
      const team = teamOf(seat);
      const teamHasMor = currentTaken.includes(team);
      if (currentPiles.length > 0 && !teamHasMor) {
        // Auto-pull one Mor pile (11 cards) and award +100 bonus at end of round!
        const pulled = sortMorHand(currentPiles[0]);
        const restPiles = currentPiles.slice(1);
        const updatedTaken = [...currentTaken, team];
        const updatedHands = nextHands.map((h, i) => (i === seat ? pulled : h));
        sound.achievementUnlocked();
        setStatus(`🎉 سحب ${SEAT_NAMES[seat]} كومة "المور" (١١ ورقة جديدة · +١٠٠ مكافأة للفريق)!`);
        return { ended: false, hands: updatedHands, piles: restPiles, taken: updatedTaken };
      }
      // If team already pulled a Mor and finished again -> round ends!
      if (teamHasMor) {
        finishRound(nextHands, nextMelds, currentTaken, `أنهى ${SEAT_NAMES[seat]} المور بنجاح!`);
        return { ended: true, hands: nextHands, piles: currentPiles, taken: currentTaken };
      }
      // Pull remaining Mor if available even if other team had one
      if (currentPiles.length > 0) {
        const pulled = sortMorHand(currentPiles[0]);
        const restPiles = currentPiles.slice(1);
        const updatedTaken = [...currentTaken, team];
        const updatedHands = nextHands.map((h, i) => (i === seat ? pulled : h));
        sound.achievementUnlocked();
        setStatus(`🎉 سحب ${SEAT_NAMES[seat]} كومة المور الثانية (+١٠٠)!`);
        return { ended: false, hands: updatedHands, piles: restPiles, taken: updatedTaken };
      }
      finishRound(nextHands, nextMelds, currentTaken, `نفدت أوراق ${SEAT_NAMES[seat]}`);
      return { ended: true, hands: nextHands, piles: currentPiles, taken: currentTaken };
    },
    [finishRound, teamOf]
  );

  const handleDrawDeck = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || !mustDraw) return;
    if (deck.length === 0) {
      finishRound(hands, melds, morTakenBy, 'نفدت كومة السحب');
      return;
    }
    const picked = deck[0];
    setDeck((d) => d.slice(1));
    setHands((prev) => prev.map((h, i) => (i === 0 ? sortMorHand([...h, picked]) : h)));
    setMustDraw(false);
    sound.cardDraw('deck');
    setStatus(`سحبت ${picked.isJoker ? 'جوكر' : `${picked.rank} ${SUIT_SYMBOLS[picked.suit]}`}`);
  }, [deck, finishRound, gameState, hands, melds, morTakenBy, mustDraw, turn]);

  const handleDrawDiscard = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || !mustDraw || discard.length === 0) return;
    const top = discard[discard.length - 1];
    setDiscard((d) => d.slice(0, -1));
    setHands((prev) => prev.map((h, i) => (i === 0 ? sortMorHand([...h, top]) : h)));
    setMustDraw(false);
    sound.cardDraw('discard');
    setStatus(`أخذت ${top.isJoker ? 'جوكر' : `${top.rank} ${SUIT_SYMBOLS[top.suit]}`} من الأرض.`);
  }, [discard, gameState, mustDraw, turn]);

  const handleMeld = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || mustDraw) return;
    const chosen = hands[0].filter((c) => selectedIds.has(c.id));
    const check = validateMorMeld(chosen);
    if (!check.valid || !check.ordered || !check.kind) {
      sound.error();
      setStatus(check.reason ?? 'مجموعة غير صالحة.');
      return;
    }
    const nextHand = hands[0].filter((c) => !selectedIds.has(c.id));
    const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
    const nextMelds: MorMeld[] = [
      ...melds,
      { id: `mm-${Date.now()}`, team: 'A', kind: check.kind, cards: check.ordered },
    ];
    setSelectedIds(new Set());
    sound.cardPlay();
    const res = applyEmptyHandCheck(0, nextHands, nextMelds, morPiles, morTakenBy);
    if (!res.ended) {
      setHands(res.hands);
      setMelds(nextMelds);
      setMorPiles(res.piles);
      setMorTakenBy(res.taken);
    }
  }, [applyEmptyHandCheck, gameState, hands, melds, morPiles, morTakenBy, mustDraw, selectedIds, turn]);

  const handleLayoff = useCallback(
    (meldId: string) => {
      if (gameState !== 'PLAYING' || turn !== 0 || mustDraw) return;
      const target = melds.find((m) => m.id === meldId);
      if (!target || target.team !== 'A') {
        sound.error();
        setStatus('يمكن التركيب على مجموعات فريقنا فقط.');
        return;
      }
      const chosen = hands[0].filter((c) => selectedIds.has(c.id));
      if (chosen.length === 0) return;
      const check = validateMorMeld([...target.cards, ...chosen]);
      if (!check.valid || !check.ordered) {
        sound.error();
        setStatus(check.reason ?? 'لا يمكن التركيب هنا.');
        return;
      }
      const nextHand = hands[0].filter((c) => !selectedIds.has(c.id));
      const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
      const nextMelds = melds.map((m) => (m.id === meldId ? { ...m, cards: check.ordered! } : m));
      setSelectedIds(new Set());
      sound.cardPlay();
      const res = applyEmptyHandCheck(0, nextHands, nextMelds, morPiles, morTakenBy);
      if (!res.ended) {
        setHands(res.hands);
        setMelds(nextMelds);
        setMorPiles(res.piles);
        setMorTakenBy(res.taken);
      }
    },
    [applyEmptyHandCheck, gameState, hands, melds, morPiles, morTakenBy, mustDraw, selectedIds, turn]
  );

  const handleDiscard = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || mustDraw || selectedIds.size !== 1) return;
    const id = Array.from(selectedIds)[0];
    const card = hands[0].find((c) => c.id === id);
    if (!card) return;
    const nextHand = hands[0].filter((c) => c.id !== id);
    const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
    setDiscard((prev) => [...prev, card]);
    setSelectedIds(new Set());
    sound.cardPlay();
    const res = applyEmptyHandCheck(0, nextHands, melds, morPiles, morTakenBy);
    if (!res.ended) {
      setHands(res.hands);
      setMorPiles(res.piles);
      setMorTakenBy(res.taken);
      setTurn(1);
      setMustDraw(true);
    }
  }, [applyEmptyHandCheck, gameState, hands, melds, morPiles, morTakenBy, mustDraw, selectedIds, turn]);

  // Bot turns
  const botRef = useRef<number | null>(null);
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0) return;
    botRef.current = window.setTimeout(() => {
      const seat = turn;
      const team = teamOf(seat);
      if (deck.length === 0) {
        finishRound(hands, melds, morTakenBy, 'نفدت كومة السحب');
        return;
      }
      const nextDeck = deck.slice(1);
      let workingHand = [...hands[seat], deck[0]];
      let workingMelds = [...melds];
      let auto = findAutoMorMeld(workingHand);
      while (auto && workingHand.length - auto.length >= 1) {
        const res = validateMorMeld(auto);
        if (!res.valid || !res.ordered || !res.kind) break;
        const ids = new Set(auto.map((c) => c.id));
        workingHand = workingHand.filter((c) => !ids.has(c.id));
        workingMelds = [...workingMelds, { id: `mb-${Date.now()}-${Math.random()}`, team, kind: res.kind, cards: res.ordered }];
        auto = findAutoMorMeld(workingHand);
      }
      const sortedDrop = [...workingHand].sort((a, b) => (a.isJoker ? 1 : 0) - (b.isJoker ? 1 : 0) || morCardPts(b) - morCardPts(a));
      const dropped = sortedDrop[0];
      workingHand = workingHand.filter((c) => c.id !== dropped.id);
      const nextHands = hands.map((h, i) => (i === seat ? sortMorHand(workingHand) : h));
      setDeck(nextDeck);
      setDiscard((prev) => [...prev, dropped]);
      sound.cardPlay();
      const chk = applyEmptyHandCheck(seat, nextHands, workingMelds, morPiles, morTakenBy);
      if (!chk.ended) {
        setHands(chk.hands);
        setMelds(workingMelds);
        setMorPiles(chk.piles);
        setMorTakenBy(chk.taken);
        const nxt = (seat + 1) % 4;
        setTurn(nxt);
        setMustDraw(true);
        setStatus(`${SEAT_NAMES[seat]} رمى ${dropped.isJoker ? 'جوكر' : `${dropped.rank} ${SUIT_SYMBOLS[dropped.suit]}`} · دور ${SEAT_NAMES[nxt]}`);
      }
    }, 620);
    return () => {
      if (botRef.current !== null) window.clearTimeout(botRef.current);
    };
  }, [applyEmptyHandCheck, deck, finishRound, gameState, hands, melds, morPiles, morTakenBy, teamOf, turn]);

  const humanTurnActive = gameState === 'PLAYING' && turn === 0;
  const { progress } = useTurnDecisionTimer({
    active: humanTurnActive,
    turnKey: `${turn}-${hands[0].length}-${mustDraw ? 'd' : 'p'}`,
    onTimeout: () => {
      if (!humanTurnActive) return;
      if (mustDraw) handleDrawDeck();
      else if (hands[0].length > 0) {
        const drop = hands[0][0];
        const nextHand = hands[0].slice(1);
        const nextHands = hands.map((h, i) => (i === 0 ? nextHand : h));
        setDiscard((prev) => [...prev, drop]);
        setSelectedIds(new Set());
        const res = applyEmptyHandCheck(0, nextHands, melds, morPiles, morTakenBy);
        if (!res.ended) {
          setHands(res.hands);
          setMorPiles(res.piles);
          setMorTakenBy(res.taken);
          setTurn(1);
          setMustDraw(true);
        }
      }
    },
  });

  const selectedCards = useMemo(() => hands[0].filter((c) => selectedIds.has(c.id)), [hands, selectedIds]);
  const canMeld = useMemo(() => selectedCards.length >= 3 && validateMorMeld(selectedCards).valid, [selectedCards]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Users className="w-4 h-4 text-[#E9AE3B]" />
            <span>٤ لاعبين (شراكة) · ١٠٦ أوراق · كومتان "مور" (١١ ورقة لكل كومة)</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            لعبة مور / مورك (Mor)
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            ١١ ورقة لكل لاعب (١٢ للبادئ ليبدأ بالرمي). عند إنهاء أوراقك الأساسية تسحب إحدى كومتَي المور (+١٠٠ نقطة لكل مور أو +٢٠٠ للاثنتين)، ولا تنتهي الجولة إلا بعد سحب المور وإنهاء أوراقه!
          </p>

          <div className="inline-flex items-center gap-1 bg-[#072919]/85 border border-white/15 rounded-xl p-1 text-xs">
            <span className="px-2.5 text-emerald-200/80">الهدف للفوز:</span>
            {[1000, 1500].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTargetScore(t)}
                className={`px-3.5 py-1.5 rounded-lg font-mono font-bold ${
                  targetScore === t ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100'
                }`}
              >
                {toArabicDigits(t)} نقطة
              </button>
            ))}
          </div>

          <div>
            <button
              type="button"
              onClick={startMatch}
              className="px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
            >
              ابدأ مور / مورك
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

  const topDiscard = discard.length > 0 ? discard[discard.length - 1] : null;
  const teamAMorCount = morTakenBy.filter((t) => t === 'A').length;
  const teamBMorCount = morTakenBy.filter((t) => t === 'B').length;
  const teamAMelds = melds.filter((m) => m.team === 'A');
  const teamBMelds = melds.filter((m) => m.team === 'B');

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[600px] flex flex-col justify-between gap-2 relative">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            فريقنا: <strong className="text-[#E9AE3B] font-mono">{toArabicDigits(scores.A)}</strong>{' '}
            <span className="text-[10px] text-emerald-300">(مور: {toArabicDigits(teamAMorCount)})</span>
          </span>
          <span className="text-white/25">|</span>
          <span>
            الخصوم: <strong className="text-white font-mono">{toArabicDigits(scores.B)}</strong>{' '}
            <span className="text-[10px] text-slate-300">(مور: {toArabicDigits(teamBMorCount)})</span>
          </span>
        </div>
        <div className="text-emerald-200/80 flex items-center gap-2">
          <span>كومات المور المتبقية: <strong className="text-[#FDE68A] font-mono">{toArabicDigits(morPiles.length)}</strong></span>
          <span>·</span>
          <span>الهدف {toArabicDigits(targetScore)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 flex-wrap">
        {[1, 2, 3].map((seat) => (
          <PlayerSeatFrame
            key={seat}
            name={SEAT_NAMES[seat]}
            isTurn={turn === seat}
            timerProgress={turn === seat ? 0.72 : 0}
            avatar={teamOf(seat) === 'A' ? 'player' : 'bot'}
            subText={`${toArabicDigits(hands[seat]?.length ?? 0)} ورق`}
            compact
            showAchievements={false}
          />
        ))}
      </div>

      <div className="flex-1 flex flex-col gap-2.5 justify-center">
        {/* Stock, Discard & Two Mor Piles */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/25 border border-[#D99B26]/35">
            <Layers className="w-4 h-4 text-[#E9AE3B]" />
            <div className="text-[11px]">
              <p className="font-bold text-[#FDE68A]">كومات المور</p>
              <p className="text-emerald-200/80">{toArabicDigits(morPiles.length)} × ١١ ورقة</p>
            </div>
          </div>

          <button
            type="button"
            disabled={!humanTurnActive || !mustDraw}
            onClick={handleDrawDeck}
            className={`w-16 h-24 rounded-lg bg-[#162C44] border-2 text-xs font-extrabold flex flex-col items-center justify-center ${
              humanTurnActive && mustDraw
                ? 'border-[#F5C542] text-[#FDE68A] shadow-lg cursor-pointer'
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
            className={`rounded-lg ${humanTurnActive && mustDraw && topDiscard ? 'ring-2 ring-[#E9AE3B] cursor-pointer' : 'opacity-85 cursor-default'}`}
          >
            {topDiscard ? (
              <PlayingCard card={topDiscard} size="md" badge={topDiscard.isJoker ? 'جوكر' : undefined} />
            ) : (
              <div className="w-12 h-[4.4rem] sm:w-16 sm:h-[5.75rem] rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center text-[10px] text-emerald-200/60">
                الأرض
              </div>
            )}
          </button>
        </div>

        {/* Team Melds */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div className="bg-[#072919]/65 border border-emerald-400/25 rounded-xl p-2.5 space-y-1.5 min-h-[82px]">
            <p className="text-[11px] font-extrabold text-emerald-300">مجموعات فريقنا (اضغط للتركيب)</p>
            <div className="flex flex-wrap gap-2">
              {teamAMelds.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleLayoff(m.id)}
                  className="flex items-center -space-x-3 space-x-reverse p-1 rounded-lg border border-white/15 bg-black/20 hover:border-[#E9AE3B]"
                >
                  {m.cards.map((c) => <PlayingCard key={c.id} card={c} size="sm" badge={c.isJoker ? '★' : undefined} />)}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-black/25 border border-white/10 rounded-xl p-2.5 space-y-1.5 min-h-[82px]">
            <p className="text-[11px] font-bold text-slate-300">مجموعات الخصوم</p>
            <div className="flex flex-wrap gap-2">
              {teamBMelds.map((m) => (
                <div key={m.id} className="flex items-center -space-x-3 space-x-reverse p-1 rounded-lg border border-white/10 bg-black/20">
                  {m.cards.map((c) => <PlayingCard key={c.id} card={c} size="sm" badge={c.isJoker ? '★' : undefined} />)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 pt-2 border-t border-white/10">
        {humanTurnActive && !mustDraw && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <button
              type="button"
              disabled={!canMeld}
              onClick={handleMeld}
              className={`px-3.5 py-1.5 rounded-lg font-extrabold inline-flex items-center gap-1.5 ${
                canMeld ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>إنزال مجموعة ({toArabicDigits(selectedCards.length)})</span>
            </button>
            <button
              type="button"
              disabled={selectedCards.length !== 1}
              onClick={handleDiscard}
              className={`px-3.5 py-1.5 rounded-lg font-extrabold ${
                selectedCards.length === 1 ? 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]' : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              رمي الورقة
            </button>
          </div>
        )}

        <CardHand count={hands[0]?.length ?? 0} cardSize="sm">
          {(hands[0] ?? []).map((card) => (
            <PlayingCard
              key={card.id}
              card={card}
              size="sm"
              selected={selectedIds.has(card.id)}
              playable={humanTurnActive && !mustDraw}
              disabled={humanTurnActive && mustDraw}
              badge={card.isJoker ? 'جوكر' : undefined}
              onClick={
                humanTurnActive && !mustDraw
                  ? () => {
                      sound.click();
                      setSelectedIds((prev) => {
                        const n = new Set(prev);
                        if (n.has(card.id)) n.delete(card.id);
                        else n.add(card.id);
                        return n;
                      });
                    }
                  : undefined
              }
            />
          ))}
        </CardHand>

        <PlayerSeatFrame
          name="أنت"
          isTurn={humanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={humanTurnActive ? (mustDraw ? 'اسحب ورقة' : 'نزّل أو ارمِ ورقة') : `دور ${SEAT_NAMES[turn]}`}
          compact
        />
      </div>

      {gameState === 'ROUND_SUMMARY' && roundSummary && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-sm w-full p-5 text-center space-y-4">
            <h3 className="font-display text-xl font-extrabold text-white">نهاية الجولة {toArabicDigits(roundNo)}</h3>
            <p className="text-xs text-slate-300">{roundSummary.reason}</p>
            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="bg-[#0B1117] border border-emerald-500/30 rounded-xl p-3 space-y-1">
                <p className="font-bold text-emerald-300">فريقنا</p>
                <p className="text-slate-400">مكافأة المور: +{toArabicDigits(roundSummary.morA)}</p>
                <p className="font-mono text-lg font-extrabold text-[#FDE68A]">
                  {roundSummary.deltaA >= 0 ? '+' : ''}{toArabicDigits(roundSummary.deltaA)}
                </p>
              </div>
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3 space-y-1">
                <p className="font-bold text-slate-300">الخصوم</p>
                <p className="text-slate-400">مكافأة المور: +{toArabicDigits(roundSummary.morB)}</p>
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
              {scores.A >= scores.B ? 'فاز فريقنا في مور / مورك!' : 'فاز فريق الخصوم'}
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

function morCardSum(cards: MorCard[]): number {
  return cards.reduce((s, c) => s + morCardPts(c), 0);
}

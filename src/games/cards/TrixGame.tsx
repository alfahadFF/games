import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, CardHand, PlayingCard, Suit, SUIT_IS_RED, SUIT_SYMBOLS } from './PlayingCard';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

type Seat = 0 | 1 | 2 | 3;
type PlayMode = 'solo' | 'partnership';
type ContractId = 'king_hearts' | 'queens' | 'diamonds' | 'latouch' | 'trix' | 'complex';

const SOLO_SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'رامي',
  2: 'ليلى',
  3: 'عمر',
};

const PARTNER_SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'رامي',
  2: 'شريكك',
  3: 'عمر',
};

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS.map((r, i) => [r, i]));

const CONTRACT_INFO: Record<ContractId, { label: string; desc: string }> = {
  king_hearts: { label: 'شيخ الكبة', desc: 'تجنب أكل ملك الهاص (K♥ = -٧٥ نقطة)' },
  queens: { label: 'البنات', desc: 'تجنب أكل البنات (كل بنت = -٢٥ نقطة)' },
  diamonds: { label: 'الديناري', desc: 'تجنب أكل أوراق الديناري (كل ورقة = -١٠)' },
  latouch: { label: 'اللطوش', desc: 'تجنب أكل أي لمة (كل لمة = -١٥ نقطة)' },
  trix: { label: 'التركس', desc: 'تخلص من أوراقك بالتسلسل (الأول +٢٠٠، الثاني +١٥٠، الثالث +١٠٠، الرابع +٥٠)' },
  complex: { label: 'كمبلكس', desc: 'كل العقود السلبية معاً: شيخ الكبة + البنات + الديناري + اللطوش في جولة واحدة' },
};

function makeDeck52(): CardData[] {
  const deck: CardData[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortHand(hand: CardData[]): CardData[] {
  return [...hand].sort((a, b) => {
    const s = ALL_SUITS.indexOf(a.suit) - ALL_SUITS.indexOf(b.suit);
    return s !== 0 ? s : RANK_VAL[b.rank] - RANK_VAL[a.rank];
  });
}

export const TrixGame: React.FC<GameComponentProps & { complexMode?: boolean }> = ({
  complexMode = false,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [scores, setScores] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [kingdomOwner, setKingdomOwner] = useState<Seat>(0);
  const [usedContracts, setUsedContracts] = useState<ContractId[]>([]);
  const [contract, setContract] = useState<ContractId | null>(null);

  const isPartnership = playMode === 'partnership';
  const seatNames = isPartnership ? PARTNER_SEAT_NAMES : SOLO_SEAT_NAMES;

  const [hands, setHands] = useState<Record<Seat, CardData[]>>({ 0: [], 1: [], 2: [], 3: [] });
  const [turn, setTurn] = useState<Seat>(0);
  const [trick, setTrick] = useState<{ seat: Seat; card: CardData }[]>([]);
  const [tricksCount, setTricksCount] = useState(0);
  const [roundDeltas, setRoundDeltas] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [status, setStatus] = useState('');

  // Trix layout state per suit: min & max rank indices placed on table (starts around J = index 9)
  const [trixLanes, setTrixLanes] = useState<Record<Suit, { low: number; high: number } | null>>({
    spades: null,
    hearts: null,
    clubs: null,
    diamonds: null,
  });
  const [lastPlacedTrixId, setLastPlacedTrixId] = useState<string | null>(null);
  const [trixFinishOrder, setTrixFinishOrder] = useState<Seat[]>([]);
  const [isResolvingTrick, setIsResolvingTrick] = useState(false);

  // Complex Doubling ("تدبيل") state
  const [isDoublingPhase, setIsDoublingPhase] = useState(false);
  const [doubledCards, setDoubledCards] = useState<Record<string, Seat>>({});
  const [humanDoubleSelections, setHumanDoubleSelections] = useState<string[]>([]);

  useMatchEvidence(
    {
      complexMode, gameState, playMode, scores, kingdomOwner, usedContracts, contract,
      hands, turn, trick, tricksCount, roundDeltas, status, trixLanes,
      lastPlacedTrixId, trixFinishOrder, isResolvingTrick, isDoublingPhase,
      doubledCards, humanDoubleSelections,
    },
    'حالة تريكس'
  );

  const trickTimerRef = useRef<number | null>(null);
  const clearTrickTimer = useCallback(() => {
    if (trickTimerRef.current !== null) {
      window.clearTimeout(trickTimerRef.current);
      trickTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTrickTimer(), [clearTrickTimer]);

  const availableContracts: ContractId[] = complexMode
    ? ['complex', 'trix']
    : ['trix', 'king_hearts', 'queens', 'diamonds', 'latouch'];

  const dealForKingdom = useCallback((owner: Seat, alreadyUsed: ContractId[]) => {
    clearTrickTimer();
    setIsResolvingTrick(false);
    const deck = makeDeck52();
    const dealt: Record<Seat, CardData[]> = {
      0: sortHand(deck.slice(0, 13)),
      1: sortHand(deck.slice(13, 26)),
      2: sortHand(deck.slice(26, 39)),
      3: sortHand(deck.slice(39, 52)),
    };
    const holderOf7H = ([0, 1, 2, 3] as Seat[]).find((s) =>
      dealt[s].some((c) => c.suit === 'hearts' && c.rank === '7')
    ) ?? owner;

    setHands(dealt);
    setKingdomOwner(owner);
    setUsedContracts(alreadyUsed);
    setContract(null);
    setTrick([]);
    setTricksCount(0);
    setRoundDeltas([0, 0, 0, 0]);
    setTrixLanes({ spades: null, hearts: null, clubs: null, diamonds: null });
    setLastPlacedTrixId(null);
    setTrixFinishOrder([]);
    setIsDoublingPhase(false);
    setDoubledCards({});
    setHumanDoubleSelections([]);
    setTurn(holderOf7H);
    setStatus(
      owner === 0
        ? 'مملكتك! اختر العقد الذي تريده'
        : `مملكة ${seatNames[owner]} — جاري اختيار العقد...`
    );
    sound.cardFlip();
  }, [clearTrickTimer, seatNames]);

  const startMatch = useCallback(() => {
    setScores([0, 0, 0, 0]);
    setGameState('PLAYING');
    dealForKingdom(0, []);
  }, [dealForKingdom]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const chooseContract = useCallback(
    (c: ContractId) => {
      sound.success();
      setContract(c);
      setUsedContracts((prev) => [...prev, c]);
      setTurn(kingdomOwner);
      setDoubledCards({});
      setHumanDoubleSelections([]);
      if (c === 'complex') {
        setIsDoublingPhase(true);
        setStatus('مرحلة التدبيل (اختياري) — حدد البنات أو شيخ الكبة قبل بدء اللعب');
      } else {
        setIsDoublingPhase(false);
        setStatus(
          `العقد: ${CONTRACT_INFO[c].label} · ${
            kingdomOwner === 0 ? 'دورك للبدء' : `يبدأ ${seatNames[kingdomOwner]}`
          }`
        );
      }
    },
    [kingdomOwner, seatNames]
  );

  const confirmComplexDoubling = useCallback(
    (selectedIds: string[]) => {
      const nextDoubles: Record<string, Seat> = {};
      selectedIds.forEach((cid) => {
        if (hands[0].some((c) => c.id === cid)) {
          nextDoubles[cid] = 0;
        }
      });

      // Bots decide whether to double K♥ or Queens they hold
      ([1, 2, 3] as Seat[]).forEach((botSeat) => {
        const botHand = hands[botSeat];
        for (const c of botHand) {
          const isKH = c.suit === 'hearts' && c.rank === 'K';
          const isQ = c.rank === 'Q';
          if (!isKH && !isQ) continue;
          const sameSuitCount = botHand.filter((x) => x.suit === c.suit).length;
          if (isKH && ((sameSuitCount <= 4 && Math.random() < 0.55) || Math.random() < 0.25)) {
            nextDoubles[c.id] = botSeat;
          } else if (isQ && sameSuitCount <= 4 && Math.random() < 0.32) {
            nextDoubles[c.id] = botSeat;
          }
        }
      });

      sound.success();
      setDoubledCards(nextDoubles);
      setIsDoublingPhase(false);
      setTurn(kingdomOwner);
      const count = Object.keys(nextDoubles).length;
      setStatus(
        count > 0
          ? `تم تثبيت ${toArabicDigits(count)} تدبيل · ${
              kingdomOwner === 0 ? 'دورك للبدء' : `يبدأ ${seatNames[kingdomOwner]}`
            }`
          : `بدأت جولة الكمبلكس · ${
              kingdomOwner === 0 ? 'دورك للبدء' : `يبدأ ${seatNames[kingdomOwner]}`
            }`
      );
    },
    [hands, kingdomOwner, seatNames]
  );

  const finishContract = useCallback(
    (deltas: [number, number, number, number]) => {
      const nextScores: [number, number, number, number] = [
        scores[0] + deltas[0],
        scores[1] + deltas[1],
        scores[2] + deltas[2],
        scores[3] + deltas[3],
      ];
      setScores(nextScores);
      setRoundDeltas(deltas);

      const usedNow = usedContracts;
      if (usedNow.length >= availableContracts.length && kingdomOwner === 3) {
        if (isPartnership) {
          const usTotal = nextScores[0] + nextScores[2];
          const themTotal = nextScores[1] + nextScores[3];
          const won = usTotal >= themTotal;
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(Math.max(0, usTotal), won);
        } else {
          const maxScore = Math.max(...nextScores);
          const won = nextScores[0] >= maxScore;
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(Math.max(0, nextScores[0]), won);
        }
      } else {
        setGameState('ROUND_SUMMARY');
      }
    },
    [availableContracts.length, isPartnership, kingdomOwner, onGameComplete, scores, usedContracts]
  );

  const canPlayTrixCard = useCallback(
    (card: CardData): boolean => {
      const lane = trixLanes[card.suit];
      const idx = RANK_VAL[card.rank];
      if (!lane) return card.rank === 'J';
      return idx === lane.low - 1 || idx === lane.high + 1;
    },
    [trixLanes]
  );

  const playTrixCard = useCallback(
    (seat: Seat, card: CardData | 'pass') => {
      if (card === 'pass') {
        sound.click();
        let next = ((seat + 1) % 4) as Seat;
        while (hands[next].length === 0 && next !== seat) {
          next = ((next + 1) % 4) as Seat;
        }
        setTurn(next);
        setStatus(`${seatNames[seat]} مرّر الدور · ${next === 0 ? 'دورك' : `دور ${seatNames[next]}`}`);
        return;
      }

      sound.cardPlay();
      const idx = RANK_VAL[card.rank];
      const nextLanes = { ...trixLanes };
      const curLane = nextLanes[card.suit];
      nextLanes[card.suit] = curLane
        ? { low: Math.min(curLane.low, idx), high: Math.max(curLane.high, idx) }
        : { low: idx, high: idx };

      const newHand = hands[seat].filter((c) => c.id !== card.id);
      const nextHands = { ...hands, [seat]: newHand };
      setTrixLanes(nextLanes);
      setLastPlacedTrixId(card.id);
      setHands(nextHands);

      let nextOrder = [...trixFinishOrder];
      if (newHand.length === 0 && !nextOrder.includes(seat)) {
        nextOrder.push(seat);
        setTrixFinishOrder(nextOrder);
        if (seat === 0) {
          sound.trickWin();
          triggerMajorMoveFx({
            kind: 'power_move',
            title: 'أنهيت التريكس أولاً!',
            subtitle: 'إفراغ كامل للأوراق',
            color: '#FDE047',
            accentColor: '#34D399',
          });
        }
      }

      const remainingPlayers = ([0, 1, 2, 3] as Seat[]).filter((s) => nextHands[s].length > 0);
      if (remainingPlayers.length <= 1) {
        if (remainingPlayers.length === 1 && !nextOrder.includes(remainingPlayers[0])) {
          nextOrder.push(remainingPlayers[0]);
        }
        const ptsByPlace = [200, 150, 100, 50];
        const deltas: [number, number, number, number] = [0, 0, 0, 0];
        nextOrder.forEach((s, place) => {
          deltas[s] = ptsByPlace[place] ?? 50;
        });
        finishContract(deltas);
        return;
      }

      let next = ((seat + 1) % 4) as Seat;
      while (nextHands[next].length === 0) {
        next = ((next + 1) % 4) as Seat;
      }
      setTurn(next);
      setStatus(next === 0 ? 'دورك في التركس' : `دور ${seatNames[next]}...`);
    },
    [finishContract, hands, seatNames, trixFinishOrder, trixLanes]
  );

  const playTrickCard = useCallback(
    (seat: Seat, card: CardData) => {
      if (
        gameState !== 'PLAYING' ||
        isDoublingPhase ||
        !contract ||
        contract === 'trix' ||
        isResolvingTrick ||
        turn !== seat ||
        trick.length >= 4
      ) {
        return;
      }
      sound.cardPlay();
      const newHand = hands[seat].filter((c) => c.id !== card.id);
      const nextTrick = [...trick, { seat, card }];
      setHands((prev) => ({ ...prev, [seat]: newHand }));
      setTrick(nextTrick);

      if (nextTrick.length < 4) {
        const nextSeat = ((seat + 1) % 4) as Seat;
        setTurn(nextSeat);
        setStatus(nextSeat === 0 ? 'دورك للعب ورقة' : `دور ${seatNames[nextSeat]}...`);
        return;
      }

      const lead = nextTrick[0].card.suit;
      const leaderSeat = nextTrick[0].seat;
      let win = nextTrick[0];
      for (const t of nextTrick) {
        if (t.card.suit === lead && RANK_VAL[t.card.rank] > RANK_VAL[win.card.rank]) {
          win = t;
        }
      }

      const trickDeltas: [number, number, number, number] = [0, 0, 0, 0];
      const doubleNotes: string[] = [];

      const pickDoubledForcer = (doubler: Seat): Seat => {
        if (isPartnership) {
          if (leaderSeat % 2 !== doubler % 2) return leaderSeat;
          const opp = nextTrick.find((t) => t.seat % 2 !== doubler % 2);
          return opp ? opp.seat : (((doubler + 1) % 4) as Seat);
        }
        return leaderSeat !== doubler ? leaderSeat : nextTrick[3].seat;
      };

      if (contract === 'king_hearts' || contract === 'complex') {
        const kh = nextTrick.find((t) => t.card.suit === 'hearts' && t.card.rank === 'K');
        if (kh) {
          const doubler = doubledCards[kh.card.id];
          if (contract === 'complex' && doubler !== undefined) {
            // Two-way 150 points for doubled King of Hearts
            const val = 150;
            if (win.seat !== doubler) {
              trickDeltas[doubler] += val;
              trickDeltas[win.seat] -= val;
              doubleNotes.push(`تدبيل K♥: +١٥٠ لـ ${seatNames[doubler]} / -١٥٠ على ${seatNames[win.seat]}`);
            } else {
              const forcer = pickDoubledForcer(doubler);
              trickDeltas[forcer] += val;
              trickDeltas[doubler] -= val;
              doubleNotes.push(`تدبيل K♥: +١٥٠ لـ ${seatNames[forcer]} / -١٥٠ على ${seatNames[doubler]}`);
            }
          } else {
            trickDeltas[win.seat] -= 75;
          }
        }
      }

      if (contract === 'queens' || contract === 'complex') {
        const queensInTrick = nextTrick.filter((t) => t.card.rank === 'Q');
        for (const qItem of queensInTrick) {
          const doubler = doubledCards[qItem.card.id];
          if (contract === 'complex' && doubler !== undefined) {
            // Two-way 50 points per doubled Queen
            const val = 50;
            if (win.seat !== doubler) {
              trickDeltas[doubler] += val;
              trickDeltas[win.seat] -= val;
              doubleNotes.push(
                `تدبيل ${qItem.card.rank}${SUIT_SYMBOLS[qItem.card.suit]}: +٥٠ لـ ${seatNames[doubler]} / -٥٠ على ${seatNames[win.seat]}`
              );
            } else {
              const forcer = pickDoubledForcer(doubler);
              trickDeltas[forcer] += val;
              trickDeltas[doubler] -= val;
              doubleNotes.push(
                `تدبيل ${qItem.card.rank}${SUIT_SYMBOLS[qItem.card.suit]}: +٥٠ لـ ${seatNames[forcer]} / -٥٠ على ${seatNames[doubler]}`
              );
            }
          } else {
            trickDeltas[win.seat] -= 25;
          }
        }
      }

      if (contract === 'diamonds' || contract === 'complex') {
        trickDeltas[win.seat] -= nextTrick.filter((t) => t.card.suit === 'diamonds').length * 10;
      }
      if (contract === 'latouch' || contract === 'complex') {
        trickDeltas[win.seat] -= 15;
      }

      const nextDeltas: [number, number, number, number] = [
        roundDeltas[0] + trickDeltas[0],
        roundDeltas[1] + trickDeltas[1],
        roundDeltas[2] + trickDeltas[2],
        roundDeltas[3] + trickDeltas[3],
      ];
      setRoundDeltas(nextDeltas);
      const winnerDelta = trickDeltas[win.seat];
      setStatus(
        doubleNotes.length > 0
          ? `${seatNames[win.seat]} أكل اللمة · ${doubleNotes.join(' · ')}`
          : `${seatNames[win.seat]} أكل اللمة${
              winnerDelta < 0 ? ` (${toArabicDigits(winnerDelta)} نقطة)` : ''
            }`
      );
      const humanTeamDelta = isPartnership ? trickDeltas[0] + trickDeltas[2] : trickDeltas[0];
      if (humanTeamDelta > 0) {
        sound.trickWin();
        triggerMajorMoveFx({
          kind: 'trick_win',
          title: 'مكسب تكتيكي!',
          subtitle: `+${toArabicDigits(humanTeamDelta)} نقطة`,
          color: '#34D399',
          accentColor: '#FDE68A',
        });
      } else if (humanTeamDelta < 0) sound.error();

      setIsResolvingTrick(true);
      clearTrickTimer();
      trickTimerRef.current = window.setTimeout(() => {
        trickTimerRef.current = null;
        setTrick([]);
        setIsResolvingTrick(false);
        const nextCount = tricksCount + 1;
        setTricksCount(nextCount);
        if (nextCount >= 13) {
          finishContract(nextDeltas);
        } else {
          setTurn(win.seat);
          setStatus(win.seat === 0 ? 'ابدأ اللمة الجديدة' : `يبدأ ${seatNames[win.seat]}...`);
        }
      }, 850);
    },
    [clearTrickTimer, contract, doubledCards, finishContract, gameState, hands, isDoublingPhase, isPartnership, isResolvingTrick, roundDeltas, seatNames, trick, tricksCount, turn]
  );

  // Bot automation
  useEffect(() => {
    if (gameState !== 'PLAYING' || isResolvingTrick || isDoublingPhase) return;

    if (!contract && kingdomOwner !== 0) {
      const t = window.setTimeout(() => {
        const remaining = availableContracts.filter((c) => !usedContracts.includes(c));
        const pick = remaining[Math.floor(Math.random() * remaining.length)] || 'trix';
        chooseContract(pick);
      }, 650);
      return () => window.clearTimeout(t);
    }

    if (!contract || turn === 0) return;

    if (contract === 'trix') {
      const t = window.setTimeout(() => {
        const playable = hands[turn].filter(canPlayTrixCard);
        if (playable.length === 0) {
          playTrixCard(turn, 'pass');
        } else {
          playTrixCard(turn, playable[0]);
        }
      }, 450);
      return () => window.clearTimeout(t);
    }

    if (hands[turn].length > 0) {
      const t = window.setTimeout(() => {
        const hand = hands[turn];
        const lead = trick.length > 0 ? trick[0].card.suit : null;
        const follow = lead ? hand.filter((c) => c.suit === lead) : hand;
        const legal = follow.length > 0 ? follow : hand;

        // Determine current trick winner if following
        let partnerWinning = false;
        if (isPartnership && lead && trick.length > 0) {
          let curWin = trick[0];
          for (const entry of trick) {
            if (entry.card.suit === lead && RANK_VAL[entry.card.rank] > RANK_VAL[curWin.card.rank]) {
              curWin = entry;
            }
          }
          partnerWinning = curWin.seat % 2 === turn % 2;
        }

        const isPenaltyCard = (c: CardData) => {
          if (contract === 'king_hearts' || contract === 'complex') {
            if (c.suit === 'hearts' && c.rank === 'K') return true;
          }
          if (contract === 'queens' || contract === 'complex') {
            if (c.rank === 'Q') return true;
          }
          if (contract === 'diamonds' || contract === 'complex') {
            if (c.suit === 'diamonds') return true;
          }
          return false;
        };

        // In partnership, avoid dumping penalty cards onto a winning partner; in solo, dump penalty cards on rivals
        const pool =
          isPartnership && partnerWinning
            ? legal.filter((c) => !isPenaltyCard(c))
            : !partnerWinning && follow.length === 0
              ? legal.filter(isPenaltyCard)
              : [];
        const candidates = pool.length > 0 ? pool : legal;
        const sorted = [...candidates].sort((a, b) => RANK_VAL[a.rank] - RANK_VAL[b.rank]);
        playTrickCard(turn, sorted[0]);
      }, 450);
      return () => window.clearTimeout(t);
    }
  }, [availableContracts, canPlayTrixCard, chooseContract, contract, gameState, hands, isDoublingPhase, isPartnership, isResolvingTrick, kingdomOwner, playTrickCard, playTrixCard, trick, turn, usedContracts]);

  const leadSuit = trick.length > 0 ? trick[0].card.suit : null;
  const hasLead = leadSuit ? hands[0].some((c) => c.suit === leadSuit) : false;
  const trixPlayableCount = contract === 'trix' ? hands[0].filter(canPlayTrixCard).length : 0;

  // Automatic Pass in Trix when human has no legal card to place
  useEffect(() => {
    if (
      gameState !== 'PLAYING' ||
      contract !== 'trix' ||
      turn !== 0 ||
      isResolvingTrick ||
      hands[0].length === 0 ||
      trixPlayableCount > 0
    ) {
      return;
    }
    setStatus('لا توجد ورقة متاحة — يتم التمرير آلياً...');
    const t = window.setTimeout(() => {
      playTrixCard(0, 'pass');
    }, 620);
    return () => window.clearTimeout(t);
  }, [contract, gameState, hands, isResolvingTrick, playTrixCard, trixPlayableCount, turn]);

  const isHumanChoosingContract = gameState === 'PLAYING' && !contract && kingdomOwner === 0;
  const isHumanPlayingTurn =
    gameState === 'PLAYING' &&
    Boolean(contract) &&
    !isDoublingPhase &&
    turn === 0 &&
    !isResolvingTrick;
  const isHumanTurnActive = isHumanChoosingContract || isDoublingPhase || isHumanPlayingTurn;

  const handleTurnTimeout = useCallback(() => {
    if (gameState !== 'PLAYING' || isResolvingTrick) return;
    if (!contract && kingdomOwner === 0) {
      const nextC = availableContracts.find((cid) => !usedContracts.includes(cid)) ?? 'trix';
      chooseContract(nextC);
      return;
    }
    if (isDoublingPhase) {
      confirmComplexDoubling(humanDoubleSelections);
      return;
    }
    if (!contract || turn !== 0) return;
    if (contract === 'trix') {
      const playable = hands[0].filter(canPlayTrixCard);
      if (playable.length > 0) playTrixCard(0, playable[0]);
      else playTrixCard(0, 'pass');
      return;
    }
    const legal = hasLead && leadSuit ? hands[0].filter((c) => c.suit === leadSuit) : hands[0];
    if (legal.length > 0) playTrickCard(0, legal[0]);
  }, [availableContracts, canPlayTrixCard, chooseContract, confirmComplexDoubling, contract, gameState, hands, hasLead, humanDoubleSelections, isDoublingPhase, isResolvingTrick, kingdomOwner, leadSuit, playTrickCard, playTrixCard, turn, usedContracts]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${kingdomOwner}-${usedContracts.length}-${contract ?? 'choose'}-${isDoublingPhase ? 'dbl' : 'play'}-${turn}-${hands[0].length}-${trick.length}`,
    onTimeout: handleTurnTimeout,
  });

  const usTeamScore = scores[0] + scores[2];
  const themTeamScore = scores[1] + scores[3];
  const usTeamDelta = roundDeltas[0] + roundDeltas[2];
  const themTeamDelta = roundDeltas[1] + roundDeltas[3];

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              {complexMode ? 'تركس كمبلكس' : 'تركس الكلاسيكية'}
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
              {complexMode
                ? 'النسخة السريعة والحماسية من التركس: اجمع جميع العقود السلبية في عقد الكمبلكس وتنافس في عقد التركس لبناء أعلى رصيد.'
                : 'لعبة الممالك الخمس الشهيرة: شيخ الكبة، البنات، الديناري، اللطوش، وعقد التركس المتسلسل.'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1 p-1 bg-[#082B1B]/80 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setPlayMode('solo');
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playMode === 'solo' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                فردي (٤ لاعبين)
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setPlayMode('partnership');
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playMode === 'partnership' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                شراكة (فريقان)
              </button>
            </div>
            <p className="text-xs text-emerald-200/80">
              {isPartnership
                ? 'النتيجة مشتركة لكل فريق: أنت وشريكك في المقابل ضد رامي وعمر.'
                : 'كل لاعب مستقل بنتيجته الخاصة دون ارتباط باللاعب المقابل.'}
            </p>
          </div>

          <button
            type="button"
            onClick={startMatch}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-base rounded-lg shadow-lg whitespace-nowrap shrink-0"
          >
            ابدأ المملكة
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

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[580px] flex flex-col justify-between relative overflow-hidden">
      {/* Scores strip */}
      {isPartnership ? (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm tabular-nums">
          <div className={`flex items-center gap-2 rounded-md px-2 py-0.5 ${turn % 2 === 0 ? 'bg-[#D99B26]/15 border border-[#E9AE3B]/50' : ''}`}>
            <span className="font-bold text-[#E9AE3B]">فريقنا (أنت وشريكك):</span>
            <strong className="font-mono text-white text-sm sm:text-base">{toArabicDigits(usTeamScore)}</strong>
          </div>
          <span className="text-[11px] font-semibold text-emerald-200/80">شراكة · فريقان</span>
          <div className={`flex items-center gap-2 rounded-md px-2 py-0.5 ${turn % 2 === 1 ? 'bg-white/10 border border-white/25' : ''}`}>
            <span className="text-emerald-100">الخصم ({seatNames[1]} و{seatNames[3]}):</span>
            <strong className="font-mono text-white text-sm sm:text-base">{toArabicDigits(themTeamScore)}</strong>
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 bg-[#072919]/80 border border-white/10 rounded-lg p-2 sm:p-2.5 text-center text-xs tabular-nums">
            {([0, 1, 2, 3] as Seat[]).map((s) => (
              <div key={s} className={`rounded-md py-1 px-1.5 sm:px-2 ${turn === s ? 'bg-[#D99B26]/20 border border-[#E9AE3B]' : ''}`}>
                <p className={s === 0 ? 'font-bold text-[#E9AE3B]' : 'text-emerald-100'}>{seatNames[s]}</p>
                <p className="font-mono font-bold text-white text-sm">{toArabicDigits(scores[s])}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-center text-emerald-200/70">فردي · كل لاعب لحاله</p>
        </div>
      )}

      {/* Center Arena with Top, Right, Left Chairs */}
      <div className="flex-1 flex flex-col justify-between py-1.5 sm:py-3 gap-2">
        <div className="flex justify-center">
          <PlayerSeatFrame
            name={seatNames[2]}
            isTurn={Boolean(contract ? turn === 2 && !isResolvingTrick : kingdomOwner === 2)}
            timerProgress={0.78}
            avatar={isPartnership ? 'partner' : 'girl'}
            subText={`${toArabicDigits(hands[2].length)} ورق`}
            badgeText={isPartnership ? `فريقنا: ${toArabicDigits(usTeamScore)}` : toArabicDigits(scores[2])}
            compact
          />
        </div>

        <div className="grid grid-cols-[62px_1fr_62px] sm:grid-cols-[106px_1fr_106px] items-center gap-1.5 sm:gap-2">
          <div className="flex justify-center">
            <PlayerSeatFrame
              name={seatNames[1]}
              isTurn={Boolean(contract ? turn === 1 && !isResolvingTrick : kingdomOwner === 1)}
              timerProgress={0.78}
              avatar="boy"
              subText={`${toArabicDigits(hands[1].length)} ورق`}
              badgeText={isPartnership ? `فريقهم: ${toArabicDigits(themTeamScore)}` : toArabicDigits(scores[1])}
              compact
            />
          </div>

          <div className="flex flex-col items-center justify-center gap-2.5">
            {!contract && kingdomOwner === 0 && (
              <div className="bg-[#082B1B]/90 border border-[#D99B26]/35 rounded-xl p-3 sm:p-5 max-w-lg w-full text-center space-y-2.5">
                <h3 className="text-sm sm:text-lg font-extrabold text-[#E9AE3B]">مملكتك — اختر العقد</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableContracts.map((cid) => {
                    const used = usedContracts.includes(cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        disabled={used}
                        onClick={() => chooseContract(cid)}
                        className={`p-2 sm:p-3 rounded-lg border text-right transition-colors ${
                          used
                            ? 'bg-white/5 border-white/5 opacity-35 cursor-not-allowed'
                            : 'bg-[#131B24] hover:bg-[#1C2836] border-[#D99B26]/40 text-white'
                        }`}
                      >
                        <p className="font-bold text-xs sm:text-sm text-[#E9AE3B]">{CONTRACT_INFO[cid].label}</p>
                        <p className="text-[10px] sm:text-[11px] text-slate-300 mt-0.5 line-clamp-2">{CONTRACT_INFO[cid].desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {contract === 'complex' && isDoublingPhase && (
              <div className="bg-[#082B1B]/95 border border-[#D99B26]/50 rounded-xl p-3 sm:p-5 max-w-lg w-full text-center space-y-3 shadow-2xl">
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#E9AE3B]">
                    تدبيل الكمبلكس (اختياري)
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-relaxed">
                    دبّل البنات (٥٠ نقطة) أو شيخ الكبة (١٥٠ نقطة) لتسجيلها على اتجاهين بينك وبين من يأكلها أو يفرضها.
                  </p>
                </div>

                {(() => {
                  const doubleable = hands[0].filter(
                    (c) => c.rank === 'Q' || (c.suit === 'hearts' && c.rank === 'K')
                  );
                  if (doubleable.length === 0) {
                    return (
                      <p className="text-xs text-emerald-200/80 py-1">
                        لا توجد بنات أو شيخ كبة في يدك حالياً للتدبيل.
                      </p>
                    );
                  }
                  return (
                    <div className="flex flex-wrap items-center justify-center gap-3 py-1">
                      {doubleable.map((c) => {
                        const picked = humanDoubleSelections.includes(c.id);
                        return (
                          <div key={c.id} className="flex flex-col items-center gap-1">
                            <PlayingCard
                              card={c}
                              size="md"
                              selected={picked}
                              playable
                              badge={picked ? 'مدبّل' : undefined}
                              onClick={() => {
                                sound.click();
                                setHumanDoubleSelections((prev) =>
                                  prev.includes(c.id)
                                    ? prev.filter((id) => id !== c.id)
                                    : [...prev, c.id]
                                );
                              }}
                            />
                            <span className="text-[10px] font-bold text-[#FDE68A] tabular-nums">
                              {c.rank === 'K' ? '±١٥٠' : '±٥٠'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => confirmComplexDoubling(humanDoubleSelections)}
                    className="px-5 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
                  >
                    {humanDoubleSelections.length > 0
                      ? `تأكيد التدبيل (${toArabicDigits(humanDoubleSelections.length)}) والبدء`
                      : 'بدء اللعب'}
                  </button>
                </div>
              </div>
            )}

            {contract === 'complex' && !isDoublingPhase && Object.keys(doubledCards).length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[#FDE68A] bg-[#072014]/80 border border-rose-500/35 rounded-lg px-2.5 py-1">
                <span>تدبيل فعّال:</span>
                {Object.entries(doubledCards).map(([cid, ownerSeat]) => {
                  const [s, r] = cid.split('-') as [Suit, string];
                  return (
                    <span key={cid} className="text-rose-200 tabular-nums">
                      <span dir="ltr" className="inline-block font-mono">
                        {r}{SUIT_SYMBOLS[s]}
                      </span>{' '}
                      ({seatNames[ownerSeat]} · {r === 'K' ? '±١٥٠' : '±٥٠'})
                    </span>
                  );
                })}
              </div>
            )}

            {contract === 'trix' && (
              <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_SUITS.map((suit) => {
                  const lane = trixLanes[suit];
                  const placedCards: CardData[] = lane
                    ? RANKS.slice(lane.low, lane.high + 1).map((rank) => ({
                        id: `${suit}-${rank}`,
                        suit,
                        rank,
                      }))
                    : [];
                  return (
                    <div
                      key={suit}
                      className="bg-[#082B1B]/80 border border-white/10 rounded-xl p-2 sm:p-2.5 flex items-center justify-between gap-2 min-h-[64px]"
                    >
                      <div className="flex flex-col items-center justify-center min-w-[34px] shrink-0">
                        <span className={`text-lg leading-none ${SUIT_IS_RED[suit] ? 'text-rose-400' : 'text-slate-100'}`}>
                          {SUIT_SYMBOLS[suit]}
                        </span>
                        {lane ? (
                          <span className="text-[10px] font-mono text-[#E9AE3B] mt-0.5 tabular-nums" dir="ltr">
                            {RANKS[lane.low]}–{RANKS[lane.high]}
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-200/60 mt-0.5">J</span>
                        )}
                      </div>

                      {lane ? (
                        <div
                          dir="ltr"
                          className="flex-1 flex items-center justify-start -space-x-4 sm:-space-x-3.5 overflow-x-auto no-scrollbar py-0.5 px-1"
                        >
                          {placedCards.map((c) => (
                            <PlayingCard
                              key={c.id}
                              card={c}
                              size="sm"
                              highlight={lastPlacedTrixId === c.id}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="flex-1 flex items-center justify-center">
                          <div className="w-8 h-12 rounded-md border border-dashed border-emerald-200/30 bg-[#062013]/55 flex flex-col items-center justify-center text-[10px] font-bold text-emerald-200/55">
                            <span>J</span>
                            <span className={SUIT_IS_RED[suit] ? 'text-rose-300/70' : 'text-slate-300/70'}>
                              {SUIT_SYMBOLS[suit]}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {contract && contract !== 'trix' && !isDoublingPhase && (
              <div className="relative w-48 h-36 sm:w-56 sm:h-40 rounded-2xl border border-[#D99B26]/20 bg-[#0A3A23]/55 flex items-center justify-center">
                {trick.map((t) => {
                  const pos = {
                    0: 'bottom-1 left-1/2 -translate-x-1/2',
                    2: 'top-1 left-1/2 -translate-x-1/2',
                    1: 'right-2 top-1/2 -translate-y-1/2',
                    3: 'left-2 top-1/2 -translate-y-1/2',
                  }[t.seat];
                  return (
                    <div key={t.card.id} className={`absolute ${pos} animate-card-pop`}>
                      <PlayingCard
                        card={t.card}
                        size="md"
                        badge={
                          contract === 'complex' && doubledCards[t.card.id] !== undefined
                            ? 'مدبّل'
                            : undefined
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-center">
            <PlayerSeatFrame
              name={seatNames[3]}
              isTurn={Boolean(contract ? turn === 3 && !isResolvingTrick : kingdomOwner === 3)}
              timerProgress={0.78}
              avatar="wise"
              subText={`${toArabicDigits(hands[3].length)} ورق`}
              badgeText={isPartnership ? `فريقهم: ${toArabicDigits(themTeamScore)}` : toArabicDigits(scores[3])}
              compact
            />
          </div>
        </div>
      </div>

      {/* Player Hand ABOVE / IN FRONT OF Player Chair */}
      <div className="flex flex-col items-center gap-1.5 pt-1 border-t border-white/10">
        {contract === 'trix' && turn === 0 && !isResolvingTrick && trixPlayableCount === 0 && (
          <p className="text-xs font-bold text-[#E9AE3B] text-center animate-pulse">
            لا توجد ورقة متاحة — يتم التمرير آلياً...
          </p>
        )}

        <CardHand count={hands[0].length}>
          {hands[0].map((card) => {
            const isTurn = Boolean(contract && !isDoublingPhase && turn === 0 && !isResolvingTrick);
            const isLegal =
              contract === 'trix'
                ? canPlayTrixCard(card)
                : !hasLead || card.suit === leadSuit;
            const isCardDoubled = contract === 'complex' && doubledCards[card.id] !== undefined;
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                playable={isTurn && isLegal}
                disabled={isTurn && !isLegal}
                badge={isCardDoubled ? 'مدبّل' : undefined}
                onClick={
                  isTurn && isLegal
                    ? () => (contract === 'trix' ? playTrixCard(0, card) : playTrickCard(0, card))
                    : undefined
                }
              />
            );
          })}
        </CardHand>

        <PlayerSeatFrame
          name={seatNames[0]}
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={
            isHumanChoosingContract
              ? 'اختر العقد'
              : isDoublingPhase
                ? 'اختر التدبيل'
                : isHumanPlayingTurn
                  ? 'دورك الآن'
                  : `دور ${seatNames[turn]}`
          }
          badgeText={isPartnership ? `فريقنا: ${toArabicDigits(usTeamScore)}` : toArabicDigits(scores[0])}
          compact
        />
      </div>

      {gameState === 'ROUND_SUMMARY' && (
        <div className="absolute inset-0 bg-[#071C12]/88 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-4">
            <h3 className="text-xl font-extrabold text-white">
              انتهى عقد {contract ? CONTRACT_INFO[contract].label : ''}
            </h3>
            {isPartnership ? (
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="bg-[#0B1117] p-3.5 rounded-lg border border-[#E9AE3B]/30">
                  <p className="text-[#E9AE3B] font-bold">فريقنا (أنت وشريكك)</p>
                  <p className={`text-xl font-mono font-bold mt-1 ${usTeamDelta >= 0 ? 'text-[#E9AE3B]' : 'text-rose-400'}`}>
                    {usTeamDelta >= 0 ? `+${toArabicDigits(usTeamDelta)}` : toArabicDigits(usTeamDelta)}
                  </p>
                  <p className="text-slate-400 mt-1">الإجمالي: {toArabicDigits(usTeamScore)}</p>
                </div>
                <div className="bg-[#0B1117] p-3.5 rounded-lg border border-white/8">
                  <p className="text-slate-300 font-bold">الخصم ({seatNames[1]} و{seatNames[3]})</p>
                  <p className={`text-xl font-mono font-bold mt-1 ${themTeamDelta >= 0 ? 'text-white' : 'text-rose-400'}`}>
                    {themTeamDelta >= 0 ? `+${toArabicDigits(themTeamDelta)}` : toArabicDigits(themTeamDelta)}
                  </p>
                  <p className="text-slate-400 mt-1">الإجمالي: {toArabicDigits(themTeamScore)}</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                {([0, 1, 2, 3] as Seat[]).map((s) => (
                  <div key={s} className="bg-[#0B1117] p-3 rounded-lg border border-white/8">
                    <p className="text-slate-400">{seatNames[s]}</p>
                    <p className={`text-lg font-mono font-bold ${roundDeltas[s] >= 0 ? 'text-[#E9AE3B]' : 'text-rose-400'}`}>
                      {roundDeltas[s] >= 0 ? `+${toArabicDigits(roundDeltas[s])}` : toArabicDigits(roundDeltas[s])}
                    </p>
                    <p className="text-slate-400">الإجمالي: {toArabicDigits(scores[s])}</p>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setGameState('PLAYING');
                if (usedContracts.length >= availableContracts.length) {
                  dealForKingdom(((kingdomOwner + 1) % 4) as Seat, []);
                } else {
                  dealForKingdom(kingdomOwner, usedContracts);
                }
              }}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العقد التالي
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-4">
            {isPartnership ? (
              <>
                <h3 className="text-2xl font-extrabold text-white">
                  {usTeamScore >= themTeamScore ? 'مبروك! فاز فريقنا بالتركس' : 'فاز الفريق المنافس بالتركس'}
                </h3>
                <div className="flex items-center justify-center gap-8 tabular-nums">
                  <div>
                    <p className="text-xs text-slate-400">فريقنا</p>
                    <p className="text-3xl font-mono font-bold text-[#E9AE3B]">{toArabicDigits(usTeamScore)}</p>
                  </div>
                  <span className="text-slate-600 text-2xl">—</span>
                  <div>
                    <p className="text-xs text-slate-400">الخصم</p>
                    <p className="text-3xl font-mono font-bold text-white">{toArabicDigits(themTeamScore)}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-2xl font-extrabold text-white">انتهت لعبة التركس!</h3>
                <p className="text-3xl font-mono font-bold text-[#E9AE3B] tabular-nums">
                  رصيدك: {toArabicDigits(scores[0])}
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  {([0, 1, 2, 3] as Seat[]).map((s) => (
                    <div key={s} className="bg-[#0B1117] px-3 py-2 rounded-lg border border-white/8 flex items-center justify-between">
                      <span className={s === 0 ? 'text-[#E9AE3B] font-bold' : 'text-slate-300'}>{seatNames[s]}</span>
                      <span className="font-mono font-bold text-white">{toArabicDigits(scores[s])}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            <button
              type="button"
              onClick={startMatch}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              مباراة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

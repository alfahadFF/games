import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

type Seat = 0 | 1 | 2 | 3;
type Phase = 'BIDDING' | 'CHOOSE_TRUMP' | 'PLAYING' | 'TRICK_END';
export type TarneebVariant = 'classic' | 'syrian41' | 'arbaameya';
type PlayMode400 = 'partnership' | 'solo';

interface TarneebProps extends GameComponentProps {
  variant?: TarneebVariant;
}

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS.map((r, i) => [r, i]));

const PARTNER_SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'اليمين',
  2: 'شريكك',
  3: 'اليسار',
};

const SOLO_SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'اليمين',
  2: 'المقابل',
  3: 'اليسار',
};

function createDeck52(): CardData[] {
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

function sortHand(hand: CardData[], trump: Suit | null): CardData[] {
  return [...hand].sort((a, b) => {
    const so = (s: Suit) => (s === trump ? -1 : ALL_SUITS.indexOf(s));
    const d = so(a.suit) - so(b.suit);
    if (d !== 0) return d;
    return RANK_VAL[b.rank] - RANK_VAL[a.rank];
  });
}

function strength(card: CardData, lead: Suit, trump: Suit | null): number {
  if (trump && card.suit === trump) return 100 + RANK_VAL[card.rank];
  if (card.suit === lead) return 20 + RANK_VAL[card.rank];
  return 0;
}

function trickWinnerSeat(trick: { seat: Seat; card: CardData }[], trump: Suit | null): Seat {
  const lead = trick[0].card.suit;
  let win = trick[0];
  let best = strength(win.card, lead, trump);
  for (let i = 1; i < trick.length; i++) {
    const s = strength(trick[i].card, lead, trump);
    if (s > best) {
      best = s;
      win = trick[i];
    }
  }
  return win.seat;
}

function estimateBotBid(hand: CardData[]): { maxBid: number; bestSuit: Suit; indivBid: number } {
  let bestSuit: Suit = 'spades';
  let bestScore = -1;

  for (const suit of ALL_SUITS) {
    const inSuit = hand.filter((c) => c.suit === suit);
    const highOther = hand.filter((c) => c.suit !== suit && (c.rank === 'A' || c.rank === 'K')).length;
    const score =
      inSuit.length * 1.1 +
      (inSuit.some((c) => c.rank === 'A') ? 1.15 : 0) +
      (inSuit.some((c) => c.rank === 'K') ? 0.8 : 0) +
      highOther * 0.7;
    if (score > bestScore) {
      bestScore = score;
      bestSuit = suit;
    }
  }

  const maxBid = Math.min(11, Math.floor(bestScore + 1.8));
  const indivBid = Math.max(2, Math.min(7, Math.round(bestScore * 0.7)));
  return { maxBid, bestSuit, indivBid };
}

function pickBotCard(
  hand: CardData[],
  trick: { seat: Seat; card: CardData }[],
  trump: Suit,
  seat: Seat,
  isPartnership: boolean
): CardData {
  if (trick.length === 0) {
    const aces = hand.filter((c) => c.rank === 'A' && c.suit !== trump);
    if (aces.length > 0) return aces[0];
    const nonTrump = hand.filter((c) => c.suit !== trump);
    if (nonTrump.length > 0) {
      return [...nonTrump].sort((a, b) => RANK_VAL[b.rank] - RANK_VAL[a.rank])[0];
    }
    return [...hand].sort((a, b) => RANK_VAL[a.rank] - RANK_VAL[b.rank])[0];
  }

  const lead = trick[0].card.suit;
  const follow = hand.filter((c) => c.suit === lead);
  const legal = follow.length > 0 ? follow : hand;
  if (legal.length === 1) return legal[0];

  const curWinner = trickWinnerSeat(trick, trump);
  const partnerWins = isPartnership && curWinner % 2 === seat % 2;
  const maxStr = Math.max(...trick.map((t) => strength(t.card, lead, trump)));

  if (partnerWins) {
    return [...legal].sort((a, b) => RANK_VAL[a.rank] - RANK_VAL[b.rank])[0];
  }

  const winners = legal.filter((c) => strength(c, lead, trump) > maxStr);
  if (winners.length > 0) {
    return [...winners].sort((a, b) => strength(a, lead, trump) - strength(b, lead, trump))[0];
  }

  const lowNonTrump = legal.filter((c) => c.suit !== trump);
  const pool = lowNonTrump.length > 0 ? lowNonTrump : legal;
  return [...pool].sort((a, b) => RANK_VAL[a.rank] - RANK_VAL[b.rank])[0];
}

export const TarneebGame: React.FC<TarneebProps> = ({
  variant = 'classic',
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const isSyrian41 = variant === 'syrian41';
  const is400 = variant === 'arbaameya';
  const defaultTarget = isSyrian41 || is400 ? 41 : 31;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playMode400, setPlayMode400] = useState<PlayMode400>('partnership');
  const [targetScore, setTargetScore] = useState<number>(defaultTarget);

  const isPartnership = !is400 || playMode400 === 'partnership';
  const seatNames = isPartnership ? PARTNER_SEAT_NAMES : SOLO_SEAT_NAMES;

  const [usScore, setUsScore] = useState(0);
  const [themScore, setThemScore] = useState(0);
  const [indivScores, setIndivScores] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [dealer, setDealer] = useState<Seat>(3);
  const [roundNum, setRoundNum] = useState(1);

  const [hands, setHands] = useState<Record<Seat, CardData[]>>({ 0: [], 1: [], 2: [], 3: [] });
  const [phase, setPhase] = useState<Phase>('BIDDING');
  const [turn, setTurn] = useState<Seat>(0);

  const [highestBid, setHighestBid] = useState(6);
  const [bidWinner, setBidWinner] = useState<Seat | null>(null);
  const [passedSeats, setPassedSeats] = useState<Set<Seat>>(new Set());
  const [bidLabels, setBidLabels] = useState<Partial<Record<Seat, string>>>({});
  const [indivBids, setIndivBids] = useState<Partial<Record<Seat, number>>>({});
  const [playerTricks, setPlayerTricks] = useState<Record<Seat, number>>({ 0: 0, 1: 0, 2: 0, 3: 0 });

  const [trump, setTrump] = useState<Suit | null>(null);
  const [trick, setTrick] = useState<{ seat: Seat; card: CardData }[]>([]);
  const [lastWinner, setLastWinner] = useState<Seat | null>(null);
  const [usTricks, setUsTricks] = useState(0);
  const [themTricks, setThemTricks] = useState(0);
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState<{
    title: string;
    subtitle: string;
    usDelta: number;
    themDelta: number;
    seatDeltas?: [number, number, number, number];
  } | null>(null);

  useMatchEvidence(
    {
      variant, gameState, playMode400, targetScore, usScore, themScore, indivScores,
      dealer, roundNum, hands, phase, turn, highestBid, bidWinner, passedSeats,
      bidLabels, indivBids, playerTricks, trump, trick, lastWinner, usTricks,
      themTricks, status, summary,
    },
    'حالة الترنيب'
  );

  const trickTimerRef = useRef<number | null>(null);
  const clearTrickTimer = useCallback(() => {
    if (trickTimerRef.current !== null) {
      window.clearTimeout(trickTimerRef.current);
      trickTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTrickTimer(), [clearTrickTimer]);

  const dealRound = useCallback(
    (nextDealer: Seat, rNum: number, curUs: number, curThem: number) => {
      clearTrickTimer();
      const deck = createDeck52();
      const fixedTrump: Suit | null = is400 ? 'hearts' : null;
      const dealt: Record<Seat, CardData[]> = {
        0: sortHand(deck.slice(0, 13), fixedTrump),
        1: deck.slice(13, 26),
        2: deck.slice(26, 39),
        3: deck.slice(39, 52),
      };
      const first = ((nextDealer + 1) % 4) as Seat;
      const minBid = isSyrian41 && Math.max(curUs, curThem) >= 30 ? 8 : 7;

      setHands(dealt);
      setDealer(nextDealer);
      setRoundNum(rNum);
      setPhase('BIDDING');
      setTurn(first);
      setHighestBid(minBid - 1);
      setBidWinner(null);
      setPassedSeats(new Set());
      setBidLabels({});
      setIndivBids({});
      setPlayerTricks({ 0: 0, 1: 0, 2: 0, 3: 0 });
      setTrump(fixedTrump);
      setTrick([]);
      setLastWinner(null);
      setUsTricks(0);
      setThemTricks(0);
      setSummary(null);
      setStatus(
        is400
          ? first === 0
            ? 'اطلب عدد اللمات المتوقع (٢ إلى ٨) — الطرنيب هاص ♥'
            : `بانتظار طلب ${seatNames[first]}...`
          : first === 0
            ? `دورك للطلب (${toArabicDigits(minBid)} إلى ١٣) أو بس`
            : `بانتظار طلب ${seatNames[first]}...`
      );
      sound.cardFlip();
    },
    [clearTrickTimer, is400, isSyrian41, seatNames]
  );

  const startMatch = useCallback(
    (target: number = targetScore) => {
      setTargetScore(target);
      setUsScore(0);
      setThemScore(0);
      setIndivScores([0, 0, 0, 0]);
      setGameState('PLAYING');
      dealRound(3, 1, 0, 0);
    },
    [dealRound, targetScore]
  );

  useEffect(() => {
    if (restartKey > 0) startMatch(targetScore);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const handle400Bid = useCallback(
    (seat: Seat, amount: number) => {
      sound.success();
      const nextIndiv = { ...indivBids, [seat]: amount };
      setIndivBids(nextIndiv);
      setBidLabels((prev) => ({ ...prev, [seat]: toArabicDigits(amount) }));

      if (Object.keys(nextIndiv).length >= 4) {
        const startSeat = ((dealer + 1) % 4) as Seat;
        setPhase('PLAYING');
        setTurn(startSeat);
        setStatus(`الطرنيب هاص ♥ · يبدأ ${seatNames[startSeat]}`);
        return;
      }

      const next = ((seat + 1) % 4) as Seat;
      setTurn(next);
      setStatus(next === 0 ? 'اطلب عدد اللمات المتوقع (٢ إلى ٨)' : `بانتظار طلب ${seatNames[next]}...`);
    },
    [dealer, indivBids, seatNames]
  );

  const advanceBidding = useCallback(
    (currentSeat: Seat, newPassed: Set<Seat>, curHighest: number, curWinner: Seat | null) => {
      const activeSeats = ([0, 1, 2, 3] as Seat[]).filter((s) => !newPassed.has(s));

      if ((curHighest === 13 || activeSeats.length === 1) && curWinner !== null) {
        setPhase('CHOOSE_TRUMP');
        setTurn(curWinner);
        setStatus(
          curWinner === 0
            ? `رسى الطلب عليك (${toArabicDigits(curHighest)}) — اختر الطرنيب`
            : `${seatNames[curWinner]} فاز بالطلب (${toArabicDigits(curHighest)})...`
        );
        return;
      }

      if (activeSeats.length === 0) {
        setStatus('الجميع قال بس — إعادة توزيع الورق...');
        clearTrickTimer();
        trickTimerRef.current = window.setTimeout(() => {
          trickTimerRef.current = null;
          dealRound(((dealer + 1) % 4) as Seat, roundNum, usScore, themScore);
        }, 700);
        return;
      }

      let next = ((currentSeat + 1) % 4) as Seat;
      while (newPassed.has(next)) next = ((next + 1) % 4) as Seat;
      setTurn(next);
      setStatus(next === 0 ? 'دورك للطلب أو بس' : `بانتظار طلب ${seatNames[next]}...`);
    },
    [clearTrickTimer, dealer, dealRound, roundNum, seatNames, themScore, usScore]
  );

  const handleBid = useCallback(
    (seat: Seat, amount: number | 'pass') => {
      if (is400 && typeof amount === 'number') {
        handle400Bid(seat, amount);
        return;
      }
      if (amount === 'pass') {
        sound.click();
        const nextPassed = new Set(passedSeats);
        nextPassed.add(seat);
        setPassedSeats(nextPassed);
        setBidLabels((prev) => ({ ...prev, [seat]: 'بس' }));
        advanceBidding(seat, nextPassed, highestBid, bidWinner);
      } else {
        sound.success();
        setHighestBid(amount);
        setBidWinner(seat);
        setBidLabels((prev) => ({ ...prev, [seat]: toArabicDigits(amount) }));
        advanceBidding(seat, passedSeats, amount, seat);
      }
    },
    [advanceBidding, bidWinner, handle400Bid, highestBid, is400, passedSeats]
  );

  const selectTrump = useCallback(
    (suit: Suit, winner: Seat) => {
      sound.success();
      setTrump(suit);
      if (winner === 0) {
        triggerMajorMoveFx({
          kind: 'trump',
          title: `الطرنيب ${SUIT_SYMBOLS[suit]}`,
          subtitle: `سلاح الجولة: ${SUIT_NAMES_AR[suit]}`,
          color: '#F5C542',
          accentColor: suit === 'hearts' || suit === 'diamonds' ? '#FB7185' : '#93C5FD',
        });
      }
      setHands((prev) => ({ ...prev, 0: sortHand(prev[0], suit) }));
      setPhase('PLAYING');
      setTurn(winner);
      setStatus(
        `الطرنيب ${SUIT_NAMES_AR[suit]} ${SUIT_SYMBOLS[suit]} · الطلب ${toArabicDigits(highestBid)} (${seatNames[winner]})`
      );
    },
    [highestBid, seatNames]
  );

  const playCard = useCallback(
    (seat: Seat, card: CardData) => {
      if (gameState !== 'PLAYING' || phase !== 'PLAYING' || turn !== seat || !trump || trick.length >= 4) return;
      sound.cardPlay();
      const updatedHand = hands[seat].filter((c) => c.id !== card.id);
      const nextTrick = [...trick, { seat, card }];
      setHands((prev) => ({ ...prev, [seat]: updatedHand }));
      setTrick(nextTrick);

      if (nextTrick.length < 4) {
        const nextSeat = ((seat + 1) % 4) as Seat;
        setTurn(nextSeat);
        setStatus(nextSeat === 0 ? 'دورك للعب ورقة' : `دور ${seatNames[nextSeat]}...`);
        return;
      }

      const winner = trickWinnerSeat(nextTrick, trump);
      const newUsTricks = winner % 2 === 0 ? usTricks + 1 : usTricks;
      const newThemTricks = winner % 2 === 1 ? themTricks + 1 : themTricks;
      const nextPlayerTricks = { ...playerTricks, [winner]: playerTricks[winner] + 1 };

      setLastWinner(winner);
      setPhase('TRICK_END');
      setStatus(
        isPartnership
          ? `${winner % 2 === 0 ? 'لنا اللمة!' : 'لهم اللمة'} (${seatNames[winner]})`
          : `أكل اللمة: ${seatNames[winner]}`
      );
      if (isPartnership ? winner % 2 === 0 : winner === 0) {
        sound.trickWin();
        triggerMajorMoveFx({
          kind: 'trick_win',
          title: isPartnership ? 'لنا اللمة!' : 'أكلت اللمة!',
          subtitle: 'سيطرة على الجولة',
          color: '#F5C542',
          accentColor: '#34D399',
        });
      }

      clearTrickTimer();
      trickTimerRef.current = window.setTimeout(() => {
        trickTimerRef.current = null;
        setUsTricks(newUsTricks);
        setThemTricks(newThemTricks);
        setPlayerTricks(nextPlayerTricks);
        setTrick([]);
        setLastWinner(null);

        if (newUsTricks + newThemTricks < 13) {
          setPhase('PLAYING');
          setTurn(winner);
          setStatus(winner === 0 ? 'ابدأ اللمة الجديدة' : `يبدأ ${seatNames[winner]}...`);
          return;
        }

        let usDelta = 0;
        let themDelta = 0;
        let title = '';
        let subtitle = '';

        if (is400) {
          const calcSeatPts = (s: Seat) => {
            const b = indivBids[s] ?? 2;
            const got = nextPlayerTricks[s];
            return got >= b ? b : -b;
          };
          const seatDeltas: [number, number, number, number] = [
            calcSeatPts(0),
            calcSeatPts(1),
            calcSeatPts(2),
            calcSeatPts(3),
          ];

          if (isPartnership) {
            usDelta = seatDeltas[0] + seatDeltas[2];
            themDelta = seatDeltas[1] + seatDeltas[3];
            title = 'نتيجة جولة ٤٠٠ (شراكة)';
            subtitle = `طلبات فريقنا: ${toArabicDigits(indivBids[0] ?? 2)} و ${toArabicDigits(indivBids[2] ?? 2)} · المحققة: ${toArabicDigits(nextPlayerTricks[0])} و ${toArabicDigits(nextPlayerTricks[2])}`;
          } else {
            const nextIndiv: [number, number, number, number] = [
              indivScores[0] + seatDeltas[0],
              indivScores[1] + seatDeltas[1],
              indivScores[2] + seatDeltas[2],
              indivScores[3] + seatDeltas[3],
            ];
            setIndivScores(nextIndiv);
            title = 'نتيجة جولة ٤٠٠ (فردي)';
            subtitle = `طلبك: ${toArabicDigits(indivBids[0] ?? 2)} · حققت: ${toArabicDigits(nextPlayerTricks[0])}`;
            setSummary({ title, subtitle, usDelta: seatDeltas[0], themDelta: 0, seatDeltas });

            if (Math.max(...nextIndiv) >= targetScore) {
              const maxIndiv = Math.max(...nextIndiv);
              const won = nextIndiv[0] >= maxIndiv;
              setGameState('GAME_OVER');
              if (won) sound.victory();
              else sound.gameOver();
              onGameComplete(Math.max(0, nextIndiv[0]), won);
            } else {
              setGameState('ROUND_SUMMARY');
            }
            return;
          }
        } else {
          const bidderTeam: 'us' | 'them' = bidWinner !== null && bidWinner % 2 === 0 ? 'us' : 'them';
          if (bidderTeam === 'us') {
            if (newUsTricks >= highestBid) {
              usDelta = isSyrian41 ? highestBid : newUsTricks;
              title = 'نجح الطلب!';
            } else {
              usDelta = -highestBid;
              themDelta = isSyrian41 ? 0 : newThemTricks;
              title = 'سقط الطلب!';
            }
          } else {
            if (newThemTricks >= highestBid) {
              themDelta = isSyrian41 ? highestBid : newThemTricks;
              title = 'نجح طلب الخصم';
            } else {
              themDelta = -highestBid;
              usDelta = isSyrian41 ? 0 : newUsTricks;
              title = 'سقط طلب الخصم!';
            }
          }
          subtitle = `الطلب ${toArabicDigits(highestBid)} لصالح ${bidderTeam === 'us' ? 'فريقنا' : 'الخصم'}`;
        }

        const nextUs = usScore + usDelta;
        const nextThem = themScore + themDelta;
        setUsScore(nextUs);
        setThemScore(nextThem);
        setSummary({ title, subtitle, usDelta, themDelta });

        if (nextUs >= targetScore || nextThem >= targetScore) {
          const won = nextUs >= nextThem;
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(Math.max(0, nextUs), won);
        } else {
          setGameState('ROUND_SUMMARY');
        }
      }, 780);
    },
    [bidWinner, clearTrickTimer, gameState, hands, highestBid, indivBids, indivScores, is400, isPartnership, isSyrian41, onGameComplete, phase, playerTricks, seatNames, targetScore, themScore, themTricks, trick, trump, turn, usScore, usTricks]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0) return;

    if (phase === 'BIDDING') {
      const t = window.setTimeout(() => {
        const est = estimateBotBid(hands[turn]);
        if (is400) {
          handleBid(turn, est.indivBid);
          return;
        }
        const minAllow = isSyrian41 && Math.max(usScore, themScore) >= 30 ? 8 : 7;
        const nextMin = Math.max(minAllow, highestBid + 1);
        if (est.maxBid >= nextMin && nextMin <= 13) {
          handleBid(turn, nextMin);
        } else {
          handleBid(turn, 'pass');
        }
      }, 480);
      return () => window.clearTimeout(t);
    }

    if (phase === 'CHOOSE_TRUMP' && bidWinner === turn) {
      const t = window.setTimeout(() => {
        const { bestSuit } = estimateBotBid(hands[turn]);
        selectTrump(bestSuit, turn);
      }, 550);
      return () => window.clearTimeout(t);
    }

    if (phase === 'PLAYING' && trump && hands[turn].length > 0) {
      const t = window.setTimeout(() => {
        const card = pickBotCard(hands[turn], trick, trump, turn, isPartnership);
        playCard(turn, card);
      }, 460);
      return () => window.clearTimeout(t);
    }
  }, [bidWinner, gameState, handleBid, hands, highestBid, is400, isPartnership, isSyrian41, phase, playCard, selectTrump, themScore, trick, trump, turn, usScore]);

  const playerLeadSuit = trick.length > 0 ? trick[0].card.suit : null;
  const playerHasLead = playerLeadSuit ? hands[0].some((c) => c.suit === playerLeadSuit) : false;

  const isHumanTurnActive =
    gameState === 'PLAYING' &&
    turn === 0 &&
    (phase === 'BIDDING' || phase === 'CHOOSE_TRUMP' || phase === 'PLAYING');

  const handleTurnTimeout = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0) return;
    if (phase === 'BIDDING') {
      if (is400) handleBid(0, 2);
      else handleBid(0, 'pass');
      return;
    }
    if (phase === 'CHOOSE_TRUMP') {
      const counts = ALL_SUITS.map((s) => ({
        s,
        cnt: hands[0].filter((c) => c.suit === s).length,
      })).sort((a, b) => b.cnt - a.cnt);
      selectTrump(counts[0]?.s ?? 'spades', 0);
      return;
    }
    if (phase === 'PLAYING') {
      const legal = playerHasLead && playerLeadSuit
        ? hands[0].filter((c) => c.suit === playerLeadSuit)
        : hands[0];
      if (legal.length > 0) {
        playCard(0, legal[0]);
      }
    }
  }, [gameState, handleBid, hands, is400, phase, playCard, playerHasLead, playerLeadSuit, selectTrump, turn]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${roundNum}-${phase}-${highestBid}-${Object.keys(indivBids).length}-${turn}-${hands[0].length}-${trick.length}`,
    onTimeout: handleTurnTimeout,
  });

  const titleText = isSyrian41 ? 'طرنيب سوري ٤١' : is400 ? 'لعبة ٤٠٠' : 'طرنيب الكلاسيكية';
  const descText = isSyrian41
    ? 'الطرنيب السوري الأصيل حتى ٤١ نقطة: شراكة بين فريقين (أنت وشريكك ضد اليمين واليسار) مع رفع الحد الأدنى للطلب إلى ٨ عند تجاوز ٣٠ نقطة.'
    : is400
      ? 'اللعبة الشعبية ٤٠٠: يطلب كل لاعب عدد لماته (٢ إلى ٨) والطرنيب ثابت هاص ♥، ويمكنك اختيار اللعب بنظام الشراكة أو الفردي الحر.'
      : 'لعبة الورق العربية الشهيرة بـ ٥٢ ورقة بنظام الشراكة (فريقان): زايد على اللمات من ٧ إلى ١٣ واختر الطرنيب.';

  const seatStatusBadge = (s: Seat) => {
    if (!bidLabels[s]) return undefined;
    if (is400 && (phase === 'PLAYING' || phase === 'TRICK_END')) {
      return `طلب ${bidLabels[s]} · ${toArabicDigits(playerTricks[s])}`;
    }
    return `طلب ${bidLabels[s]}`;
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E9AE3B]">
              {is400 ? '٤ لاعبين · شراكة أو فردي' : 'شراكة · فريقان (أنت وشريكك)'}
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">{titleText}</h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">{descText}</p>
          </div>

          {is400 && (
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1 p-1 bg-[#082B1B]/80 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setPlayMode400('partnership');
                  }}
                  className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    playMode400 === 'partnership' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  شراكة (فريقان)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setPlayMode400('solo');
                  }}
                  className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    playMode400 === 'solo' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  فردي (كل لاعب لحاله)
                </button>
              </div>
              <p className="text-xs text-emerald-200/80">
                {isPartnership
                  ? 'نتيجتك ونتيجة شريكك تُجمعان معاً في رصيد واحد.'
                  : 'كل لاعب مستقل برصيده الخاص حتى ٤١ نقطة دون شريك.'}
              </p>
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 bg-[#082B1B]/80 rounded-lg border border-white/10">
            {[15, defaultTarget].filter((v, i, arr) => arr.indexOf(v) === i).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  sound.click();
                  setTargetScore(t);
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  targetScore === t ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                {t === 15 ? 'سريعة (١٥ نقطة)' : `كاملة (${toArabicDigits(t)} نقطة)`}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <div>
              <button
                type="button"
                onClick={() => startMatch(targetScore)}
                className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-base rounded-lg shadow-lg transition-colors whitespace-nowrap shrink-0"
              >
                ابدأ اللعب
              </button>
            </div>
            {bestScore > 0 && (
              <p className="text-xs text-emerald-200/75 tabular-nums">
                أعلى رصيد: {toArabicDigits(bestScore)} نقطة
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[580px] flex flex-col justify-between relative overflow-hidden">
      {isPartnership ? (
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-[#072919]/80 border border-white/10 rounded-lg px-3 sm:px-4 py-2 text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-3 sm:gap-4">
            <span>
              فريقنا (أنت وشريكك): <strong className="text-[#E9AE3B] font-mono text-sm sm:text-base">{toArabicDigits(usScore)}</strong>
            </span>
            <span className="text-white/25">|</span>
            <span>
              الخصم: <strong className="text-white font-mono text-sm sm:text-base">{toArabicDigits(themScore)}</strong>
            </span>
            <span className="text-emerald-200/70 hidden sm:inline">· شراكة · الهدف {toArabicDigits(targetScore)}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-emerald-100">
            {trump ? (
              <>
                <span className="font-bold text-[#E9AE3B]">
                  طرنيب {SUIT_SYMBOLS[trump]}
                  {!is400 && ` · طلب ${toArabicDigits(highestBid)}`}
                </span>
                <span>·</span>
                <span>
                  اللمات: {toArabicDigits(usTricks)} — {toArabicDigits(themTricks)}
                </span>
              </>
            ) : (
              <span>الجولة {toArabicDigits(roundNum)} · المزايدة</span>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-1 bg-[#072919]/80 border border-white/10 rounded-lg p-2 text-xs tabular-nums">
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {([0, 1, 2, 3] as Seat[]).map((s) => (
              <div key={s} className={`rounded-md py-1 px-1 ${turn === s ? 'bg-[#D99B26]/20 border border-[#E9AE3B]' : ''}`}>
                <span className={s === 0 ? 'font-bold text-[#E9AE3B]' : 'text-emerald-100'}>{seatNames[s]}: </span>
                <strong className="font-mono text-white">{toArabicDigits(indivScores[s])}</strong>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-emerald-200/80 px-1">
            <span>فردي · كل لاعب لحاله</span>
            <span>طرنيب ♥ · الهدف {toArabicDigits(targetScore)}</span>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col justify-between py-1.5 sm:py-3 gap-1.5 sm:gap-3">
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2.5">
            <PlayerSeatFrame
              name={seatNames[2]}
              isTurn={turn === 2 && phase !== 'TRICK_END'}
              timerProgress={turn === 2 ? 0.78 : 0}
              avatar={isPartnership ? 'partner' : 'boy'}
              subText={`${toArabicDigits(hands[2].length)} ورق`}
              badgeText={seatStatusBadge(2)}
              compact
            />
            <div className="hidden sm:flex -space-x-7 space-x-reverse">
              {hands[2].slice(0, 7).map((c) => (
                <PlayingCard key={c.id} faceDown size="sm" />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[64px_1fr_64px] sm:grid-cols-[106px_1fr_106px] items-center gap-1 sm:gap-2">
          <div className="flex justify-center">
            <PlayerSeatFrame
              name={seatNames[1]}
              isTurn={turn === 1 && phase !== 'TRICK_END'}
              timerProgress={turn === 1 ? 0.78 : 0}
              avatar="right"
              subText={`${toArabicDigits(hands[1].length)} ورق`}
              badgeText={seatStatusBadge(1)}
              compact
            />
          </div>

          <div className="min-h-[155px] sm:min-h-[195px] rounded-2xl border border-[#D99B26]/20 bg-[#0A3A23]/55 p-2.5 sm:p-4 flex flex-col items-center justify-center">
            {phase === 'BIDDING' && turn === 0 && (
              <div className="space-y-2.5 text-center max-w-md animate-card-pop">
                <p className="text-xs sm:text-sm font-bold text-white">
                  {is400
                    ? 'اختر طلبك الفردي'
                    : `اختر طلبك ${highestBid >= 7 ? `(أعلى من ${toArabicDigits(highestBid)})` : ''}`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {(is400 ? [2, 3, 4, 5, 6, 7, 8] : [7, 8, 9, 10, 11, 12, 13]).map((val) => {
                    const minAllowed = isSyrian41 && Math.max(usScore, themScore) >= 30 ? 8 : 7;
                    const disabled = !is400 && (val <= highestBid || val < minAllowed);
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleBid(0, val)}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg font-mono font-bold text-xs sm:text-sm transition-colors ${
                          disabled
                            ? 'bg-white/5 text-white/25 cursor-not-allowed'
                            : 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                        }`}
                      >
                        {toArabicDigits(val)}
                      </button>
                    );
                  })}
                  {!is400 && (
                    <button
                      type="button"
                      onClick={() => handleBid(0, 'pass')}
                      className="px-3.5 h-9 sm:h-10 rounded-lg bg-[#072919] hover:bg-[#051F13] border border-white/15 text-emerald-100 text-xs font-bold whitespace-nowrap"
                    >
                      بس
                    </button>
                  )}
                </div>
              </div>
            )}

            {phase === 'BIDDING' && turn !== 0 && highestBid >= 7 && !is400 && (
              <p className="text-xs sm:text-sm font-bold text-[#FDE68A] text-center tabular-nums">
                {toArabicDigits(highestBid)} ({bidWinner !== null ? seatNames[bidWinner] : ''})
              </p>
            )}

            {phase === 'CHOOSE_TRUMP' && turn === 0 && (
              <div className="space-y-3 text-center animate-card-pop">
                <p className="text-sm font-bold text-[#E9AE3B]">اختر ورقة الطرنيب</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {ALL_SUITS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => selectTrump(s, 0)}
                      className={`px-3.5 py-2 bg-[#FAF8F3] hover:bg-white rounded-lg font-bold text-xs sm:text-sm shadow transition-transform hover:-translate-y-0.5 whitespace-nowrap ${
                        SUIT_IS_RED[s] ? 'text-[#C81E1E]' : 'text-[#111827]'
                      }`}
                    >
                      {SUIT_SYMBOLS[s]} {SUIT_NAMES_AR[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(phase === 'PLAYING' || phase === 'TRICK_END') && (
              <div className="relative w-48 h-36 sm:w-64 sm:h-44">
                {trick.map((t) => {
                  const pos = {
                    0: 'bottom-0 left-1/2 -translate-x-1/2',
                    2: 'top-0 left-1/2 -translate-x-1/2',
                    1: 'right-1 top-1/2 -translate-y-1/2',
                    3: 'left-1 top-1/2 -translate-y-1/2',
                  }[t.seat];
                  return (
                    <div key={t.card.id} className={`absolute ${pos}`}>
                      <PlayingCard card={t.card} size="md" animateLand highlight={lastWinner === t.seat} />
                    </div>
                  );
                })}
                {trick.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-emerald-200/60 tabular-nums">
                    اللمة {toArabicDigits(usTricks + themTricks + 1)} من ١٣
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-center">
            <PlayerSeatFrame
              name={seatNames[3]}
              isTurn={turn === 3 && phase !== 'TRICK_END'}
              timerProgress={turn === 3 ? 0.78 : 0}
              avatar="left"
              subText={`${toArabicDigits(hands[3].length)} ورق`}
              badgeText={seatStatusBadge(3)}
              compact
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 pt-1 border-t border-white/10">
          <CardHand count={hands[0].length}>
            {hands[0].map((card) => {
              const isTurn = phase === 'PLAYING' && turn === 0;
              const isLegal = !playerHasLead || card.suit === playerLeadSuit;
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
            name={seatNames[0]}
            isTurn={isHumanTurnActive}
            timerProgress={progress}
            isSelf
            avatar="player"
            badgeText={seatStatusBadge(0)}
            compact
          />
        </div>
      </div>

      {gameState === 'ROUND_SUMMARY' && summary && (
        <div className="absolute inset-0 bg-[#071C12]/88 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-5 shadow-2xl">
            <div>
              <h3 className="text-2xl font-extrabold text-white">{summary.title}</h3>
              <p className="text-xs text-slate-400 mt-1">{summary.subtitle}</p>
            </div>
            {!isPartnership && summary.seatDeltas ? (
              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                {([0, 1, 2, 3] as Seat[]).map((s) => {
                  const d = summary.seatDeltas![s];
                  return (
                    <div key={s} className="bg-[#0B1117] p-3 rounded-lg border border-white/8">
                      <p className={s === 0 ? 'text-[#E9AE3B] font-bold' : 'text-slate-300 font-bold'}>{seatNames[s]}</p>
                      <p className={`text-lg font-mono font-bold mt-0.5 ${d >= 0 ? 'text-[#E9AE3B]' : 'text-red-400'}`}>
                        {d >= 0 ? `+${toArabicDigits(d)}` : toArabicDigits(d)}
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        طلب {toArabicDigits(indivBids[s] ?? 2)} · حقق {toArabicDigits(playerTricks[s])}
                      </p>
                      <p className="text-slate-300 mt-0.5">المجموع: {toArabicDigits(indivScores[s])}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="bg-[#0B1117] p-3.5 rounded-lg border border-white/8">
                  <p className="text-xs text-slate-400">فريقنا (أنت وشريكك)</p>
                  <p className={`text-2xl font-mono font-bold mt-1 ${summary.usDelta >= 0 ? 'text-[#E9AE3B]' : 'text-red-400'}`}>
                    {summary.usDelta >= 0 ? `+${toArabicDigits(summary.usDelta)}` : toArabicDigits(summary.usDelta)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">المجموع: {toArabicDigits(usScore)}</p>
                </div>
                <div className="bg-[#0B1117] p-3.5 rounded-lg border border-white/8">
                  <p className="text-xs text-slate-400">الخصم</p>
                  <p className={`text-2xl font-mono font-bold mt-1 ${summary.themDelta >= 0 ? 'text-white' : 'text-red-400'}`}>
                    {summary.themDelta >= 0 ? `+${toArabicDigits(summary.themDelta)}` : toArabicDigits(summary.themDelta)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">المجموع: {toArabicDigits(themScore)}</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setGameState('PLAYING');
                dealRound(((dealer + 1) % 4) as Seat, roundNum + 1, usScore, themScore);
              }}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg transition-colors"
            >
              الجولة التالية
            </button>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-md w-full p-6 text-center space-y-5 shadow-2xl">
            {!isPartnership ? (
              <>
                <h3 className="text-2xl font-extrabold text-white">
                  {indivScores[0] >= Math.max(...indivScores) ? 'مبروك! تصدّرت الطاولة' : 'انتهت المباراة الفردية'}
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  {([0, 1, 2, 3] as Seat[]).map((s) => (
                    <div key={s} className="bg-[#0B1117] p-3 rounded-lg border border-white/8 flex items-center justify-between">
                      <span className={s === 0 ? 'text-[#E9AE3B] font-bold' : 'text-slate-300'}>{seatNames[s]}</span>
                      <span className="font-mono font-bold text-white text-base">{toArabicDigits(indivScores[s])}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h3 className="text-2xl font-extrabold text-white">
                  {usScore >= themScore ? 'فوز مستحق لفريقنا!' : 'انتهت المباراة لصالح الخصم'}
                </h3>
                <div className="flex items-center justify-center gap-8 tabular-nums">
                  <div>
                    <p className="text-xs text-slate-400">فريقنا</p>
                    <p className="text-4xl font-mono font-bold text-[#E9AE3B]">{toArabicDigits(usScore)}</p>
                  </div>
                  <span className="text-slate-600 text-2xl">—</span>
                  <div>
                    <p className="text-xs text-slate-400">الخصم</p>
                    <p className="text-4xl font-mono font-bold text-white">{toArabicDigits(themScore)}</p>
                  </div>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => startMatch(targetScore)}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg transition-colors"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

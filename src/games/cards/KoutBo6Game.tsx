import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, RotateCcw, Users } from 'lucide-react';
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

// Authentic Jawaker Kout Bo 6 (كوت بو ٦)
// - 6 players (2 teams of 3): Team A (seats 0,2,4) vs Team B (seats 1,3,5)
// - 54 cards: 52 + Red Joker ("الجيكر") + Black Joker ("الميكر")
// - 9 cards dealt to each player
// - Bidding counter-clockwise: 5 (باب) to 9 (باون) + Trump suit selection
// - Hierarchy: Red Joker (الجيكر) > Black Joker (الميكر) > Trump (A..2) > Lead suit (A..2)

type KoutCard = CardData & { jokerType?: 'red' | 'black' };
interface TrickPlay {
  seat: number;
  card: KoutCard;
}

const RANKS_STD = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS_STD.map((r, i) => [r, i + 2]));
const SEAT_NAMES = ['أنت', 'اليمين', 'خويك ١', 'المقابل', 'خويك ٢', 'اليسار'];
const BID_LABELS: Record<number, string> = { 5: '٥ (باب)', 6: '٦', 7: '٧', 8: '٨', 9: '٩ (باون)' };

function createKoutDeck(): KoutCard[] {
  const deck: KoutCard[] = [];
  let uid = 0;
  for (const suit of ALL_SUITS) {
    for (const rank of RANKS_STD) {
      deck.push({ id: `k6-${uid++}`, suit, rank });
    }
  }
  deck.push({ id: `k6-rj-${uid++}`, suit: 'hearts', rank: '★', jokerType: 'red' });
  deck.push({ id: `k6-bj-${uid++}`, suit: 'spades', rank: '☆', jokerType: 'black' });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortHand(hand: KoutCard[]): KoutCard[] {
  const sOrd: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...hand].sort((a, b) => {
    const ja = a.jokerType === 'red' ? 2 : a.jokerType === 'black' ? 1 : 0;
    const jb = b.jokerType === 'red' ? 2 : b.jokerType === 'black' ? 1 : 0;
    if (ja !== jb) return jb - ja;
    if (a.suit !== b.suit) return sOrd[a.suit] - sOrd[b.suit];
    return (RANK_VAL[b.rank] ?? 0) - (RANK_VAL[a.rank] ?? 0);
  });
}

function cardStrength(card: KoutCard, leadSuit: Suit | null, trump: Suit | null): number {
  if (card.jokerType === 'red') return 1000; // الجيكر الأقوى
  if (card.jokerType === 'black') return 900; // الميكر ثاني أقوى ورقة
  const v = RANK_VAL[card.rank] ?? 0;
  if (trump && card.suit === trump) return 500 + v;
  if (leadSuit && card.suit === leadSuit) return 100 + v;
  return v;
}

function estimateBotBid(hand: KoutCard[]): { bid: number; trump: Suit } {
  let bestSuit: Suit = 'spades';
  let bestCount = -1;
  for (const s of ALL_SUITS) {
    const cnt = hand.filter((c) => !c.jokerType && c.suit === s).length;
    if (cnt > bestCount) {
      bestCount = cnt;
      bestSuit = s;
    }
  }
  let power = 0;
  for (const c of hand) {
    if (c.jokerType === 'red') power += 1.2;
    else if (c.jokerType === 'black') power += 0.9;
    else if (c.suit === bestSuit && ['A', 'K', 'Q'].includes(c.rank)) power += 0.9;
    else if (c.rank === 'A') power += 0.7;
  }
  const bid = power >= 5.2 ? 7 : power >= 4.2 ? 6 : power >= 3.2 ? 5 : 0;
  return { bid, trump: bestSuit };
}

function getPlayableCards(hand: KoutCard[], leadSuit: Suit | null): KoutCard[] {
  if (!leadSuit) return hand;
  const match = hand.filter((c) => !c.jokerType && c.suit === leadSuit);
  if (match.length === 0) return hand;
  const jokers = hand.filter((c) => Boolean(c.jokerType));
  return [...match, ...jokers];
}

export const KoutBo6Game: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [phase, setPhase] = useState<'bidding' | 'trump' | 'playing' | 'round_end'>('bidding');
  const [hands, setHands] = useState<KoutCard[][]>([[], [], [], [], [], []]);
  const [trick, setTrick] = useState<TrickPlay[]>([]);
  const [leadSuit, setLeadSuit] = useState<Suit | null>(null);
  const [trump, setTrump] = useState<Suit | null>(null);
  const [highestBid, setHighestBid] = useState<{ seat: number; amount: number }>({ seat: 0, amount: 0 });
  const [bidStep, setBidStep] = useState<number>(0);
  const [turn, setTurn] = useState<number>(0);
  const [tricksWon, setTricksWon] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [scores, setScores] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [roundNo, setRoundNo] = useState<number>(1);
  const [status, setStatus] = useState<string>('');
  const [targetScore, setTargetScore] = useState<number>(31);

  useMatchEvidence(
    {
      gameState, phase, hands, trick, leadSuit, trump, highestBid, bidStep,
      turn, tricksWon, scores, roundNo, status, targetScore,
    },
    'حالة كوت بو ٦'
  );

  const teamOf = useCallback((seat: number): 'A' | 'B' => (seat % 2 === 0 ? 'A' : 'B'), []);

  const startRound = useCallback((rNo: number, resetScores: boolean) => {
    const deck = createKoutDeck();
    const newHands: KoutCard[][] = [];
    for (let s = 0; s < 6; s++) {
      newHands.push(sortHand(deck.slice(s * 9, s * 9 + 9)));
    }
    setHands(newHands);
    setTrick([]);
    setLeadSuit(null);
    setTrump(null);
    setHighestBid({ seat: -1, amount: 0 });
    setBidStep(0);
    setTurn(0);
    setTricksWon({ A: 0, B: 0 });
    setPhase('bidding');
    setRoundNo(rNo);
    if (resetScores) setScores({ A: 0, B: 0 });
    setStatus('مرحلة المزايدة: اطلب من ٥ (باب) حتى ٩ (باون) أو مرّر.');
    setGameState('PLAYING');
    sound.cardFlip();
  }, []);

  const startMatch = useCallback(() => startRound(1, true), [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const finishRound = useCallback(
    (finalTricks: { A: number; B: number }) => {
      const bidderTeam = teamOf(Math.max(0, highestBid.seat));
      const bidAmt = highestBid.amount || 5;
      const mult = bidAmt === 9 ? 2 : 1; // باون = مضاعف
      const bidderGot = finalTricks[bidderTeam];
      let deltaA = 0;
      let deltaB = 0;
      if (bidderGot >= bidAmt) {
        if (bidderTeam === 'A') deltaA = bidAmt * mult;
        else deltaB = bidAmt * mult;
        setStatus(`نجح ${bidderTeam === 'A' ? 'فريقنا' : 'الخصوم'} بتحقيق طلب ${BID_LABELS[bidAmt]}!`);
      } else {
        const oppTeam = bidderTeam === 'A' ? 'B' : 'A';
        if (oppTeam === 'A') deltaA = bidAmt * mult;
        else deltaB = bidAmt * mult;
        setStatus(`كسر! خسر ${bidderTeam === 'A' ? 'فريقنا' : 'الخصوم'} الطلب وذهبت النقاط للخصم.`);
      }
      const nextA = scores.A + deltaA;
      const nextB = scores.B + deltaB;
      setScores({ A: nextA, B: nextB });
      onScoreUpdate?.(nextA);
      if (nextA >= targetScore || nextB >= targetScore) {
        const won = nextA >= nextB;
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(nextA, won);
      } else {
        setPhase('round_end');
        sound.trickWin(false);
      }
    },
    [highestBid.amount, highestBid.seat, onGameComplete, onScoreUpdate, scores.A, scores.B, targetScore, teamOf]
  );

  // Bidding step for human
  const handleHumanBid = useCallback(
    (amount: number) => {
      if (gameState !== 'PLAYING' || phase !== 'bidding' || turn !== 0) return;
      sound.click();
      let nextHigh = highestBid;
      if (amount > highestBid.amount) {
        nextHigh = { seat: 0, amount };
        setHighestBid(nextHigh);
        setStatus(`طلبت ${BID_LABELS[amount]}`);
      } else {
        setStatus('مررت المزايدة (باس)');
      }
      setBidStep(1);
      setTurn(1);
    },
    [gameState, highestBid, phase, turn]
  );

  const handleChooseTrump = useCallback(
    (suit: Suit) => {
      if (gameState !== 'PLAYING' || phase !== 'trump') return;
      setTrump(suit);
      setPhase('playing');
      triggerMajorMoveFx({
        kind: 'trump',
        title: `الحكم ${SUIT_SYMBOLS[suit]}`,
        subtitle: `كوت بو ٦ · ${SUIT_NAMES_AR[suit]}`,
        color: '#F5C542',
        accentColor: '#818CF8',
      });
      setTurn(highestBid.seat >= 0 ? highestBid.seat : 0);
      setStatus(`الحكم هو ${SUIT_NAMES_AR[suit]} ${SUIT_SYMBOLS[suit]} · ابدأ اللعب!`);
      sound.victory();
    },
    [gameState, highestBid.seat, phase]
  );

  // Bot bidding
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'bidding' || turn === 0) return;
    const timer = window.setTimeout(() => {
      if (bidStep >= 6) {
        if (highestBid.amount === 0) {
          setHighestBid({ seat: 0, amount: 5 });
          setPhase('trump');
          setTurn(0);
          setStatus('الجميع مرّر — اختر نوع الحكم (باب ٥)!');
        } else if (highestBid.seat === 0) {
          setPhase('trump');
          setTurn(0);
          setStatus(`ربحت المزايدة (${BID_LABELS[highestBid.amount]}) — اختر نوع الحكم!`);
        } else {
          const botTrump = estimateBotBid(hands[highestBid.seat]).trump;
          setTrump(botTrump);
          setPhase('playing');
          setTurn(highestBid.seat);
          setStatus(`${SEAT_NAMES[highestBid.seat]} ربح المزايدة (${BID_LABELS[highestBid.amount]}) · الحكم ${SUIT_NAMES_AR[botTrump]} ${SUIT_SYMBOLS[botTrump]}`);
        }
        return;
      }
      const { bid } = estimateBotBid(hands[turn]);
      if (bid > highestBid.amount) {
        setHighestBid({ seat: turn, amount: bid });
        setStatus(`${SEAT_NAMES[turn]} طلب ${BID_LABELS[bid]}`);
      } else {
        setStatus(`${SEAT_NAMES[turn]} مرّر`);
      }
      const nextStep = bidStep + 1;
      setBidStep(nextStep);
      if (nextStep >= 6) {
        setTurn(0);
      } else {
        setTurn((turn + 1) % 6);
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [bidStep, gameState, hands, highestBid.amount, highestBid.seat, phase, turn]);

  // Play card resolution
  const commitPlay = useCallback(
    (seat: number, card: KoutCard) => {
      const nextHand = hands[seat].filter((c) => c.id !== card.id);
      const nextHands = hands.map((h, i) => (i === seat ? nextHand : h));
      const nextLead = leadSuit ?? (card.jokerType ? null : card.suit);
      const nextTrick = [...trick, { seat, card }];
      setHands(nextHands);
      setLeadSuit(nextLead);
      setTrick(nextTrick);
      sound.cardPlay();

      if (nextTrick.length === 6) {
        let winPlay = nextTrick[0];
        let bestStr = cardStrength(winPlay.card, nextLead, trump);
        for (const p of nextTrick.slice(1)) {
          const s = cardStrength(p.card, nextLead, trump);
          if (s > bestStr) {
            bestStr = s;
            winPlay = p;
          }
        }
        const winTeam = teamOf(winPlay.seat);
        const nextTw = { ...tricksWon, [winTeam]: tricksWon[winTeam] + 1 };
        setTricksWon(nextTw);
        setStatus(`${SEAT_NAMES[winPlay.seat]} أكل اللمّة!`);
        sound.trickWin();
        if (winTeam === 'A') {
          triggerMajorMoveFx({
            kind: 'trick_win',
            title: 'لمّة لفريقنا!',
            subtitle: 'تقدّم في الكوت',
            color: '#F5C542',
            accentColor: '#34D399',
          });
        }
        window.setTimeout(() => {
          setTrick([]);
          setLeadSuit(null);
          if (nextTw.A + nextTw.B >= 9) {
            finishRound(nextTw);
          } else {
            setTurn(winPlay.seat);
          }
        }, 700);
      } else {
        setTurn((seat + 1) % 6);
      }
    },
    [finishRound, hands, leadSuit, teamOf, trick, tricksWon, trump]
  );

  // Bot card play
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'playing' || turn === 0 || trick.length === 6) return;
    const timer = window.setTimeout(() => {
      const playable = getPlayableCards(hands[turn], leadSuit);
      const pick =
        playable.length === 1
          ? playable[0]
          : playable.sort((a, b) => cardStrength(b, leadSuit, trump) - cardStrength(a, leadSuit, trump))[0];
      if (pick) commitPlay(turn, pick);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [commitPlay, gameState, hands, leadSuit, phase, trick.length, trump, turn]);

  const playableSet = useMemo(
    () => new Set(getPlayableCards(hands[0], leadSuit).map((c) => c.id)),
    [hands, leadSuit]
  );

  const humanTurnActive = gameState === 'PLAYING' && phase === 'playing' && turn === 0 && trick.length < 6;
  const { progress } = useTurnDecisionTimer({
    active: humanTurnActive,
    turnKey: `${roundNo}-${trick.length}-${hands[0].length}`,
    onTimeout: () => {
      if (!humanTurnActive) return;
      const first = getPlayableCards(hands[0], leadSuit)[0];
      if (first) commitPlay(0, first);
    },
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Users className="w-4 h-4 text-[#E9AE3B]" />
            <span>٦ لاعبين (٣ ضد ٣) · ٥٤ ورقة مع الجيكر والميكر · قوانين جواكر</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            كوت بو ٦ (Kout Bo 6)
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            زايد عكس عقارب الساعة من ٥ (باب) حتى ٩ (باون) وحدد نوع الحكم. الجوكر الأحمر (الجيكر) هو أقوى ورقة على الطاولة يليه الأسود (الميكر) ثم أوراق الحكم!
          </p>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#072919]/85 border border-white/15 text-xs">
            {[31, 41].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTargetScore(t)}
                className={`px-4 py-1.5 rounded-lg font-bold ${
                  targetScore === t ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100'
                }`}
              >
                هدف {toArabicDigits(t)} نقطة
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={startMatch}
            className="block mx-auto px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
          >
            ابدأ كوت بو ٦
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">أعلى نتيجة: {toArabicDigits(bestScore)}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-5 min-h-[calc(100dvh-3rem)] md:min-h-[600px] flex flex-col justify-between gap-2.5 relative">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span>فريقنا (٣): <strong className="text-[#E9AE3B] font-mono">{toArabicDigits(scores.A)}</strong></span>
          <span className="text-white/25">|</span>
          <span>الخصوم (٣): <strong className="text-white font-mono">{toArabicDigits(scores.B)}</strong></span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-emerald-200/85">
          <span>لمّاتنا: {toArabicDigits(tricksWon.A)} − {toArabicDigits(tricksWon.B)}</span>
          {trump && (
            <span className="px-2 py-0.5 rounded bg-[#D99B26]/20 text-[#FDE68A] font-bold">
              حكم: {SUIT_NAMES_AR[trump]} {SUIT_SYMBOLS[trump]}
            </span>
          )}
        </div>
      </div>

      {/* 5 Other Players */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
        {[1, 2, 3, 4, 5].map((seat) => (
          <PlayerSeatFrame
            key={seat}
            name={SEAT_NAMES[seat]}
            isTurn={turn === seat && phase !== 'round_end'}
            timerProgress={turn === seat ? 0.7 : 0}
            avatar={teamOf(seat) === 'A' ? 'player' : 'bot'}
            subText={`${toArabicDigits(hands[seat]?.length ?? 0)} ورقة${teamOf(seat) === 'A' ? ' · خويك' : ''}`}
            compact
            showAchievements={false}
          />
        ))}
      </div>

      {/* Center Trick / Bidding */}
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        {phase === 'bidding' && turn === 0 && bidStep < 6 && (
          <div className="bg-[#0B1117]/90 border border-[#D99B26]/50 rounded-2xl p-4 space-y-3 text-center max-w-md w-full">
            <p className="text-sm font-extrabold text-[#FDE68A]">دورك في المزايدة</p>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleHumanBid(0)}
                className="px-3.5 py-2 rounded-lg bg-white/10 text-slate-200 font-bold"
              >
                مرور (باس)
              </button>
              {[5, 6, 7, 8, 9].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={amt <= highestBid.amount}
                  onClick={() => handleHumanBid(amt)}
                  className={`px-3.5 py-2 rounded-lg font-extrabold ${
                    amt > highestBid.amount
                      ? 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {BID_LABELS[amt]}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'trump' && (
          <div className="bg-[#0B1117]/90 border border-[#D99B26]/50 rounded-2xl p-4 space-y-3 text-center">
            <p className="text-sm font-extrabold text-[#FDE68A] inline-flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>اختر نوع الحكم ({BID_LABELS[highestBid.amount || 5]})</span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {ALL_SUITS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleChooseTrump(s)}
                  className="px-4 py-2 rounded-xl bg-[#131B24] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/15 font-extrabold text-sm text-white transition-colors"
                >
                  {SUIT_SYMBOLS[s]} {SUIT_NAMES_AR[s]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 min-h-[100px]">
          {trick.map((p) => (
            <div key={p.seat} className="flex flex-col items-center gap-1">
              <PlayingCard
                card={p.card}
                size="md"
                badge={p.card.jokerType === 'red' ? 'جيكر' : p.card.jokerType === 'black' ? 'ميكر' : undefined}
              />
              <span className="text-[10px] text-emerald-100/90 font-bold">{SEAT_NAMES[p.seat]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Player Hand */}
      <div className="flex flex-col items-center gap-2 pt-2 border-t border-white/10">
        <CardHand count={hands[0]?.length ?? 0} cardSize="md">
          {(hands[0] ?? []).map((card) => {
            const canPlay = humanTurnActive && playableSet.has(card.id);
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                playable={canPlay}
                disabled={humanTurnActive && !canPlay}
                badge={card.jokerType === 'red' ? 'جيكر' : card.jokerType === 'black' ? 'ميكر' : undefined}
                onClick={canPlay ? () => commitPlay(0, card) : undefined}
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
          compact
        />
      </div>

      {phase === 'round_end' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-sm w-full p-5 text-center space-y-4">
            <h3 className="font-display text-xl font-extrabold text-white">نهاية الجولة {toArabicDigits(roundNo)}</h3>
            <p className="font-mono text-xl font-bold text-[#FDE68A] tabular-nums">
              {toArabicDigits(scores.A)} مقابل {toArabicDigits(scores.B)}
            </p>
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
              {scores.A >= scores.B ? 'مبروك! فاز فريقكم بكوت بو ٦' : 'فاز الخصوم بكوت بو ٦'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#E9AE3B] tabular-nums">
              {toArabicDigits(scores.A)} − {toArabicDigits(scores.B)}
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

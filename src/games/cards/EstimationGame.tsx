import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, RotateCcw } from 'lucide-react';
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

// Authentic Jawaker Estimation (إستميشن)
// - 4 individual players (NO partnership!)
// - 52 cards, 13 cards per player
// - 18 rounds: 13 free bidding rounds + 5 mandatory "الصعايدة / الكولور" rounds (Sans, Spades, Hearts, Diamonds, Clubs)
// - Supports Call (1..13), Dash (0), Dash Call (bonus when winning 0 tricks)
// - Trump hierarchy: Sans > Spades > Hearts > Diamonds > Clubs

type TrumpChoice = Suit | 'sans';
interface TrickPlay {
  seat: number;
  card: CardData;
}

const RANKS_STD = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS_STD.map((r, i) => [r, i + 2]));
const SEAT_NAMES = ['أنت', 'اليمين', 'المقابل', 'اليسار'];
const MANDATORY_TRUMPS: TrumpChoice[] = ['sans', 'spades', 'hearts', 'diamonds', 'clubs'];

function trumpLabel(t: TrumpChoice): string {
  if (t === 'sans') return 'صنز (بدون حكم)';
  return `${SUIT_NAMES_AR[t]} ${SUIT_SYMBOLS[t]}`;
}

function createDeck52(): CardData[] {
  const deck: CardData[] = [];
  let uid = 0;
  for (const suit of ALL_SUITS) {
    for (const rank of RANKS_STD) {
      deck.push({ id: `est-${uid++}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function sortHand(hand: CardData[]): CardData[] {
  const ord: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return ord[a.suit] - ord[b.suit];
    return RANK_VAL[b.rank] - RANK_VAL[a.rank];
  });
}

function strength(card: CardData, lead: Suit | null, trump: TrumpChoice): number {
  const v = RANK_VAL[card.rank] ?? 0;
  if (trump !== 'sans' && card.suit === trump) return 200 + v;
  if (lead && card.suit === lead) return 100 + v;
  return v;
}

function estimateHandBid(hand: CardData[], trump: TrumpChoice): number {
  let est = 0;
  for (const c of hand) {
    if (c.rank === 'A') est += 1;
    else if (c.rank === 'K') est += 0.65;
    else if (c.rank === 'Q' && trump !== 'sans' && c.suit === trump) est += 0.7;
    else if (trump !== 'sans' && c.suit === trump) est += 0.25;
  }
  return Math.max(0, Math.min(8, Math.round(est)));
}

function getPlayable(hand: CardData[], lead: Suit | null): CardData[] {
  if (!lead) return hand;
  const same = hand.filter((c) => c.suit === lead);
  return same.length > 0 ? same : hand;
}

export const EstimationGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [phase, setPhase] = useState<'bidding' | 'playing' | 'round_end'>('bidding');
  const [totalRounds, setTotalRounds] = useState<number>(5); // 5 quick or 18 official Jawaker
  const [roundNo, setRoundNo] = useState<number>(1);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [hands, setHands] = useState<CardData[][]>([[], [], [], []]);
  const [bids, setBids] = useState<number[]>([0, 0, 0, 0]);
  const [dashCalled, setDashCalled] = useState<boolean[]>([false, false, false, false]);
  const [wonTricks, setWonTricks] = useState<number[]>([0, 0, 0, 0]);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [trump, setTrump] = useState<TrumpChoice>('sans');
  const [selectedBid, setSelectedBid] = useState<number>(2);
  const [trick, setTrick] = useState<TrickPlay[]>([]);
  const [leadSuit, setLeadSuit] = useState<Suit | null>(null);
  const [turn, setTurn] = useState<number>(0);
  const [status, setStatus] = useState<string>('');

  useMatchEvidence(
    {
      gameState, phase, totalRounds, roundNo, multiplier, hands, bids, dashCalled,
      wonTricks, scores, trump, selectedBid, trick, leadSuit, turn, status,
    },
    'حالة التخمينة'
  );

  const isMandatoryRound = useCallback(
    (rNo: number) => totalRounds === 18 && rNo > 13,
    [totalRounds]
  );

  const startRound = useCallback(
    (rNo: number, resetMatch: boolean) => {
      const d = createDeck52();
      const newHands = [0, 1, 2, 3].map((s) => sortHand(d.slice(s * 13, s * 13 + 13)));
      setHands(newHands);
      setTrick([]);
      setLeadSuit(null);
      setWonTricks([0, 0, 0, 0]);
      setDashCalled([false, false, false, false]);
      setTurn(0);
      setRoundNo(rNo);
      if (resetMatch) {
        setScores([0, 0, 0, 0]);
        setMultiplier(1);
      }
      if (totalRounds === 18 && rNo > 13) {
        const forced = MANDATORY_TRUMPS[rNo - 14];
        setTrump(forced);
        setStatus(`جولة الصعايدة (${toArabicDigits(rNo)}/١٨): القطوع إجباري ${trumpLabel(forced)}`);
      } else {
        setTrump('spades');
        setStatus('حدد طلبك (كول) أو أعلن داش كول (٠) ثم اختر القطوع.');
      }
      setPhase('bidding');
      setGameState('PLAYING');
      sound.cardFlip();
    },
    [totalRounds]
  );

  const startMatch = useCallback(() => startRound(1, true), [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const handleLockBid = useCallback(
    (bidAmt: number, isDashCall: boolean) => {
      const botBids = [1, 2, 3].map((s) => estimateHandBid(hands[s], trump));
      const allBids = [bidAmt, ...botBids];
      setBids(allBids);
      setDashCalled([isDashCall, false, false, false]);
      setPhase('playing');
      setTurn(0);
      setStatus(
        isDashCall
          ? `أعلنت داش كول (٠)! تجنّب أكل أي لمّة في جولة ${trumpLabel(trump)}`
          : `طلبك: ${toArabicDigits(bidAmt)} · القطوع: ${trumpLabel(trump)}`
      );
      sound.click();
    },
    [hands, trump]
  );

  const finishRound = useCallback(
    (finalWon: number[]) => {
      let anyWinner = false;
      const deltas = [0, 0, 0, 0];
      for (let s = 0; s < 4; s++) {
        const hit = finalWon[s] === bids[s];
        if (hit) {
          anyWinner = true;
          if (bids[s] === 0) deltas[s] = (dashCalled[s] ? 30 : 25) * multiplier;
          else deltas[s] = (10 + bids[s]) * multiplier;
        } else {
          const diff = Math.abs(finalWon[s] - bids[s]);
          deltas[s] = -(bids[s] === 0 ? (dashCalled[s] ? 25 : 15) : diff * 5) * multiplier;
        }
      }
      if (!anyWinner) {
        setMultiplier((m) => Math.min(4, m * 2));
        setStatus('لم يحقق أحد طلبه! الجولة القادمة مضاعفة ×٢.');
      } else {
        setMultiplier(1);
        setStatus(`نهاية الجولة ${toArabicDigits(roundNo)} — حققت ${toArabicDigits(finalWon[0])} من ${toArabicDigits(bids[0])}.`);
      }
      const nextScores = scores.map((sc, i) => sc + deltas[i]);
      setScores(nextScores);
      onScoreUpdate?.(nextScores[0]);

      if (roundNo >= totalRounds) {
        const maxS = Math.max(...nextScores);
        const won = nextScores[0] === maxS;
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(nextScores[0], won);
      } else {
        setPhase('round_end');
        sound.trickWin(false);
      }
    },
    [bids, dashCalled, multiplier, onGameComplete, onScoreUpdate, roundNo, scores, totalRounds]
  );

  const commitPlay = useCallback(
    (seat: number, card: CardData) => {
      const nextHand = hands[seat].filter((c) => c.id !== card.id);
      const nextHands = hands.map((h, i) => (i === seat ? nextHand : h));
      const nextLead = leadSuit ?? card.suit;
      const nextTrick = [...trick, { seat, card }];
      setHands(nextHands);
      setLeadSuit(nextLead);
      setTrick(nextTrick);
      sound.cardPlay();

      if (nextTrick.length === 4) {
        let winPlay = nextTrick[0];
        let best = strength(winPlay.card, nextLead, trump);
        for (const p of nextTrick.slice(1)) {
          const st = strength(p.card, nextLead, trump);
          if (st > best) {
            best = st;
            winPlay = p;
          }
        }
        const nextWon = wonTricks.map((w, i) => (i === winPlay.seat ? w + 1 : w));
        setWonTricks(nextWon);
        setStatus(`${SEAT_NAMES[winPlay.seat]} أكل اللمّة!`);
        sound.trickWin();
        if (winPlay.seat === 0) {
          triggerMajorMoveFx({
            kind: 'trick_win',
            title: 'أكلت اللمّة!',
            subtitle: 'تقدّم نحو طلبك',
            color: '#F5C542',
            accentColor: '#34D399',
          });
        }
        window.setTimeout(() => {
          setTrick([]);
          setLeadSuit(null);
          if (nextWon.reduce((a, b) => a + b, 0) >= 13) {
            finishRound(nextWon);
          } else {
            setTurn(winPlay.seat);
          }
        }, 620);
      } else {
        setTurn((seat + 1) % 4);
      }
    },
    [finishRound, hands, leadSuit, trick, trump, wonTricks]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'playing' || turn === 0 || trick.length === 4) return;
    const t = window.setTimeout(() => {
      const playable = getPlayable(hands[turn], leadSuit);
      const needMore = wonTricks[turn] < bids[turn];
      const sorted = [...playable].sort((a, b) =>
        needMore
          ? strength(b, leadSuit, trump) - strength(a, leadSuit, trump)
          : strength(a, leadSuit, trump) - strength(b, leadSuit, trump)
      );
      if (sorted[0]) commitPlay(turn, sorted[0]);
    }, 480);
    return () => window.clearTimeout(t);
  }, [bids, commitPlay, gameState, hands, leadSuit, phase, trick.length, trump, turn, wonTricks]);

  const playableSet = useMemo(
    () => new Set(getPlayable(hands[0], leadSuit).map((c) => c.id)),
    [hands, leadSuit]
  );
  const humanTurnActive = gameState === 'PLAYING' && phase === 'playing' && turn === 0 && trick.length < 4;
  const { progress } = useTurnDecisionTimer({
    active: humanTurnActive,
    turnKey: `${roundNo}-${trick.length}-${hands[0].length}`,
    onTimeout: () => {
      if (!humanTurnActive) return;
      const first = getPlayable(hands[0], leadSuit)[0];
      if (first) commitPlay(0, first);
    },
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col items-center justify-center text-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Award className="w-4 h-4 text-[#E9AE3B]" />
            <span>٤ لاعبين (فردي بدون شراكة) · قوانين جواكر الرسمية</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            إستميشن (Estimation)
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            قدّر عدد لمّاتك بدقة قبل كل جولة أو أعلن «داش كول» (٠). ترتيب القطوع: صنز ثم سبيت ثم هاص ثم ديناري ثم شيريا. تتضمن نسخة الـ ١٨ جولة آخر ٥ جولات صعايدة إجبارية!
          </p>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#072919]/85 border border-white/15 text-xs">
            {[
              { n: 5, label: 'سريعة (٥ جولات)' },
              { n: 18, label: 'رسمية (١٨ جولة + صعايدة)' },
            ].map((opt) => (
              <button
                key={opt.n}
                type="button"
                onClick={() => setTotalRounds(opt.n)}
                className={`px-3.5 py-2 rounded-lg font-bold ${
                  totalRounds === opt.n ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={startMatch}
            className="block mx-auto px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
          >
            ابدأ الإستميشن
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
      {/* Individual Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          {SEAT_NAMES.map((nm, i) => (
            <span key={nm} className={i === 0 ? 'text-[#FDE68A] font-extrabold' : 'text-slate-200'}>
              {nm}: <strong className="font-mono">{toArabicDigits(scores[i])}</strong>
            </span>
          ))}
        </div>
        <div className="text-emerald-200/85">
          جولة {toArabicDigits(roundNo)}/{toArabicDigits(totalRounds)} · {trumpLabel(trump)}
          {multiplier > 1 && <span className="text-amber-300 font-bold mr-1">×{toArabicDigits(multiplier)}</span>}
        </div>
      </div>

      {/* Opponents */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
        {[1, 2, 3].map((s) => (
          <PlayerSeatFrame
            key={s}
            name={SEAT_NAMES[s]}
            isTurn={phase === 'playing' && turn === s}
            timerProgress={turn === s ? 0.7 : 0}
            avatar="bot"
            subText={`لمّات: ${toArabicDigits(wonTricks[s])}/${phase === 'bidding' ? '؟' : toArabicDigits(bids[s])}`}
            compact
            showAchievements={false}
          />
        ))}
      </div>

      {/* Center */}
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        {phase === 'bidding' && (
          <div className="bg-[#0B1117]/92 border border-[#D99B26]/50 rounded-2xl p-4 space-y-3 text-center max-w-md w-full">
            <p className="text-sm font-extrabold text-[#FDE68A]">
              {isMandatoryRound(roundNo) ? `جولة الصعايدة الإجبارية — ${trumpLabel(trump)}` : 'اختر القطوع وطلبك'}
            </p>
            {!isMandatoryRound(roundNo) && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
                {(['sans', 'spades', 'hearts', 'diamonds', 'clubs'] as TrumpChoice[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTrump(t)}
                    className={`px-2.5 py-1.5 rounded-lg border font-bold ${
                      trump === t
                        ? 'bg-[#D99B26] border-[#E9AE3B] text-[#0B1117]'
                        : 'bg-[#131B24] border-white/15 text-slate-200'
                    }`}
                  >
                    {trumpLabel(t)}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-center gap-2 text-xs">
              <span className="text-slate-300">الطلب:</span>
              <input
                type="range"
                min={0}
                max={13}
                value={selectedBid}
                onChange={(e) => setSelectedBid(Number(e.target.value))}
                className="accent-[#D99B26]"
              />
              <span className="font-mono text-base font-extrabold text-[#FDE68A] w-6">
                {toArabicDigits(selectedBid)}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleLockBid(selectedBid, false)}
                className="px-5 py-2 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold"
              >
                تأكيد الطلب ({toArabicDigits(selectedBid)})
              </button>
              <button
                type="button"
                onClick={() => handleLockBid(0, true)}
                className="px-4 py-2 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white font-extrabold"
              >
                داش كول (٠)
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 min-h-[100px]">
          {trick.map((p) => (
            <div key={p.seat} className="flex flex-col items-center gap-1">
              <PlayingCard card={p.card} size="md" animateLand />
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
          subText={`لمّاتك: ${toArabicDigits(wonTricks[0])}/${phase === 'bidding' ? '؟' : toArabicDigits(bids[0])}`}
          compact
        />
      </div>

      {phase === 'round_end' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-sm w-full p-5 text-center space-y-4">
            <h3 className="font-display text-xl font-extrabold text-white">نهاية الجولة {toArabicDigits(roundNo)}</h3>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              {SEAT_NAMES.map((nm, i) => (
                <div key={nm} className="bg-[#0B1117] border border-white/10 rounded-lg p-2">
                  <p className="font-bold text-slate-200">{nm}</p>
                  <p className="font-mono text-[#FDE68A] font-extrabold">{toArabicDigits(scores[i])}</p>
                </div>
              ))}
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
              {scores[0] === Math.max(...scores) ? 'مبروك! تصدرت الإستميشن' : 'انتهت المباراة'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#E9AE3B] tabular-nums">
              نتيجتك: {toArabicDigits(scores[0])}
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

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, ShieldAlert, Users } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import {
  ALL_SUITS,
  CardData,
  CardHand,
  PlayingCard,
  Suit,
  SUIT_SYMBOLS,
} from './PlayingCard';
import { PlayerSeatFrame, useTurnDecisionTimer } from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';

// Authentic Jawaker Bint Al-Sbeet / Leekha (بنت السبيت / الليخة)
// - 4 players: individual (بنت السبيت) OR partnership 2v2 (الليخة)
// - 52 cards, 13 cards each, counter-clockwise turns
// - Pass 3 cards before round starts (alternating left/right)
// - Double (تدبيل) option for Q♠ and 10♦ (if both doubled, Hearts double too!)
// - Penalties: Q♠ = 13 (26 doubled), 10♦ = 10 (20 doubled), each ♥ = 1 (2 if both doubled)
// - Optional Minus (-) declaration: -10 if 0 penalties taken, doubled penalties if violated
// - Ends when a player/team reaches 101 (or 151) points — LOWEST score wins!

type ModeType = 'individual' | 'leekha_team';
interface TrickPlay {
  seat: number;
  card: CardData;
}

const RANKS_STD = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS_STD.map((r, i) => [r, i + 2]));
const SEAT_NAMES_IND = ['أنت', 'اليمين', 'المقابل', 'اليسار'];
const SEAT_NAMES_TEAM = ['أنت', 'اليمين', 'خويك', 'اليسار'];

const isQSpades = (c: CardData) => c.suit === 'spades' && c.rank === 'Q';
const is10Diamonds = (c: CardData) => c.suit === 'diamonds' && c.rank === '10';
const isHeart = (c: CardData) => c.suit === 'hearts';

function createDeck52(): CardData[] {
  const deck: CardData[] = [];
  let uid = 0;
  for (const suit of ALL_SUITS) {
    for (const rank of RANKS_STD) {
      deck.push({ id: `bs-${uid++}`, suit, rank });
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

function getPlayable(hand: CardData[], lead: Suit | null): CardData[] {
  if (!lead) return hand;
  const same = hand.filter((c) => c.suit === lead);
  return same.length > 0 ? same : hand;
}

function trickPenalty(cards: CardData[], doubledQ: boolean, doubled10: boolean): number {
  let pts = 0;
  const heartsMult = doubledQ && doubled10 ? 2 : 1;
  for (const c of cards) {
    if (isQSpades(c)) pts += doubledQ ? 26 : 13;
    else if (is10Diamonds(c)) pts += doubled10 ? 20 : 10;
    else if (isHeart(c)) pts += heartsMult;
  }
  return pts;
}

export const BintAlSbeetGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<ModeType>('individual');
  const [targetScore, setTargetScore] = useState<number>(101);
  const [phase, setPhase] = useState<'pass' | 'double' | 'playing' | 'round_end'>('pass');
  const [hands, setHands] = useState<CardData[][]>([[], [], [], []]);
  const [passSelected, setPassSelected] = useState<Set<string>>(new Set());
  const [doubledQ, setDoubledQ] = useState<boolean>(false);
  const [doubled10, setDoubled10] = useState<boolean>(false);
  const [minusDeclared, setMinusDeclared] = useState<boolean>(false);
  const [roundPenalties, setRoundPenalties] = useState<number[]>([0, 0, 0, 0]);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [teamScores, setTeamScores] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [roundNo, setRoundNo] = useState<number>(1);
  const [trick, setTrick] = useState<TrickPlay[]>([]);
  const [leadSuit, setLeadSuit] = useState<Suit | null>(null);
  const [turn, setTurn] = useState<number>(0);
  const [status, setStatus] = useState<string>('');

  useMatchEvidence(
    {
      gameState, mode, targetScore, phase, hands, passSelected, doubledQ, doubled10,
      minusDeclared, roundPenalties, scores, teamScores, roundNo, trick, leadSuit, turn, status,
    },
    'حالة بنت السبعة'
  );

  const seatNames = mode === 'leekha_team' ? SEAT_NAMES_TEAM : SEAT_NAMES_IND;
  const passDir = roundNo % 2 === 1 ? 'اليسار' : 'اليمين';

  const startRound = useCallback((rNo: number, resetMatch: boolean) => {
    const d = createDeck52();
    const newHands = [0, 1, 2, 3].map((s) => sortHand(d.slice(s * 13, s * 13 + 13)));
    setHands(newHands);
    setPassSelected(new Set());
    setDoubledQ(false);
    setDoubled10(false);
    setMinusDeclared(false);
    setRoundPenalties([0, 0, 0, 0]);
    setTrick([]);
    setLeadSuit(null);
    setTurn(0);
    setRoundNo(rNo);
    if (resetMatch) {
      setScores([0, 0, 0, 0]);
      setTeamScores({ A: 0, B: 0 });
    }
    setPhase('pass');
    setGameState('PLAYING');
    setStatus(`اختر ٣ أوراق لتمريرها إلى ${rNo % 2 === 1 ? 'اليسار' : 'اليمين'}.`);
    sound.cardFlip();
  }, []);

  const startMatch = useCallback(() => startRound(1, true), [startRound]);

  useEffect(() => {
    if (restartKey > 0) startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const togglePassCard = useCallback((id: string) => {
    if (phase !== 'pass') return;
    sound.click();
    setPassSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 3) next.add(id);
      return next;
    });
  }, [phase]);

  const handleConfirmPass = useCallback(() => {
    if (phase !== 'pass' || passSelected.size !== 3) return;
    const shift = roundNo % 2 === 1 ? 3 : 1; // left or right
    const outgoing: CardData[][] = [
      hands[0].filter((c) => passSelected.has(c.id)),
      ...[1, 2, 3].map((s) =>
        [...hands[s]]
          .sort((a, b) => {
            const pa = isQSpades(a) ? 30 : is10Diamonds(a) ? 20 : isHeart(a) ? 10 : RANK_VAL[a.rank];
            const pb = isQSpades(b) ? 30 : is10Diamonds(b) ? 20 : isHeart(b) ? 10 : RANK_VAL[b.rank];
            return pb - pa;
          })
          .slice(0, 3)
      ),
    ];
    const nextHands = hands.map((h, s) => {
      const dropIds = new Set(outgoing[s].map((c) => c.id));
      const sender = (s - shift + 4) % 4;
      return sortHand([...h.filter((c) => !dropIds.has(c.id)), ...outgoing[sender]]);
    });
    setHands(nextHands);
    setPassSelected(new Set());
    setPhase('double');
    setStatus('مرحلة التدبيل والماينس: يمكنك تدبيل Q♠ أو 10♦ أو إعلان ماينس (-١٠).');
    sound.cardPlay();
  }, [hands, passSelected, phase, roundNo]);

  const finishRound = useCallback(
    (pen: number[]) => {
      const adjusted = [...pen];
      if (minusDeclared) {
        if (adjusted[0] === 0) adjusted[0] = -10;
        else adjusted[0] *= 2;
      }
      if (mode === 'leekha_team') {
        const nextA = teamScores.A + adjusted[0] + adjusted[2];
        const nextB = teamScores.B + adjusted[1] + adjusted[3];
        setTeamScores({ A: nextA, B: nextB });
        onScoreUpdate?.(Math.max(0, 150 - nextA));
        if (nextA >= targetScore || nextB >= targetScore) {
          const won = nextA <= nextB;
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(Math.max(0, 150 - nextA), won);
        } else {
          setPhase('round_end');
          sound.trickWin(false);
        }
      } else {
        const nextScores = scores.map((sc, i) => sc + adjusted[i]);
        setScores(nextScores);
        onScoreUpdate?.(Math.max(0, 150 - nextScores[0]));
        if (Math.max(...nextScores) >= targetScore) {
          const minS = Math.min(...nextScores);
          const won = nextScores[0] === minS;
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(Math.max(0, 150 - nextScores[0]), won);
        } else {
          setPhase('round_end');
          sound.trickWin(false);
        }
      }
    },
    [minusDeclared, mode, onGameComplete, onScoreUpdate, scores, targetScore, teamScores.A, teamScores.B]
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
        for (const p of nextTrick.slice(1)) {
          if (p.card.suit === nextLead && RANK_VAL[p.card.rank] > RANK_VAL[winPlay.card.rank]) {
            winPlay = p;
          }
        }
        const pts = trickPenalty(nextTrick.map((p) => p.card), doubledQ, doubled10);
        const nextPen = roundPenalties.map((val, i) => (i === winPlay.seat ? val + pts : val));
        setRoundPenalties(nextPen);
        setStatus(
          pts > 0
            ? `${seatNames[winPlay.seat]} أكل اللمّة (+${toArabicDigits(pts)} عقوبة)!`
            : `${seatNames[winPlay.seat]} أكل لمّة نظيفة.`
        );
        sound.trickWin();
        window.setTimeout(() => {
          setTrick([]);
          setLeadSuit(null);
          if (nextHands[0].length === 0) finishRound(nextPen);
          else setTurn(winPlay.seat);
        }, 620);
      } else {
        setTurn((seat + 1) % 4);
      }
    },
    [doubled10, doubledQ, finishRound, hands, leadSuit, roundPenalties, seatNames, trick]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'playing' || turn === 0 || trick.length === 4) return;
    const t = window.setTimeout(() => {
      const playable = getPlayable(hands[turn], leadSuit);
      // Bots avoid eating penalty cards
      const safe = playable.sort((a, b) => {
        const offSuitBonusA = leadSuit && a.suit !== leadSuit && (isQSpades(a) || is10Diamonds(a)) ? -100 : 0;
        const offSuitBonusB = leadSuit && b.suit !== leadSuit && (isQSpades(b) || is10Diamonds(b)) ? -100 : 0;
        if (offSuitBonusA !== offSuitBonusB) return offSuitBonusA - offSuitBonusB;
        return RANK_VAL[a.rank] - RANK_VAL[b.rank];
      });
      if (safe[0]) commitPlay(turn, safe[0]);
    }, 460);
    return () => window.clearTimeout(t);
  }, [commitPlay, gameState, hands, leadSuit, phase, trick.length, turn]);

  const hasQ = useMemo(() => hands[0].some(isQSpades), [hands]);
  const has10 = useMemo(() => hands[0].some(is10Diamonds), [hands]);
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
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>٥٢ ورقة · تمرير ٣ أوراق · تدبيل وماينس · قوانين جواكر</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            بنت السبيت / الليخة
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            تجنب أكل أوراق العقوبة: <strong>بنت السبيت (Q♠ = ١٣)</strong>، <strong>عشرة الديناري (10♦ = ١٠)</strong>، و<strong>الهاص (♥ = ١ لكل ورقة)</strong>. صاحب أقل مجموع نقاط عند وصول أحدهم إلى السقف هو الفائز!
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#072919]/85 border border-white/15">
              <button
                type="button"
                onClick={() => setMode('individual')}
                className={`px-3.5 py-1.5 rounded-lg font-bold ${mode === 'individual' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100'}`}
              >
                بنت السبيت (فردي)
              </button>
              <button
                type="button"
                onClick={() => setMode('leekha_team')}
                className={`px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 ${mode === 'leekha_team' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-emerald-100'}`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>الليخة (شراكة ٢×٢)</span>
              </button>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#072919]/85 border border-white/15">
              {[101, 151].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTargetScore(t)}
                  className={`px-3 py-1.5 rounded-lg font-bold ${targetScore === t ? 'bg-rose-500 text-white' : 'text-emerald-100'}`}
                >
                  سقف {toArabicDigits(t)}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={startMatch}
            className="block mx-auto px-9 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold rounded-xl shadow-lg"
          >
            ابدأ اللعب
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
      {/* Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#072919]/85 border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums">
        {mode === 'leekha_team' ? (
          <div className="flex items-center gap-3">
            <span>فريقنا: <strong className="text-[#FDE68A] font-mono">{toArabicDigits(teamScores.A)}</strong></span>
            <span className="text-white/25">|</span>
            <span>الخصوم: <strong className="text-white font-mono">{toArabicDigits(teamScores.B)}</strong></span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {seatNames.map((nm, i) => (
              <span key={nm} className={i === 0 ? 'text-[#FDE68A] font-extrabold' : 'text-slate-200'}>
                {nm}: <strong className="font-mono">{toArabicDigits(scores[i])}</strong>
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-emerald-200/85">
          <span>جولة {toArabicDigits(roundNo)}</span>
          {doubledQ && <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">Q♠ مدبل</span>}
          {doubled10 && <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">10♦ مدبل</span>}
          {minusDeclared && <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">ماينس -١٠</span>}
        </div>
      </div>

      {/* Opponents */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
        {[1, 2, 3].map((s) => (
          <PlayerSeatFrame
            key={s}
            name={seatNames[s]}
            isTurn={phase === 'playing' && turn === s}
            timerProgress={turn === s ? 0.7 : 0}
            avatar={mode === 'leekha_team' && s === 2 ? 'player' : 'bot'}
            subText={`عقوبة الجولة: ${toArabicDigits(roundPenalties[s])}`}
            compact
            showAchievements={false}
          />
        ))}
      </div>

      {/* Center */}
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        {phase === 'pass' && (
          <button
            type="button"
            disabled={passSelected.size !== 3}
            onClick={handleConfirmPass}
            className={`px-5 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm ${
              passSelected.size === 3
                ? 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                : 'bg-white/10 text-slate-400 cursor-not-allowed'
            }`}
          >
            تمرير ٣ أوراق إلى {passDir} ({toArabicDigits(passSelected.size)}/٣)
          </button>
        )}

        {phase === 'double' && (
          <div className="bg-[#0B1117]/92 border border-[#D99B26]/50 rounded-2xl p-4 space-y-3 text-center max-w-md w-full">
            <p className="text-sm font-extrabold text-[#FDE68A]">التدبيل وإعلان الماينس</p>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              {hasQ && (
                <button
                  type="button"
                  onClick={() => setDoubledQ((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg border font-bold ${
                    doubledQ ? 'bg-rose-600 border-rose-400 text-white' : 'bg-[#131B24] border-white/15 text-rose-200'
                  }`}
                >
                  تدبيل Q{SUIT_SYMBOLS.spades} (٢٦)
                </button>
              )}
              {has10 && (
                <button
                  type="button"
                  onClick={() => setDoubled10((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg border font-bold ${
                    doubled10 ? 'bg-amber-600 border-amber-400 text-white' : 'bg-[#131B24] border-white/15 text-amber-200'
                  }`}
                >
                  تدبيل 10{SUIT_SYMBOLS.diamonds} (٢٠)
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinusDeclared((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border font-bold ${
                  minusDeclared ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-[#131B24] border-white/15 text-emerald-200'
                }`}
              >
                إعلان ماينس (-١٠)
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPhase('playing');
                setStatus('بدأت الجولة — تجنب أكل بنت السبيت وعشرة الديناري والهاص!');
                sound.click();
              }}
              className="px-6 py-2 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm"
            >
              ابدأ اللعب الآن
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 min-h-[100px]">
          {trick.map((p) => (
            <div key={p.seat} className="flex flex-col items-center gap-1">
              <PlayingCard
                card={p.card}
                size="md"
                badge={
                  isQSpades(p.card)
                    ? doubledQ ? '٢٦' : '١٣'
                    : is10Diamonds(p.card)
                    ? doubled10 ? '٢٠' : '١٠'
                    : undefined
                }
              />
              <span className="text-[10px] text-emerald-100/90 font-bold">{seatNames[p.seat]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Player Hand */}
      <div className="flex flex-col items-center gap-2 pt-2 border-t border-white/10">
        <CardHand count={hands[0]?.length ?? 0} cardSize="md">
          {(hands[0] ?? []).map((card) => {
            const isPassing = phase === 'pass';
            const canPlay = humanTurnActive && playableSet.has(card.id);
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                selected={isPassing && passSelected.has(card.id)}
                playable={isPassing || canPlay}
                disabled={humanTurnActive && !canPlay}
                badge={isQSpades(card) ? 'Q♠' : is10Diamonds(card) ? '10♦' : undefined}
                onClick={
                  isPassing
                    ? () => togglePassCard(card.id)
                    : canPlay
                    ? () => commitPlay(0, card)
                    : undefined
                }
              />
            );
          })}
        </CardHand>

        <PlayerSeatFrame
          name="أنت"
          isTurn={humanTurnActive || phase === 'pass'}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={`عقوبة الجولة: ${toArabicDigits(roundPenalties[0])}`}
          compact
        />
      </div>

      {phase === 'round_end' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-[#D99B26]/45 rounded-2xl max-w-sm w-full p-5 text-center space-y-4">
            <h3 className="font-display text-xl font-extrabold text-white">نهاية الجولة {toArabicDigits(roundNo)}</h3>
            <p className="text-xs text-slate-300">الأقل نقاطاً هو المتصدر!</p>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              {mode === 'leekha_team' ? (
                <>
                  <div className="bg-[#0B1117] border border-emerald-500/30 rounded-lg p-2.5">
                    <p className="font-bold text-emerald-300">فريقنا</p>
                    <p className="font-mono text-lg font-extrabold text-[#FDE68A]">{toArabicDigits(teamScores.A)}</p>
                  </div>
                  <div className="bg-[#0B1117] border border-white/10 rounded-lg p-2.5">
                    <p className="font-bold text-slate-200">الخصوم</p>
                    <p className="font-mono text-lg font-extrabold text-white">{toArabicDigits(teamScores.B)}</p>
                  </div>
                </>
              ) : (
                seatNames.map((nm, i) => (
                  <div key={nm} className="bg-[#0B1117] border border-white/10 rounded-lg p-2">
                    <p className="font-bold text-slate-200">{nm}</p>
                    <p className="font-mono text-[#FDE68A] font-extrabold">{toArabicDigits(scores[i])}</p>
                  </div>
                ))
              )}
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
              {mode === 'leekha_team'
                ? teamScores.A <= teamScores.B ? 'مبروك! فاز فريقكم بالليخة' : 'انتهت الليخة'
                : scores[0] === Math.min(...scores) ? 'مبروك! فزت بأقل نقاط في بنت السبيت' : 'انتهت بنت السبيت'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#E9AE3B] tabular-nums">
              {mode === 'leekha_team'
                ? `${toArabicDigits(teamScores.A)} مقابل ${toArabicDigits(teamScores.B)}`
                : `${toArabicDigits(scores[0])} نقطة`}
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

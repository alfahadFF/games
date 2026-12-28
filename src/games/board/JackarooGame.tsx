import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, PlayingCard } from '../cards/PlayingCard';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// 4-player Jackaroo: 40-cell circular track + 4 home cells per seat
const TRACK_LEN = 40;
const BASE_CELLS = [0, 10, 20, 30];
const SEAT_COLORS = ['#DC2626', '#16A34A', '#EAB308', '#2563EB'];
const PARTNER_SEAT_NAMES = ['أنت', 'اليمين', 'خويك', 'اليسار'];
const SOLO_SEAT_NAMES = ['أنت', 'اليمين', 'المقابل', 'اليسار'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
type JackarooMode = 'partnership' | 'solo';

function buildDeck(): CardData[] {
  const deck: CardData[] = [];
  for (const s of ALL_SUITS) {
    for (const r of RANKS) deck.push({ id: `${s}-${r}`, suit: s, rank: r });
  }
  return deck.sort(() => Math.random() - 0.5);
}

// Marble pos: -1 = base, 0..39 = relative steps along track from player's start, 40..43 = home safe
export const JackarooGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<JackarooMode>('partnership');
  const isPartnership = playMode === 'partnership';
  const seatNames = isPartnership ? PARTNER_SEAT_NAMES : SOLO_SEAT_NAMES;

  const [marbles, setMarbles] = useState<number[][]>([
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
  ]);
  const [hands, setHands] = useState<CardData[][]>([[], [], [], []]);
  const [deck, setDeck] = useState<CardData[]>([]);
  const [turn, setTurn] = useState(0);
  const [selectedCard, setSelectedCard] = useState<CardData | null>(null);
  const [status, setStatus] = useState('');
  const [winnerResult, setWinnerResult] = useState<{ kind: 'us' | 'them' | 'solo'; seat?: number } | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const dealHands = useCallback((d: CardData[]) => {
    const src = d.length >= 16 ? d : buildDeck();
    setHands([src.slice(0, 4), src.slice(4, 8), src.slice(8, 12), src.slice(12, 16)]);
    setDeck(src.slice(16));
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const d = buildDeck();
    setMarbles([
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ]);
    dealHands(d);
    setTurn(0);
    setSelectedCard(null);
    setWinnerResult(null);
    setStatus('دورك — اختر ورقة ثم اختر حجراً لتحريكه (A أو K لإخراج حجر)');
    setGameState('PLAYING');
    sound.cardFlip();
  }, [dealHands]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const cardSteps = (rank: string): number => {
    if (rank === 'A') return 1;
    if (rank === '4') return -4;
    if (rank === 'J' || rank === 'Q' || rank === 'K') return rank === 'K' ? 13 : rank === 'Q' ? 12 : 11;
    return Number(rank);
  };

  const canApplyCardToMarble = (prog: number, card: CardData): boolean => {
    if (prog === -1) return card.rank === 'A' || card.rank === 'K';
    if (card.rank === '4') return prog >= 4 && prog <= 39;
    const step = cardSteps(card.rank);
    return prog + step <= 43;
  };

  const playMarbleMove = useCallback(
    (player: number, card: CardData, marbleIdx: number | 'burn') => {
      const nextHands = hands.map((h) => [...h]);
      nextHands[player] = nextHands[player].filter((c) => c.id !== card.id);
      const nextMarbles = marbles.map((m) => [...m]);

      if (marbleIdx === 'burn') {
        sound.click();
        setStatus(`${seatNames[player]} حرق ورقة ${card.rank}`);
      } else {
        const cur = nextMarbles[player][marbleIdx];
        const nextProg = cur === -1 ? 0 : cur + cardSteps(card.rank);
        nextMarbles[player][marbleIdx] = nextProg;

        // Capture opponent on track (protect partner's marbles in partnership mode)
        if (nextProg >= 0 && nextProg < 40) {
          const abs = (BASE_CELLS[player] + nextProg) % TRACK_LEN;
          for (let op = 0; op < 4; op++) {
            if (op === player) continue;
            if (isPartnership && op % 2 === player % 2) continue;
            for (let oi = 0; oi < 4; oi++) {
              const opProg = nextMarbles[op][oi];
              if (opProg >= 0 && opProg < 40 && (BASE_CELLS[op] + opProg) % TRACK_LEN === abs) {
                nextMarbles[op][oi] = -1;
              }
            }
          }
        }
        sound.cardPlay();
        setStatus(`${seatNames[player]} حرّك حجراً بالورقة ${card.rank}`);
      }

      setMarbles(nextMarbles);
      setSelectedCard(null);

      // Win check: team 0+2 vs 1+3 in partnership, or first solo player with all 4 home
      if (isPartnership) {
        const usWon = nextMarbles[0].every((p) => p >= 40) && nextMarbles[2].every((p) => p >= 40);
        const themWon = nextMarbles[1].every((p) => p >= 40) && nextMarbles[3].every((p) => p >= 40);
        if (usWon || themWon) {
          setHands(nextHands);
          setWinnerResult({ kind: usWon ? 'us' : 'them' });
          setGameState('GAME_OVER');
          if (usWon) {
            sound.victory();
            onGameComplete(400, true);
          } else {
            sound.gameOver();
            onGameComplete(0, false);
          }
          return;
        }
      } else {
        const soloWinner = [0, 1, 2, 3].find((s) => nextMarbles[s].every((p) => p >= 40));
        if (soloWinner !== undefined) {
          setHands(nextHands);
          setWinnerResult({ kind: 'solo', seat: soloWinner });
          setGameState('GAME_OVER');
          const won = soloWinner === 0;
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(won ? 400 : 0, won);
          return;
        }
      }

      // Redeal if all hands empty
      if (nextHands.every((h) => h.length === 0)) {
        dealHands(deck);
      } else {
        setHands(nextHands);
      }

      const nextTurn = (player + 1) % 4;
      setTurn(nextTurn);
    },
    [dealHands, deck, hands, isPartnership, marbles, onGameComplete, seatNames]
  );

  // Bot turn
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0) return;
    timerRef.current = window.setTimeout(() => {
      const botHand = hands[turn];
      if (botHand.length === 0) {
        setTurn((turn + 1) % 4);
        return;
      }
      for (const card of botHand) {
        for (let mi = 0; mi < 4; mi++) {
          if (canApplyCardToMarble(marbles[turn][mi], card)) {
            playMarbleMove(turn, card, mi);
            return;
          }
        }
      }
      playMarbleMove(turn, botHand[0], 'burn');
    }, 520);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [gameState, hands, marbles, playMarbleMove, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <h2 className="text-3xl font-extrabold text-white">جاكارو الخليجية</h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              أخرج أحجارك بالورقة A أو K، حرّكها بعدد الورقة، وارجع ٤ خطوات بالورقة 4 لإدخال جميع أحجارك إلى البيت قبل المنافسين.
            </p>
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1 p-1 bg-[#0B1117] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setPlayMode('partnership');
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playMode === 'partnership' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300 hover:text-white'
                }`}
              >
                شراكة (فريقان)
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setPlayMode('solo');
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playMode === 'solo' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300 hover:text-white'
                }`}
              >
                فردي (كل لاعب حر)
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {isPartnership
                ? 'أنت وخويك فريق واحد؛ أحجاركما محمية من الأكل المتبادل والفوز بإدخال أحجاركما معاً.'
                : 'كل لاعب مستقل ويدافع عن نفسه؛ أول لاعب يدخل أحجاره الأربعة يفوز.'}
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg whitespace-nowrap shrink-0"
          >
            ابدأ الطاولة
          </button>
        </div>
      </div>
    );
  }

  // Circular board coordinates for 40 track spots
  const ringPoint = (absIdx: number, radius = 42) => {
    const ang = (absIdx / TRACK_LEN) * Math.PI * 2 + Math.PI / 2;
    return { x: 50 + Math.cos(ang) * radius, y: 50 + Math.sin(ang) * radius };
  };

  const homePoint = (player: number, homeStep: number) => {
    const startAng = (BASE_CELLS[player] / TRACK_LEN) * Math.PI * 2 + Math.PI / 2;
    const rad = 32 - homeStep * 5.5;
    return { x: 50 + Math.cos(startAng) * rad, y: 50 + Math.sin(startAng) * rad };
  };

  const baseSpot = (player: number, idx: number) => {
    const corners = [
      { x: 14, y: 84 },
      { x: 14, y: 16 },
      { x: 86, y: 16 },
      { x: 86, y: 84 },
    ][player];
    const ox = (idx % 2) * 5 - 2.5;
    const oy = Math.floor(idx / 2) * 5 - 2.5;
    return { x: corners.x + ox, y: corners.y + oy };
  };

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 items-center relative">
      {/* SVG Jackaroo Board */}
      <div className="w-full max-w-[440px] mx-auto aspect-square rounded-2xl bg-[#2B1D12] border-2 border-[#D99B26]/60 p-3 relative select-none">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="50" cy="50" r="44" fill="#1E130B" stroke="#D99B26" strokeWidth="0.6" />
          {/* 40 track holes */}
          {Array.from({ length: TRACK_LEN }, (_, i) => {
            const p = ringPoint(i);
            const baseIdx = BASE_CELLS.indexOf(i);
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="1.9"
                fill={baseIdx !== -1 ? SEAT_COLORS[baseIdx] : '#0B1117'}
                stroke="#D99B26"
                strokeWidth="0.4"
              />
            );
          })}
          {/* 4 Home stretches */}
          {[0, 1, 2, 3].map((pl) =>
            [0, 1, 2, 3].map((step) => {
              const p = homePoint(pl, step);
              return (
                <circle
                  key={`h-${pl}-${step}`}
                  cx={p.x}
                  cy={p.y}
                  r="1.9"
                  fill="#0B1117"
                  stroke={SEAT_COLORS[pl]}
                  strokeWidth="0.6"
                />
              );
            })
          )}
          {/* Marbles */}
          {marbles.map((list, pl) =>
            list.map((prog, mi) => {
              const pt =
                prog === -1
                  ? baseSpot(pl, mi)
                  : prog < 40
                    ? ringPoint((BASE_CELLS[pl] + prog) % TRACK_LEN)
                    : homePoint(pl, prog - 40);
              const usable = pl === 0 && turn === 0 && selectedCard && canApplyCardToMarble(prog, selectedCard);
              return (
                <g
                  key={`m-${pl}-${mi}`}
                  onClick={() => usable && selectedCard && playMarbleMove(0, selectedCard, mi)}
                  style={{ cursor: usable ? 'pointer' : 'default' }}
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={usable ? 3.1 : 2.3}
                    fill={SEAT_COLORS[pl]}
                    stroke={usable ? '#FEF3C7' : '#FFFFFF'}
                    strokeWidth={usable ? 0.9 : 0.45}
                  />
                </g>
              );
            })
          )}
        </svg>
      </div>

      {/* Controls & Cards */}
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-[#E9AE3B]">
            {isPartnership ? 'شراكة · فريقنا (أنت وخويك) ضد اليمين واليسار' : 'فردي · كل لاعب لحاله'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
          {seatNames.map((n, i) => (
            <div
              key={`${i}-${n}`}
              className={`px-3 py-2 rounded-lg border flex items-center justify-between ${
                turn === i ? 'border-[#E9AE3B] bg-[#E9AE3B]/10' : 'border-white/10 bg-[#0B1117]'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-bold text-white">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: SEAT_COLORS[i] }} />
                {n}
              </span>
              <span className="font-mono text-slate-300">
                {toArabicDigits(marbles[i].filter((p) => p >= 40).length)} / ٤
              </span>
            </div>
          ))}
        </div>

        <p className="text-sm text-[#FEF3C7] font-medium">{status}</p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {hands[0].map((card) => (
            <PlayingCard
              key={card.id}
              card={card}
              size="lg"
              selected={selectedCard?.id === card.id}
              playable={turn === 0}
              disabled={turn !== 0}
              onClick={() => {
                sound.click();
                setSelectedCard(card);
              }}
            />
          ))}
        </div>

        {turn === 0 && selectedCard && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => playMarbleMove(0, selectedCard, 'burn')}
              className="px-5 py-2 bg-[#1A2430] hover:bg-[#243242] text-slate-200 border border-white/10 rounded-lg text-xs font-bold"
            >
              حرق الورقة المحددة ({selectedCard.rank})
            </button>
          </div>
        )}
      </div>

      {gameState === 'GAME_OVER' && winnerResult && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winnerResult.kind === 'us'
                ? 'مبروك! فاز فريقكم بالجاكارو'
                : winnerResult.kind === 'them'
                  ? 'فاز الفريق المنافس'
                  : winnerResult.seat === 0
                    ? 'مبروك! فزت بالجاكارو الفردي'
                    : `فاز ${seatNames[winnerResult.seat ?? 0]} بالجاكارو`}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              جولة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

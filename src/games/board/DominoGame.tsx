import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface DominoTile {
  id: string;
  a: number;
  b: number;
}

function makeDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}-${b}`, a, b });
    }
  }
  return tiles.sort(() => Math.random() - 0.5);
}

const PIP_POS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

const HalfPipSvg: React.FC<{ val: number }> = ({ val }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full">
    {PIP_POS[val].map(([cx, cy], i) => (
      <circle key={i} cx={cx} cy={cy} r="10.5" fill="#111827" />
    ))}
  </svg>
);

const DominoView: React.FC<{
  tile: DominoTile;
  horizontal?: boolean;
  playable?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}> = ({ tile, horizontal = false, playable = false, disabled = false, onClick }) => {
  const Tag = onClick && !disabled ? 'button' : 'div';
  return (
    <Tag
      type={onClick && !disabled ? 'button' : undefined}
      onClick={!disabled ? onClick : undefined}
      className={`bg-[#FAF8F3] border border-[#C7BFB0] rounded-lg shadow-md flex ${
        horizontal ? 'flex-row w-20 h-10' : 'flex-col w-11 h-20 sm:w-12 sm:h-22'
      } overflow-hidden shrink-0 transition-transform relative ${
        playable
          ? 'cursor-pointer hover:-translate-y-2 ring-2 ring-[#E9AE3B] brightness-105'
          : disabled
            ? 'brightness-[0.6] saturate-[0.75] cursor-not-allowed'
            : ''
      }`}
    >
      <div className="flex-1 p-1 flex items-center justify-center">
        <HalfPipSvg val={tile.a} />
      </div>
      <div className={`${horizontal ? 'w-px h-full' : 'h-px w-full'} bg-[#B8AF9E]`} />
      <div className="flex-1 p-1 flex items-center justify-center">
        <HalfPipSvg val={tile.b} />
      </div>
    </Tag>
  );
};

export const DominoGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playerHand, setPlayerHand] = useState<DominoTile[]>([]);
  const [botHand, setBotHand] = useState<DominoTile[]>([]);
  const [boneyard, setBoneyard] = useState<DominoTile[]>([]);
  const [chain, setChain] = useState<DominoTile[]>([]);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [status, setStatus] = useState('');
  const [won, setWon] = useState(false);
  const [finalPts, setFinalPts] = useState(0);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const set = makeDominoSet();
    setPlayerHand(set.slice(0, 7));
    setBotHand(set.slice(7, 14));
    setBoneyard(set.slice(14));
    setChain([]);
    setTurn('player');
    setStatus('دورك — ضع أي قطعة للبدء');
    setWon(false);
    setFinalPts(0);
    setGameState('PLAYING');
    sound.cardFlip();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const leftEnd = chain.length > 0 ? chain[0].a : null;
  const rightEnd = chain.length > 0 ? chain[chain.length - 1].b : null;

  const canPlayTile = useCallback(
    (t: DominoTile): 'left' | 'right' | 'both' | null => {
      if (chain.length === 0) return 'right';
      const l = t.a === leftEnd || t.b === leftEnd;
      const r = t.a === rightEnd || t.b === rightEnd;
      if (l && r) return 'both';
      if (l) return 'left';
      if (r) return 'right';
      return null;
    },
    [chain.length, leftEnd, rightEnd]
  );

  const finishMatch = useCallback(
    (pHand: DominoTile[], bHand: DominoTile[], winnerWho: 'player' | 'bot') => {
      const sumPips = (h: DominoTile[]) => h.reduce((s, t) => s + t.a + t.b, 0);
      const pts = winnerWho === 'player' ? sumPips(bHand) + 25 : 0;
      setFinalPts(pts);
      setWon(winnerWho === 'player');
      setGameState('GAME_OVER');
      if (winnerWho === 'player') {
        sound.victory();
        onGameComplete(pts);
      } else {
        sound.gameOver();
      }
    },
    [onGameComplete]
  );

  const playTile = useCallback(
    (who: 'player' | 'bot', tile: DominoTile, side?: 'left' | 'right') => {
      sound.cardPlay();
      const hand = who === 'player' ? playerHand : botHand;
      const nextHand = hand.filter((t) => t.id !== tile.id);

      let nextChain = [...chain];
      if (nextChain.length === 0) {
        nextChain = [tile];
      } else {
        const useLeft = side === 'left' || (side !== 'right' && (tile.a === leftEnd || tile.b === leftEnd));
        if (useLeft) {
          const oriented = tile.b === leftEnd ? tile : { ...tile, a: tile.b, b: tile.a };
          nextChain = [oriented, ...nextChain];
        } else {
          const oriented = tile.a === rightEnd ? tile : { ...tile, a: tile.b, b: tile.a };
          nextChain = [...nextChain, oriented];
        }
      }

      if (who === 'player') setPlayerHand(nextHand);
      else setBotHand(nextHand);
      setChain(nextChain);

      if (nextHand.length === 0) {
        finishMatch(
          who === 'player' ? nextHand : playerHand,
          who === 'bot' ? nextHand : botHand,
          who
        );
        return;
      }

      const nextTurn = who === 'player' ? 'bot' : 'player';
      setTurn(nextTurn);
      setStatus(nextTurn === 'player' ? 'دورك للعب قطعة مطابقة' : 'دور الخصم...');
    },
    [botHand, chain, finishMatch, leftEnd, playerHand, rightEnd]
  );

  const drawFromBoneyard = () => {
    if (turn !== 'player' || boneyard.length === 0) return;
    sound.cardFlip();
    const picked = boneyard[0];
    setBoneyard((b) => b.slice(1));
    setPlayerHand((h) => [...h, picked]);
    setStatus('سحبت قطعة من السحب');
  };

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 'bot') return;
    timerRef.current = window.setTimeout(() => {
      const playable = botHand.filter((t) => canPlayTile(t) !== null);
      if (playable.length > 0) {
        const best = [...playable].sort((a, b) => b.a + b.b - (a.a + a.b))[0];
        const side = canPlayTile(best);
        playTile('bot', best, side === 'left' ? 'left' : 'right');
        return;
      }
      if (boneyard.length > 0) {
        const nextB = [...boneyard];
        const curBot = [...botHand];
        let found: DominoTile | null = null;
        while (nextB.length > 0) {
          const picked = nextB.shift()!;
          curBot.push(picked);
          if (canPlayTile(picked) !== null) {
            found = picked;
            break;
          }
        }
        setBoneyard(nextB);
        setBotHand(curBot);
        if (found) {
          const side = canPlayTile(found);
          sound.cardPlay();
          const useLeft = side === 'left';
          let nextChain = [...chain];
          if (useLeft) {
            const oriented = found.b === leftEnd ? found : { ...found, a: found.b, b: found.a };
            nextChain = [oriented, ...nextChain];
          } else {
            const oriented = found.a === rightEnd ? found : { ...found, a: found.b, b: found.a };
            nextChain = [...nextChain, oriented];
          }
          const remBot = curBot.filter((x) => x.id !== found!.id);
          setBotHand(remBot);
          setChain(nextChain);
          if (remBot.length === 0) {
            finishMatch(playerHand, remBot, 'bot');
            return;
          }
          setTurn('player');
          setStatus('الخصم سحب ولعب قطعة · دورك');
          return;
        }
      }

      // Check deadlock
      const playerHasMove = playerHand.some((t) => canPlayTile(t) !== null);
      if (!playerHasMove && boneyard.length === 0) {
        const pSum = playerHand.reduce((s, t) => s + t.a + t.b, 0);
        const bSum = botHand.reduce((s, t) => s + t.a + t.b, 0);
        finishMatch(playerHand, botHand, pSum <= bSum ? 'player' : 'bot');
        return;
      }
      setTurn('player');
      setStatus('الخصم مرّر الدور · دورك');
    }, 600);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [boneyard, botHand, canPlayTile, chain, finishMatch, gameState, leftEnd, playTile, playerHand, rightEnd, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">الدومينو الكلاسيكية</h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            طابق أرقام الأحجار على طرفي السلسلة، اسحب من البانكة عند الحاجة، وأفرغ يدك أولاً.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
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

  const playerHasPlayable = playerHand.some((t) => canPlayTile(t) !== null);

  return (
    <div className="felt-surface wood-rim rounded-xl p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4 relative">
      <div className="flex items-center justify-between bg-[#072919]/80 border border-white/10 rounded-lg px-4 py-2.5 text-xs sm:text-sm tabular-nums">
        <span>أحجارك: <strong className="text-[#E9AE3B]">{toArabicDigits(playerHand.length)}</strong></span>
        <span>البانكة: <strong className="text-white">{toArabicDigits(boneyard.length)}</strong></span>
        <span>أحجار الخصم: <strong className="text-white">{toArabicDigits(botHand.length)}</strong></span>
      </div>

      {/* Chain Table */}
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        {chain.length > 0 && (
          <div className="text-xs text-emerald-100/85 tabular-nums">
            الأطراف المفتوحة: <strong className="text-[#E9AE3B]">{toArabicDigits(leftEnd ?? 0)}</strong> —{' '}
            <strong className="text-[#E9AE3B]">{toArabicDigits(rightEnd ?? 0)}</strong>
          </div>
        )}
        <div
          dir="ltr"
          className="w-full min-h-[140px] rounded-2xl border border-[#D99B26]/20 bg-[#0A3A23]/55 p-4 flex flex-wrap items-center justify-center gap-1.5"
        >
          {chain.length > 0 ? (
            chain.map((t) => <DominoView key={t.id} tile={t} horizontal />)
          ) : (
            <p className="text-xs text-emerald-200/65">الطاولة جاهزة — ضع أول حجر</p>
          )}
        </div>
        <p className="text-xs sm:text-sm text-[#FEF3C7] text-center">{status}</p>
      </div>

      {/* Player Hand */}
      <div className="space-y-3">
        {turn === 'player' && !playerHasPlayable && (
          <div className="flex justify-center">
            {boneyard.length > 0 ? (
              <button
                type="button"
                onClick={drawFromBoneyard}
                className="px-5 py-2 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg"
              >
                سحب قطعة من البانكة ({toArabicDigits(boneyard.length)})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTurn('bot');
                  setStatus('مرّرت الدور · دور الخصم');
                }}
                className="px-5 py-2 bg-[#072919] text-emerald-100 border border-white/15 font-bold text-xs rounded-lg"
              >
                تمرير الدور
              </button>
            )}
          </div>
        )}

        <div dir="ltr" className="flex items-end justify-center flex-wrap gap-2">
          {playerHand.map((t) => {
            const side = canPlayTile(t);
            const playable = turn === 'player' && side !== null;
            return (
              <DominoView
                key={t.id}
                tile={t}
                playable={playable}
                disabled={turn === 'player' && side === null}
                onClick={
                  playable
                    ? () => playTile('player', t, side === 'left' ? 'left' : 'right')
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {won ? 'فزت بالدومينو!' : 'فاز الخصم هذه الجولة'}
            </h3>
            {won && (
              <p className="text-3xl font-mono font-bold text-[#E9AE3B] tabular-nums">
                +{toArabicDigits(finalPts)} نقطة
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type Player = 1 | 2; // 1: Gold (bottom), 2: Crimson (top/bot)
interface CheckerPiece {
  player: Player;
  king: boolean;
}
type Board = (CheckerPiece | null)[][];

interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  cap?: [number, number];
}

function initCheckers(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r][c] = { player: 2, king: false };
        else if (r > 4) b[r][c] = { player: 1, king: false };
      }
    }
  }
  return b;
}

function getMovesFor(b: Board, r: number, c: number): Move[] {
  const p = b[r][c];
  if (!p) return [];
  const dirs: number[] = p.king ? [-1, 1] : p.player === 1 ? [-1] : [1];
  const captures: Move[] = [];
  const steps: Move[] = [];

  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      if (!b[nr][nc]) {
        steps.push({ fr: r, fc: c, tr: nr, tc: nc });
      } else if (b[nr][nc]?.player !== p.player) {
        const jr = nr + dr;
        const jc = nc + dc;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !b[jr][jc]) {
          captures.push({ fr: r, fc: c, tr: jr, tc: jc, cap: [nr, nc] });
        }
      }
    }
  }
  return captures.length > 0 ? captures : steps;
}

function getAllPlayerMoves(b: Board, player: Player): Move[] {
  const all: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.player === player) all.push(...getMovesFor(b, r, c));
    }
  }
  const caps = all.filter((m) => m.cap);
  return caps.length > 0 ? caps : all;
}

export const CheckersGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [board, setBoard] = useState<Board>(initCheckers);
  const [turn, setTurn] = useState<Player>(1);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [winner, setWinner] = useState<Player | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(
    (m: 'bot' | 'pvp' = mode) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setMode(m);
      setBoard(initCheckers());
      setTurn(1);
      setSelected(null);
      setWinner(null);
      setGameState('PLAYING');
      sound.click();
    },
    [mode]
  );

  useEffect(() => {
    if (restartKey > 0) startGame(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const applyMove = useCallback(
    (m: Move) => {
      const next = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
      const p = next[m.fr][m.fc]!;
      next[m.fr][m.fc] = null;
      if (m.cap) {
        next[m.cap[0]][m.cap[1]] = null;
        sound.trickWin();
      } else {
        sound.cardPlay();
      }
      const crowned = p.king || (p.player === 1 && m.tr === 0) || (p.player === 2 && m.tr === 7);
      next[m.tr][m.tc] = { player: p.player, king: crowned };

      setBoard(next);
      setSelected(null);

      // Check multi-jump
      if (m.cap) {
        const followCaps = getMovesFor(next, m.tr, m.tc).filter((x) => x.cap);
        if (followCaps.length > 0 && (mode === 'pvp' || turn === 1)) {
          setSelected([m.tr, m.tc]);
          return;
        }
      }

      const opp: Player = turn === 1 ? 2 : 1;
      const oppMoves = getAllPlayerMoves(next, opp);
      if (oppMoves.length === 0) {
        setWinner(turn);
        setGameState('GAME_OVER');
        if (turn === 1) {
          sound.victory();
          onGameComplete(250);
        } else {
          sound.gameOver();
        }
        return;
      }
      setTurn(opp);
    },
    [board, mode, onGameComplete, turn]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'bot' || turn !== 2) return;
    timerRef.current = window.setTimeout(() => {
      const moves = getAllPlayerMoves(board, 2);
      if (moves.length === 0) return;
      const caps = moves.filter((m) => m.cap);
      const pick = (caps.length > 0 ? caps : moves)[Math.floor(Math.random() * (caps.length > 0 ? caps.length : moves.length))];
      applyMove(pick);
    }, 450);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [applyMove, board, gameState, mode, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">لعبة الدامة</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            اقفز فوق قطع الخصم لأسرها ووصل إلى الصف الأخير للتتويج بملك يتحرك في جميع الاتجاهات القطرية.
          </p>
          <div className="inline-flex items-center gap-1 p-1 bg-[#0B1117] rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setMode('bot')}
              className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md ${mode === 'bot' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
            >
              ضد الكمبيوتر
            </button>
            <button
              type="button"
              onClick={() => setMode('pvp')}
              className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-md ${mode === 'pvp' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
            >
              لاعبان معاً
            </button>
          </div>
          <div>
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              ابدأ اللعب
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allAllowed = getAllPlayerMoves(board, turn);
  const selMoves = selected
    ? allAllowed.filter((m) => m.fr === selected[0] && m.fc === selected[1])
    : [];
  const p1Count = board.flat().filter((p) => p?.player === 1).length;
  const p2Count = board.flat().filter((p) => p?.player === 2).length;

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 flex flex-col items-center gap-4 relative">
      <div className="w-full max-w-[480px] flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className="text-[#E9AE3B] font-bold">الذهبي: {toArabicDigits(p1Count)}</span>
        <span className="text-white font-bold">
          {turn === 1 ? 'دور الذهبي' : mode === 'bot' ? 'دور الكمبيوتر...' : 'دور الأحمر'}
        </span>
        <span className="text-rose-400 font-bold">الأحمر: {toArabicDigits(p2Count)}</span>
      </div>

      <div dir="ltr" className="w-full max-w-[480px] aspect-square grid grid-cols-8 border-2 border-[#D99B26]/60 rounded-lg overflow-hidden select-none">
        {board.flatMap((row, r) =>
          row.map((piece, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const targetMove = selMoves.find((m) => m.tr === r && m.tc === c);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={gameState !== 'PLAYING' || (mode === 'bot' && turn === 2)}
                onClick={() => {
                  if (targetMove) applyMove(targetMove);
                  else if (piece?.player === turn) {
                    sound.click();
                    setSelected([r, c]);
                  }
                }}
                className={`relative flex items-center justify-center ${
                  dark ? 'bg-[#1D2D3E]' : 'bg-[#D9CDB8]'
                } ${isSel ? 'ring-2 ring-inset ring-[#E9AE3B]' : ''}`}
              >
                {piece && (
                  <span
                    className={`w-[74%] h-[74%] rounded-full flex items-center justify-center text-xs font-extrabold shadow-md border-2 ${
                      piece.player === 1
                        ? 'bg-[#E9AE3B] border-[#FEF3C7] text-[#0B1117]'
                        : 'bg-[#C82829] border-rose-200 text-white'
                    }`}
                  >
                    {piece.king ? '♛' : ''}
                  </span>
                )}
                {targetMove && (
                  <span className="w-4 h-4 rounded-full bg-emerald-400/85 ring-2 ring-white" />
                )}
              </button>
            );
          })
        )}
      </div>

      {gameState === 'GAME_OVER' && winner && (
        <div className="absolute inset-0 bg-[#0B1117]/86 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 1 ? 'فاز اللاعب الذهبي!' : 'فاز اللاعب الأحمر!'}
            </h3>
            <button
              type="button"
              onClick={() => startGame(mode)}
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

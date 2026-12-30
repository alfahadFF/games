import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type Color = 'w' | 'b';
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
interface Piece {
  color: Color;
  type: PieceType;
  moved?: boolean;
}
type Board = (Piece | null)[][];

const GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const VALS: Record<PieceType, number> = { K: 900, Q: 90, R: 50, B: 32, N: 30, P: 10 };

function initChessBoard(): Board {
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const b: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    b[0][c] = { color: 'b', type: back[c], moved: false };
    b[1][c] = { color: 'b', type: 'P', moved: false };
    b[6][c] = { color: 'w', type: 'P', moved: false };
    b[7][c] = { color: 'w', type: back[c], moved: false };
  }
  return b;
}

function cloneBoard(b: Board): Board {
  return b.map((r) => r.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function rawMoves(b: Board, r: number, c: number, includeCastle = true): [number, number][] {
  const p = b[r][c];
  if (!p) return [];
  const moves: [number, number][] = [];
  const opp: Color = p.color === 'w' ? 'b' : 'w';

  if (p.type === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !b[r + dir][c]) {
      moves.push([r + dir, c]);
      if (r === startRow && !b[r + 2 * dir][c]) moves.push([r + 2 * dir, c]);
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc) && b[r + dir][c + dc]?.color === opp) {
        moves.push([r + dir, c + dc]);
      }
    }
    return moves;
  }

  if (p.type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && b[nr][nc]?.color !== p.color) moves.push([nr, nc]);
    }
    return moves;
  }

  if (p.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && b[nr][nc]?.color !== p.color) moves.push([nr, nc]);
      }
    }
    if (includeCastle && !p.moved && c === 4) {
      if (b[r][7]?.type === 'R' && !b[r][7]?.moved && !b[r][5] && !b[r][6]) moves.push([r, 6]);
      if (b[r][0]?.type === 'R' && !b[r][0]?.moved && !b[r][1] && !b[r][2] && !b[r][3]) moves.push([r, 2]);
    }
    return moves;
  }

  const dirs: [number, number][] = [];
  if (p.type === 'R' || p.type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  if (p.type === 'B' || p.type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      if (!b[nr][nc]) moves.push([nr, nc]);
      else {
        if (b[nr][nc]?.color === opp) moves.push([nr, nc]);
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return moves;
}

function isKingAttacked(b: Board, color: Color): boolean {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.color === color && b[r][c]?.type === 'K') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const opp: Color = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.color === opp) {
        if (rawMoves(b, r, c, false).some(([mr, mc]) => mr === kr && mc === kc)) return true;
      }
    }
  }
  return false;
}

function applyMove(b: Board, fr: number, fc: number, tr: number, tc: number): Board {
  const next = cloneBoard(b);
  const p = next[fr][fc]!;
  next[tr][tc] = { ...p, moved: true };
  next[fr][fc] = null;
  if (p.type === 'P' && (tr === 0 || tr === 7)) {
    next[tr][tc] = { color: p.color, type: 'Q', moved: true };
  }
  if (p.type === 'K' && Math.abs(tc - fc) === 2) {
    if (tc === 6) {
      next[fr][5] = { ...next[fr][7]!, moved: true };
      next[fr][7] = null;
    } else if (tc === 2) {
      next[fr][3] = { ...next[fr][0]!, moved: true };
      next[fr][0] = null;
    }
  }
  return next;
}

function legalMovesForPiece(b: Board, r: number, c: number): [number, number][] {
  const p = b[r][c];
  if (!p) return [];
  return rawMoves(b, r, c, true).filter(([tr, tc]) => {
    if (p.type === 'K' && Math.abs(tc - c) === 2) {
      if (isKingAttacked(b, p.color)) return false;
      const midC = tc === 6 ? 5 : 3;
      if (isKingAttacked(applyMove(b, r, c, r, midC), p.color)) return false;
    }
    return !isKingAttacked(applyMove(b, r, c, tr, tc), p.color);
  });
}

function allLegalMoves(b: Board, color: Color): { fr: number; fc: number; tr: number; tc: number }[] {
  const list: { fr: number; fc: number; tr: number; tc: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.color === color) {
        for (const [tr, tc] of legalMovesForPiece(b, r, c)) {
          list.push({ fr: r, fc: c, tr, tc });
        }
      }
    }
  }
  return list;
}

function evalBoard(b: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      const center = (3.5 - Math.abs(3.5 - r)) * 0.4 + (3.5 - Math.abs(3.5 - c)) * 0.4;
      const v = VALS[p.type] + center;
      score += p.color === 'b' ? v : -v;
    }
  }
  return score;
}

export const ChessGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<Board>(initChessBoard);
  const [turn, setTurn] = useState<Color>('w');
  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState('دور الأبيض');
  const [movesCount, setMovesCount] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(
    (m: 'bot' | 'pvp' = mode) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setMode(m);
      setBoard(initChessBoard());
      setTurn('w');
      setSelected(null);
      setMovesCount(0);
      setWinner(null);
      setStatus('دور الأبيض');
      setGameState('PLAYING');
      sound.click();
    },
    [mode]
  );

  useEffect(() => {
    if (restartKey > 0) startGame(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const executeMove = useCallback(
    (fr: number, fc: number, tr: number, tc: number) => {
      const captured = board[tr][tc];
      const next = applyMove(board, fr, fc, tr, tc);
      const nextTurn: Color = turn === 'w' ? 'b' : 'w';
      const nextMoves = movesCount + 1;
      setBoard(next);
      setSelected(null);
      setMovesCount(nextMoves);
      if (captured) sound.trickWin();
      else sound.cardPlay();

      const oppMoves = allLegalMoves(next, nextTurn);
      const inCheck = isKingAttacked(next, nextTurn);
      if (oppMoves.length === 0) {
        if (inCheck) {
          const msg = turn === 'w' ? 'كش مات! فاز الأبيض' : 'كش مات! فاز الأسود';
          setWinner(msg);
          setStatus(msg);
          if (turn === 'w') {
            sound.victory();
            onGameComplete(Math.max(100, 1000 - nextMoves * 12));
          } else {
            sound.gameOver();
          }
        } else {
          setWinner('تعادل (حصار الملك)');
          setStatus('تعادل');
        }
        setGameState('GAME_OVER');
        return;
      }

      setTurn(nextTurn);
      setStatus(
        `${nextTurn === 'w' ? 'دور الأبيض' : 'دور الأسود'}${inCheck ? ' · كش ملك!' : ''}`
      );
    },
    [board, movesCount, onGameComplete, turn]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'bot' || turn !== 'b') return;
    timerRef.current = window.setTimeout(() => {
      const moves = allLegalMoves(board, 'b');
      if (moves.length === 0) return;
      // 2-ply minimax search for smart bot
      let bestMove = moves[0];
      let bestScore = -Infinity;
      for (const m of moves) {
        const b1 = applyMove(board, m.fr, m.fc, m.tr, m.tc);
        const wMoves = allLegalMoves(b1, 'w');
        let worstReply = Infinity;
        if (wMoves.length === 0) {
          worstReply = isKingAttacked(b1, 'w') ? 10000 : 0;
        } else {
          for (const wm of wMoves.slice(0, 24)) {
            const b2 = applyMove(b1, wm.fr, wm.fc, wm.tr, wm.tc);
            const sc = evalBoard(b2);
            if (sc < worstReply) worstReply = sc;
          }
        }
        const jitter = Math.random() * 0.4;
        if (worstReply + jitter > bestScore) {
          bestScore = worstReply + jitter;
          bestMove = m;
        }
      }
      executeMove(bestMove.fr, bestMove.fc, bestMove.tr, bestMove.tc);
    }, 420);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [board, executeMove, gameState, mode, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="text-5xl text-[#E9AE3B]" aria-hidden="true">♔ ♛ ♜</div>
          <div className="space-y-2">
            <h2 className="text-3xl font-extrabold text-white">الشطرنج الملكي</h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              رقعة شطرنج متكاملة بقواعد التبييت، ترقية الجندي، وكشف الكش وكش مات ضد الذكاء الاصطناعي أو لاعب آخر.
            </p>
          </div>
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
              ابدأ المباراة
            </button>
          </div>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أعلى نتيجة: {toArabicDigits(bestScore)}</p>
          )}
        </div>
      </div>
    );
  }

  const legalTargets = selected ? legalMovesForPiece(board, selected[0], selected[1]) : [];
  const targetSet = new Set(legalTargets.map(([r, c]) => `${r}-${c}`));

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 flex flex-col items-center gap-4 relative">
      <div className="w-full max-w-[490px] flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className="font-bold text-[#E9AE3B]">{status}</span>
        <span className="text-slate-400">النقلات: {toArabicDigits(movesCount)}</span>
      </div>

      <div dir="ltr" className="w-full max-w-[490px] aspect-square grid grid-cols-8 grid-rows-8 border-2 border-[#D99B26]/60 rounded-lg overflow-hidden select-none">
        {board.flatMap((row, r) =>
          row.map((piece, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isTarget = targetSet.has(`${r}-${c}`);
            const canClick =
              gameState === 'PLAYING' &&
              (mode === 'pvp' || turn === 'w') &&
              (piece?.color === turn || isTarget);

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={!canClick}
                onClick={() => {
                  if (isTarget && selected) {
                    executeMove(selected[0], selected[1], r, c);
                  } else if (piece?.color === turn) {
                    sound.click();
                    setSelected([r, c]);
                  }
                }}
                className={`relative flex min-w-0 min-h-0 items-center justify-center overflow-hidden text-2xl sm:text-4xl transition-colors ${
                  isSel
                    ? 'bg-[#D99B26]/70'
                    : dark
                      ? 'bg-[#2C4237]'
                      : 'bg-[#E5D9C3]'
                }`}
              >
                {piece && (
                  <span className={piece.color === 'w' ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]' : 'text-[#111827]'}>
                    {GLYPHS[piece.color][piece.type]}
                  </span>
                )}
                {isTarget && (
                  <span
                    className={`absolute rounded-full pointer-events-none ${
                      piece
                        ? 'inset-1 border-3 border-[#E9AE3B]'
                        : 'w-3.5 h-3.5 bg-[#D99B26]/80'
                    }`}
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      {gameState === 'GAME_OVER' && winner && (
        <div className="absolute inset-0 bg-[#0B1117]/86 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">{winner}</h3>
            <button
              type="button"
              onClick={() => startGame(mode)}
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

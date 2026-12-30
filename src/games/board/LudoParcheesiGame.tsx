import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, RotateCcw, Trophy } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';

// Supports Ludo (#13 لودو) and Parcheesi (#19 بارشيسي)
// 52-cell main track + 6-cell home stretch per player.
// Table-first layout: the board, both dice and the throw button all live on one
// screen — no scrolling, no walls of text. Each player seat is a photo whose
// frame colour is the colour that player owns on the board.
const TRACK_COORDS: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const HOME_STRETCH: Record<number, [number, number][]> = {
  0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Red
  1: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // Green
  2: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Yellow
  3: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Blue
};

const BASE_COORDS: Record<number, [number, number][]> = {
  0: [[2, 2], [2, 3], [3, 2], [3, 3]],
  1: [[2, 11], [2, 12], [3, 11], [3, 12]],
  2: [[11, 11], [11, 12], [12, 11], [12, 12]],
  3: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

const START_OFFSET = [0, 13, 26, 39];
const SAFE_TRACK = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const PLAYER_COLORS = ['#DC2626', '#16A34A', '#EAB308', '#2563EB'];
const PLAYER_SOFT = ['#F3A7A7', '#9BE0B4', '#F6E08C', '#A9C9F7'];
const PLAYER_AVATARS = [
  '/avatars/ludo-red.jpg',
  '/avatars/ludo-green.jpg',
  '/avatars/ludo-yellow.jpg',
  '/avatars/ludo-blue.jpg',
];

// 15x15 grid geometry (values are in "cells", 1 cell = 1/15 of the board)
const QUADRANT: [number, number][] = [[0, 0], [0, 9], [9, 9], [9, 0]];
const YARD_INSET = 1.8;
const YARD_SIZE = 2.4;
const SEAT_OFFSET: [number, number][] = [
  [0.15, 0.15],
  [0.15, 4.35],
  [4.35, 4.35],
  [4.35, 0.15],
];
const SEAT_SIZE = 1.5;
const pct = (cells: number) => `${(cells / 15) * 100}%`;

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type CellInfo = { bg: string; safe: boolean; grid: boolean };

const CELLS: CellInfo[] = (() => {
  const trackAt = new Map<string, number>();
  TRACK_COORDS.forEach(([r, c], i) => trackAt.set(`${r},${c}`, i));
  const homeAt = new Map<string, number>();
  Object.keys(HOME_STRETCH).forEach((key) => {
    const player = Number(key);
    HOME_STRETCH[player].forEach(([r, c]) => homeAt.set(`${r},${c}`, player));
  });
  const startAt = new Map<string, number>();
  START_OFFSET.forEach((offset, player) => {
    const [r, c] = TRACK_COORDS[offset];
    startAt.set(`${r},${c}`, player);
  });
  const entryAt = new Map<string, number>([
    ['7,0', 0],
    ['0,7', 1],
    ['7,14', 2],
    ['14,7', 3],
  ]);

  const cells: CellInfo[] = [];
  for (let r = 0; r < 15; r += 1) {
    for (let c = 0; c < 15; c += 1) {
      const key = `${r},${c}`;
      let bg = '#FBF8F1';
      let grid = true;
      if (r < 6 && c < 6) {
        bg = PLAYER_COLORS[0];
        grid = false;
      } else if (r < 6 && c > 8) {
        bg = PLAYER_COLORS[1];
        grid = false;
      } else if (r > 8 && c > 8) {
        bg = PLAYER_COLORS[2];
        grid = false;
      } else if (r > 8 && c < 6) {
        bg = PLAYER_COLORS[3];
        grid = false;
      } else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
        bg = '#0B1117';
        grid = false;
      } else if (homeAt.has(key)) {
        bg = PLAYER_SOFT[homeAt.get(key) as number];
      } else if (entryAt.has(key)) {
        bg = PLAYER_SOFT[entryAt.get(key) as number];
      } else if (startAt.has(key)) {
        bg = PLAYER_SOFT[startAt.get(key) as number];
      } else if (trackAt.has(key) && SAFE_TRACK.has(trackAt.get(key) as number)) {
        bg = '#EFE2C4';
      }
      cells.push({
        bg,
        grid,
        safe: trackAt.has(key) && SAFE_TRACK.has(trackAt.get(key) as number),
      });
    }
  }
  return cells;
})();

const die = () => 1 + Math.floor(Math.random() * 6);

const Die: React.FC<{ value: number; rolling: boolean; size: number; armed: boolean; tint: string }> = ({
  value,
  rolling,
  size,
  armed,
  tint,
}) => (
  <div
    className={`ludo-die${rolling ? ' ludo-die-rolling' : ''}${armed ? '' : ' ludo-die-idle'}`}
    style={{ width: size, height: size, ['--die-tint' as string]: tint }}
    aria-hidden="true"
  >
    <div className="ludo-die-pips">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`ludo-pip${PIPS[value]?.includes(i) ? ' ludo-pip-on' : ''}${
            value === 1 && i === 4 ? ' ludo-pip-red' : ''
          }`}
        />
      ))}
    </div>
  </div>
);

// Progress: -1 = base, 0..50 = main track (relative), 51..56 = home stretch, 56 = finished
export const LudoParcheesiGame: React.FC<GameComponentProps & { variant?: 'ludo' | 'parcheesi' }> = ({
  variant = 'ludo',
  onGameComplete,
  restartKey,
}) => {
  const isParcheesi = variant === 'parcheesi';
  const [gameState, setGameState] = useState<GameState>('PLAYING');
  const [tokens, setTokens] = useState<number[][]>([
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
  ]);
  const [turn, setTurn] = useState(0);
  const [roll, setRoll] = useState<[number, number] | null>(null);
  const [faces, setFaces] = useState<[number, number]>([1, 1]);
  const [rolling, setRolling] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [boardPx, setBoardPx] = useState(320);

  const areaRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const later = useCallback(
    (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter((t) => t !== id);
        fn();
      }, ms);
      timersRef.current.push(id);
    },
    []
  );

  useEffect(() => () => clearTimers(), [clearTimers]);

  // Keep the board a perfect square that always fits the visible table area.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const size = Math.floor(Math.min(rect.width - padX, rect.height - padY));
      if (size > 40) setBoardPx(Math.min(size, 660));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
    };
  }, []);

  const startGame = useCallback(() => {
    clearTimers();
    setTokens([
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ]);
    setTurn(0);
    setRoll(null);
    setFaces([1, 1]);
    setRolling(false);
    setWinner(null);
    setGameState('PLAYING');
    sound.click();
  }, [clearTimers]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const stepsOf = useCallback((d1: number, d2: number) => d1 + d2, []);

  const canMoveToken = useCallback(
    (prog: number, d1: number, d2: number): boolean => {
      if (prog === -1) {
        const exits = isParcheesi ? [5, 6] : [6];
        return exits.includes(d1) || exits.includes(d2);
      }
      return prog + stepsOf(d1, d2) <= 56;
    },
    [isParcheesi, stepsOf]
  );

  const tokenGridPos = useCallback((player: number, idx: number, prog: number): [number, number] => {
    if (prog === -1) return BASE_COORDS[player][idx];
    if (prog <= 50) return TRACK_COORDS[(START_OFFSET[player] + prog) % 52];
    return HOME_STRETCH[player][Math.min(5, prog - 51)];
  }, []);

  // Tokens sharing a cell fan out slightly so every piece stays visible.
  const laidOutTokens = useMemo(() => {
    const groups = new Map<string, { player: number; idx: number; r: number; c: number }[]>();
    tokens.forEach((list, player) => {
      list.forEach((prog, idx) => {
        const [r, c] = tokenGridPos(player, idx, prog);
        const key = `${r},${c}`;
        const bucket = groups.get(key);
        if (bucket) bucket.push({ player, idx, r, c });
        else groups.set(key, [{ player, idx, r, c }]);
      });
    });
    const out: { player: number; idx: number; prog: number; top: number; left: number; stacked: boolean }[] = [];
    groups.forEach((bucket) => {
      bucket.forEach((item, i) => {
        const n = bucket.length;
        let dx = 0;
        let dy = 0;
        if (n > 1) {
          // Fan stacked pieces out far enough that every centre stays tappable.
          const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
          dx = Math.cos(angle) * 0.3;
          dy = Math.sin(angle) * 0.3;
        }
        out.push({
          player: item.player,
          idx: item.idx,
          prog: tokens[item.player][item.idx],
          top: item.r + 0.5 + dy,
          left: item.c + 0.5 + dx,
          stacked: n > 1,
        });
      });
    });
    return out;
  }, [tokenGridPos, tokens]);

  const movableIdx = useMemo(() => {
    if (gameState !== 'PLAYING' || turn !== 0 || !roll) return new Set<number>();
    return new Set(
      tokens[0]
        .map((prog, idx) => ({ prog, idx }))
        .filter(({ prog }) => canMoveToken(prog, roll[0], roll[1]))
        .map(({ idx }) => idx)
    );
  }, [canMoveToken, gameState, roll, tokens, turn]);

  const moveToken = useCallback(
    (player: number, idx: number, d1: number, d2: number) => {
      const steps = stepsOf(d1, d2);
      const next = tokens.map((arr) => [...arr]);
      const cur = next[player][idx];
      const nextProg = cur === -1 ? 0 : cur + steps;
      next[player][idx] = nextProg;

      let captured = false;
      if (nextProg >= 0 && nextProg <= 50) {
        const absSq = (START_OFFSET[player] + nextProg) % 52;
        if (!SAFE_TRACK.has(absSq)) {
          for (let op = 0; op < 4; op += 1) {
            if (op === player) continue;
            for (let oi = 0; oi < 4; oi += 1) {
              const opProg = next[op][oi];
              if (opProg >= 0 && opProg <= 50 && (START_OFFSET[op] + opProg) % 52 === absSq) {
                next[op][oi] = -1;
                captured = true;
              }
            }
          }
        }
      }

      if (captured) sound.trickWin();
      else sound.cardPlay();

      setTokens(next);

      if (next[player].every((p) => p === 56)) {
        setWinner(player);
        setGameState('GAME_OVER');
        setRoll(null);
        if (player === 0) {
          sound.victory();
          onGameComplete(300, true);
        } else {
          sound.gameOver();
        }
        return;
      }

      const bonusTurn = d1 === d2 || captured || nextProg === 56;
      setRoll(null);
      setTurn(bonusTurn ? player : (player + 1) % 4);
    },
    [onGameComplete, stepsOf, tokens]
  );

  const resolveRoll = useCallback(
    (player: number, d1: number, d2: number) => {
      const movable = tokens[player]
        .map((prog, idx) => ({ prog, idx }))
        .filter(({ prog }) => canMoveToken(prog, d1, d2));

      if (movable.length === 0) {
        later(() => {
          setRoll(null);
          setTurn((player + 1) % 4);
        }, 820);
        return;
      }

      if (player === 0) {
        if (movable.length === 1) later(() => moveToken(0, movable[0].idx, d1, d2), 340);
        return;
      }

      // Bots: capture when possible, then free a piece, then push the leader.
      const scored = movable.map(({ prog, idx }) => {
        const steps = stepsOf(d1, d2);
        const dest = prog === -1 ? 0 : prog + steps;
        let score = dest === 56 ? 120 : dest > 50 ? 60 : 0;
        if (prog === -1) score += 45;
        if (dest >= 0 && dest <= 50) {
          const absSq = (START_OFFSET[player] + dest) % 52;
          if (!SAFE_TRACK.has(absSq)) {
            const hit = tokens.some(
              (list, op) =>
                op !== player &&
                list.some(
                  (opProg) =>
                    opProg >= 0 && opProg <= 50 && (START_OFFSET[op] + opProg) % 52 === absSq
                )
            );
            if (hit) score += 90;
          } else {
            score += 8;
          }
        }
        score += prog * 0.6;
        return { idx, score };
      });
      scored.sort((a, b) => b.score - a.score);
      later(() => moveToken(player, scored[0].idx, d1, d2), 560);
    },
    [canMoveToken, later, moveToken, stepsOf, tokens]
  );

  const throwDice = useCallback(
    (player: number) => {
      if (gameState !== 'PLAYING' || rolling || roll) return;
      sound.dice();
      setRolling(true);
      let ticks = 0;
      const flick = window.setInterval(() => {
        ticks += 1;
        setFaces([die(), die()]);
        if (ticks > 8) window.clearInterval(flick);
      }, 85);
      timersRef.current.push(
        window.setTimeout(() => {
          timersRef.current = timersRef.current.slice(1);
          window.clearInterval(flick);
          const d1 = die();
          const d2 = die();
          setFaces([d1, d2]);
          setRoll([d1, d2]);
          setRolling(false);
          resolveRoll(player, d1, d2);
        }, 640)
      );
    },
    [gameState, resolveRoll, roll, rolling]
  );

  // Bots throw on their own.
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0 || roll || rolling) return;
    const id = window.setTimeout(() => throwDice(turn), 620);
    return () => window.clearTimeout(id);
  }, [gameState, roll, rolling, throwDice, turn]);

  const myTurn = gameState === 'PLAYING' && turn === 0 && !roll && !rolling;

  return (
    <div className="felt-surface wood-rim relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-none md:rounded-[1.2rem]">
      {/* Table top: board + the four seats framed in their own colour */}
      <div ref={areaRef} className="grid min-h-0 w-full flex-1 place-items-center p-1.5 sm:p-3">
        <div
          dir="ltr"
          className="ludo-board relative select-none"
          style={{ width: boardPx, height: boardPx, fontSize: Math.max(11, Math.round(boardPx / 26)) }}
        >
          <div className="ludo-board-cells absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))]">
            {CELLS.map((cell, i) => (
              <div
                key={i}
                className={cell.grid ? 'ludo-cell' : 'ludo-cell-plain'}
                style={{ backgroundColor: cell.bg }}
              >
                {cell.safe ? <span className="ludo-safe">★</span> : null}
              </div>
            ))}
          </div>

          {/* Home yards */}
          {QUADRANT.map(([qr, qc], player) => (
            <div
              key={`yard-${player}`}
              className="ludo-yard absolute"
              style={{
                top: pct(qr + YARD_INSET),
                left: pct(qc + YARD_INSET),
                width: pct(YARD_SIZE),
                height: pct(YARD_SIZE),
              }}
            />
          ))}

          {/* Centre: four coloured home triangles */}
          <div className="absolute" style={{ top: pct(6), left: pct(6), width: pct(3), height: pct(3) }}>
            {PLAYER_COLORS.map((color, player) => (
              <div
                key={`tri-${player}`}
                className={`ludo-tri ludo-tri-${player}`}
                style={{ backgroundColor: color }}
              />
            ))}
            <div className="ludo-hub" />
          </div>

          {/* Pieces */}
          {laidOutTokens.map((token) => {
            const live = token.player === 0 && movableIdx.has(token.idx);
            const size = token.stacked ? 0.62 : 0.78; // in board cells
            return (
              <button
                key={`${token.player}-${token.idx}`}
                type="button"
                tabIndex={-1}
                aria-label={`piece-${token.player}-${token.idx + 1}`}
                disabled={!live}
                onClick={() => {
                  if (live && roll) moveToken(0, token.idx, roll[0], roll[1]);
                }}
                className={`ludo-token${live ? ' ludo-token-live' : ''}`}
                style={{
                  top: pct(token.top),
                  left: pct(token.left),
                  width: pct(size),
                  height: pct(size),
                  ['--token' as string]: PLAYER_COLORS[token.player],
                }}
              />
            );
          })}

          {/* Seats: the frame colour is the player's colour */}
          {QUADRANT.map(([qr, qc], player) => {
            const [sr, sc] = SEAT_OFFSET[player];
            const home = tokens[player].filter((p) => p === 56).length;
            return (
              <div
                key={`seat-${player}`}
                className="ludo-seat absolute"
                data-active={turn === player && gameState === 'PLAYING'}
                style={{
                  top: pct(qr + sr),
                  left: pct(qc + sc),
                  width: pct(SEAT_SIZE),
                  height: pct(SEAT_SIZE),
                  ['--seat' as string]: PLAYER_COLORS[player],
                  ['--seat-glow' as string]: `${PLAYER_COLORS[player]}99`,
                }}
              >
                <img
                  src={PLAYER_AVATARS[player]}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover"
                />
                <span className="ludo-seat-dots">
                  {[0, 1, 2, 3].map((d) => (
                    <i key={d} data-home={d < home} style={{ ['--seat' as string]: PLAYER_COLORS[player] }} />
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dice tray: two real dice on the same table + one throw button */}
      <div
        className="ludo-tray flex w-full shrink-0 items-center justify-center gap-3 px-3 py-2 sm:gap-5 sm:py-2.5"
        style={{ ['--seat' as string]: PLAYER_COLORS[turn] }}
      >
        <button
          type="button"
          className="ludo-dice-hit flex items-center gap-2 sm:gap-3"
          disabled={!myTurn}
          onClick={() => throwDice(0)}
          aria-label="throw dice"
        >
          <Die value={faces[0]} rolling={rolling} size={diePx(boardPx)} armed={roll !== null} tint={PLAYER_COLORS[turn]} />
          <Die value={faces[1]} rolling={rolling} size={diePx(boardPx)} armed={roll !== null} tint={PLAYER_COLORS[turn]} />
        </button>

        <button
          type="button"
          className={`ludo-throw${myTurn ? ' ludo-throw-ready' : ''}`}
          disabled={!myTurn}
          onClick={() => throwDice(0)}
          aria-label="throw dice"
        >
          <Dices className="h-5 w-5" />
          <span>ارمِ النرد</span>
        </button>
      </div>

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05090D]/86 backdrop-blur-[3px]">
          <div className="flex flex-col items-center gap-4">
            <div
              className="ludo-seat ludo-seat-winner"
              style={{
                width: 116,
                height: 116,
                ['--seat' as string]: PLAYER_COLORS[winner],
                ['--seat-glow' as string]: `${PLAYER_COLORS[winner]}AA`,
              }}
            >
              <img src={PLAYER_AVATARS[winner]} alt="" draggable={false} className="h-full w-full object-cover" />
              <span className="ludo-crown">
                <Trophy className="h-5 w-5" />
              </span>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="ludo-throw ludo-throw-ready"
              aria-label="play again"
            >
              <RotateCcw className="h-5 w-5" />
              <span>مرة أخرى</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function diePx(boardPx: number) {
  return Math.max(34, Math.min(58, Math.round(boardPx * 0.125)));
}

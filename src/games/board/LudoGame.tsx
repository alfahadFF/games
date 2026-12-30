import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameComponentProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';
import { FRAME_THEMES, useTablePrefs } from '../../contexts/TablePrefsContext';

/* ------------------------------------------------------------------ */
/*  Board geometry (15 x 15 grid, [row, col])                          */
/* ------------------------------------------------------------------ */
type Cell = [number, number];

// 52 shared track cells, clockwise, starting at red's entry (left arm).
const TRACK: Cell[] = [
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

// Seat 0 = you (top-left), 1 = top-right, 2 = bottom-right, 3 = bottom-left.
const START = [0, 13, 26, 39];
const QUAD_ORIGIN: Cell[] = [[0, 0], [0, 9], [9, 9], [9, 0]];
const BASE: Cell[][] = [
  [[2, 2], [2, 3], [3, 2], [3, 3]],
  [[2, 11], [2, 12], [3, 11], [3, 12]],
  [[11, 11], [11, 12], [12, 11], [12, 12]],
  [[11, 2], [11, 3], [12, 2], [12, 3]],
];
// Home lanes, first cell after the track, last cell next to the center.
const HOME: Cell[][] = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const FINISH = 56;
const TRACK_INDEX = new Map(TRACK.map(([r, c], i) => [`${r},${c}`, i] as const));

const NAMES = ['أنت', 'المنافس ١', 'المنافس ٢', 'المنافس ٣'];
const BOT_PALETTE = ['#DC2626', '#16A34A', '#2563EB', '#EAB308', '#A855F7', '#F97316'];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
type Phase = 'ready' | 'rolling' | 'pick' | 'moving' | 'bot' | 'pass' | 'over';

interface G {
  tokens: number[][]; // -1 base, 0..50 track, 51..55 home lane, 56 finished
  turn: number;
  dice: number[];
  used: boolean[];
  doubles: boolean;
  selected: number | null;
  phase: Phase;
  winner: number | null;
}

const freshGame = (turn = 0): G => ({
  tokens: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]),
  turn,
  dice: [],
  used: [],
  doubles: false,
  selected: null,
  phase: turn === 0 ? 'ready' : 'bot',
  winner: null,
});

const rnd = () => 1 + Math.floor(Math.random() * 6);
const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const canMove = (prog: number, die: number) => (prog === -1 ? die === 6 : prog + die <= FINISH);

const movableTokens = (tokens: number[][], seat: number, die: number): number[] =>
  tokens[seat].map((p, i) => (canMove(p, die) ? i : -1)).filter((i) => i >= 0);

const remainingIdx = (g: G): number[] => g.dice.map((_, i) => i).filter((i) => !g.used[i]);

const hasMove = (g: G, seat: number) =>
  remainingIdx(g).some((j) => movableTokens(g.tokens, seat, g.dice[j]).length > 0);

const shade = (hex: string, factor: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
};

const colorDistance = (a: string, b: string) => {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const dr = ((pa >> 16) & 255) - ((pb >> 16) & 255);
  const dg = ((pa >> 8) & 255) - ((pb >> 8) & 255);
  const db = (pa & 255) - (pb & 255);
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

const cellOf = (seat: number, idx: number, prog: number): Cell => {
  if (prog === -1) return BASE[seat][idx];
  if (prog <= 50) return TRACK[(START[seat] + prog) % 52];
  if (prog <= 55) return HOME[seat][prog - 51];
  return [7, 7];
};

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
// Rotation that brings each face to the front.
const FACE_ROT: Record<number, [number, number]> = {
  1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0],
};

/* ------------------------------------------------------------------ */
/*  Dice                                                               */
/* ------------------------------------------------------------------ */
const Die: React.FC<{
  value: number;
  rolling: boolean;
  used: boolean;
  selected: boolean;
  clickable: boolean;
  ghost: boolean;
  onClick: () => void;
}> = ({ value, rolling, used, selected, clickable, ghost, onClick }) => {
  const S = 68;
  const H = S / 2;
  const [rx, ry] = FACE_ROT[value] ?? [0, 0];
  const faceBase: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 14,
    background: 'linear-gradient(145deg, #FFFFFF 0%, #F1ECDD 100%)',
    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12), inset -4px -6px 10px rgba(0,0,0,0.06)',
    backfaceVisibility: 'hidden',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(3, 1fr)',
    padding: 9,
    gap: 2,
  };
  const faces: [number, string][] = [
    [1, `translateZ(${H}px)`],
    [6, `rotateY(180deg) translateZ(${H}px)`],
    [2, `rotateY(90deg) translateZ(${H}px)`],
    [5, `rotateY(-90deg) translateZ(${H}px)`],
    [3, `rotateX(90deg) translateZ(${H}px)`],
    [4, `rotateX(-90deg) translateZ(${H}px)`],
  ];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!clickable}
      aria-label={`نرد ${toArabicDigits(value)}`}
      className="relative shrink-0 bg-transparent border-0 p-0"
      style={{
        width: S,
        height: S,
        perspective: 520,
        opacity: ghost ? 0.5 : used ? 0.38 : 1,
        filter: used ? 'grayscale(0.6)' : undefined,
        cursor: clickable ? 'pointer' : 'default',
        transition: 'opacity .3s, filter .3s',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
          transition: rolling ? 'transform .07s linear' : 'transform .5s cubic-bezier(.2,.9,.3,1.15)',
        }}
      >
        {faces.map(([v, t]) => (
          <div key={v} style={{ ...faceBase, transform: t }}>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="flex items-center justify-center">
                {PIPS[v].includes(i) && (
                  <span
                    className="rounded-full"
                    style={{
                      width: 11,
                      height: 11,
                      background: 'radial-gradient(circle at 35% 30%, #4B4B4B, #111 70%)',
                      boxShadow: 'inset 0 -1px 1px rgba(255,255,255,0.2)',
                    }}
                  />
                )}
              </span>
            ))}
          </div>
        ))}
      </div>
      {selected && (
        <span
          className="pointer-events-none absolute -inset-1.5 rounded-2xl"
          style={{ boxShadow: '0 0 0 2px #FDE68A, 0 0 16px rgba(253,230,138,0.7)' }}
        />
      )}
    </button>
  );
};

/* ------------------------------------------------------------------ */
/*  Board                                                              */
/* ------------------------------------------------------------------ */
const CELL = 100 / 15;

const Board: React.FC<{
  tokens: number[][];
  colors: string[];
  movable: Set<string>;
  onToken: (idx: number) => void;
}> = ({ tokens, colors, movable, onToken }) => {
  const box = (r: number, c: number, h: number, w: number): React.CSSProperties => ({
    position: 'absolute',
    left: `${c * CELL}%`,
    top: `${r * CELL}%`,
    width: `${w * CELL}%`,
    height: `${h * CELL}%`,
  });

  const trackStart = new Map<number, number>(START.map((k, seat) => [k, seat]));
  const safeKeys = SAFE;

  // Tokens grouped by cell so that stacked pieces fan out slightly.
  const placed: { seat: number; idx: number; r: number; c: number }[] = [];
  tokens.forEach((arr, seat) =>
    arr.forEach((prog, idx) => {
      const [r, c] = cellOf(seat, idx, prog);
      placed.push({ seat, idx, r, c });
    })
  );
  const groups = new Map<string, typeof placed>();
  placed.forEach((p) => {
    const key = `${p.r},${p.c}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  });

  return (
    <div
      className="relative w-full aspect-square rounded-xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
      style={{ background: '#FBF7EC' }}
    >
      {/* Player bases */}
      {QUAD_ORIGIN.map(([r, c], seat) => (
        <React.Fragment key={`base-${seat}`}>
          <div style={{ ...box(r, c, 6, 6), background: colors[seat] }} />
          <div
            style={{
              ...box(r + 1, c + 1, 4, 4),
              background: '#FFFFFF',
              borderRadius: '14%',
              boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.06)',
            }}
          />
          {BASE[seat].map(([br, bc], i) => (
            <div
              key={`slot-${seat}-${i}`}
              style={{
                ...box(br, bc, 1, 1),
                padding: '12%',
                boxSizing: 'border-box',
              }}
            >
              <div
                className="w-full h-full rounded-full"
                style={{ background: shade(colors[seat], 0.85), opacity: 0.35 }}
              />
            </div>
          ))}
        </React.Fragment>
      ))}

      {/* Home lanes */}
      {HOME.map((lane, seat) =>
        lane.map(([r, c], i) => (
          <div
            key={`home-${seat}-${i}`}
            style={{
              ...box(r, c, 1, 1),
              background: i === lane.length - 1 ? colors[seat] : `${colors[seat]}77`,
              boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.14)',
            }}
          />
        ))
      )}

      {/* Track */}
      {TRACK.map(([r, c], k) => {
        const startSeat = trackStart.get(k);
        const isSafe = safeKeys.has(k) && startSeat === undefined;
        return (
          <div
            key={`track-${k}`}
            style={{
              ...box(r, c, 1, 1),
              background: startSeat !== undefined ? colors[startSeat] : '#FFFFFF',
              boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.16)',
            }}
          >
            {isSafe && (
              <span
                className="absolute inset-0 flex items-center justify-center font-bold"
                style={{ fontSize: 'clamp(7px, 1.4vw, 11px)', color: '#A16207' }}
              >
                ★
              </span>
            )}
          </div>
        );
      })}

      {/* Center */}
      <div
        style={{
          ...box(6, 6, 3, 3),
          background: `conic-gradient(from -45deg, ${colors[0]} 0deg 90deg, ${colors[1]} 90deg 180deg, ${colors[2]} 180deg 270deg, ${colors[3]} 270deg 360deg)`,
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.2)',
        }}
      >
        <div
          className="absolute rounded-full bg-white/95"
          style={{ left: '30%', top: '30%', width: '40%', height: '40%', boxShadow: '0 0 0 2px rgba(0,0,0,0.15)' }}
        />
      </div>

      {/* Tokens */}
      {placed.map((p) => {
        const key = `${p.r},${p.c}`;
        const group = groups.get(key) ?? [p];
        const n = group.length;
        const k = group.indexOf(p);
        const radius = n > 1 ? 1.5 : 0;
        const angle = n > 1 ? (k / n) * Math.PI * 2 - Math.PI / 4 : 0;
        const ox = Math.cos(angle) * radius;
        const oy = Math.sin(angle) * radius;
        const x = (p.c + 0.5) * CELL + ox;
        const y = (p.r + 0.5) * CELL + oy;
        const color = colors[p.seat];
        const isMovable = movable.has(`${p.seat}-${p.idx}`);
        return (
          <button
            key={`tok-${p.seat}-${p.idx}`}
            type="button"
            disabled={!isMovable}
            onClick={() => onToken(p.idx)}
            aria-label={`قطعة ${NAMES[p.seat]}`}
            className="absolute rounded-full border-2 border-white p-0"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: `${CELL * 0.74}%`,
              height: `${CELL * 0.74}%`,
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(circle at 35% 28%, #FFFFFF 0%, ${color} 38%, ${shade(color, 0.6)} 100%)`,
              boxShadow: isMovable
                ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${color}, 0 4px 8px rgba(0,0,0,0.45)`
                : '0 3px 6px rgba(0,0,0,0.45)',
              transition: 'left .16s linear, top .16s linear, box-shadow .2s',
              cursor: isMovable ? 'pointer' : 'default',
              zIndex: isMovable ? 20 : 10,
              animation: isMovable ? 'ludo-pulse 1s ease-in-out infinite' : undefined,
            }}
          />
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Game                                                               */
/* ------------------------------------------------------------------ */
export const LudoGame: React.FC<GameComponentProps> = ({ onGameComplete, restartKey }) => {
  const { prefs } = useTablePrefs();
  const frame = FRAME_THEMES.find((f) => f.id === prefs.frameTheme) ?? FRAME_THEMES[0];

  // Your color = the equipped avatar frame color. Bots take the nearest free palette colors.
  const colors = useMemo(() => {
    const you = frame.accentHex;
    const bots = BOT_PALETTE.filter((c) => colorDistance(c, you) > 70).slice(0, 3);
    while (bots.length < 3) bots.push(BOT_PALETTE[bots.length]);
    return [you, ...bots];
  }, [frame.accentHex]);

  const gRef = useRef<G>(freshGame());
  const [g, setG] = useState<G>(gRef.current);
  const genRef = useRef(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onGameComplete);
  useEffect(() => {
    onCompleteRef.current = onGameComplete;
  }, [onGameComplete]);

  const commit = (next: G) => {
    gRef.current = next;
    setG(next);
  };
  const patch = (p: Partial<G>) => commit({ ...gRef.current, ...p });

  /* ---------- async engine ---------- */
  const finishGame = (seat: number) => {
    if (completedRef.current) return;
    completedRef.current = true;
    const finishedYou = gRef.current.tokens[0].filter((p) => p === FINISH).length;
    if (seat === 0) {
      sound.victory();
      onCompleteRef.current(150 + finishedYou * 25, true);
    } else {
      sound.gameOver();
      onCompleteRef.current(finishedYou * 25, false);
    }
  };

  const rollSeq = async (seat: number, gen: number): Promise<boolean> => {
    if (gen !== genRef.current) return false;
    patch({ phase: 'rolling', turn: seat, dice: [1, 1], used: [false, false], selected: null, doubles: false });
    sound.dice();
    for (let i = 0; i < 8; i++) {
      await sleep(70);
      if (gen !== genRef.current) return false;
      patch({ dice: [rnd(), rnd()] });
    }
    const a = rnd();
    const b = rnd();
    patch({
      dice: [a, b],
      used: [false, false],
      doubles: a === b,
      selected: null,
      phase: seat === 0 ? 'pick' : 'bot',
    });
    await sleep(260);
    return gen === genRef.current;
  };

  const moveToken = async (seat: number, idx: number, j: number, gen: number) => {
    const start = gRef.current;
    const die = start.dice[j];
    const tokens = start.tokens.map((r) => [...r]);
    const from = tokens[seat][idx];
    const steps = from === -1 ? 1 : die;
    let prog = from;
    for (let s = 0; s < steps; s++) {
      prog = from === -1 ? 0 : prog + 1;
      tokens[seat][idx] = prog;
      patch({ tokens: tokens.map((r) => [...r]) });
      sound.click();
      await sleep(from === -1 ? 200 : 150);
      if (gen !== genRef.current) return;
    }

    let captured = false;
    if (prog >= 0 && prog <= 50) {
      const abs = (START[seat] + prog) % 52;
      if (!SAFE.has(abs)) {
        for (let o = 0; o < 4; o++) {
          if (o === seat) continue;
          for (let k = 0; k < 4; k++) {
            const op = tokens[o][k];
            if (op >= 0 && op <= 50 && (START[o] + op) % 52 === abs) {
              tokens[o][k] = -1;
              captured = true;
            }
          }
        }
      }
    }

    const used = gRef.current.used.map((u, i) => (i === j ? true : u));
    const won = tokens[seat].every((p) => p === FINISH);
    if (captured) sound.trickWin();
    patch({ tokens, used, selected: null, winner: won ? seat : null });
    if (won) {
      patch({ phase: 'over' });
      finishGame(seat);
    }
  };

  const botChoose = (state: G, seat: number): { j: number; idx: number } | null => {
    let best: { j: number; idx: number } | null = null;
    let bestScore = -Infinity;
    for (const j of remainingIdx(state)) {
      const die = state.dice[j];
      for (const idx of movableTokens(state.tokens, seat, die)) {
        const from = state.tokens[seat][idx];
        const to = from === -1 ? 0 : from + die;
        let score = to / 10;
        if (from === -1) score += 8;
        if (to === FINISH) score += 12;
        else if (to >= 0 && to <= 50) {
          const abs = (START[seat] + to) % 52;
          if (SAFE.has(abs)) score += 2;
          else {
            state.tokens.forEach((arr, o) => {
              if (o === seat) return;
              arr.forEach((op) => {
                if (op >= 0 && op <= 50 && (START[o] + op) % 52 === abs) score += 10;
              });
            });
          }
        }
        if (score > bestScore) {
          bestScore = score;
          best = { j, idx };
        }
      }
    }
    return best;
  };

  const endTurn = async (seat: number, gen: number) => {
    if (gen !== genRef.current) return;
    patch({ dice: [], used: [], doubles: false, selected: null });
    await sleep(300);
    if (gen !== genRef.current) return;
    await startTurn((seat + 1) % 4, gen);
  };

  const driveTurn = async (seat: number, gen: number): Promise<void> => {
    while (gen === genRef.current) {
      const state = gRef.current;
      if (state.winner !== null) return;
      const rem = remainingIdx(state);
      if (rem.length === 0) {
        if (state.doubles) {
          if (!(await rollSeq(seat, gen))) return;
          continue;
        }
        await endTurn(seat, gen);
        return;
      }
      if (!hasMove(state, seat)) {
        patch({ phase: 'pass' });
        await sleep(800);
        if (gen !== genRef.current) return;
        await endTurn(seat, gen);
        return;
      }
      if (seat === 0) {
        patch({ phase: 'pick' });
        return;
      }
      const choice = botChoose(state, seat);
      if (!choice) {
        patch({ phase: 'pass' });
        await sleep(600);
        continue;
      }
      patch({ phase: 'bot' });
      await moveToken(seat, choice.idx, choice.j, gen);
      if (gen !== genRef.current || gRef.current.winner !== null) return;
      await sleep(180);
    }
  };

  const startTurn = async (seat: number, gen: number) => {
    if (gen !== genRef.current) return;
    patch({ turn: seat, phase: seat === 0 ? 'ready' : 'bot', dice: [], used: [], doubles: false, selected: null });
    if (seat === 0) return;
    await sleep(550);
    if (gen !== genRef.current) return;
    if (!(await rollSeq(seat, gen))) return;
    await driveTurn(seat, gen);
  };

  /* ---------- user actions ---------- */
  const startGame = () => {
    const gen = ++genRef.current;
    completedRef.current = false;
    commit(freshGame(0));
  };

  const humanRoll = async () => {
    const state = gRef.current;
    if (state.phase !== 'ready' || state.turn !== 0) return;
    const gen = genRef.current;
    if (!(await rollSeq(0, gen))) return;
    await driveTurn(0, gen);
  };

  const humanMove = async (idx: number) => {
    const state = gRef.current;
    if (state.phase !== 'pick' || state.turn !== 0) return;
    const opts = remainingIdx(state).filter((j) => canMove(state.tokens[0][idx], state.dice[j]));
    if (opts.length === 0) return;
    const j = state.selected !== null && opts.includes(state.selected) ? state.selected : opts[0];
    const gen = genRef.current;
    patch({ phase: 'moving' });
    await moveToken(0, idx, j, gen);
    if (gen !== genRef.current || gRef.current.winner !== null) return;
    await driveTurn(0, gen);
  };

  const selectDie = (j: number) => {
    const state = gRef.current;
    if (state.phase !== 'pick' || state.turn !== 0 || state.used[j]) return;
    patch({ selected: state.selected === j ? null : j });
  };

  // Start (and restart) a fresh game whenever the host asks for it.
  useEffect(() => {
    startGame();
    return () => {
      genRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  /* ---------- derived view ---------- */
  const movable = useMemo(() => {
    const set = new Set<string>();
    if (g.phase !== 'pick' || g.turn !== 0) return set;
    const rem = remainingIdx(g);
    g.tokens[0].forEach((prog, idx) => {
      if (rem.some((j) => canMove(prog, g.dice[j]))) set.add(`0-${idx}`);
    });
    return set;
  }, [g]);

  const finishedBy = (seat: number) => g.tokens[seat].filter((p) => p === FINISH).length;

  const rollDisabled = g.phase !== 'ready' || g.turn !== 0;
  const buttonLabel: Record<Phase, string> = {
    ready: 'ارمِ النرد',
    rolling: '...',
    pick: 'حرّك قطعة',
    moving: '...',
    bot: `دور ${NAMES[g.turn]}`,
    pass: 'لا حركة',
    over: 'انتهت',
  };

  const showDice = g.dice.length === 2;
  const dieValues = showDice ? g.dice : [1, 1];

  return (
    <div
      className="relative rounded-2xl p-3 sm:p-5 border border-[#5B3A1E] shadow-[0_24px_60px_rgba(0,0,0,0.5)] overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 50% 35%, #1F7A4D 0%, #135737 55%, #0B3A24 100%)',
      }}
    >
      <style>{`@keyframes ludo-pulse { 0%,100% { transform: translate(-50%,-50%) scale(1); } 50% { transform: translate(-50%,-50%) scale(1.14); } }`}</style>

      {/* Seats */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {NAMES.map((name, seat) => {
          const active = g.turn === seat && g.winner === null;
          return (
            <div
              key={name}
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 bg-black/25 min-w-0"
              style={{
                boxShadow: active ? `0 0 0 2px ${colors[seat]}` : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/80"
                style={{ background: colors[seat] }}
              />
              <span className="text-[11px] sm:text-xs font-bold text-white truncate">{name}</span>
              <span className="ml-auto font-mono text-[11px] text-white/75 tabular-nums shrink-0">
                {toArabicDigits(finishedBy(seat))}/{toArabicDigits(4)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Board */}
      <div className="mx-auto w-full max-w-[520px] p-2 rounded-2xl bg-[#6B4423] shadow-inner">
        <Board
          tokens={g.tokens}
          colors={colors}
          movable={movable}
          onToken={(idx) => void humanMove(idx)}
        />
      </div>

      {/* Table: dice + roll */}
      <div className="mt-5 flex items-center justify-center gap-4 sm:gap-8">
        <Die
          value={dieValues[0]}
          rolling={g.phase === 'rolling'}
          used={showDice && g.used[0]}
          selected={g.selected === 0}
          clickable={g.phase === 'pick' && g.turn === 0 && showDice && !g.used[0]}
          ghost={!showDice}
          onClick={() => selectDie(0)}
        />
        <button
          type="button"
          onClick={() => void humanRoll()}
          disabled={rollDisabled}
          className="min-w-[132px] px-5 py-3 rounded-xl font-extrabold text-[#0B1117] text-sm bg-gradient-to-b from-[#F7D26B] to-[#D99B26] shadow-[0_6px_0_#9A6A12,0_12px_20px_rgba(0,0,0,0.35)] active:translate-y-[3px] active:shadow-[0_3px_0_#9A6A12] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:translate-y-0 transition-transform"
        >
          {buttonLabel[g.phase]}
        </button>
        <Die
          value={dieValues[1]}
          rolling={g.phase === 'rolling'}
          used={showDice && g.used[1]}
          selected={g.selected === 1}
          clickable={g.phase === 'pick' && g.turn === 0 && showDice && !g.used[1]}
          ghost={!showDice}
          onClick={() => selectDie(1)}
        />
      </div>

      {g.phase === 'over' && g.winner !== null && (
        <div className="absolute inset-0 bg-[#06140D]/80 backdrop-blur-[2px] flex items-center justify-center p-4 z-30">
          <div className="bg-[#131B24] border border-white/12 rounded-2xl p-6 w-full max-w-xs text-center space-y-4">
            <span
              className="mx-auto block w-10 h-10 rounded-full border-2 border-white"
              style={{ background: colors[g.winner] }}
            />
            <h3 className="text-xl font-extrabold text-white">
              {g.winner === 0 ? 'فزت!' : `فاز ${NAMES[g.winner]}`}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

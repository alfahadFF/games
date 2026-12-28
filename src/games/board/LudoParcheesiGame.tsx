import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// Supports Ludo (#13 لودو) and Parcheesi (#19 بارشيسي)
// 52-cell main track + 6-cell home stretch per player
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
  0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Red (left-top)
  1: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // Green (top-right)
  2: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Yellow (right-bottom)
  3: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Blue (bottom-left)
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
const PLAYER_NAMES = ['أنت (الأحمر)', 'الأخضر', 'الأصفر', 'الأزرق'];

// Progress: -1 = base, 0..50 = main track relative, 51..56 = home stretch, 56 = finished
export const LudoParcheesiGame: React.FC<GameComponentProps & { variant?: 'ludo' | 'parcheesi' }> = ({
  variant = 'ludo',
  onGameComplete,
  restartKey,
}) => {
  const isParcheesi = variant === 'parcheesi';
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [tokens, setTokens] = useState<number[][]>([
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
  ]);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState<number | null>(null);
  const [status, setStatus] = useState('ارمِ النرد للبدء');
  const [winner, setWinner] = useState<number | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setTokens([
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ]);
    setTurn(0);
    setDice(null);
    setWinner(null);
    setStatus('دورك — ارمِ النرد');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const canMoveToken = (prog: number, d: number): boolean => {
    if (prog === -1) return d === 6 || (isParcheesi && d === 5);
    return prog + d <= 56;
  };

  const tokenGridPos = (player: number, idx: number, prog: number): [number, number] => {
    if (prog === -1) return BASE_COORDS[player][idx];
    if (prog <= 50) return TRACK_COORDS[(START_OFFSET[player] + prog) % 52];
    const hIdx = Math.min(5, prog - 51);
    return HOME_STRETCH[player][hIdx];
  };

  const moveToken = useCallback(
    (player: number, idx: number, rolled: number) => {
      const next = tokens.map((arr) => [...arr]);
      const cur = next[player][idx];
      const nextProg = cur === -1 ? 0 : cur + rolled;
      next[player][idx] = nextProg;

      let captured = false;
      if (nextProg >= 0 && nextProg <= 50) {
        const absSq = (START_OFFSET[player] + nextProg) % 52;
        if (!SAFE_TRACK.has(absSq)) {
          for (let op = 0; op < 4; op++) {
            if (op === player) continue;
            for (let oi = 0; oi < 4; oi++) {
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
        if (player === 0) {
          sound.victory();
          onGameComplete(300);
        } else {
          sound.gameOver();
        }
        return;
      }

      const bonusTurn = rolled === 6 || captured || nextProg === 56;
      const nextTurn = bonusTurn ? player : (player + 1) % 4;
      setDice(null);
      setTurn(nextTurn);
      setStatus(
        bonusTurn
          ? `${PLAYER_NAMES[player]} حصل على دور إضافي!`
          : nextTurn === 0
            ? 'دورك — ارمِ النرد'
            : `دور ${PLAYER_NAMES[nextTurn]}...`
      );
    },
    [onGameComplete, tokens]
  );

  const rollDice = useCallback(
    (player: number) => {
      if (gameState !== 'PLAYING' || dice !== null) return;
      sound.dice();
      const rolled = 1 + Math.floor(Math.random() * 6);
      setDice(rolled);

      const movable = tokens[player]
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => canMoveToken(p, rolled));

      if (movable.length === 0) {
        setStatus(`${PLAYER_NAMES[player]} رمى ${toArabicDigits(rolled)} — لا توجد حركة متاحة`);
        timerRef.current = window.setTimeout(() => {
          const next = (player + 1) % 4;
          setDice(null);
          setTurn(next);
          setStatus(next === 0 ? 'دورك — ارمِ النرد' : `دور ${PLAYER_NAMES[next]}...`);
        }, 650);
        return;
      }

      if (player === 0 && movable.length === 1) {
        timerRef.current = window.setTimeout(() => moveToken(0, movable[0].i, rolled), 280);
      } else if (player === 0) {
        setStatus(`رميت ${toArabicDigits(rolled)} — اختر قطعة لتحريكها`);
      } else {
        // Bot chooses highest progress or exit base
        const sorted = [...movable].sort((a, b) => b.p - a.p);
        timerRef.current = window.setTimeout(() => moveToken(player, sorted[0].i, rolled), 480);
      }
    },
    [dice, gameState, isParcheesi, moveToken, tokens]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0 || dice !== null) return;
    timerRef.current = window.setTimeout(() => rollDice(turn), 500);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [dice, gameState, rollDice, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E9AE3B]">فردي · ٤ لاعبين (كل لاعب لحاله)</p>
            <h2 className="text-3xl font-extrabold text-white">
              {isParcheesi ? 'بارشيسي الكلاسيكية' : 'لودو الملكية'}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {isParcheesi
                ? 'أخرج قطعك بالرقم ٥ أو ٦، استغل الخانات الآمنة، وأوصل قطعك الأربع إلى المنتصف قبل المنافسين.'
                : 'ارمِ النرد وأخرج قطعك الأربع بالرقم ٦، طارد الخصوم وأوصل جميع قطعك إلى البيت الذهبي.'}
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ السباق
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-6 items-center relative">
      {/* 15x15 Board */}
      <div dir="ltr" className="w-full max-w-[500px] mx-auto aspect-square bg-[#FAF8F3] border-2 border-[#D99B26]/70 rounded-xl overflow-hidden grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] relative select-none">
        {Array.from({ length: 15 * 15 }, (_, idx) => {
          const r = Math.floor(idx / 15);
          const c = idx % 15;
          let bg = '#FAF8F3';
          if (r < 6 && c < 6) bg = '#DC2626';
          else if (r < 6 && c > 8) bg = '#16A34A';
          else if (r > 8 && c > 8) bg = '#EAB308';
          else if (r > 8 && c < 6) bg = '#2563EB';
          else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) bg = '#0B1117';
          else if (r === 7 && c >= 1 && c <= 5) bg = '#FCA5A5';
          else if (c === 7 && r >= 1 && r <= 5) bg = '#86EFAC';
          else if (r === 7 && c >= 9 && c <= 13) bg = '#FDE047';
          else if (c === 7 && r >= 9 && r <= 13) bg = '#93C5FD';

          const trackIdx = TRACK_COORDS.findIndex(([tr, tc]) => tr === r && tc === c);
          const isSafe = trackIdx !== -1 && SAFE_TRACK.has(trackIdx);

          return (
            <div
              key={`${r}-${c}`}
              style={{ backgroundColor: bg }}
              className="border border-black/12 flex items-center justify-center text-[10px] text-[#0B1117]"
            >
              {isSafe ? '★' : ''}
            </div>
          );
        })}

        {/* Tokens overlay */}
        {tokens.map((pTokens, player) =>
          pTokens.map((prog, idx) => {
            const [r, c] = tokenGridPos(player, idx, prog);
            const movable = player === 0 && turn === 0 && dice !== null && canMoveToken(prog, dice);
            return (
              <button
                key={`${player}-${idx}`}
                type="button"
                disabled={!movable}
                onClick={() => movable && dice !== null && moveToken(0, idx, dice)}
                style={{
                  top: `${(r + 0.5) * (100 / 15)}%`,
                  left: `${(c + 0.5) * (100 / 15)}%`,
                  backgroundColor: PLAYER_COLORS[player],
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-[5.5%] h-[5.5%] rounded-full border-2 border-white shadow-md transition-all duration-200 ${
                  movable ? 'ring-3 ring-[#0B1117] scale-125 cursor-pointer z-20' : 'z-10'
                }`}
              />
            );
          })
        )}
      </div>

      {/* Control Panel */}
      <div className="bg-[#0B1117] border border-white/10 rounded-xl p-5 flex flex-col items-center gap-4 text-center">
        <p className="text-[11px] font-semibold text-[#E9AE3B]">فردي · كل لاعب لحاله</p>
        <div className="w-full space-y-2 text-xs">
          {PLAYER_NAMES.map((name, i) => (
            <div
              key={name}
              className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                turn === i ? 'border-[#E9AE3B] bg-[#E9AE3B]/10' : 'border-white/8'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-bold text-white">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: PLAYER_COLORS[i] }} />
                {name}
              </span>
              <span className="font-mono text-slate-300 tabular-nums">
                {toArabicDigits(tokens[i].filter((p) => p === 56).length)} / ٤
              </span>
            </div>
          ))}
        </div>

        <div className="w-16 h-16 rounded-xl bg-[#FAF8F3] border-2 border-[#D99B26] flex items-center justify-center font-mono text-3xl font-extrabold text-[#111827]">
          {dice ? toArabicDigits(dice) : '؟'}
        </div>

        <p className="text-xs text-slate-300 min-h-[2.5rem] flex items-center">{status}</p>

        <button
          type="button"
          disabled={turn !== 0 || dice !== null || gameState !== 'PLAYING'}
          onClick={() => rollDice(0)}
          className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-45 text-[#0B1117] font-bold rounded-lg"
        >
          ارمِ النرد
        </button>
      </div>

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-30">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">فاز {PLAYER_NAMES[winner]}!</h3>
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

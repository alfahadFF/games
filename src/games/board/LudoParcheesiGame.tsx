import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UserRound } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { useFamily } from '../../contexts/FamilyContext';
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
  0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  1: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  2: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  3: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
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
const PLAYER_TOKEN_COLORS = ['#F87171', '#4ADE80', '#FDE047', '#60A5FA'];
const PLAYER_NAMES = ['أنت (الأحمر)', 'الأخضر', 'الأصفر', 'الأزرق'];
const PLAYER_COLOR_NAMES = ['أحمر', 'أخضر', 'أصفر', 'أزرق'];
const PLAYER_AVATARS = [
  '/avatars/ludo-red.jpg',
  '/avatars/ludo-green.jpg',
  '/avatars/ludo-yellow.jpg',
  '/avatars/ludo-blue.jpg',
];

const DICE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

type DiceRoll = [number, number];

const rollDie = (): number => 1 + Math.floor(Math.random() * 6);

const rollLabel = (rolled: DiceRoll): string =>
  `${toArabicDigits(rolled[0])} و${toArabicDigits(rolled[1])} (المجموع ${toArabicDigits(rolled[0] + rolled[1])})`;

const DiceFace: React.FC<{ value: number; testId: string }> = ({ value, testId }) => (
  <div
    data-testid={testId}
    data-value={value}
    role="img"
    aria-label={`نرد ${toArabicDigits(value)}`}
    className="ludo-premium-die relative h-10 w-10 shrink-0 rounded-lg border-2 border-[#D6D0C4] bg-[#FAF8F3] shadow-[0_3px_0_#A79E8E] sm:h-11 sm:w-11"
  >
    {DICE_PIPS[value].map(([x, y], index) => (
      <span
        key={`${x}-${y}-${index}`}
        className="absolute h-1.5 w-1.5 rounded-full bg-[#111827]"
        style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}
      />
    ))}
  </div>
);

const initialTokens = (): number[][] => [
  [-1, -1, -1, -1],
  [-1, -1, -1, -1],
  [-1, -1, -1, -1],
  [-1, -1, -1, -1],
];

// Progress: -1 = base, 0..50 = main track relative, 51..56 = home stretch, 56 = finished
export const LudoParcheesiGame: React.FC<
  GameComponentProps & { variant?: 'ludo' | 'parcheesi'; directPlay?: boolean }
> = ({
  variant = 'ludo',
  directPlay,
  onGameComplete,
  restartKey,
}) => {
  const isParcheesi = variant === 'parcheesi';
  const shouldOpenDirectly = directPlay ?? variant === 'ludo';
  const { activeAvatarUrl } = useFamily();
  const [gameState, setGameState] = useState<GameState>(
    shouldOpenDirectly ? 'PLAYING' : 'TITLE_MENU'
  );
  const [tokens, setTokens] = useState<number[][]>(initialTokens);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState<DiceRoll | null>(null);
  const [faces, setFaces] = useState<DiceRoll>([1, 1]);
  const [status, setStatus] = useState(
    shouldOpenDirectly ? 'دورك — ارمِ النرد' : 'ارمِ النرد للبدء'
  );
  const [winner, setWinner] = useState<number | null>(null);

  // Keep bot scheduling separate from action timing so a render cannot cancel
  // the delayed move that was just scheduled by a bot roll.
  const botTimerRef = useRef<number | null>(null);
  const actionTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    if (actionTimerRef.current !== null) window.clearTimeout(actionTimerRef.current);
    botTimerRef.current = null;
    actionTimerRef.current = null;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startGame = useCallback(() => {
    clearTimers();
    setTokens(initialTokens());
    setTurn(0);
    setDice(null);
    setFaces([1, 1]);
    setWinner(null);
    setStatus('دورك — ارمِ النرد');
    setGameState('PLAYING');
    sound.click();
  }, [clearTimers]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const canMoveToken = useCallback(
    (prog: number, rolled: DiceRoll): boolean => {
      if (prog === -1) {
        // Keep the variant's entry rule: Ludo enters on a six, while
        // Parcheesi also enters on a five. Once out, movement uses both dice.
        const exits = isParcheesi ? [5, 6] : [6];
        return rolled.some((die) => exits.includes(die));
      }
      return prog + rolled[0] + rolled[1] <= 56;
    },
    [isParcheesi]
  );

  const tokenGridPos = (player: number, idx: number, prog: number): [number, number] => {
    if (prog === -1) return BASE_COORDS[player][idx];
    if (prog <= 50) return TRACK_COORDS[(START_OFFSET[player] + prog) % 52];
    const hIdx = Math.min(5, prog - 51);
    return HOME_STRETCH[player][hIdx];
  };

  const moveToken = useCallback(
    (player: number, idx: number, rolled: DiceRoll) => {
      // A manual move wins the race against the auto-move timer.
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = null;
      }
      const next = tokens.map((arr) => [...arr]);
      const cur = next[player][idx];
      const steps = rolled[0] + rolled[1];
      const nextProg = cur === -1 ? 0 : cur + steps;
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
        setDice(null);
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

      // Doubles, captures, and reaching the finish grant another turn.
      const bonusTurn = rolled[0] === rolled[1] || captured || nextProg === 56;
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
      // Each face is rolled independently; the displayed pair is also the
      // pair used to determine legal moves and the movement distance.
      const first = rollDie();
      const second = rollDie();
      const rolled: DiceRoll = [first, second];
      setFaces(rolled);
      setDice(rolled);

      const movable = tokens[player]
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => canMoveToken(p, rolled));

      if (movable.length === 0) {
        setStatus(`${PLAYER_NAMES[player]} رمى ${rollLabel(rolled)} — لا توجد حركة متاحة`);
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          const next = (player + 1) % 4;
          setDice(null);
          setTurn(next);
          setStatus(next === 0 ? 'دورك — ارمِ النرد' : `دور ${PLAYER_NAMES[next]}...`);
        }, 650);
        return;
      }

      if (player === 0 && movable.length === 1) {
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          moveToken(0, movable[0].i, rolled);
        }, 280);
      } else if (player === 0) {
        setStatus(`رميت ${rollLabel(rolled)} — اختر قطعة لتحريكها`);
      } else {
        // Bot chooses highest progress or exit base, as in the original game.
        const sorted = [...movable].sort((a, b) => b.p - a.p);
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          moveToken(player, sorted[0].i, rolled);
        }, 480);
      }
    },
    [canMoveToken, dice, gameState, moveToken, tokens]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0 || dice !== null) return;
    const timer = window.setTimeout(() => {
      botTimerRef.current = null;
      rollDice(turn);
    }, 500);
    botTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (botTimerRef.current === timer) botTimerRef.current = null;
    };
  }, [dice, gameState, rollDice, turn]);

  if (!shouldOpenDirectly && gameState === 'TITLE_MENU') {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#131B24] p-6 text-center sm:p-10">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E9AE3B]">فردي · ٤ لاعبين (كل لاعب لحاله)</p>
            <h2 className="text-3xl font-extrabold text-white">
              {isParcheesi ? 'بارشيسي الكلاسيكية' : 'لودو الملكية'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              {isParcheesi
                ? 'أخرج قطعك بالرقم ٥ أو ٦، استغل الخانات الآمنة، وأوصل قطعك الأربع إلى المنتصف قبل المنافسين.'
                : 'ارمِ النرد وأخرج قطعك الأربع بالرقم ٦، طارد الخصوم وأوصل جميع قطعك إلى البيت الذهبي.'}
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="rounded-lg bg-[#D99B26] px-8 py-3 font-bold text-[#0B1117] hover:bg-[#E9AE3B]"
          >
            ابدأ السباق
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="ludo-table"
      className="ludo-premium-table relative flex min-h-[360px] w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#131B24]"
    >
      {/* Compact player/avatar rail; color is the player identifier. */}
      <div className="ludo-premium-players flex shrink-0 items-center justify-center gap-3 px-3 py-2" dir="ltr">
        {PLAYER_COLORS.map((color, player) => (
          <div
            key={color}
            className={`ludo-premium-player relative ${gameState === 'PLAYING' && turn === player ? 'is-active' : ''}`}
            style={{ '--player-color': color } as React.CSSProperties}
            title={`اللاعب ${PLAYER_COLOR_NAMES[player]}`}
            aria-label={`اللاعب ${PLAYER_COLOR_NAMES[player]}`}
          >
            <div
              data-testid={`ludo-player-${player}`}
              data-player-color={color}
              className="ludo-premium-avatar flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-4 bg-[#FAF8F3] shadow-md sm:h-11 sm:w-11"
              style={{ borderColor: color }}
            >
              <UserRound className="absolute h-5 w-5" style={{ color }} aria-hidden="true" />
              <img
                src={player === 0 && activeAvatarUrl ? activeAvatarUrl : PLAYER_AVATARS[player]}
                alt=""
                draggable={false}
                className="relative h-full w-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            </div>
            {gameState === 'PLAYING' && turn === player && (
              <span
                data-testid={`ludo-turn-${player}`}
                className="ludo-turn-dot absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: color }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-2">
        <div
          data-testid="ludo-board"
          dir="ltr"
          style={{ width: 'min(100%, 46vh)', maxWidth: '560px' }}
          className="ludo-premium-board relative aspect-square select-none overflow-hidden rounded-xl border-2 border-[#D99B26]/70 bg-[#FAF8F3] grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))]"
        >
          {Array.from({ length: 15 * 15 }, (_, idx) => {
            const r = Math.floor(idx / 15);
            const c = idx % 15;
            const isYard =
              (r < 6 && c < 6) ||
              (r < 6 && c > 8) ||
              (r > 8 && c > 8) ||
              (r > 8 && c < 6);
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
                className={`ludo-premium-cell flex items-center justify-center border border-black/12 text-[10px] text-[#0B1117] ${isYard ? 'ludo-yard-cell' : 'ludo-path-cell'} ${isSafe ? 'ludo-safe-cell' : ''}`}
              >
                {isSafe ? <span className="ludo-safe-star">★</span> : null}
              </div>
            );
          })}

          <div className="ludo-premium-hub" aria-hidden="true">
            <span>✦</span>
          </div>

          {tokens.map((pTokens, player) =>
            pTokens.map((prog, idx) => {
              const [r, c] = tokenGridPos(player, idx, prog);
              const movable =
                player === 0 && turn === 0 && dice !== null && canMoveToken(prog, dice);
              return (
                <button
                  key={`${player}-${idx}`}
                  type="button"
                  data-testid={`ludo-token-${player}-${idx}`}
                  data-progress={prog}
                  aria-label={`قطعة ${player + 1}-${idx + 1}`}
                  disabled={!movable}
                  onClick={() => movable && dice !== null && moveToken(0, idx, dice)}
                  style={{
                    top: `${(r + 0.5) * (100 / 15)}%`,
                    left: `${(c + 0.5) * (100 / 15)}%`,
                    backgroundColor: PLAYER_TOKEN_COLORS[player],
                    '--token-color': PLAYER_TOKEN_COLORS[player],
                  } as React.CSSProperties}
                  className={`ludo-premium-token absolute z-10 h-[5.5%] w-[5.5%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md transition-all duration-200 ${
                    movable ? 'is-movable z-20 scale-125 cursor-pointer ring-3 ring-[#0B1117]' : ''
                  }`}
                />
              );
            })
          )}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{status}</p>

      <div
        className="ludo-premium-tray flex shrink-0 flex-nowrap items-center justify-center gap-2 border-t border-white/10 bg-[#0B1117] px-3 py-3 sm:gap-3"
        dir="ltr"
      >
        <DiceFace value={faces[0]} testId="ludo-die-1" />
        <DiceFace value={faces[1]} testId="ludo-die-2" />
        <button
          type="button"
          aria-label="ارمِ النرد"
          disabled={turn !== 0 || dice !== null || gameState !== 'PLAYING'}
          onClick={() => rollDice(0)}
          className="ludo-premium-roll pro-gold-btn inline-flex min-w-[124px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-bold text-[#0B1117] transition-colors sm:min-w-[132px] sm:px-5"
        >
          <span aria-hidden="true">🎲</span>
          <span>ارمِ النرد</span>
        </button>
      </div>

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="ludo-premium-game-over absolute inset-0 z-40 flex items-center justify-center bg-[#0B1117]/90 p-4 backdrop-blur-xs">
          <div className="ludo-premium-game-over-card w-full max-w-xs space-y-4 rounded-xl border border-white/12 bg-[#131B24] p-6 text-center">
            <h3 className="text-2xl font-extrabold text-white">فاز {PLAYER_NAMES[winner]}!</h3>
            <button
              type="button"
              onClick={startGame}
              className="pro-gold-btn w-full rounded-lg py-2.5 font-bold text-[#0B1117]"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

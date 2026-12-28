import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const BOX_SIZE = 4; // 4x4 boxes -> 5x5 dots

export const DotsAndBoxesGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [hLines, setHLines] = useState<boolean[][]>([]);
  const [vLines, setVLines] = useState<boolean[][]>([]);
  const [boxes, setBoxes] = useState<(0 | 1 | 2)[][]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [scores, setScores] = useState<[number, number]>([0, 0]);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(
    (m: 'bot' | 'pvp' = mode) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setMode(m);
      setHLines(Array.from({ length: BOX_SIZE + 1 }, () => Array(BOX_SIZE).fill(false)));
      setVLines(Array.from({ length: BOX_SIZE }, () => Array(BOX_SIZE + 1).fill(false)));
      setBoxes(Array.from({ length: BOX_SIZE }, () => Array<0 | 1 | 2>(BOX_SIZE).fill(0)));
      setTurn(1);
      setScores([0, 0]);
      setGameState('PLAYING');
      sound.click();
    },
    [mode]
  );

  useEffect(() => {
    if (restartKey > 0) startGame(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const claimLine = useCallback(
    (type: 'h' | 'v', r: number, c: number, who: 1 | 2) => {
      if (gameState !== 'PLAYING') return;
      if (type === 'h' && hLines[r][c]) return;
      if (type === 'v' && vLines[r][c]) return;

      const nextH = hLines.map((row) => [...row]);
      const nextV = vLines.map((row) => [...row]);
      if (type === 'h') nextH[r][c] = true;
      else nextV[r][c] = true;

      const nextBoxes = boxes.map((row) => [...row]);
      let gained = 0;
      for (let br = 0; br < BOX_SIZE; br++) {
        for (let bc = 0; bc < BOX_SIZE; bc++) {
          if (
            nextBoxes[br][bc] === 0 &&
            nextH[br][bc] &&
            nextH[br + 1][bc] &&
            nextV[br][bc] &&
            nextV[br][bc + 1]
          ) {
            nextBoxes[br][bc] = who;
            gained++;
          }
        }
      }

      const nextScores: [number, number] = [
        scores[0] + (who === 1 ? gained : 0),
        scores[1] + (who === 2 ? gained : 0),
      ];
      setHLines(nextH);
      setVLines(nextV);
      setBoxes(nextBoxes);
      setScores(nextScores);

      if (gained > 0) sound.trickWin();
      else sound.click();

      if (nextScores[0] + nextScores[1] === BOX_SIZE * BOX_SIZE) {
        setGameState('GAME_OVER');
        if (nextScores[0] >= nextScores[1]) {
          sound.victory();
          onGameComplete(nextScores[0] * 20);
        } else {
          sound.gameOver();
        }
        return;
      }

      if (gained === 0) setTurn(who === 1 ? 2 : 1);
    },
    [boxes, gameState, hLines, onGameComplete, scores, vLines]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'bot' || turn !== 2) return;
    timerRef.current = window.setTimeout(() => {
      const avail: { type: 'h' | 'v'; r: number; c: number; completes: boolean }[] = [];
      for (let r = 0; r <= BOX_SIZE; r++) {
        for (let c = 0; c < BOX_SIZE; c++) {
          if (!hLines[r][c]) {
            const topDone = r > 0 && hLines[r - 1][c] && vLines[r - 1][c] && vLines[r - 1][c + 1];
            const botDone = r < BOX_SIZE && hLines[r + 1][c] && vLines[r][c] && vLines[r][c + 1];
            avail.push({ type: 'h', r, c, completes: topDone || botDone });
          }
        }
      }
      for (let r = 0; r < BOX_SIZE; r++) {
        for (let c = 0; c <= BOX_SIZE; c++) {
          if (!vLines[r][c]) {
            const leftDone = c > 0 && hLines[r][c - 1] && hLines[r + 1][c - 1] && vLines[r][c - 1];
            const rightDone = c < BOX_SIZE && hLines[r][c] && hLines[r + 1][c] && vLines[r][c + 1];
            avail.push({ type: 'v', r, c, completes: leftDone || rightDone });
          }
        }
      }
      if (avail.length === 0) return;
      const winning = avail.filter((a) => a.completes);
      const pool = winning.length > 0 ? winning : avail;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      claimLine(pick.type, pick.r, pick.c, 2);
    }, 420);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [claimLine, gameState, hLines, mode, turn, vLines]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">النقاط والمربعات</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            صل النقاط بالتناوب! من يغلق الضلع الرابع لأي مربع يملكه ويحصل على دور إضافي.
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

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-6 flex flex-col items-center gap-5 relative">
      <div className="w-full max-w-[420px] flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className={turn === 1 ? 'font-bold text-[#E9AE3B]' : 'text-slate-400'}>
          {mode === 'bot' ? 'أنت' : 'اللاعب ١'}: {toArabicDigits(scores[0])}
        </span>
        <span className="text-white font-bold">
          {turn === 1 ? 'دور الذهبي' : mode === 'bot' ? 'دور الكمبيوتر' : 'دور الأزرق'}
        </span>
        <span className={turn === 2 ? 'font-bold text-sky-400' : 'text-slate-400'}>
          {mode === 'bot' ? 'الكمبيوتر' : 'اللاعب ٢'}: {toArabicDigits(scores[1])}
        </span>
      </div>

      {/* SVG Grid for accurate clickable edges */}
      <svg viewBox="0 0 260 260" className="w-full max-w-[380px] select-none">
        {boxes.map((row, br) =>
          row.map((owner, bc) =>
            owner !== 0 ? (
              <rect
                key={`box-${br}-${bc}`}
                x={26 + bc * 54}
                y={26 + br * 54}
                width="48"
                height="48"
                rx="4"
                fill={owner === 1 ? 'rgba(233, 174, 59, 0.32)' : 'rgba(56, 189, 248, 0.32)'}
              />
            ) : null
          )
        )}

        {/* Horizontal edges */}
        {hLines.map((row, r) =>
          row.map((drawn, c) => (
            <g
              key={`h-${r}-${c}`}
              onClick={() => (mode === 'pvp' || turn === 1) && claimLine('h', r, c, turn)}
              className={!drawn ? 'cursor-pointer group' : ''}
            >
              <rect x={24 + c * 54} y={14 + r * 54} width="52" height="18" fill="transparent" />
              <line
                x1={25 + c * 54}
                y1={23 + r * 54}
                x2={75 + c * 54}
                y2={23 + r * 54}
                stroke={drawn ? '#E9AE3B' : 'rgba(255,255,255,0.12)'}
                strokeWidth={drawn ? '6' : '4'}
                strokeLinecap="round"
              />
            </g>
          ))
        )}

        {/* Vertical edges */}
        {vLines.map((row, r) =>
          row.map((drawn, c) => (
            <g
              key={`v-${r}-${c}`}
              onClick={() => (mode === 'pvp' || turn === 1) && claimLine('v', r, c, turn)}
              className={!drawn ? 'cursor-pointer group' : ''}
            >
              <rect x={14 + c * 54} y={24 + r * 54} width="18" height="52" fill="transparent" />
              <line
                x1={23 + c * 54}
                y1={25 + r * 54}
                x2={23 + c * 54}
                y2={75 + r * 54}
                stroke={drawn ? '#E9AE3B' : 'rgba(255,255,255,0.12)'}
                strokeWidth={drawn ? '6' : '4'}
                strokeLinecap="round"
              />
            </g>
          ))
        )}

        {/* Dots */}
        {Array.from({ length: BOX_SIZE + 1 }, (_, r) =>
          Array.from({ length: BOX_SIZE + 1 }, (_, c) => (
            <circle key={`d-${r}-${c}`} cx={23 + c * 54} cy={23 + r * 54} r="5.5" fill="#F8FAFC" />
          ))
        )}
      </svg>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {scores[0] === scores[1]
                ? 'تعادل!'
                : scores[0] > scores[1]
                  ? 'فاز الذهبي!'
                  : 'فاز الأزرق!'}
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

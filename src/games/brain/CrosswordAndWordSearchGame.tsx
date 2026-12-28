import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// Crossword: 5x5 interlocking Arabic clues
const CROSSWORD_CELLS: (string | null)[][] = [
  ['ق', 'م', 'ر', null, 'ش'],
  ['ل', null, 'م', null, 'م'],
  ['م', 'ك', 'ا', 'ن', 'س'],
  [null, null, 'ل', null, null],
  ['ب', 'ح', 'ر', null, null],
];
const CROSSWORD_CLUES = [
  'أفقي ١: جسم ينير السماء ليلاً (قمر)',
  'أفقي ٣: موضع أو موقع (مكان)',
  'أفقي ٥: مسطح مائي كبير مالح (بحر)',
  'عمودي ١: أداة للكتابة (قلم)',
  'عمودي ٣: حبيبات ذهبية في الصحراء (رمال)',
  'عمودي ٥: نجم يضيء النهار (شمس)',
];
const ARABIC_KEYS = ['ق', 'م', 'ر', 'ش', 'ل', 'ك', 'ا', 'ن', 'س', 'ب', 'ح'];

// Word search 7x7 Arabic grid (LTR indexing with clear RTL reading hints)
const WS_GRID: string[][] = [
  ['ق', 'م', 'ر', 'ف', 'ط', 'ب', 'و'],
  ['ش', 'ك', 'ت', 'ا', 'ب', 'ع', 'ل'],
  ['م', 'د', 'ر', 'س', 'ة', 'ن', 'ز'],
  ['س', 'ي', 'ح', 'ب', 'ح', 'ر', 'ي'],
  ['ا', 'ل', 'و', 'ط', 'ن', 'س', 'د'],
  ['ن', 'ج', 'م', 'غ', 'ص', 'ق', 'ر'],
  ['ز', 'ه', 'ر', 'ة', 'ج', 'ب', 'ل'],
];
const WS_WORDS = [
  { word: 'قمر', cells: ['0-0', '0-1', '0-2'] },
  { word: 'كتاب', cells: ['1-1', '1-2', '1-3', '1-4'] },
  { word: 'مدرسة', cells: ['2-0', '2-1', '2-2', '2-3', '2-4'] },
  { word: 'بحر', cells: ['3-3', '3-4', '3-5'] },
  { word: 'نجم', cells: ['5-0', '5-1', '5-2'] },
  { word: 'جبل', cells: ['6-4', '6-5', '6-6'] },
];

export const CrosswordAndWordSearchGame: React.FC<GameComponentProps & { mode: 'crossword' | 'word_search' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Crossword state
  const [cwBoard, setCwBoard] = useState<string[][]>(() =>
    CROSSWORD_CELLS.map((row) => row.map((v) => (v ? '' : '#')))
  );
  const [cwSelected, setCwSelected] = useState<[number, number] | null>([0, 0]);

  // Word Search state
  const [wsPicked, setWsPicked] = useState<string[]>([]);
  const [wsFoundWords, setWsFoundWords] = useState<string[]>([]);

  const startGame = useCallback(() => {
    setCwBoard(CROSSWORD_CELLS.map((row) => row.map((v) => (v ? '' : '#'))));
    setCwSelected([0, 0]);
    setWsPicked([]);
    setWsFoundWords([]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const enterCrosswordLetter = (ch: string) => {
    if (!cwSelected || gameState !== 'PLAYING') return;
    const [r, c] = cwSelected;
    if (!CROSSWORD_CELLS[r][c]) return;
    const next = cwBoard.map((row) => [...row]);
    next[r][c] = ch;
    setCwBoard(next);

    if (ch === CROSSWORD_CELLS[r][c]) sound.pop();
    else sound.error();

    let correctCount = 0;
    let totalCount = 0;
    for (let rr = 0; rr < 5; rr++) {
      for (let cc = 0; cc < 5; cc++) {
        if (CROSSWORD_CELLS[rr][cc]) {
          totalCount++;
          if (next[rr][cc] === CROSSWORD_CELLS[rr][cc]) correctCount++;
        }
      }
    }
    onScoreUpdate?.(correctCount * 15);
    if (correctCount === totalCount) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(240, true);
    }
  };

  const toggleWsCell = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;
    const key = `${r}-${c}`;
    const nextPicked = wsPicked.includes(key) ? wsPicked.filter((k) => k !== key) : [...wsPicked, key];

    // Check if any remaining word's cells are now subset of nextPicked
    const newlyFound: string[] = [];
    for (const w of WS_WORDS) {
      if (!wsFoundWords.includes(w.word) && w.cells.every((cellKey) => nextPicked.includes(cellKey))) {
        newlyFound.push(w.word);
      }
    }

    if (newlyFound.length > 0) {
      sound.success();
      const allFound = [...wsFoundWords, ...newlyFound];
      setWsFoundWords(allFound);
      setWsPicked(nextPicked);
      onScoreUpdate?.(allFound.length * 35);
      if (allFound.length === WS_WORDS.length) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(250, true);
      }
    } else {
      sound.click();
      setWsPicked(nextPicked);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'crossword' ? 'الكلمات المتقاطعة' : 'البحث عن الكلمات'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'crossword'
              ? 'اقرأ تلميحات الكلمات الأفقية والعمودية ثم اختر المربع واكتب الحرف الصحيح لإتمام الشبكة.'
              : 'ابحث في شبكة الحروف عن الكلمات الست المطلوبة واضغط على حروفها لتحديدها!'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ التحدي
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col justify-between gap-5 relative">
      {mode === 'crossword' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
          <div className="flex flex-col items-center gap-4">
            <div className="grid grid-cols-5 gap-1.5 w-full max-w-[280px] bg-[#090E14] p-2.5 rounded-xl border border-white/12">
              {CROSSWORD_CELLS.map((row, r) =>
                row.map((target, c) => {
                  if (!target) {
                    return <div key={`${r}-${c}`} className="aspect-square rounded bg-[#070A0E]" />;
                  }
                  const val = cwBoard[r][c];
                  const isSel = cwSelected?.[0] === r && cwSelected?.[1] === c;
                  const isRight = val === target;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => setCwSelected([r, c])}
                      className={`aspect-square rounded border font-display text-lg font-extrabold flex items-center justify-center ${
                        isSel
                          ? 'border-[#E9AE3B] bg-[#D99B26]/25 text-white'
                          : isRight
                            ? 'border-emerald-400/60 bg-emerald-900/25 text-emerald-200'
                            : 'border-white/15 bg-[#1A2430] text-white'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2 max-w-sm">
              {ARABIC_KEYS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => enterCrosswordLetter(ch)}
                  className="w-10 h-10 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/15 font-bold text-white"
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-2 text-xs text-slate-300">
            <h3 className="text-sm font-bold text-[#E9AE3B] mb-2">التلميحات:</h3>
            {CROSSWORD_CLUES.map((clue) => (
              <p key={clue} className="leading-relaxed">{clue}</p>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-6 items-center">
          <div className="grid grid-cols-7 gap-1.5 max-w-[350px] w-full mx-auto bg-[#090E14] p-2.5 rounded-xl border border-white/12">
            {WS_GRID.map((row, r) =>
              row.map((ch, c) => {
                const key = `${r}-${c}`;
                const inFound = WS_WORDS.some((w) => wsFoundWords.includes(w.word) && w.cells.includes(key));
                const picked = wsPicked.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleWsCell(r, c)}
                    className={`aspect-square rounded-lg border text-lg font-extrabold flex items-center justify-center transition-colors ${
                      inFound
                        ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                        : picked
                          ? 'bg-[#D99B26] border-white text-[#0B1117]'
                          : 'bg-[#1A2430] border-white/10 text-white hover:border-[#D99B26]/60'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })
            )}
          </div>

          <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#E9AE3B]">
              الكلمات المطلوبة ({toArabicDigits(wsFoundWords.length)} / {toArabicDigits(WS_WORDS.length)}):
            </h3>
            <div className="flex flex-wrap gap-2">
              {WS_WORDS.map((w) => {
                const found = wsFoundWords.includes(w.word);
                return (
                  <span
                    key={w.word}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold border ${
                      found ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300 line-through' : 'bg-[#131B24] border-white/10 text-white'
                    }`}
                  >
                    {w.word}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أكملت اللغز اللغوي!</h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              إعادة اللعب
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

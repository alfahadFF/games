import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Trash2 } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const PROMPTS = [
  { word: 'منزل', hint: 'مكان للعيش له باب ونوافذ' },
  { word: 'شمس', hint: 'تضيء النهار في السماء' },
  { word: 'سفينة', hint: 'تبحر فوق الأمواج' },
  { word: 'شجرة', hint: 'لها جذع وأغصان وأوراق خضراء' },
  { word: 'سيارة', hint: 'لها ٤ عجلات وتسير على الطريق' },
  { word: 'سمكة', hint: 'تعيش في البحر ولها زعانف' },
  { word: 'ساعة', hint: 'تخبرنا بالوقت' },
  { word: 'صاروخ', hint: 'ينطلق إلى الفضاء' },
  { word: 'قطة', hint: 'حيوان أليف يموء' },
  { word: 'هلال', hint: 'يظهر في سماء الليل' },
];

const COLORS = ['#111827', '#C82829', '#2563EB', '#16A34A', '#D97706', '#9333EA'];

export const DrawAndGuessGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [promptIdx, setPromptIdx] = useState(0);
  const [hideWord, setHideWord] = useState(false);
  const [guessInput, setGuessInput] = useState('');
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [color, setColor] = useState(COLORS[0]);
  const [feedback, setFeedback] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const lastPt = useRef<{ x: number; y: number } | null>(null);

  const clearCanvas = useCallback(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, 760, 380);
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    setRound(1);
    setPromptIdx(Math.floor(Math.random() * PROMPTS.length));
    setHideWord(false);
    setGuessInput('');
    setFeedback('');
    setGameState('PLAYING');
    window.setTimeout(clearCanvas, 30);
    sound.click();
  }, [clearCanvas]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const coords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 760, y: ((e.clientY - r.top) / r.height) * 380 };
  };

  const checkGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guessInput.trim();
    const target = PROMPTS[promptIdx].word;
    if (!clean) return;
    if (clean === target || target.includes(clean) && clean.length >= 3) {
      sound.victory();
      const nextScore = score + 100;
      setScore(nextScore);
      setFeedback(`إجابة صحيحة! الكلمة هي «${target}»`);
      setGuessInput('');
      if (round >= 5) {
        setGameState('GAME_OVER');
        onGameComplete(nextScore);
      } else {
        window.setTimeout(() => {
          setRound((r) => r + 1);
          setPromptIdx((i) => (i + 1) % PROMPTS.length);
          setFeedback('');
          setHideWord(false);
          clearCanvas();
        }, 1000);
      }
    } else {
      sound.error();
      setFeedback('محاولة قريبة — حاول مرة أخرى');
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">ارسم وخمّن</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            يرسم أحد اللاعبين الكلمة السرية (يمكنك إخفاء الكلمة أثناء التخمين) ويكتب اللاعب الآخر التخمين لجمع النقاط عبر ٥ جولات!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ الرسم
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 space-y-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm tabular-nums">
        <span>الجولة {toArabicDigits(round)} / ٥</span>
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#E9AE3B]">
            الكلمة للرسام: {hideWord ? '••••••' : PROMPTS[promptIdx].word}
          </span>
          <button
            type="button"
            onClick={() => setHideWord((h) => !h)}
            className="px-2.5 py-1 rounded bg-[#1A2430] text-slate-200 text-xs border border-white/10"
          >
            {hideWord ? 'إظهار' : 'إخفاء'}
          </button>
        </div>
        <span>النقاط: <strong className="font-mono text-[#E9AE3B]">{toArabicDigits(score)}</strong></span>
      </div>

      <div className="rounded-xl overflow-hidden border border-white/15 bg-[#FAF8F3]">
        <canvas
          ref={canvasRef}
          width={760}
          height={380}
          onPointerDown={(e) => {
            canvasRef.current?.setPointerCapture(e.pointerId);
            drawing.current = true;
            lastPt.current = coords(e);
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !lastPt.current) return;
            const ctx = canvasRef.current?.getContext('2d');
            if (!ctx) return;
            const pt = coords(e);
            ctx.strokeStyle = color;
            ctx.lineWidth = 7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(lastPt.current.x, lastPt.current.y);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
            lastPt.current = pt;
          }}
          onPointerUp={() => {
            drawing.current = false;
            lastPt.current = null;
          }}
          className="w-full h-auto block touch-none cursor-crosshair"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setColor(hex)}
              style={{ backgroundColor: hex }}
              className={`w-7 h-7 rounded-full border-2 ${color === hex ? 'border-[#E9AE3B] scale-110' : 'border-white/25'}`}
            />
          ))}
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-[#1A2430] text-slate-200 rounded-lg border border-white/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            مسح
          </button>
        </div>

        <form onSubmit={checkGuess} className="flex items-center gap-2 flex-1 sm:flex-initial">
          <input
            type="text"
            value={guessInput}
            onChange={(e) => setGuessInput(e.target.value)}
            placeholder={`اكتب التخمين (تلميح: ${PROMPTS[promptIdx].hint})`}
            className="flex-1 sm:w-64 h-10 px-3 rounded-lg bg-[#0B1117] border border-white/15 text-sm text-white"
          />
          <button
            type="submit"
            className="px-5 h-10 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-sm rounded-lg whitespace-nowrap"
          >
            تحقق
          </button>
        </form>
      </div>

      {feedback && <p className="text-xs text-[#E9AE3B] text-center font-bold">{feedback}</p>}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنتما!</h3>
            <p className="text-3xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(score)} نقطة</p>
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

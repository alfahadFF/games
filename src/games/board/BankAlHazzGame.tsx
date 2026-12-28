import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface Square {
  name: string;
  kind: 'go' | 'prop' | 'chance' | 'tax';
  price?: number;
  rent?: number;
  color?: string;
}

const BOARD: Square[] = [
  { name: 'البداية', kind: 'go' },
  { name: 'الرياض', kind: 'prop', price: 120, rent: 24, color: '#16A34A' },
  { name: 'جدة', kind: 'prop', price: 140, rent: 28, color: '#16A34A' },
  { name: 'بطاقة حظ', kind: 'chance' },
  { name: 'دبي', kind: 'prop', price: 200, rent: 40, color: '#2563EB' },
  { name: 'أبوظبي', kind: 'prop', price: 220, rent: 44, color: '#2563EB' },
  { name: 'رسوم بلدية', kind: 'tax', price: 80 },
  { name: 'القاهرة', kind: 'prop', price: 160, rent: 32, color: '#D97706' },
  { name: 'الإسكندرية', kind: 'prop', price: 170, rent: 34, color: '#D97706' },
  { name: 'بطاقة حظ', kind: 'chance' },
  { name: 'الدوحة', kind: 'prop', price: 240, rent: 48, color: '#9333EA' },
  { name: 'الكويت', kind: 'prop', price: 260, rent: 52, color: '#9333EA' },
  { name: 'مسقط', kind: 'prop', price: 190, rent: 38, color: '#0D9488' },
  { name: 'المنامة', kind: 'prop', price: 210, rent: 42, color: '#0D9488' },
  { name: 'ضريبة تجارية', kind: 'tax', price: 100 },
  { name: 'عمّان', kind: 'prop', price: 280, rent: 58, color: '#DC2626' },
];

export const BankAlHazzGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [cash, setCash] = useState<[number, number]>([1200, 1200]);
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  const [owners, setOwners] = useState<Record<number, 0 | 1>>({});
  const [turn, setTurn] = useState<0 | 1>(0);
  const [dice, setDice] = useState(1);
  const [pendingBuy, setPendingBuy] = useState<number | null>(null);
  const [log, setLog] = useState('ارمِ النرد لبدء جولة بنك الحظ');
  const [winner, setWinner] = useState<0 | 1 | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setCash([1200, 1200]);
    setPos([0, 0]);
    setOwners({});
    setTurn(0);
    setDice(1);
    setPendingBuy(null);
    setWinner(null);
    setLog('دورك — ارمِ النرد للتنقل وشراء المدن');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const finishTurn = useCallback(
    (nextCash: [number, number], who: 0 | 1) => {
      if (nextCash[0] <= 0 || nextCash[1] <= 0) {
        const w: 0 | 1 = nextCash[0] > nextCash[1] ? 0 : 1;
        setWinner(w);
        setGameState('GAME_OVER');
        if (w === 0) {
          sound.victory();
          onGameComplete(nextCash[0]);
        } else {
          sound.gameOver();
        }
        return;
      }
      setTurn(who === 0 ? 1 : 0);
    },
    [onGameComplete]
  );

  const rollTurn = useCallback(
    (who: 0 | 1) => {
      if (gameState !== 'PLAYING' || pendingBuy !== null) return;
      sound.dice();
      const d = 1 + Math.floor(Math.random() * 6);
      setDice(d);
      const actor = who === 0 ? 'أنت' : 'المنافس';
      const oldPos = pos[who];
      const nextIdx = (oldPos + d) % BOARD.length;
      const passedGo = oldPos + d >= BOARD.length;

      const nextPos: [number, number] = [...pos];
      nextPos[who] = nextIdx;
      setPos(nextPos);

      const nextCash: [number, number] = [...cash];
      if (passedGo) {
        nextCash[who] += 150;
      }

      const sq = BOARD[nextIdx];
      let msg = `${actor} رمى ${toArabicDigits(d)} ووصل إلى ${sq.name}`;
      if (passedGo) msg += ' (+١٥٠ مرور البداية)';

      if (sq.kind === 'tax' && sq.price) {
        nextCash[who] -= sq.price;
        setCash(nextCash);
        setLog(`${msg} — دفع رسوم ${toArabicDigits(sq.price)}`);
        sound.error();
        finishTurn(nextCash, who);
        return;
      }

      if (sq.kind === 'chance') {
        const bonus = Math.random() < 0.65 ? 120 : -80;
        nextCash[who] += bonus;
        setCash(nextCash);
        setLog(`${msg} — ${bonus > 0 ? `جائزة +${toArabicDigits(bonus)}` : `مخالفة ${toArabicDigits(bonus)}`}`);
        if (bonus > 0) sound.coin();
        else sound.error();
        finishTurn(nextCash, who);
        return;
      }

      if (sq.kind === 'prop' && sq.price && sq.rent) {
        const owner = owners[nextIdx];
        if (owner === undefined) {
          if (who === 0 && nextCash[0] >= sq.price) {
            setCash(nextCash);
            setPendingBuy(nextIdx);
            setLog(`${msg} — متاحة للشراء بـ ${toArabicDigits(sq.price)} ريال`);
            return;
          }
          if (who === 1 && nextCash[1] >= sq.price + 100) {
            nextCash[1] -= sq.price;
            setOwners((o) => ({ ...o, [nextIdx]: 1 }));
            setCash(nextCash);
            setLog(`${msg} — اشتراها المنافس بـ ${toArabicDigits(sq.price)}`);
            sound.coin();
            finishTurn(nextCash, who);
            return;
          }
        } else if (owner !== who) {
          nextCash[who] -= sq.rent;
          nextCash[owner] += sq.rent;
          setCash(nextCash);
          setLog(`${msg} — دفع إيجار ${toArabicDigits(sq.rent)}`);
          sound.error();
          finishTurn(nextCash, who);
          return;
        }
      }

      setCash(nextCash);
      setLog(msg);
      finishTurn(nextCash, who);
    },
    [cash, finishTurn, gameState, owners, pendingBuy, pos]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 1 || pendingBuy !== null) return;
    timerRef.current = window.setTimeout(() => rollTurn(1), 720);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [gameState, pendingBuy, rollTurn, turn]);

  const handleBuyDecision = (buy: boolean) => {
    if (pendingBuy === null) return;
    const sq = BOARD[pendingBuy];
    const nextCash: [number, number] = [...cash];
    if (buy && sq.price) {
      nextCash[0] -= sq.price;
      setOwners((o) => ({ ...o, [pendingBuy]: 0 }));
      setCash(nextCash);
      setLog(`اشتريت ${sq.name} بنجاح!`);
      sound.coin();
    } else {
      setLog(`تخطيت شراء ${sq.name}`);
      sound.click();
    }
    setPendingBuy(null);
    finishTurn(nextCash, 0);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">بنك الحظ العربي</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            استثمر أموالك في شراء العواصم والمدن العربية، احصل على الإيجارات من منافسك، واجتز نقطة البداية لجمع الأرباح حتى إفلاس الخصم.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ الاستثمار
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 space-y-5 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1117] border border-white/10 rounded-lg px-4 py-3 text-xs sm:text-sm tabular-nums">
        <span className="font-bold text-[#E9AE3B]">رصيدك: {toArabicDigits(cash[0])} ريال</span>
        <span className="text-slate-200">{log}</span>
        <span className="font-bold text-sky-300">رصيد المنافس: {toArabicDigits(cash[1])} ريال</span>
      </div>

      {/* 16-square property grid loop */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {BOARD.map((sq, idx) => {
          const owner = owners[idx];
          const pHere = pos[0] === idx;
          const bHere = pos[1] === idx;
          return (
            <div
              key={idx}
              className={`rounded-lg border p-3 bg-[#0B1117] flex flex-col justify-between gap-2 min-h-[86px] ${
                pHere ? 'border-[#E9AE3B] ring-1 ring-[#E9AE3B]' : 'border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-xs sm:text-sm text-white truncate">{sq.name}</span>
                {sq.color && <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: sq.color }} />}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                <span>
                  {sq.kind === 'prop'
                    ? `${toArabicDigits(sq.price ?? 0)} ر.س`
                    : sq.kind === 'tax'
                      ? `-${toArabicDigits(sq.price ?? 0)}`
                      : sq.kind === 'go'
                        ? '+١٥٠'
                        : 'مفاجأة'}
                </span>
                <div className="flex items-center gap-1">
                  {owner !== undefined && (
                    <span className={owner === 0 ? 'text-[#E9AE3B] font-bold' : 'text-sky-400 font-bold'}>
                      {owner === 0 ? 'ملكك' : 'للخصم'}
                    </span>
                  )}
                  {pHere && <span className="w-3 h-3 rounded-full bg-[#E9AE3B]" title="أنت" />}
                  {bHere && <span className="w-3 h-3 rounded-full bg-sky-400" title="المنافس" />}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="w-12 h-12 rounded-lg bg-[#FAF8F3] text-[#111827] font-mono text-2xl font-extrabold flex items-center justify-center border-2 border-[#D99B26]">
          {toArabicDigits(dice)}
        </span>

        {pendingBuy !== null ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBuyDecision(true)}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#0B1117] font-bold text-sm rounded-lg"
            >
              شراء {BOARD[pendingBuy].name} ({toArabicDigits(BOARD[pendingBuy].price ?? 0)})
            </button>
            <button
              type="button"
              onClick={() => handleBuyDecision(false)}
              className="px-5 py-2.5 bg-[#1A2430] hover:bg-[#243242] text-white font-bold text-sm rounded-lg border border-white/10"
            >
              تخطي
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={turn !== 0 || gameState !== 'PLAYING'}
            onClick={() => rollTurn(0)}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-45 text-[#0B1117] font-bold rounded-lg"
          >
            {turn === 0 ? 'ارمِ النرد' : 'دور المنافس...'}
          </button>
        )}
      </div>

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 0 ? 'مبروك! ربحت بنك الحظ' : 'أفلست — فاز المنافس'}
            </h3>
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

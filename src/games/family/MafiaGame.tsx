import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type Role = 'مافيا' | 'طبيب' | 'محقق' | 'مواطن';

interface PlayerEntry {
  id: number;
  name: string;
  role: Role;
  alive: boolean;
}

const ROLE_DESC: Record<Role, string> = {
  مافيا: 'تخلص من المواطنين ليلاً دون أن يكشفك أحد نهاراً.',
  طبيب: 'اختر شخصاً كل ليلة لحمايته من هجوم المافيا.',
  محقق: 'اكشف هوية لاعب واحد كل ليلة لمعرفة إن كان مافيا.',
  مواطن: 'ناقش ولاحظ السلوكيات لتصوّت ضد المافيا في النهار.',
};

export const MafiaGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [namesText, setNamesText] = useState('أحمد، سارة، عمر، نورة، خالد، ليلى');
  const [players, setPlayers] = useState<PlayerEntry[]>([]);
  const [phase, setPhase] = useState<'REVEAL' | 'NIGHT_MAFIA' | 'NIGHT_DOC' | 'NIGHT_DET' | 'DAY_VOTE'>('REVEAL');
  const [revealIdx, setRevealIdx] = useState(0);
  const [showingRole, setShowingRole] = useState(false);
  const [mafiaTarget, setMafiaTarget] = useState<number | null>(null);
  const [docSave, setDocSave] = useState<number | null>(null);
  const [detNote, setDetNote] = useState('');
  const [nightReport, setNightReport] = useState('');
  const [winner, setWinner] = useState<'المواطنون' | 'المافيا' | null>(null);

  const startSession = useCallback(() => {
    const raw = namesText
      .split(/[،,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const finalNames = raw.length >= 4 ? raw.slice(0, 10) : ['أحمد', 'سارة', 'عمر', 'نورة', 'خالد', 'ليلى'];

    const mafiaCount = finalNames.length >= 7 ? 2 : 1;
    const roles: Role[] = [
      ...Array<Role>(mafiaCount).fill('مافيا'),
      'طبيب',
      'محقق',
    ];
    while (roles.length < finalNames.length) roles.push('مواطن');
    roles.sort(() => Math.random() - 0.5);

    setPlayers(finalNames.map((name, i) => ({ id: i, name, role: roles[i], alive: true })));
    setPhase('REVEAL');
    setRevealIdx(0);
    setShowingRole(false);
    setMafiaTarget(null);
    setDocSave(null);
    setDetNote('');
    setNightReport('');
    setWinner(null);
    setGameState('PLAYING');
    sound.click();
  }, [namesText]);

  useEffect(() => {
    if (restartKey > 0) startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const checkWin = (list: PlayerEntry[]): 'المواطنون' | 'المافيا' | null => {
    const alive = list.filter((p) => p.alive);
    const mafias = alive.filter((p) => p.role === 'مافيا').length;
    const citizens = alive.length - mafias;
    if (mafias === 0) return 'المواطنون';
    if (mafias >= citizens) return 'المافيا';
    return null;
  };

  const resolveNight = (mTarget: number | null, dSave: number | null) => {
    let report = 'مرت الليلة بسلام ولم يخرج أحد!';
    let nextPlayers = players;
    if (mTarget !== null && mTarget !== dSave) {
      nextPlayers = players.map((p) => (p.id === mTarget ? { ...p, alive: false } : p));
      const victim = players.find((p) => p.id === mTarget);
      report = `استيقظت القرية على استبعاد ${victim?.name ?? ''} ليلاً!`;
      sound.error();
    } else {
      sound.success();
    }
    setPlayers(nextPlayers);
    setNightReport(report);
    const w = checkWin(nextPlayers);
    if (w) {
      setWinner(w);
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(100);
    } else {
      setPhase('DAY_VOTE');
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg w-full space-y-5">
          <h2 className="text-3xl font-extrabold text-white">لعبة المافيا (جلسة عائلية)</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            أدخل أسماء اللاعبين (٤ إلى ١٠ لاعبين) ليتولى التطبيق توزيع الأدوار السرية وإدارة مراحل الليل والنهار والتصويت.
          </p>
          <textarea
            rows={3}
            value={namesText}
            onChange={(e) => setNamesText(e.target.value)}
            className="w-full p-3 rounded-lg bg-[#0B1117] border border-white/15 text-sm text-white text-right"
            placeholder="افصل الأسماء بفاصلة..."
          />
          <button
            type="button"
            onClick={startSession}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            توزيع الأدوار وبدء اللعب
          </button>
        </div>
      </div>
    );
  }

  if (gameState === 'GAME_OVER' && winner) {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center gap-5">
        <h3 className="text-3xl font-extrabold text-[#E9AE3B]">فاز {winner}!</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-lg w-full text-xs">
          {players.map((p) => (
            <div key={p.id} className="bg-[#0B1117] border border-white/10 rounded-lg p-3">
              <p className="font-bold text-white">{p.name}</p>
              <p className="text-[#E9AE3B] mt-0.5">{p.role}</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={startSession}
          className="px-8 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          جولة جديدة
        </button>
      </div>
    );
  }

  const alivePlayers = players.filter((p) => p.alive);
  const docAlive = alivePlayers.some((p) => p.role === 'طبيب');
  const detAlive = alivePlayers.some((p) => p.role === 'محقق');

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 max-w-xl mx-auto space-y-6 text-center">
      {phase === 'REVEAL' && players[revealIdx] && (
        <div className="space-y-5">
          <p className="text-xs text-slate-400">
            مرر الجهاز إلى اللاعب ({toArabicDigits(revealIdx + 1)} من {toArabicDigits(players.length)})
          </p>
          <h3 className="text-3xl font-extrabold text-white">{players[revealIdx].name}</h3>
          {showingRole ? (
            <div className="bg-[#0B1117] border border-[#D99B26]/50 rounded-xl p-6 space-y-2">
              <p className="text-2xl font-extrabold text-[#E9AE3B]">دورك: {players[revealIdx].role}</p>
              <p className="text-xs text-slate-300">{ROLE_DESC[players[revealIdx].role]}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.cardFlip();
                setShowingRole(true);
              }}
              className="px-7 py-3 bg-[#1A2430] hover:bg-[#243242] text-white font-bold rounded-lg border border-white/15"
            >
              اضغط لكشف دورك السري
            </button>
          )}
          {showingRole && (
            <div>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setShowingRole(false);
                  if (revealIdx + 1 < players.length) setRevealIdx((i) => i + 1);
                  else setPhase('NIGHT_MAFIA');
                }}
                className="px-8 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
              >
                {revealIdx + 1 < players.length ? 'إخفاء وتمرير للتالي' : 'بدء الليلة الأولى'}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'NIGHT_MAFIA' && (
        <div className="space-y-4">
          <h3 className="text-2xl font-extrabold text-rose-400">مرحلة الليل · دور المافيا</h3>
          <p className="text-xs text-slate-300">الجميع يغمضون أعينهم — تختار المافيا هدفاً واحداً</p>
          <div className="grid grid-cols-2 gap-2.5">
            {alivePlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setMafiaTarget(p.id);
                  if (docAlive) setPhase('NIGHT_DOC');
                  else if (detAlive) setPhase('NIGHT_DET');
                  else resolveNight(p.id, null);
                }}
                className="py-3 px-4 rounded-lg bg-[#0B1117] hover:bg-rose-950/60 border border-white/10 text-white font-bold text-sm"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'NIGHT_DOC' && (
        <div className="space-y-4">
          <h3 className="text-2xl font-extrabold text-emerald-400">مرحلة الليل · دور الطبيب</h3>
          <p className="text-xs text-slate-300">يختار الطبيب لاعباً لحمايته هذه الليلة</p>
          <div className="grid grid-cols-2 gap-2.5">
            {alivePlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setDocSave(p.id);
                  if (detAlive) setPhase('NIGHT_DET');
                  else resolveNight(mafiaTarget, p.id);
                }}
                className="py-3 px-4 rounded-lg bg-[#0B1117] hover:bg-emerald-950/60 border border-white/10 text-white font-bold text-sm"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'NIGHT_DET' && (
        <div className="space-y-4">
          <h3 className="text-2xl font-extrabold text-sky-400">مرحلة الليل · دور المحقق</h3>
          <p className="text-xs text-slate-300">اختر لاعباً للتحقق من هويته سراً</p>
          {detNote ? (
            <div className="space-y-4">
              <p className="text-lg font-bold text-[#E9AE3B] bg-[#0B1117] py-4 rounded-xl border border-white/10">
                {detNote}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDetNote('');
                  resolveNight(mafiaTarget, docSave);
                }}
                className="px-7 py-2.5 bg-[#D99B26] text-[#0B1117] font-bold rounded-lg"
              >
                إشراق الصباح
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {alivePlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    sound.click();
                    setDetNote(`${p.name}: ${p.role === 'مافيا' ? 'ينتمي للمافيا!' : 'مواطن بريء'}`);
                  }}
                  className="py-3 px-4 rounded-lg bg-[#0B1117] hover:bg-sky-950/60 border border-white/10 text-white font-bold text-sm"
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === 'DAY_VOTE' && (
        <div className="space-y-4">
          <h3 className="text-2xl font-extrabold text-[#E9AE3B]">النهار والتصويت</h3>
          <p className="text-sm text-white bg-[#0B1117] py-3 px-4 rounded-lg border border-white/10">
            {nightReport}
          </p>
          <p className="text-xs text-slate-300">ناقشوا ثم اختر الشخص المُصوَّت لاستبعاده:</p>
          <div className="grid grid-cols-2 gap-2.5">
            {alivePlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  sound.pop();
                  const nextPlayers = players.map((pl) =>
                    pl.id === p.id ? { ...pl, alive: false } : pl
                  );
                  setPlayers(nextPlayers);
                  const w = checkWin(nextPlayers);
                  if (w) {
                    setWinner(w);
                    setGameState('GAME_OVER');
                    sound.victory();
                    onGameComplete(150);
                  } else {
                    setMafiaTarget(null);
                    setDocSave(null);
                    setPhase('NIGHT_MAFIA');
                  }
                }}
                className="py-3 px-4 rounded-lg bg-[#0B1117] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/10 text-white font-bold text-sm transition-colors"
              >
                استبعاد {p.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setMafiaTarget(null);
              setDocSave(null);
              setPhase('NIGHT_MAFIA');
            }}
            className="text-xs text-slate-400 underline"
          >
            تخطي التصويت والانتقال لليل
          </button>
        </div>
      )}
    </div>
  );
};

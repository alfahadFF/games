import React, { useEffect, useRef } from 'react';
import { Award, BrainCircuit, Coins, Crown, LayoutGrid, RotateCcw, Sparkles, Star, Swords, Trophy } from 'lucide-react';
import { formatTokensAr, RoomTier } from './RoomSelectionLobby';
import { LaunchMode } from '../types/game';
import { GameRankTier, getBadgeSpec, PlayerLevelInfo } from '../utils/progression';
import { toArabicDigits } from '../utils/storage';
import { sound } from '../utils/sound';

interface VictoryCelebrationModalProps {
  gameTitle: string;
  scoreUnit: string;
  won: boolean;
  rawScore: number;
  multipliedScore: number;
  bestScore: number;
  room: RoomTier;
  roomTokensWon: number;
  challengeTokensWon: number;
  coPlayBonusWon: number;
  competitiveBonusTokens?: number;
  competitiveSummary?: string;
  xpGained?: number;
  levelInfo?: PlayerLevelInfo;
  gameRank?: GameRankTier;
  newlyUnlockedBadges?: string[];
  leveledUp?: boolean;
  rankedUp?: boolean;
  launchMode: LaunchMode;
  canAffordReplay: boolean;
  onReplay: () => void;
  onChangeRoom: () => void;
  onBackToLibrary: () => void;
  onBackToArena?: () => void;
  onOpenReplayCoach?: () => void;
}

const CONFETTI_SPECS = [
  { left: '10%', delay: '0ms', color: '#F5C542' },
  { left: '22%', delay: '350ms', color: '#34D399' },
  { left: '36%', delay: '180ms', color: '#38BDF8' },
  { left: '50%', delay: '520ms', color: '#F5C542' },
  { left: '64%', delay: '260ms', color: '#FB7185' },
  { left: '78%', delay: '440ms', color: '#FDE68A' },
  { left: '90%', delay: '120ms', color: '#34D399' },
];

const JACKPOT_COLORS = [
  '#F5C542',
  '#FDE68A',
  '#FFF7D1',
  '#34D399',
  '#38BDF8',
  '#FB7185',
  '#C084FC',
  '#FBBF24',
];

const JACKPOT_CONFETTI = Array.from({ length: 42 }, (_, idx) => {
  const left = 2 + ((idx * 23) % 96);
  const delayMs = (idx * 95) % 2400;
  const durMs = 2400 + ((idx * 173) % 1400);
  const driftX = (idx % 2 === 0 ? 1 : -1) * (10 + ((idx * 19) % 42));
  const spinDeg = (idx % 2 === 0 ? 1 : -1) * (360 + ((idx * 71) % 360));
  const shape = idx % 3 === 0 ? 'rounded-full w-2.5 h-2.5' : idx % 3 === 1 ? 'rounded-sm w-2 h-4' : 'w-3 h-1.5 rounded-xs';
  return {
    left: `${left}%`,
    delay: `${delayMs}ms`,
    dur: `${durMs}ms`,
    driftX: `${driftX}px`,
    spinDeg: `${spinDeg}deg`,
    color: JACKPOT_COLORS[idx % JACKPOT_COLORS.length],
    shape,
  };
});

export const VictoryCelebrationModal: React.FC<VictoryCelebrationModalProps> = ({
  gameTitle,
  scoreUnit,
  won,
  rawScore,
  multipliedScore,
  bestScore,
  room,
  roomTokensWon,
  challengeTokensWon,
  coPlayBonusWon,
  competitiveBonusTokens = 0,
  competitiveSummary,
  xpGained = 0,
  levelInfo,
  gameRank,
  newlyUnlockedBadges = [],
  leveledUp = false,
  rankedUp = false,
  launchMode,
  canAffordReplay,
  onReplay,
  onChangeRoom,
  onBackToLibrary,
  onBackToArena,
  onOpenReplayCoach,
}) => {
  const totalTokensEarned =
    roomTokensWon + challengeTokensWon + coPlayBonusWon + competitiveBonusTokens;
  const isMillionJackpot =
    won && (room.stake >= 1_000_000 || totalTokensEarned >= 1_000_000);
  const jackpotPlayedRef = useRef(false);

  useEffect(() => {
    if (isMillionJackpot && !jackpotPlayedRef.current) {
      jackpotPlayedRef.current = true;
      sound.jackpotVictory();
    }
  }, [isMillionJackpot]);

  return (
    <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div
        className={`relative w-full max-w-md rounded-2xl border p-5 sm:p-7 text-center overflow-hidden animate-victory-enter max-h-[92dvh] overflow-y-auto ${
          isMillionJackpot
            ? 'border-[#F5C542] bg-gradient-to-b from-[#2A1F08] via-[#171B22] to-[#0B1117] shadow-[0_0_65px_rgba(245,197,66,0.42),0_24px_60px_rgba(0,0,0,0.85)]'
            : 'border-[#D99B26]/55 bg-gradient-to-b from-[#1A2532] via-[#131B24] to-[#0B1117] shadow-[0_24px_60px_rgba(0,0,0,0.75)]'
        }`}
      >
        {/* Confetti Accents on Victory */}
        {won && !isMillionJackpot && (
          <div className="absolute inset-x-0 top-0 h-40 pointer-events-none overflow-hidden" aria-hidden="true">
            {CONFETTI_SPECS.map((c, idx) => (
              <span
                key={idx}
                className="absolute top-2 w-2 h-3 rounded-sm animate-confetti-fall"
                style={{
                  left: c.left,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                }}
              />
            ))}
          </div>
        )}

        {/* Enhanced Full-Modal Confetti & Gold Shimmer for 1,000,000 Token Jackpot */}
        {isMillionJackpot && (
          <>
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
              <div className="absolute -inset-x-10 top-0 h-32 bg-gradient-to-b from-[#F5C542]/28 via-[#FDE68A]/10 to-transparent" />
              <div className="absolute top-0 -left-1/3 w-2/3 h-full bg-gradient-to-r from-transparent via-[#FFF7D1]/12 to-transparent animate-gold-sheen" />
              {JACKPOT_CONFETTI.map((c, idx) => (
                <span
                  key={idx}
                  className={`absolute top-0 ${c.shape} animate-jackpot-confetti shadow-sm`}
                  style={
                    {
                      left: c.left,
                      backgroundColor: c.color,
                      animationDelay: c.delay,
                      '--fall-dur': c.dur,
                      '--drift-x': c.driftX,
                      '--spin-deg': c.spinDeg,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </>
        )}

        {/* Top Emblem */}
        <div className="relative z-10 flex flex-col items-center gap-3">
          {isMillionJackpot && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#F5C542]/25 via-[#FDE68A]/30 to-[#F5C542]/25 border border-[#F5C542]/70 text-[11px] font-extrabold text-[#FFF3B0] shadow-[0_0_20px_rgba(245,197,66,0.35)]">
              <Crown className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>جائزة المليون الكبرى!</span>
              <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" />
            </div>
          )}

          <div className="relative flex items-center justify-center">
            {isMillionJackpot && (
              <span
                aria-hidden="true"
                className="absolute inset-[-10px] rounded-3xl bg-[#F5C542]/25 blur-md animate-jackpot-halo"
              />
            )}
            <div
              className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 flex items-center justify-center shadow-xl ${
                isMillionJackpot
                  ? 'bg-gradient-to-br from-[#FFF3B0]/40 via-[#F5C542]/30 to-[#B47811]/30 border-[#FFF3B0] shadow-[0_0_38px_rgba(245,197,66,0.62)]'
                  : won
                    ? 'bg-gradient-to-br from-[#FDE68A]/25 to-[#D99B26]/20 border-[#F5C542] shadow-[0_0_28px_rgba(245,197,66,0.38)]'
                    : 'bg-[#0B1117] border-slate-500/40'
              }`}
            >
              {won ? (
                <Crown className={isMillionJackpot ? 'w-10 h-10 sm:w-12 sm:h-12 text-[#FFF3B0]' : 'w-9 h-9 sm:w-11 sm:h-11 text-[#F5C542]'} />
              ) : (
                <Trophy className="w-8 h-8 sm:w-10 sm:h-10 text-slate-300" />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F5C542]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{room.name}</span>
              <span>·</span>
              <span>{gameTitle}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {isMillionJackpot
                ? 'تتويج المليون الأسطوري!'
                : won
                  ? 'فوز مستحق!'
                  : 'انتهت الجولة'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              {isMillionJackpot
                ? 'انتصار تاريخي! لقد انتزعت الجائزة الكبرى في غرفة المليون وأُضيفت الأرباح كاملة إلى رصيدك.'
                : won
                  ? 'أداء رائع! تمت إضافة الجائزة والنقاط المضاعفة إلى رصيدك فوراً.'
                  : 'منافسة قوية — يمكنك إعادة الجولة أو اختيار غرفة أخرى.'}
            </p>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="relative z-10 mt-5 grid grid-cols-2 gap-3 tabular-nums">
          <div className="bg-[#0B1117]/90 border border-white/10 rounded-xl p-3.5 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
              <Star className="w-3.5 h-3.5 text-[#E9AE3B]" />
              <span>عدد النقاط</span>
            </div>
            <p className="font-mono text-2xl font-extrabold text-white mt-1">
              {toArabicDigits(multipliedScore)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {rawScore > 0
                ? `${toArabicDigits(rawScore)} ${scoreUnit} × ${toArabicDigits(room.multiplier)}${launchMode === 'brain_blitz' ? ' × ٢ (تحدي ٦٠ ث)' : ''}`
                : `الأفضل: ${toArabicDigits(bestScore)}`}
            </p>
          </div>

          <div
            className={`rounded-xl p-3.5 text-center border ${
              isMillionJackpot
                ? 'bg-gradient-to-b from-[#2B2009]/95 to-[#0B1117]/95 border-[#F5C542]/80 shadow-[0_0_24px_rgba(245,197,66,0.22)]'
                : 'bg-[#0B1117]/90 border-[#D99B26]/35'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
              <Coins className={`w-3.5 h-3.5 ${isMillionJackpot ? 'text-[#F5C542]' : 'text-emerald-400'}`} />
              <span>{won && room.stake > 0 ? 'إجمالي الاسترداد' : 'المكسب / الجائزة'}</span>
            </div>
            <p
              className={`font-mono text-2xl font-extrabold mt-1 ${
                isMillionJackpot
                  ? 'text-[#FDE68A] animate-jackpot-prize'
                  : totalTokensEarned > 0
                    ? 'text-emerald-400'
                    : 'text-slate-400'
              }`}
            >
              {totalTokensEarned > 0 ? `+${formatTokensAr(totalTokensEarned)}` : '٠'}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {won && room.stake > 0
                ? `صافي الربح: +${formatTokensAr(room.prize)} (الرهان ${formatTokensAr(room.stake)})`
                : 'توكن في رصيدك'}
            </p>
          </div>
        </div>

        {/* XP Level & Game Rank Progress */}
        {(xpGained > 0 || levelInfo || gameRank) && (
          <div className="relative z-10 mt-3 bg-[#0B1117]/90 border border-white/10 rounded-xl p-3 space-y-2 text-right tabular-nums">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#E9AE3B]">
                خبرة مكتسبة: +{toArabicDigits(xpGained)} XP
              </span>
              {gameRank && (
                <span className={`font-bold ${gameRank.textClass}`}>
                  تصنيف اللعبة: {gameRank.label}
                </span>
              )}
            </div>
            {levelInfo && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>
                    المستوى {toArabicDigits(levelInfo.level)} ({levelInfo.title})
                  </span>
                  <span className="font-mono text-slate-400">
                    {toArabicDigits(levelInfo.progressPct)}٪
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-[#F5C542] to-[#D99B26]"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Newly Unlocked Golden Achievements & Promotions */}
        {(newlyUnlockedBadges.length > 0 || leveledUp || rankedUp) && (
          <div className="relative z-10 mt-3 rounded-xl border border-[#F5C542]/60 bg-gradient-to-b from-[#2B200B]/85 to-[#121820]/95 p-3 text-right space-y-2 shadow-[0_0_24px_rgba(245,197,66,0.16)]">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#F5C542]">
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 shrink-0" />
                <span>
                  {newlyUnlockedBadges.length > 0
                    ? 'إنجاز جديد مفتوح!'
                    : 'ترقية في المستوى والتصنيف!'}
                </span>
              </span>
              {(leveledUp || rankedUp) && (
                <span className="text-[11px] text-emerald-300">
                  {leveledUp && levelInfo ? `مستوى ${toArabicDigits(levelInfo.level)}` : ''}
                  {leveledUp && rankedUp ? ' · ' : ''}
                  {rankedUp && gameRank ? `رتبة ${gameRank.label}` : ''}
                </span>
              )}
            </div>
            {newlyUnlockedBadges.map((badgeId) => {
              const spec = getBadgeSpec(badgeId);
              return (
                <div
                  key={badgeId}
                  className="animate-badge-reveal flex items-center gap-2.5 rounded-lg bg-[#0B1117]/80 border border-[#F5C542]/35 px-2.5 py-2"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FFF3B0] via-[#F5C542] to-[#B47811] text-[#1A1104] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">{spec.title}</p>
                    <p className="text-[11px] text-slate-300 truncate">{spec.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Competitive Contest / Tournament Summary */}
        {competitiveSummary && (
          <div className="relative z-10 mt-3 bg-[#D99B26]/12 border border-[#F5C542]/45 rounded-xl p-3 text-xs text-[#FDE68A] font-bold flex items-center justify-center gap-2">
            <Swords className="w-4 h-4 text-[#F5C542] shrink-0" />
            <span>{competitiveSummary}</span>
          </div>
        )}

        {/* Detailed Breakdown */}
        {totalTokensEarned > 0 && (
          <div className="relative z-10 mt-3 bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-3 space-y-1 text-xs text-emerald-200 tabular-nums">
            {roomTokensWon > 0 && (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  <span>جائزة الفوز ({room.name})</span>
                </span>
                <strong className="font-mono">+{toArabicDigits(roomTokensWon)}</strong>
              </div>
            )}
            {challengeTokensWon > 0 && (
              <div className="flex items-center justify-between">
                <span>
                  {launchMode === 'daily'
                    ? 'مكافأة تحدي اليوم'
                    : launchMode === 'time_challenge'
                      ? 'مكافأة تحدي الزمن'
                      : launchMode === 'brain_blitz'
                        ? 'مكافأة تحدي الذكاء (٦٠ ث)'
                        : 'مكافأة تحدي الذكاء'}
                </span>
                <strong className="font-mono">+{toArabicDigits(challengeTokensWon)}</strong>
              </div>
            )}
            {competitiveBonusTokens > 0 && (
              <div className="flex items-center justify-between">
                <span>جائزة المسابقة / البطولة الكبرى</span>
                <strong className="font-mono">+{toArabicDigits(competitiveBonusTokens)}</strong>
              </div>
            )}
            {coPlayBonusWon > 0 && (
              <div className="flex items-center justify-between">
                <span>مكافأة اللعب العائلي المشترك</span>
                <strong className="font-mono">+{toArabicDigits(coPlayBonusWon)}</strong>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="relative z-10 mt-5 space-y-2.5">
          {onBackToArena && competitiveSummary && (
            <button
              type="button"
              onClick={onBackToArena}
              className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <Trophy className="w-4 h-4" />
              <span>متابعة جدول المسابقة / البطولة</span>
            </button>
          )}

          {canAffordReplay && (
            <button
              type="button"
              onClick={onReplay}
              className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {room.stake === 0
                  ? 'لعب جولة جديدة'
                  : `جولة جديدة (${toArabicDigits(room.stake)} توكن)`}
              </span>
            </button>
          )}

          {onOpenReplayCoach && (
            <button
              type="button"
              onClick={onOpenReplayCoach}
              className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-sky-600/20 hover:bg-sky-600/35 border border-sky-400/40 text-sky-200 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
            >
              <BrainCircuit className="w-4 h-4 text-sky-300" />
              <span>تحليل هذه الجولة ونصائح المدرب الذكي</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onChangeRoom}
              className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#0B1117] hover:bg-[#1A2430] border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5 text-[#E9AE3B]" />
              <span>تغيير الغرفة والمظهر</span>
            </button>
            <button
              type="button"
              onClick={onBackToLibrary}
              className="min-h-[42px] py-2.5 px-3 rounded-xl bg-[#0B1117] hover:bg-[#1A2430] border border-white/15 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
              <span>العودة للمكتبة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

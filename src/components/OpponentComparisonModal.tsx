import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Gauge,
  Search,
  Shield,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';

export interface ClubComparisonProfile {
  id: string;
  name: string;
  clubName: string;
  sourceLabel: string;
  rankLabel: string;
  elo: number;
  wins: number;
  matchesPlayed: number;
  winRatePct: number;
  avgRoundScore: number;
  decisionSpeedMs: number;
  accuracyPct: number;
}

interface OpponentComparisonModalProps {
  open: boolean;
  selfProfile: ClubComparisonProfile;
  opponents: ClubComparisonProfile[];
  initialOpponentId?: string | null;
  onClose: () => void;
  onChallengeOpponent?: (opponent: ClubComparisonProfile) => void;
}

function formatDecisionSec(ms: number): string {
  const sec = (Math.max(400, ms) / 1000).toFixed(2);
  return `${toArabicDigits(sec)} ث`;
}

function getSpeedTierLabel(ms: number): { label: string; colorClass: string } {
  if (ms <= 1300) return { label: 'سرعة فائقة', colorClass: 'text-emerald-300' };
  if (ms <= 1750) return { label: 'استجابة سريعة', colorClass: 'text-sky-300' };
  if (ms <= 2200) return { label: 'إيقاع متوازن', colorClass: 'text-[#F5C542]' };
  return { label: 'متأنٍ في التفكير', colorClass: 'text-amber-300' };
}

export const OpponentComparisonModal: React.FC<OpponentComparisonModalProps> = ({
  open,
  selfProfile,
  opponents,
  initialOpponentId,
  onClose,
  onChallengeOpponent,
}) => {
  const [selectedId, setSelectedId] = useState<string>(initialOpponentId ?? opponents[0]?.id ?? '');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialOpponentId && opponents.some((o) => o.id === initialOpponentId)) {
      setSelectedId(initialOpponentId);
    } else if (!opponents.some((o) => o.id === selectedId) && opponents[0]) {
      setSelectedId(opponents[0].id);
    }
    setSearchTerm('');
  }, [initialOpponentId, open, opponents, selectedId]);

  const filteredOpponents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return opponents;
    return opponents.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.clubName.toLowerCase().includes(q) ||
        o.sourceLabel.toLowerCase().includes(q)
    );
  }, [opponents, searchTerm]);

  const selectedOpponent = useMemo(
    () =>
      opponents.find((o) => o.id === selectedId) ??
      filteredOpponents[0] ??
      opponents[0] ??
      null,
    [filteredOpponents, opponents, selectedId]
  );

  if (!open) return null;

  if (!selectedOpponent) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md bg-[#131B24] border border-white/15 rounded-2xl p-6 text-center space-y-3"
          onClick={(e) => e.stopPropagation()}
        >
          <Shield className="w-8 h-8 text-[#E9AE3B] mx-auto" />
          <h3 className="font-display text-base font-extrabold text-white">
            لا يوجد خصوم متاحون حالياً في ردهة الأندية
          </h3>
          <p className="text-xs text-slate-400">
            أضف أعضاء إلى ناديك أو انضم لأحد الأندية لتفعيل المقارنة التفصيلية.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#D99B26] text-[#0B1117] text-xs font-extrabold"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  // Metric comparisons
  const winDiff = selfProfile.winRatePct - selectedOpponent.winRatePct;
  const scoreDiff = selfProfile.avgRoundScore - selectedOpponent.avgRoundScore;
  const speedDiffMs = selectedOpponent.decisionSpeedMs - selfProfile.decisionSpeedMs; // positive = self is faster

  const selfLeadsCount =
    (winDiff > 0 ? 1 : 0) + (scoreDiff > 0 ? 1 : 0) + (speedDiffMs > 0 ? 1 : 0);
  const oppLeadsCount =
    (winDiff < 0 ? 1 : 0) + (scoreDiff < 0 ? 1 : 0) + (speedDiffMs < 0 ? 1 : 0);

  const maxAvgScore = Math.max(100, selfProfile.avgRoundScore, selectedOpponent.avgRoundScore);
  const selfScorePct = Math.min(100, Math.round((selfProfile.avgRoundScore / maxAvgScore) * 100));
  const oppScorePct = Math.min(100, Math.round((selectedOpponent.avgRoundScore / maxAvgScore) * 100));

  // For decision speed bar: faster time = fuller bar
  const minMs = Math.min(selfProfile.decisionSpeedMs, selectedOpponent.decisionSpeedMs, 900);
  const maxMs = Math.max(selfProfile.decisionSpeedMs, selectedOpponent.decisionSpeedMs, 2600);
  const toSpeedFill = (ms: number) =>
    Math.min(100, Math.max(22, Math.round(((maxMs + 350 - ms) / (maxMs + 350 - minMs + 200)) * 100)));

  const selfSpeedTier = getSpeedTierLabel(selfProfile.decisionSpeedMs);
  const oppSpeedTier = getSpeedTierLabel(selectedOpponent.decisionSpeedMs);

  let tacticalVerdict = '';
  if (selfLeadsCount > oppLeadsCount) {
    tacticalVerdict =
      speedDiffMs > 120
        ? `تتفوّق بوضوح في إجمالي المؤشرات وسرعة اتخاذ القرارات بـ ${formatDecisionSec(speedDiffMs)}؛ الجولات السريعة تمنحك أفضلية حاسمة أمام ${selectedOpponent.name}.`
        : `تحمل أفضلية واضحة في المواجهة (${toArabicDigits(selfLeadsCount)} من ٣ محاور)؛ حافظ على معدل نقاط الجولة لحسم اللقاء.`;
  } else if (oppLeadsCount > selfLeadsCount) {
    tacticalVerdict =
      scoreDiff < 0
        ? `يتقدم ${selectedOpponent.name} في متوسط نقاط الجولة بـ ${toArabicDigits(Math.abs(scoreDiff))} نقطة؛ ركّز على حسم الجولات ذات المضاعف العالي لتقليص الفارق.`
        : `${selectedOpponent.name} يمتلك سرعة قرار عالية؛ اعتمد على دقة الاختيارات وعدم التسرع في الأوراق الحاسمة.`;
  } else {
    tacticalVerdict = `مواجهة متكافئة جداً بينك وبين ${selectedOpponent.name}؛ تفاصيل القرارات الأخيرة في كل جولة ستصنع الفارق.`;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto bg-[#131B24] border border-[#D99B26]/50 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#0B1117]/95 backdrop-blur-md border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#D99B26]/18 border border-[#F5C542]/45 flex items-center justify-center text-[#F5C542] shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                مقارنة الأداء التفصيلية في ردهة الأندية
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                نسبة الانتصارات، متوسط نقاط الجولة، وسرعة اتخاذ القرارات بينك وبين أي خصم.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة المقارنة"
            className="w-10 h-10 rounded-xl bg-[#131B24] hover:bg-white/10 border border-white/12 flex items-center justify-center text-slate-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Opponent Picker */}
          <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <label className="text-xs font-extrabold text-white shrink-0">
                اختر الخصم من ردهة الأندية ({toArabicDigits(opponents.length)} متاح):
              </label>

              <div className="flex flex-1 items-center gap-2 max-w-md">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="بحث بالاسم أو النادي..."
                    className="w-full h-9 pr-8 pl-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white placeholder:text-slate-500"
                  />
                </div>

                <select
                  aria-label="قائمة الخصوم للمقارنة"
                  value={selectedOpponent.id}
                  onChange={(e) => {
                    sound.tabSlide();
                    setSelectedId(e.target.value);
                  }}
                  className="h-9 px-2.5 rounded-lg bg-[#131B24] border border-[#D99B26]/40 text-xs font-bold text-[#FDE68A] max-w-[180px]"
                >
                  {filteredOpponents.map((opp) => (
                    <option key={opp.id} value={opp.id}>
                      {opp.name} ({opp.clubName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Opponent Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {filteredOpponents.slice(0, 12).map((opp) => {
                const active = opp.id === selectedOpponent.id;
                return (
                  <button
                    key={opp.id}
                    type="button"
                    onClick={() => {
                      sound.tabSlide();
                      setSelectedId(opp.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#D99B26] border-[#F5C542] text-[#0B1117]'
                        : 'bg-[#131B24] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {opp.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Head-to-Head Hero Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
            <div className="sm:col-span-5 bg-gradient-to-br from-emerald-950/55 to-[#0B1117] border border-emerald-500/40 rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold text-emerald-300">أنت</span>
                <span className="font-mono text-[#F5C542] tabular-nums">
                  {toArabicDigits(selfProfile.elo)} ELO
                </span>
              </div>
              <p className="font-display text-base font-extrabold text-white truncate">
                {selfProfile.name}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {selfProfile.clubName} · {selfProfile.rankLabel}
              </p>
            </div>

            <div className="sm:col-span-1 flex flex-col items-center justify-center py-1">
              <div className="w-10 h-10 rounded-full bg-[#D99B26]/20 border border-[#F5C542]/60 flex items-center justify-center font-display text-xs font-extrabold text-[#F5C542]">
                VS
              </div>
            </div>

            <div className="sm:col-span-5 bg-gradient-to-br from-sky-950/55 to-[#0B1117] border border-sky-500/40 rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold text-sky-300">الخصم</span>
                <span className="font-mono text-[#F5C542] tabular-nums">
                  {toArabicDigits(selectedOpponent.elo)} ELO
                </span>
              </div>
              <p className="font-display text-base font-extrabold text-white truncate">
                {selectedOpponent.name}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {selectedOpponent.clubName} · {selectedOpponent.sourceLabel}
              </p>
            </div>
          </div>

          {/* Detailed 3 Core Comparisons */}
          <div className="space-y-3.5">
            {/* 1. Win Rate % */}
            <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F5C542]" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-white">نسبة الانتصارات</h3>
                </div>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    winDiff > 0
                      ? 'text-emerald-400'
                      : winDiff < 0
                        ? 'text-sky-300'
                        : 'text-slate-300'
                  }`}
                >
                  {winDiff > 0
                    ? `تتفوق بـ +${toArabicDigits(winDiff)}٪`
                    : winDiff < 0
                      ? `يتفوق الخصم بـ +${toArabicDigits(Math.abs(winDiff))}٪`
                      : 'نسبة انتصار متطابقة'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-emerald-300 font-bold">نسبتك</span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {toArabicDigits(selfProfile.winRatePct)}٪
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${selfProfile.winRatePct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {toArabicDigits(selfProfile.wins)} فوز من {toArabicDigits(selfProfile.matchesPlayed)} مباراة
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-sky-300 font-bold">الخصم</span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {toArabicDigits(selectedOpponent.winRatePct)}٪
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400 transition-all duration-300"
                      style={{ width: `${selectedOpponent.winRatePct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {toArabicDigits(selectedOpponent.wins)} فوز من {toArabicDigits(selectedOpponent.matchesPlayed)} مباراة
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Average Round Score */}
            <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-white">متوسط نقاط الجولة</h3>
                </div>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    scoreDiff > 0
                      ? 'text-emerald-400'
                      : scoreDiff < 0
                        ? 'text-sky-300'
                        : 'text-slate-300'
                  }`}
                >
                  {scoreDiff > 0
                    ? `تتفوق بـ +${toArabicDigits(scoreDiff)} نقطة / جولة`
                    : scoreDiff < 0
                      ? `يتفوق الخصم بـ +${toArabicDigits(Math.abs(scoreDiff))} نقطة / جولة`
                      : 'متوسط نقاط متعادل'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-emerald-300 font-bold">متوسطك</span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {toArabicDigits(selfProfile.avgRoundScore)}{' '}
                      <span className="text-[11px] font-sans text-slate-400">نقطة</span>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E9AE3B] transition-all duration-300"
                      style={{ width: `${selfScorePct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-sky-300 font-bold">متوسط الخصم</span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {toArabicDigits(selectedOpponent.avgRoundScore)}{' '}
                      <span className="text-[11px] font-sans text-slate-400">نقطة</span>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400 transition-all duration-300"
                      style={{ width: `${oppScorePct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Decision-Making Speed */}
            <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-violet-400" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-white">
                    سرعة اتخاذ القرارات
                  </h3>
                </div>
                <span
                  className={`text-xs font-extrabold inline-flex items-center gap-1 tabular-nums ${
                    speedDiffMs > 0
                      ? 'text-emerald-400'
                      : speedDiffMs < 0
                        ? 'text-sky-300'
                        : 'text-slate-300'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {speedDiffMs > 0
                      ? `أنت أسرع بـ ${formatDecisionSec(speedDiffMs)}`
                      : speedDiffMs < 0
                        ? `الخصم أسرع بـ ${formatDecisionSec(Math.abs(speedDiffMs))}`
                        : 'سرعة استجابة متساوية'}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`text-[11px] font-bold ${selfSpeedTier.colorClass}`}>
                      {selfSpeedTier.label}
                    </span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {formatDecisionSec(selfProfile.decisionSpeedMs)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-400 transition-all duration-300"
                      style={{ width: `${toSpeedFill(selfProfile.decisionSpeedMs)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {toArabicDigits(selfProfile.decisionSpeedMs)} مللي ثانية · دقة قرار{' '}
                    {toArabicDigits(selfProfile.accuracyPct)}٪
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`text-[11px] font-bold ${oppSpeedTier.colorClass}`}>
                      {oppSpeedTier.label}
                    </span>
                    <span className="font-mono text-lg font-extrabold text-white">
                      {formatDecisionSec(selectedOpponent.decisionSpeedMs)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131B24] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400 transition-all duration-300"
                      style={{ width: `${toSpeedFill(selectedOpponent.decisionSpeedMs)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {toArabicDigits(selectedOpponent.decisionSpeedMs)} مللي ثانية · دقة قرار{' '}
                    {toArabicDigits(selectedOpponent.accuracyPct)}٪
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Analytical Summary & Edge Verdict */}
          <div className="bg-gradient-to-br from-[#1A160B] to-[#0B1117] border border-[#D99B26]/40 rounded-2xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#F5C542]">
                <Gauge className="w-4 h-4" />
                <span>قراءة المواجهة التكتيكية</span>
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-slate-200 tabular-nums">
                <Award className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  النتيجة الإجمالية: {toArabicDigits(selfLeadsCount)} مقابل {toArabicDigits(oppLeadsCount)}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{tacticalVerdict}</p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#0B1117] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          {onChallengeOpponent ? (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onChallengeOpponent(selectedOpponent);
                onClose();
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold whitespace-nowrap shrink-0"
            >
              <Swords className="w-4 h-4" />
              <span>تحدي {selectedOpponent.name} الآن</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>تم تحديث المقارنة بالبيانات الفورية للنادي</span>
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#131B24] hover:bg-white/10 border border-white/15 text-xs font-bold text-white whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

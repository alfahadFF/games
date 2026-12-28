import React, { useState } from 'react';
import { BrainCircuit, Clock, Flag, PlayCircle, Sparkles, Target, X } from 'lucide-react';
import { MatchReplayRecord } from '../types/competitive';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { ReportTargetDraft } from './ReportAbuseModal';

interface MatchReplayCoachPanelProps {
  replays: MatchReplayRecord[];
  onReportMatch?: (draft: ReportTargetDraft) => void;
}

export const MatchReplayCoachPanel: React.FC<MatchReplayCoachPanelProps> = ({
  replays,
  onReportMatch,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(replays[0]?.id ?? null);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const selected = replays.find((r) => r.id === selectedId) ?? replays[0] ?? null;

  if (replays.length === 0) {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-2xl p-8 text-center space-y-2.5">
        <BrainCircuit className="w-9 h-9 text-[#E9AE3B] mx-auto" />
        <h3 className="font-display text-lg font-extrabold text-white">
          محلل اللعب وإعادة الجولات الذكي
        </h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
          العب أي جولة في المنصة ليتم حفظ خطواتها تلقائياً هنا مع تقييم سرعة الاستجابة، دقة القرارات، ونصائح تكتيكية مخصصة لتحسين مستواك.
        </p>
      </div>
    );
  }

  const currentStep = selected?.steps[activeStepIdx] ?? selected?.steps[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Saved Replays List */}
      <div className="lg:col-span-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span className="font-bold text-white">آخر الجولات المحفوظة</span>
          <span className="tabular-nums">{toArabicDigits(replays.length)} جولة</span>
        </div>
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {replays.map((rpl) => {
            const active = selected?.id === rpl.id;
            return (
              <button
                key={rpl.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setSelectedId(rpl.id);
                  setActiveStepIdx(0);
                }}
                className={`w-full text-right rounded-xl border p-3.5 transition-colors space-y-1 ${
                  active
                    ? 'bg-[#D99B26]/15 border-[#E9AE3B] text-white'
                    : 'bg-[#131B24] border-white/8 hover:border-white/20 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold truncate">
                    {rpl.gameTitle}
                  </span>
                  <span
                    className={`text-[11px] font-extrabold ${
                      rpl.won ? 'text-emerald-400' : 'text-rose-300'
                    }`}
                  >
                    {rpl.won ? 'فوز' : 'خسارة'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {rpl.roomName} · ضد {rpl.opponentName}
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums pt-0.5">
                  <span>{toArabicDigits(rpl.multipliedScore)} نقطة</span>
                  <span>دقة {toArabicDigits(rpl.decisionAccuracyPct)}٪</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Match Coach & Step-by-Step Replay */}
      {selected && (
        <div className="lg:col-span-8 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#E9AE3B] font-bold">
                <PlayCircle className="w-4 h-4" />
                <span>تحليل الجولة التكتيكي</span>
                <span>·</span>
                <span>{selected.roomName}</span>
              </div>
              <h3 className="font-display text-xl font-extrabold text-white mt-0.5">
                {selected.gameTitle} — ضد {selected.opponentName}
              </h3>
            </div>

            {onReportMatch && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onReportMatch({
                    targetPlayerId: `opp_${selected.id}`,
                    targetPlayerName: selected.opponentName,
                    contextType: 'replay',
                    contextId: selected.id,
                    initialReason: 'cheating',
                    snippet: `مباراة ${selected.gameTitle} بتاريخ ${new Date(selected.playedAt).toLocaleTimeString('ar-EG')}`,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-bold text-rose-200 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>إبلاغ عن غش أو مخالفة</span>
              </button>
            )}
          </div>

          {/* 3 Clean Performance Metrics */}
          <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
            <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3">
              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                <span>متوسط زمن القرار</span>
              </div>
              <p className="font-mono text-lg font-extrabold text-white mt-1">
                {toArabicDigits((selected.avgReactionMs / 1000).toFixed(1))} ث
              </p>
            </div>

            <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3">
              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                <Target className="w-3.5 h-3.5 text-emerald-400" />
                <span>دقة القرارات</span>
              </div>
              <p className="font-mono text-lg font-extrabold text-emerald-300 mt-1">
                {toArabicDigits(selected.decisionAccuracyPct)}٪
              </p>
            </div>

            <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3">
              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-[#F5C542]" />
                <span>تغير التصنيف ELO</span>
              </div>
              <p
                className={`font-mono text-lg font-extrabold mt-1 ${
                  selected.eloDelta >= 0 ? 'text-[#F5C542]' : 'text-rose-300'
                }`}
              >
                {selected.eloDelta >= 0
                  ? `+${toArabicDigits(selected.eloDelta)}`
                  : toArabicDigits(selected.eloDelta)}
              </p>
            </div>
          </div>

          {/* Interactive Timeline Stepper */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-300">استعراض مراحل الجولة خطوة بخطوة</p>
            <div className="grid grid-cols-3 gap-2">
              {selected.steps.map((st, idx) => {
                const active = idx === activeStepIdx;
                return (
                  <button
                    key={st.step}
                    type="button"
                    onClick={() => {
                      sound.tabSlide();
                      setActiveStepIdx(idx);
                    }}
                    className={`rounded-xl border p-2.5 text-right transition-colors ${
                      active
                        ? 'bg-[#D99B26] border-[#E9AE3B] text-[#0B1117]'
                        : 'bg-[#0B1117] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <p className="text-[11px] font-mono font-bold">
                      الخطوة {toArabicDigits(st.step)}
                    </p>
                    <p className="text-xs font-extrabold truncate">{st.phase}</p>
                  </button>
                );
              })}
            </div>

            {currentStep && (
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold text-white">
                    {currentStep.phase}: {currentStep.actionSummary}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      currentStep.quality === 'optimal'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : currentStep.quality === 'good'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {currentStep.quality === 'optimal'
                      ? 'قرار مثالي'
                      : currentStep.quality === 'good'
                        ? 'قرار جيد'
                        : 'مجازفة عالية'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-[#E9AE3B]">توصية المدرب: </strong>
                  {currentStep.coachNote}
                </p>
              </div>
            )}
          </div>

          <div className="bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-3.5 text-xs text-emerald-100 leading-relaxed">
            <strong className="text-emerald-300">الخلاصة الفنية للجولة: </strong>
            {selected.summaryAdvice}
          </div>
        </div>
      )}
    </div>
  );
};

export const MatchReplayCoachModal: React.FC<{
  open: boolean;
  replays: MatchReplayRecord[];
  onClose: () => void;
  onReportMatch?: (draft: ReportTargetDraft) => void;
}> = ({ open, replays, onClose, onReportMatch }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#0B1117] border border-white/15 rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-[#E9AE3B]" />
            <h2 className="font-display text-lg font-extrabold text-white">
              محلل اللعب وإعادة الجولات الذكي
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[38px] min-h-[38px] rounded-lg bg-[#131B24] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <MatchReplayCoachPanel replays={replays} onReportMatch={onReportMatch} />
      </div>
    </div>
  );
};

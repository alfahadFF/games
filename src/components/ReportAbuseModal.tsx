import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Cloud, Flag, Gavel, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { ActiveBanRecord, AbuseReportRecord, ReportContextType, ReportReason } from '../types/competitive';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { MatchEvidenceReplayModal } from './MatchEvidenceReplayModal';

export interface ReportTargetDraft {
  targetPlayerId: string;
  targetPlayerName: string;
  contextType: ReportContextType;
  contextId: string;
  evidenceMatchId?: string;
  initialReason?: ReportReason;
  snippet?: string;
}

interface ReportAbuseModalProps {
  open: boolean;
  target: ReportTargetDraft | null;
  reportsHistory: AbuseReportRecord[];
  blockedPlayerIds: string[];
  moderationBans?: ActiveBanRecord[];
  moderationThresholds?: { standard: number; incitement: number };
  onClose: () => void;
  onSubmitReport: (payload: {
    targetPlayerId: string;
    targetPlayerName: string;
    reason: ReportReason;
    contextType: ReportContextType;
    contextId: string;
    evidenceMatchId?: string;
    details: string;
    alsoBlock: boolean;
  }) => Promise<AbuseReportRecord>;
  onUnblockPlayer: (playerId: string) => void;
}

const REPORT_REASONS: { id: ReportReason; label: string; desc: string; severe?: boolean }[] = [
  {
    id: 'profanity_insult',
    label: 'شتم أو سب وألفاظ بذيئة',
    desc: 'إهانة مباشرة، سب، أو استخدام ألفاظ نابية في الدردشة أو الطاولة',
    severe: true,
  },
  {
    id: 'incitement',
    label: 'تحريض أو تهديد أو خطاب كراهية',
    desc: 'تحريض على لاعب أو مجموعة، تهديد، أو نشر كراهية (حظر أسرع بعد بلاغين)',
    severe: true,
  },
  { id: 'abuse', label: 'إساءة لفظية أو تطاول', desc: 'سخرية جارحة أو تطاول متكرر داخل المحادثة أو اسم الغرفة' },
  { id: 'cheating', label: 'غش أو تلاعب بالنتائج', desc: 'استخدام برمجيات مساعدة أو تواطؤ غير مشروع مع الخصم' },
  { id: 'harassment', label: 'مضايقة أو سلوك غير رياضي', desc: 'تعطيل اللعب المتعمد أو الانسحاب المتكرر لإفساد الجولة' },
  { id: 'spam', label: 'رسائل مزعجة ومتكررة', desc: 'إغراق الدردشة أو إرسال دعوات متكررة مزعجة' },
  { id: 'inappropriate_name', label: 'اسم أو شعار مخالف', desc: 'اسم مستخدم أو شعار نادٍ غير مناسب للعائلة' },
  { id: 'other', label: 'مخالفة أخرى', desc: 'ملاحظة سلوكية أو تقنية أخرى تحتاج مراجعة' },
];

export const ReportAbuseModal: React.FC<ReportAbuseModalProps> = ({
  open,
  target,
  reportsHistory,
  blockedPlayerIds,
  moderationBans = [],
  moderationThresholds = { standard: 3, incitement: 2 },
  onClose,
  onSubmitReport,
  onUnblockPlayer,
}) => {
  const [viewTab, setViewTab] = useState<'new' | 'history'>(target ? 'new' : 'history');
  const [reason, setReason] = useState<ReportReason>(target?.initialReason ?? 'profanity_insult');
  const [details, setDetails] = useState<string>(target?.snippet ? `نص الرسالة المُبلَّغ عنها: «${target.snippet}»` : '');
  const [manualPlayerName, setManualPlayerName] = useState<string>(target?.targetPlayerName ?? '');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<AbuseReportRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [evidenceReplayId, setEvidenceReplayId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setViewTab(target ? 'new' : 'history');
      setReason(target?.initialReason ?? 'profanity_insult');
      setDetails(target?.snippet ? `نص الرسالة المُبلَّغ عنها: «${target.snippet}»` : '');
      setManualPlayerName(target?.targetPlayerName ?? '');
      setSubmittedReceipt(null);
      setErrorMsg(null);
      setEvidenceReplayId(null);
    }
  }, [open, target]);

  if (!open) return null;

  const effectiveTargetName = (target?.targetPlayerName || manualPlayerName).trim();
  const effectiveTargetId =
    target?.targetPlayerId ||
    `plr_${effectiveTargetName.replace(/\s+/g, '_').slice(0, 32) || 'unknown'}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTargetName) {
      setErrorMsg('يرجى تحديد اسم اللاعب المُبلَّغ عنه.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const record = await onSubmitReport({
        targetPlayerId: effectiveTargetId,
        targetPlayerName: effectiveTargetName,
        reason,
        contextType: target?.contextType ?? 'room',
        contextId: target?.contextId ?? 'general',
        evidenceMatchId: target?.evidenceMatchId,
        details: details.trim(),
        alsoBlock,
      });
      sound.success();
      setSubmittedReceipt(record);
      setDetails('');
    } catch {
      sound.error();
      setErrorMsg('تعذر إرسال البلاغ الآن — حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#131B24] border border-rose-500/35 rounded-2xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                مركز النزاهة والإبلاغ عن الإساءة والغش
              </h2>
              <p className="text-[11px] text-slate-400">
                نحافظ على بيئة لعب عربية نظيفة وآمنة لجميع اللاعبين والعائلات.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[38px] min-h-[38px] rounded-lg bg-[#0B1117] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#0B1117] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setViewTab('new');
              setSubmittedReceipt(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewTab === 'new' ? 'bg-rose-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            تقديم بلاغ جديد
          </button>
          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setViewTab('history');
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors tabular-nums ${
              viewTab === 'history' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300 hover:text-white'
            }`}
          >
            سجل البلاغات والمحظورين ({toArabicDigits(reportsHistory.length)})
          </button>
        </div>

        {viewTab === 'new' ? (
          submittedReceipt ? (
            <div className="bg-emerald-950/45 border border-emerald-500/45 rounded-2xl p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="font-display text-lg font-extrabold text-white">
                {submittedReceipt.triggeredAutoBan
                  ? 'تم حظر اللاعب المسيء تلقائياً!'
                  : 'تم استلام البلاغ وتوثيقه بنجاح'}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                رقم المرجع: <span className="font-mono text-[#F5C542]">{submittedReceipt.id}</span>
                {alsoBlock ? ' — كما تم حظر اللاعب وإخفاء رسائله وتحدياته عنك فوراً.' : ''}
              </p>

              {/* Server Auto-Ban Threshold Progress */}
              {typeof submittedReceipt.serverReportCount === 'number' && (
                <div className="bg-[#0B1117]/80 border border-white/10 rounded-xl p-3 space-y-2 text-right">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-slate-200 inline-flex items-center gap-1.5">
                      <Gavel className="w-3.5 h-3.5 text-rose-400" />
                      <span>عداد البلاغات ضد {submittedReceipt.targetPlayerName}</span>
                    </span>
                    <span className="font-mono text-[#F5C542]">
                      {toArabicDigits(submittedReceipt.serverReportCount)} /{' '}
                      {toArabicDigits(submittedReceipt.serverThreshold ?? moderationThresholds.standard)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        submittedReceipt.triggeredAutoBan ? 'bg-rose-500' : 'bg-amber-400'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (submittedReceipt.serverReportCount /
                              Math.max(1, submittedReceipt.serverThreshold ?? moderationThresholds.standard)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] font-bold text-slate-300">
                    {submittedReceipt.triggeredAutoBan
                      ? `✅ تجاوز اللاعب الحد المسموح وجرى تنفيذ (${submittedReceipt.banDurationLabel ?? 'حظر مؤقت لمدة ٢٤ ساعة'}) وإخراجه من الغرف.`
                      : `يتبقى ${toArabicDigits(
                          Math.max(
                            0,
                            (submittedReceipt.serverThreshold ?? moderationThresholds.standard) -
                              submittedReceipt.serverReportCount
                          )
                        )} بلاغ من لاعب آخر لتطبيق الحظر التلقائي الفوري.`}
                  </p>
                </div>
              )}

              {(submittedReceipt.evidenceMatchId || target?.evidenceMatchId) && (
                <button
                  type="button"
                  onClick={() =>
                    setEvidenceReplayId(
                      submittedReceipt.evidenceMatchId ?? target?.evidenceMatchId ?? null
                    )
                  }
                  className="mx-auto inline-flex items-center gap-2 rounded-lg border border-[#D9A441]/40 bg-[#D9A441]/10 px-3 py-2 text-xs font-bold text-[#FDE68A]"
                >
                  فتح سجل المباراة المرفق بالبلاغ
                </button>
              )}
              <div className="flex items-center justify-center gap-2 text-[11px] text-slate-300">
                <Cloud className="w-3.5 h-3.5 text-emerald-300" />
                <span>
                  {submittedReceipt.syncedToCloud
                    ? 'محفوظ وموثّق في السحابة للمراجعة.'
                    : 'محفوظ محلياً وداخل جلسة السيرفر الحالية.'}
                </span>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setViewTab('history')}
                  className="px-4 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-xs font-bold text-white"
                >
                  عرض سجل البلاغات
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                >
                  إغلاق والعودة للعب
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Auto-Ban Policy Banner */}
              <div className="rounded-xl bg-rose-950/35 border border-rose-500/35 p-3 flex items-start gap-2.5 text-[11px] text-rose-100 leading-relaxed">
                <Gavel className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold text-white">نظام الحظر التلقائي الفوري: </span>
                  يُحظر اللاعب المسيء تلقائياً وإخراجه من الطاولات والدردشات عند بلوغ{' '}
                  <strong className="text-[#F5C542]">
                    {toArabicDigits(moderationThresholds.standard)} بلاغات
                  </strong>{' '}
                  من لاعبين مختلفين، أو{' '}
                  <strong className="text-rose-300">
                    {toArabicDigits(moderationThresholds.incitement)} بلاغين فقط
                  </strong>{' '}
                  في حالات التحريض والتهديد (٢٤ ساعة ثم ٧ أيام ثم دائم).
                </div>
              </div>

              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-slate-300">
                  اللاعب المُبلَّغ عنه
                </label>
                {target ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-white">{target.targetPlayerName}</span>
                    <span className="text-slate-400 font-mono">
                      {target.contextType === 'chat'
                        ? 'محادثة خاصة / غرفة'
                        : target.contextType === 'club'
                          ? 'دردشة النادي'
                          : target.contextType === 'replay'
                            ? 'مراجعة جولة'
                            : 'طاولة لعب'}
                      {' · '}
                      {target.contextId}
                    </span>
                  </div>
                ) : (
                  <input
                    type="text"
                    required
                    value={manualPlayerName}
                    onChange={(e) => setManualPlayerName(e.target.value)}
                    placeholder="أدخل اسم اللاعب..."
                    className="w-full h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white"
                  />
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-300">نوع المخالفة</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REPORT_REASONS.map((item) => {
                    const active = reason === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          sound.click();
                          setReason(item.id);
                        }}
                        className={`text-right rounded-xl border p-3 transition-colors ${
                          active
                            ? 'bg-rose-500/20 border-rose-400 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.35)]'
                            : item.severe
                              ? 'bg-rose-950/20 border-rose-500/25 text-slate-200 hover:border-rose-400/50'
                              : 'bg-[#0B1117] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold">{item.label}</span>
                          {active && <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-snug">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  تفاصيل إضافية (اختياري)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="اشرح باختصار ما حدث لمساعدة فريق المراجعة..."
                  className="w-full p-3 rounded-xl bg-[#0B1117] border border-white/12 text-xs text-white placeholder:text-slate-500 resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 bg-[#0B1117] border border-white/10 rounded-xl p-3 cursor-pointer text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="w-4 h-4 accent-rose-500 rounded"
                />
                <Ban className="w-4 h-4 text-rose-400 shrink-0" />
                <span>حظر اللاعب فوراً وإخفاء رسائله ودعواته عني</span>
              </label>

              {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-lg px-3 py-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-[#0B1117] border border-white/15 text-xs font-bold text-slate-300 hover:text-white"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold"
                >
                  <Flag className="w-4 h-4" />
                  <span>{submitting ? 'جاري الإرسال...' : 'إرسال البلاغ الآن'}</span>
                </button>
              </div>
            </form>
          )
        ) : (
          <div className="space-y-4">
            {/* Server Auto-Banned Players */}
            <div className="bg-rose-950/25 border border-rose-500/35 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-rose-200 inline-flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-rose-400" />
                  <span>المحظورون تلقائياً من السيرفر ({toArabicDigits(moderationBans.length)})</span>
                </span>
                <span className="text-[10px] text-rose-200/80">
                  الحد: {toArabicDigits(moderationThresholds.standard)} بلاغات ({toArabicDigits(moderationThresholds.incitement)} للتحريض)
                </span>
              </div>
              {moderationBans.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  لا توجد حالات حظر تلقائي نشطة حالياً — المجتمع نظيف وآمن.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {moderationBans.map((ban) => (
                    <div
                      key={ban.targetKey}
                      className="rounded-lg bg-[#0B1117]/80 border border-rose-500/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-white">{ban.targetName}</div>
                        <div className="text-[10px] text-rose-300">
                          {ban.reasonSummary} · {toArabicDigits(ban.reportCount)} بلاغات
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 whitespace-nowrap">
                        {ban.durationLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Blocked Players */}
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white inline-flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-rose-400" />
                  <span>قائمة المحظورين شخصياً ({toArabicDigits(blockedPlayerIds.length)})</span>
                </span>
                <span className="text-[11px] text-slate-400">تُحجب رسائلهم ودعواتهم عنك</span>
              </div>

              {blockedPlayerIds.length === 0 ? (
                <p className="text-xs text-slate-400">لا يوجد لاعبون محظورون حالياً.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {blockedPlayerIds.map((id) => (
                    <div
                      key={id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#131B24] border border-white/12 text-xs text-slate-200"
                    >
                      <span className="font-mono text-[11px]">{id}</span>
                      <button
                        type="button"
                        onClick={() => onUnblockPlayer(id)}
                        className="text-emerald-300 hover:text-emerald-200 font-bold text-[11px]"
                      >
                        رفع الحظر
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reports History */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-300">البلاغات المرسلة</p>
              {reportsHistory.length === 0 ? (
                <div className="bg-[#0B1117] border border-white/8 rounded-xl p-5 text-center space-y-1.5">
                  <ShieldCheck className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-xs text-slate-300 font-bold">سجلّك نظيف — لم ترسل أي بلاغات بعد</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {reportsHistory.map((rep) => {
                    const reasonLabel =
                      REPORT_REASONS.find((r) => r.id === rep.reason)?.label ?? rep.reason;
                    return (
                      <div
                        key={rep.id}
                        className="bg-[#0B1117] border border-white/10 rounded-xl p-3 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-white">
                            ضد: {rep.targetPlayerName}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              rep.status === 'auto_banned'
                                ? 'text-rose-300'
                                : rep.status === 'under_review'
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {rep.status === 'auto_banned'
                              ? 'تم الحظر التلقائي'
                              : rep.status === 'under_review'
                                ? 'قيد المراجعة'
                                : typeof rep.serverReportCount === 'number'
                                  ? `تم الاستلام (${toArabicDigits(rep.serverReportCount)}/${toArabicDigits(rep.serverThreshold ?? moderationThresholds.standard)})`
                                  : 'تم الاستلام'}
                          </span>
                        </div>
                        <p className="text-rose-300 font-bold text-[11px]">{reasonLabel}</p>
                        {rep.details && (
                          <p className="text-slate-400 text-[11px] leading-snug">{rep.details}</p>
                        )}
                        {rep.evidenceMatchId && (
                          <button
                            type="button"
                            onClick={() => setEvidenceReplayId(rep.evidenceMatchId ?? null)}
                            className="text-[11px] font-bold text-[#FDE68A] hover:text-white"
                          >
                            فتح سجل المباراة المرفق
                          </button>
                        )}
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                          <span className="font-mono">{rep.id}</span>
                          <span>
                            {new Date(rep.createdAtMs).toLocaleDateString('ar-EG')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
    <MatchEvidenceReplayModal
      open={Boolean(evidenceReplayId)}
      matchId={evidenceReplayId}
      onClose={() => setEvidenceReplayId(null)}
    />
    </>
  );
};

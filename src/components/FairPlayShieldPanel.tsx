import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
  MessageSquareOff,
  ShieldCheck,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { FairPlayAlert, getRoomIntegrityLevel } from '../utils/antiCheat';
import { speakCommentary } from '../utils/audioStudioPro';
import { toArabicDigits } from '../utils/storage';

interface FairPlayShieldPanelProps {
  roomCode: string;
  flags?: FairPlayAlert[];
  onReportCheating?: () => void;
  compact?: boolean;
}

const PROTECTION_RULES = [
  {
    icon: Users,
    title: 'كشف تطابق الجهاز والشبكة',
    desc: 'يمنع الخادم مشاركة حسابين من نفس الجهاز على مقاعد متقابلة في الطاولات المراهَن عليها وينبّه عند تطابق الشبكة.',
  },
  {
    icon: MessageSquareOff,
    title: 'فلتر الإشارات وكشف الأوراق',
    desc: 'يحجب تلقائياً أي رسائل دردشة تحاول التلميح بالأوراق أو الاتفاق على خسارة متعمدة أثناء المباراة.',
  },
  {
    icon: AlertTriangle,
    title: 'رصد التلاعب وتبادل الفوز',
    desc: 'يراقب الخادم تكرار المواجهات السريعة أو انتقال الرصيد باتجاه واحد بين نفس اللاعبين.',
  },
  {
    icon: Lock,
    title: 'تثبيت المقاعد وحماية النتائج',
    desc: 'تُقفل المقاعد فور بدء اللعب وتُضبط سرعة الإجراءات والنتائج لمنع أي محاولة حقن أو تلاعب.',
  },
];

export const FairPlayShieldPanel: React.FC<FairPlayShieldPanelProps> = ({
  roomCode,
  flags = [],
  onReportCheating,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const knownFlagIdsRef = useRef<Set<string> | null>(null);
  const status = getRoomIntegrityLevel(flags);

  useEffect(() => {
    const currentIds = new Set(flags.map((flag) => flag.id));
    const previousIds = knownFlagIdsRef.current;
    knownFlagIdsRef.current = currentIds;
    if (!previousIds) return;
    const newFlag = flags.find((flag) => !previousIds.has(flag.id));
    if (newFlag) {
      speakCommentary('fairPlay', `تنبيه نزاهة على الطاولة ${roomCode}: ${newFlag.summary}`);
    }
  }, [flags, roomCode]);

  const badgeStyles =
    status.level === 'alert'
      ? 'border-rose-400/50 bg-rose-950/45 text-rose-200'
      : status.level === 'watch'
        ? 'border-amber-400/45 bg-amber-950/35 text-amber-200'
        : 'border-emerald-400/40 bg-emerald-950/35 text-emerald-200';

  return (
    <div
      dir="rtl"
      className={`rounded-xl border ${badgeStyles} ${compact ? 'p-2.5' : 'p-3.5'} space-y-2.5 text-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {status.level === 'alert' ? (
            <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-extrabold text-white">درع النزاهة ومكافحة الغش</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-black/35 border border-white/15">
                {status.label}
              </span>
              {flags.length > 0 && (
                <span className="text-[10px] font-mono text-amber-200">
                  ({toArabicDigits(flags.length)} تنبيه)
                </span>
              )}
            </div>
            <p className="text-[10px] opacity-85 truncate">{status.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onReportCheating && (
            <button
              type="button"
              onClick={onReportCheating}
              className="h-7 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-[10px] font-extrabold inline-flex items-center gap-1"
            >
              <Flag className="w-3 h-3" />
              <span>إبلاغ عن غش</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="h-7 px-2 rounded-lg bg-black/30 hover:bg-black/45 border border-white/15 text-slate-200 text-[10px] font-bold inline-flex items-center gap-1"
          >
            <span>{expanded ? 'إخفاء' : 'الضوابط'}</span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Live Detected Flags */}
      {flags.length > 0 && (
        <div className="space-y-1.5 border-t border-white/10 pt-2">
          {flags.slice(-4).reverse().map((flag) => (
            <div
              key={flag.id}
              className={`rounded-lg px-2.5 py-1.5 border text-[11px] flex items-center justify-between gap-2 ${
                flag.severity === 'high'
                  ? 'bg-rose-950/60 border-rose-400/45 text-rose-100'
                  : 'bg-amber-950/45 border-amber-400/35 text-amber-100'
              }`}
            >
              <span className="font-bold">{flag.summary}</span>
              <span className="text-[9px] font-mono opacity-75 shrink-0">
                {new Date(flag.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Active Fair-Play Safeguards */}
      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-white/10 pt-2.5">
          {PROTECTION_RULES.map((rule) => {
            const Icon = rule.icon;
            return (
              <div
                key={rule.title}
                className="rounded-lg bg-black/30 border border-white/10 p-2 flex items-start gap-2"
              >
                <Icon className="w-3.5 h-3.5 text-[#F5C542] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-white text-[11px]">{rule.title}</p>
                  <p className="text-[10px] text-slate-300 leading-relaxed">{rule.desc}</p>
                </div>
              </div>
            );
          })}
          <div className="sm:col-span-2 text-[10px] text-slate-400 flex items-center justify-between px-1">
            <span>رمز التحقق للطاولة: #{roomCode}</span>
            <span>الحماية مفعّلة تلقائياً على الخادم</span>
          </div>
        </div>
      )}
    </div>
  );
};

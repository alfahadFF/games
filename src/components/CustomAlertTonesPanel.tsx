import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Play,
  Radio,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALERT_TONE_CATALOG,
  AlertToneCategory,
  getAudioStudioProSettings,
  playAlertTone,
  subscribeAudioStudioPro,
  triggerLiveGameAlertPreview,
  updateAlertTonesSettings,
} from '../utils/audioStudioPro';
import { toArabicDigits } from '../utils/storage';

interface CustomAlertTonesPanelProps {
  compact?: boolean;
}

const CATEGORY_ORDER: {
  key: AlertToneCategory;
  icon: React.ReactNode;
  accent: string;
}[] = [
  {
    key: 'turnTimeout',
    icon: <Clock className="w-4 h-4 text-amber-300 shrink-0" />,
    accent: 'from-amber-500/20 to-orange-700/10 border-amber-400/40',
  },
  {
    key: 'victory',
    icon: <Trophy className="w-4 h-4 text-[#F3CB6E] shrink-0" />,
    accent: 'from-yellow-500/20 to-amber-700/10 border-yellow-300/45',
  },
  {
    key: 'gameStart',
    icon: <Play className="w-4 h-4 text-emerald-300 shrink-0" />,
    accent: 'from-emerald-500/20 to-teal-700/10 border-emerald-400/40',
  },
  {
    key: 'otherGameAlert',
    icon: <Radio className="w-4 h-4 text-sky-300 shrink-0" />,
    accent: 'from-sky-500/20 to-indigo-700/10 border-sky-400/40',
  },
];

export const CustomAlertTonesPanel: React.FC<CustomAlertTonesPanelProps> = ({
  compact = false,
}) => {
  const [at, setAt] = useState(() => getAudioStudioProSettings().alertTones);
  const [lastMsg, setLastMsg] = useState<string | null>(null);

  useEffect(() => {
    return subscribeAudioStudioPro(() => {
      setAt(getAudioStudioProSettings().alertTones);
    });
  }, []);

  const flash = (msg: string) => {
    setLastMsg(msg);
    window.setTimeout(() => {
      setLastMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleToggleMaster = () => {
    const next = !at.enabled;
    updateAlertTonesSettings({ enabled: next });
    if (next) {
      playAlertTone('gameStart', at.gameStart, true);
      flash('تم تفعيل نغمات التنبيه المخصصة للأحداث داخل المنصة.');
    } else {
      flash('تم إيقاف نغمات التنبيه الصوتية (تبقى الإشعارات البصرية حسب اختيارك).');
    }
  };

  const handleSelectTone = (category: AlertToneCategory, optionId: string, label: string) => {
    updateAlertTonesSettings({ [category]: optionId } as Partial<typeof at>);
    if (optionId !== 'silent') {
      playAlertTone(category, optionId, true);
    }
    flash(`تم اختيار نغمة «${label}» لـ ${ALERT_TONE_CATALOG[category].title}.`);
  };

  return (
    <div className="rounded-2xl bg-[#0D131B] border border-sky-400/30 p-4 sm:p-5 space-y-5 shadow-[0_14px_40px_rgba(0,0,0,0.42)]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-white/10">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <BellRing className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white">
              نغمات التنبيه المخصصة وإشعارات بدء الألعاب
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
              خصّص نغمة انتهاء وقت الدور، الفوز، بدء اللعبة، وإشعارات انطلاق مباريات الأندية والغرف الأخرى (صامتة افتراضياً حتى تفعّلها).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleMaster}
          aria-pressed={at.enabled}
          className={`ui-3d-btn min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            at.enabled
              ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200 hover:bg-emerald-600/35'
              : 'bg-[#171E28] border-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          {at.enabled ? (
            <Volume2 className="w-4 h-4 text-emerald-300" />
          ) : (
            <VolumeX className="w-4 h-4 text-zinc-400" />
          )}
          <span>{at.enabled ? 'نغمات التنبيه: مفعّلة' : 'نغمات التنبيه: صامتة'}</span>
        </button>
      </div>

      {/* Controls: Volume + Visual Other-Game Alert Popup Toggle + Preview */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-[#090D12] border border-white/10 rounded-xl p-3 items-center">
        <div className="md:col-span-5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-zinc-300">مستوى صوت نغمات التنبيه</span>
            <span className="font-mono text-[#F3CB6E] tabular-nums">
              {toArabicDigits(at.volume)}٪
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={at.volume}
            aria-label="مستوى صوت نغمات التنبيه"
            onChange={(e) => updateAlertTonesSettings({ volume: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        <div className="md:col-span-4">
          <button
            type="button"
            onClick={() => {
              const next = !at.notificationsPopupEnabled;
              updateAlertTonesSettings({ notificationsPopupEnabled: next });
              flash(
                next
                  ? 'تم تفعيل إشعارات بدء الألعاب في الغرف والأندية الأخرى.'
                  : 'تم إخفاء الإشعارات المنبثقة لبدء الألعاب الأخرى.'
              );
            }}
            aria-pressed={at.notificationsPopupEnabled}
            className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg border text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
              at.notificationsPopupEnabled
                ? 'bg-sky-500/20 border-sky-400/55 text-sky-200'
                : 'bg-[#131B24] border-white/15 text-zinc-400 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            <span>
              إشعارات الغرف والأندية: {at.notificationsPopupEnabled ? 'مفعّلة' : 'موقوفة'}
            </span>
          </button>
        </div>

        <div className="md:col-span-3">
          <button
            type="button"
            onClick={() => {
              triggerLiveGameAlertPreview();
              playAlertTone('otherGameAlert', at.otherGameAlert, true);
              flash('تم عرض معاينة إشعار بدء لعبة في طاولة أخرى.');
            }}
            className="pro-gold-btn w-full min-h-[38px] px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>تجربة الإشعار</span>
          </button>
        </div>
      </div>

      {lastMsg && (
        <div
          role="status"
          className="px-3 py-2 rounded-xl bg-emerald-950/55 border border-emerald-400/40 text-xs font-bold text-emerald-200"
        >
          {lastMsg}
        </div>
      )}

      {/* 4 Custom Tone Category Pickers */}
      <div className="space-y-4">
        {CATEGORY_ORDER.map(({ key, icon, accent }) => {
          const meta = ALERT_TONE_CATALOG[key];
          const selectedId = at[key];
          return (
            <div key={key} className="space-y-2 pt-2 border-t border-white/[0.07] first:pt-0 first:border-t-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {icon}
                  <div>
                    <h4 className="font-display text-xs sm:text-sm font-extrabold text-white">
                      {meta.title}
                    </h4>
                    <p className="text-[11px] text-zinc-400">{meta.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playAlertTone(key, selectedId, true)}
                  className="ui-3d-btn h-8 px-3 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-[#D99B26]/40 text-[#FDE68A] text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3" />
                  <span>سماع المختار</span>
                </button>
              </div>

              <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                {meta.options.map((opt) => {
                  const isSelected = selectedId === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleSelectTone(key, opt.id, opt.label)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectTone(key, opt.id, opt.label);
                        }
                      }}
                      className={`ui-3d-card cursor-pointer rounded-xl border p-3 bg-gradient-to-br ${accent} flex flex-col justify-between gap-2 transition-all ${
                        isSelected
                          ? 'ring-2 ring-[#F3CB6E] border-[#F3CB6E] shadow-[0_8px_22px_rgba(217,164,65,0.2)]'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">{opt.label}</span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-[#F3CB6E] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-300/90 leading-snug">{opt.desc}</p>
                      </div>
                      {opt.id !== 'silent' && (
                        <div className="flex items-center justify-between pt-1 border-t border-white/10">
                          <span className="text-[10px] font-bold text-zinc-300">
                            {isSelected ? 'نغمتك النشطة' : 'اختر للتفعيل'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              playAlertTone(key, opt.id, true);
                            }}
                            className="h-6 px-2 rounded-md bg-black/40 hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/15 text-[10px] font-extrabold text-[#F3CB6E] inline-flex items-center gap-1"
                          >
                            <Play className="w-2.5 h-2.5" />
                            <span>سماع</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

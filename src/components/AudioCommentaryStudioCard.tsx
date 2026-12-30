import React, { useEffect, useState } from 'react';
import {
  Mic,
  MicOff,
  Play,
  Sliders,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toArabicDigits } from '../utils/storage';
import {
  CARD_EVENT_CHANNELS,
  COMMENTARY_EVENT_LABELS,
  COMMENTARY_STYLES,
  CommentaryEventKey,
  getAudioStudioProSettings,
  isAudioStudioProMasterMuted,
  muteAllStudioPro,
  playChannelCue,
  previewCommentaryStyle,
  stopCommentary,
  subscribeAudioStudioPro,
  updateCommentarySettings,
  updateStudioChannel,
} from '../utils/audioStudioPro';

interface AudioCommentaryStudioCardProps {
  compact?: boolean;
}

export const AudioCommentaryStudioCard: React.FC<AudioCommentaryStudioCardProps> = ({
  compact = false,
}) => {
  const [settings, setSettings] = useState(() => getAudioStudioProSettings());
  const [masterMuted, setMasterMuted] = useState(() => isAudioStudioProMasterMuted());
  const [tab, setTab] = useState<'commentary' | 'mixer'>('commentary');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    return subscribeAudioStudioPro(() => {
      setSettings(getAudioStudioProSettings());
      setMasterMuted(isAudioStudioProMasterMuted());
    });
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const enabledChannelsCount = CARD_EVENT_CHANNELS.filter((c) => settings.channels[c.key].enabled).length;
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div
      dir="rtl"
      className={`rounded-2xl border border-[#D99B26]/30 bg-gradient-to-b from-[#171B22] via-[#12161D] to-[#0E1117] ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-4'
      } text-xs`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#5B4CE6]/20 border border-[#8B80F9]/40 flex items-center justify-center text-indigo-200 shrink-0">
            <Sliders className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-display text-sm font-black text-white truncate">
              استوديو التعليق الصوتي ومكسير الطاولات
            </h4>
            <p className="text-[10px] text-slate-400">
              صامت تماماً افتراضياً — فعّل فقط ما ترغب بسماعه داخل الورق والطاولات الحية.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            muteAllStudioPro();
            flash('تم كتم جميع قنوات المكسير والتعليق الصوتي.');
          }}
          className="h-8 px-2.5 rounded-lg border border-rose-400/35 bg-rose-500/12 hover:bg-rose-500/22 text-rose-200 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
        >
          <VolumeX className="w-3.5 h-3.5" />
          <span>كتم التعليق والمكسير</span>
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0E14] border border-white/8">
        <button
          type="button"
          onClick={() => setTab('commentary')}
          className={`h-8 rounded-lg font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'commentary'
              ? 'bg-gradient-to-l from-[#5B4CE6] to-[#4338CA] text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {settings.commentary.enabled ? (
            <Mic className="w-3.5 h-3.5 text-emerald-300" />
          ) : (
            <MicOff className="w-3.5 h-3.5" />
          )}
          <span>التعليق الصوتي</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('mixer')}
          className={`h-8 rounded-lg font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'mixer'
              ? 'bg-gradient-to-l from-[#D99B26] to-[#B47A14] text-[#111317]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>مكسير الورق ({toArabicDigits(enabledChannelsCount)}/٧)</span>
        </button>
      </div>

      {tab === 'commentary' ? (
        <div className="space-y-3">
          {/* Master Opt-In Toggle */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D1118] px-3 py-2.5">
            <div>
              <p className="font-extrabold text-white">تفعيل المعلّق الصوتي العربي</p>
              <p className="text-[10px] text-slate-400">
                {speechSupported
                  ? settings.commentary.enabled
                    ? masterMuted
                      ? 'مفعّل للأحداث المختارة، لكن الصوت العام مكتوم. أعد تشغيل الصوت العام لإسماع التعليق التلقائي، أو جرّب المعاينة الآن.'
                      : 'مفعّل للأحداث التي اخترتها أدناه.'
                    : 'متوقف حالياً — لن يصدر أي تعليق دون موافقتك.'
                  : 'المتصفح الحالي لا يدعم النطق الصوتي الآلي.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!speechSupported}
              aria-pressed={settings.commentary.enabled}
              onClick={() => {
                const next = !settings.commentary.enabled;
                updateCommentarySettings({ enabled: next });
                if (!next) stopCommentary();
              }}
              className={`h-8 px-3 rounded-lg border font-extrabold text-[11px] shrink-0 transition-colors disabled:opacity-40 ${
                settings.commentary.enabled
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-white/6 border-white/12 text-slate-300'
              }`}
            >
              {settings.commentary.enabled ? 'مفعّل' : 'متوقف'}
            </button>
          </div>

          {/* Commentary Style Selector */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-300">أسلوب المعلّق</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {COMMENTARY_STYLES.map((st) => {
                const active = settings.commentary.style === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updateCommentarySettings({ style: st.id })}
                    className={`px-2 py-2 rounded-lg border text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#D99B26]/20 border-[#F5C542] text-[#FDE68A]'
                        : 'bg-[#12161E] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Precision Sliders: Volume, Rate, Pitch */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="rounded-xl bg-[#0D1118] border border-white/8 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-bold">مستوى الصوت</span>
                <span className="font-mono text-[#FDE68A]">{toArabicDigits(settings.commentary.volume)}٪</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={settings.commentary.volume}
                onChange={(e) => updateCommentarySettings({ volume: Number(e.target.value) })}
                className="w-full accent-[#F5C542]"
              />
            </label>

            <label className="rounded-xl bg-[#0D1118] border border-white/8 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-bold">سرعة الكلام</span>
                <span className="font-mono text-emerald-300">{settings.commentary.rate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.commentary.rate}
                onChange={(e) => updateCommentarySettings({ rate: Number(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </label>

            <label className="rounded-xl bg-[#0D1118] border border-white/8 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-bold">حدة النبرة</span>
                <span className="font-mono text-indigo-300">{settings.commentary.pitch.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.commentary.pitch}
                onChange={(e) => updateCommentarySettings({ pitch: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
          </div>

          {/* Cooldown & Per-Event Commentary Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-300">الفاصل الزمني لمنع الإزعاج:</span>
            <div className="flex items-center gap-1.5">
              {([3, 6, 12] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => updateCommentarySettings({ cooldownSec: sec })}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold ${
                    settings.commentary.cooldownSec === sec
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#12161E] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {toArabicDigits(sec)} ث
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(COMMENTARY_EVENT_LABELS) as CommentaryEventKey[]).map((evKey) => {
              const active = settings.commentary.events[evKey];
              return (
                <button
                  key={evKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateCommentarySettings({
                      events: { [evKey]: !active },
                    })
                  }
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#5B4CE6]/25 border-[#8B80F9] text-indigo-100'
                      : 'bg-[#12161E] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {COMMENTARY_EVENT_LABELS[evKey]}
                </button>
              );
            })}
          </div>

          {/* Preview & Stop */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!speechSupported}
              onClick={() => {
                const ok = previewCommentaryStyle(settings.commentary.style);
                flash(ok ? 'تم تشغيل معاينة صوتية لنمط المعلّق.' : 'النطق الصوتي غير متاح في هذا المتصفح.');
              }}
              className="flex-1 h-9 rounded-xl bg-gradient-to-l from-[#5B4CE6] to-[#4338CA] hover:brightness-110 disabled:opacity-40 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>تجربة صوت المعلّق</span>
            </button>
            <button
              type="button"
              onClick={stopCommentary}
              className="h-9 px-3 rounded-xl border border-white/12 bg-white/6 hover:bg-white/12 text-slate-200 font-bold inline-flex items-center gap-1"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>إيقاف</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {CARD_EVENT_CHANNELS.map((meta) => {
            const ch = settings.channels[meta.key];
            return (
              <div
                key={meta.key}
                className="rounded-xl border border-white/10 bg-[#0D1118] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-white">{meta.label}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/8 text-slate-300">
                        {meta.group === 'cards' ? 'أوراق' : 'طاولة حية'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">{meta.description}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => playChannelCue(meta.key, true)}
                      className="h-7 px-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#FDE68A] text-[10px] font-bold inline-flex items-center gap-1"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>تجربة</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={ch.enabled}
                      onClick={() => updateStudioChannel(meta.key, { enabled: !ch.enabled })}
                      className={`h-7 px-2.5 rounded-lg border text-[10px] font-extrabold ${
                        ch.enabled
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-white/5 border-white/12 text-slate-400'
                      }`}
                    >
                      {ch.enabled ? 'مفعّل' : 'صامت'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[10px]">
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>الشدة</span>
                      <span className="font-mono text-white">{toArabicDigits(ch.volume)}٪</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={ch.volume}
                      onChange={(e) =>
                        updateStudioChannel(meta.key, { volume: Number(e.target.value) })
                      }
                      className="w-full accent-[#F5C542]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>النغمة</span>
                      <span className="font-mono text-emerald-300">
                        {ch.pitchShift > 0 ? `+${toArabicDigits(ch.pitchShift)}` : toArabicDigits(ch.pitchShift)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={1}
                      value={ch.pitchShift}
                      onChange={(e) =>
                        updateStudioChannel(meta.key, { pitchShift: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-[#F5C542]/35 bg-[#D99B26]/12 px-3 py-1.5 text-[11px] font-bold text-[#FDE68A]">
          {notice}
        </div>
      )}
    </div>
  );
};

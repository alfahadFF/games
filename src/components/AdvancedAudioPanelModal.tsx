import React, { useEffect, useState } from 'react';
import {
  AudioWaveform,
  Award,
  CheckCircle2,
  Crown,
  Feather,
  Flame,
  Minus,
  Music,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Square,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  BADGE_SOUND_PRESETS,
  BadgeSoundPresetId,
  CARD_SOUND_PRESETS,
  CardSoundPresetId,
  POWER_EFFECT_PRESETS,
  PowerEffectId,
  PowerSituationKey,
  PowerTriggerChoice,
  sound,
  TABLE_AMBIENCE_PRESETS,
  TableAmbiencePresetId,
  VICTORY_SOUND_PRESETS,
  VictorySoundPresetId,
} from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { AudioCommentaryStudioCard } from './AudioCommentaryStudioCard';
import { ExclusiveSfxPackPanel } from './ExclusiveSfxPackPanel';
import { CustomAlertTonesPanel } from './CustomAlertTonesPanel';

interface AdvancedAudioControlsPanelProps {
  muted?: boolean;
  onToggleMute?: () => void;
  compact?: boolean;
}

type AudioStudioTab = 'all' | 'alert_tones' | 'exclusive_sfx' | 'power' | 'victory' | 'ambience' | 'cards_badges';

function formatToneLabel(semitones: number): string {
  if (Math.abs(semitones) < 0.05) return 'قياسية (٠)';
  const abs = Math.abs(semitones);
  const formatted = Number.isInteger(abs)
    ? toArabicDigits(abs)
    : `${toArabicDigits(Math.floor(abs))}.٥`;
  if (semitones > 0) return `حادة (+${formatted})`;
  return `رخيمة (-${formatted})`;
}

export function renderPowerIcon(id: PowerEffectId) {
  switch (id) {
    case 'sword_power':
      return <Swords className="w-4 h-4 text-sky-300 shrink-0" />;
    case 'ko_strike':
      return <Zap className="w-4 h-4 text-rose-400 shrink-0" />;
    case 'falcon':
      return <Feather className="w-4 h-4 text-cyan-300 shrink-0" />;
    case 'dragon':
      return <Flame className="w-4 h-4 text-orange-400 shrink-0" />;
    case 'lion':
      return <Crown className="w-4 h-4 text-[#F5C542] shrink-0" />;
  }
}

export const AdvancedAudioControlsPanel: React.FC<AdvancedAudioControlsPanelProps> = ({
  muted: mutedProp,
  onToggleMute,
  compact = false,
}) => {
  const [prefs, setPrefs] = useState(() => sound.getPrefs());
  const [engineMuted, setEngineMuted] = useState(() => sound.isMuted());
  const [ambienceActive, setAmbienceActive] = useState(() => sound.isAmbiencePlaying());
  const [activeTab, setActiveTab] = useState<AudioStudioTab>('all');
  const [focusedPowerId, setFocusedPowerId] = useState<PowerEffectId>(() => sound.getPrefs().activePowerEffect);
  const [lastPreviewMsg, setLastPreviewMsg] = useState<string | null>(null);

  useEffect(() => {
    return sound.subscribePrefs(() => {
      const next = sound.getPrefs();
      setPrefs(next);
      setEngineMuted(sound.isMuted());
      setAmbienceActive(sound.isAmbiencePlaying());
    });
  }, []);

  const isMuted = typeof mutedProp === 'boolean' ? mutedProp : engineMuted;
  const volumePct = Math.round(prefs.masterVolume * 100);
  const cardEchoPct = Math.round(prefs.cardEchoLevel * 100);
  const badgeEchoPct = Math.round(prefs.badgeEchoLevel * 100);
  const ambienceVolPct = Math.round(prefs.tableAmbienceVolume * 100);
  const ambienceWarmthPct = Math.round(prefs.tableAmbienceWarmth * 100);
  const victoryEchoPct = Math.round(prefs.victoryEchoLevel * 100);

  const focusedPowerPreset =
    POWER_EFFECT_PRESETS.find((p) => p.id === focusedPowerId) ?? POWER_EFFECT_PRESETS[0];
  const focusedTune = prefs.powerTuning[focusedPowerId];
  const focusedEchoPct = Math.round(focusedTune.echoLevel * 100);

  const showAlertTones = activeTab === 'all' || activeTab === 'alert_tones';
  const showExclusiveSfx = activeTab === 'all' || activeTab === 'exclusive_sfx';
  const showPower = activeTab === 'all' || activeTab === 'power';
  const showVictory = activeTab === 'all' || activeTab === 'victory';
  const showAmbience = activeTab === 'all' || activeTab === 'ambience';
  const showCardsBadges = activeTab === 'all' || activeTab === 'cards_badges';

  const handleToggleMute = () => {
    if (onToggleMute) {
      onToggleMute();
    } else {
      sound.setMuted(!isMuted);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    sound.setMasterVolume(nextVol);
    setPrefs(sound.getPrefs());
  };

  const handleSelectCardPreset = (id: CardSoundPresetId) => {
    sound.setCardSoundPreset(id);
    setPrefs(sound.getPrefs());
    sound.previewCardSound(id);
    const label = CARD_SOUND_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`تم تفعيل تأثير رمي الورق: ${label}`);
  };

  const handleSelectBadgePreset = (id: BadgeSoundPresetId) => {
    sound.setBadgeSoundPreset(id);
    setPrefs(sound.getPrefs());
    sound.previewBadgeSound(id);
    const label = BADGE_SOUND_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`تم تفعيل تأثير فتح الأوسمة: ${label}`);
  };

  const handleSelectAmbiencePreset = (id: TableAmbiencePresetId) => {
    sound.setTableAmbiencePreset(id);
    setPrefs(sound.getPrefs());
    const label = TABLE_AMBIENCE_PRESETS.find((p) => p.id === id)?.label ?? id;
    if (id === 'silent') {
      sound.stopTableAmbience();
      setLastPreviewMsg('تم إيقاف تأثيرات خلفية الطاولة (هدوء تام).');
    } else {
      sound.startTableAmbience(true, id);
      setLastPreviewMsg(`تم تفعيل خلفية الطاولة: ${label}`);
    }
  };

  const handleSelectVictoryPreset = (id: VictorySoundPresetId) => {
    sound.setVictorySoundPreset(id);
    setPrefs(sound.getPrefs());
    sound.previewVictorySound(id);
    const label = VICTORY_SOUND_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`تم تفعيل صوت النصر والاحتفال: ${label}`);
  };

  const handleEquipPowerEffect = (id: PowerEffectId) => {
    sound.setActivePowerEffect(id);
    setFocusedPowerId(id);
    setPrefs(sound.getPrefs());
    sound.previewPowerEffect(id);
    const label = POWER_EFFECT_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`تم تجهيز وتشغيل مؤثر القوة: ${label}`);
  };

  const stepPowerEcho = (id: PowerEffectId, deltaPct: number) => {
    const current = prefs.powerTuning[id].echoLevel;
    const next = Math.min(1, Math.max(0, Math.round((current + deltaPct / 100) * 100) / 100));
    sound.setPowerEffectEcho(id, next);
    setFocusedPowerId(id);
    sound.previewPowerEffect(id);
    const label = POWER_EFFECT_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`${label} · صدى ${toArabicDigits(Math.round(next * 100))}٪`);
  };

  const stepPowerTone = (id: PowerEffectId, deltaSemitones: number) => {
    const current = prefs.powerTuning[id].toneShift;
    const next = Math.min(6, Math.max(-6, Math.round((current + deltaSemitones) * 2) / 2));
    sound.setPowerEffectTone(id, next);
    setFocusedPowerId(id);
    sound.previewPowerEffect(id);
    const label = POWER_EFFECT_PRESETS.find((p) => p.id === id)?.label ?? id;
    setLastPreviewMsg(`${label} · نبرة ${formatToneLabel(next)}`);
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      {/* Precision Opt-In Card SFX Mixer & Arabic Voice Commentary */}
      <AudioCommentaryStudioCard compact={compact} />

      {/* Custom Alert Tones for Turn Timeout, Victory, Game Start & Other Rooms */}
      {showAlertTones && <CustomAlertTonesPanel compact={compact} />}

      {/* Exclusive Shuffle, Deal & Board Piece SFX Pack Selector */}
      {showExclusiveSfx && <ExclusiveSfxPackPanel compact={compact} />}

      {/* Master Sound Toggle & Volume Control */}
      <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <Volume2 className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-white">
                حالة الصوت العام ومستوى الشدة
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {isMuted
                  ? 'الصوت مكتوم حالياً في جميع الألعاب'
                  : `مستوى الصوت الحالي: ${toArabicDigits(volumePct)}٪`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
              isMuted
                ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/60 text-white'
                : 'bg-rose-950/50 hover:bg-rose-900/60 border-rose-500/45 text-rose-200'
            }`}
          >
            {isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{isMuted ? 'تفعيل الصوت الآن' : 'كتم جميع الأصوات'}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              aria-label="مستوى الصوت العام"
              value={volumePct}
              onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
              className="flex-1 accent-[#D99B26] cursor-pointer"
            />
            <span className="font-mono text-xs font-extrabold text-[#F5C542] w-12 text-left tabular-nums">
              {toArabicDigits(volumePct)}٪
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {[
              { label: 'هادئ ٣٥٪', value: 0.35 },
              { label: 'متوازن ٧٥٪', value: 0.75 },
              { label: 'مرتفع ١٠٠٪', value: 1 },
            ].map((opt) => {
              const active = Math.abs(prefs.masterVolume - opt.value) < 0.04;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    handleVolumeChange(opt.value);
                    sound.previewCardSound(prefs.cardPreset);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#D99B26] border-[#F5C542] text-[#0B1117]'
                      : 'bg-[#131B24] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Strict Opt-In Sound Controls */}
      <div className="bg-[#0B1117]/90 border border-white/10 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="space-y-0.5 min-w-0">
          <h4 className="font-display text-xs sm:text-sm font-extrabold text-white">
            تشغيل الأصوات حسب رغبتك فقط (صامت افتراضياً)
          </h4>
          <p className="text-[11px] text-slate-400">
            لا يعمل أي صوت تلقائياً داخل المنصة إلا عند تفعيل الفئة التي تختارها أدناه أو عند الضغط اليدوي على زر التجربة.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !prefs.uiSoundsEnabled;
              sound.setUiSoundsEnabled(next);
              if (next && !sound.isMuted()) sound.click();
              setLastPreviewMsg(
                next
                  ? 'تم تفعيل أصوات الواجهة والتنقل.'
                  : 'تم إيقاف أصوات الواجهة والتنقل.'
              );
            }}
            aria-pressed={prefs.uiSoundsEnabled}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              prefs.uiSoundsEnabled
                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 hover:bg-sky-500/30'
                : 'bg-[#131B24] border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {prefs.uiSoundsEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-sky-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>الأزرار والتنقل: {prefs.uiSoundsEnabled ? 'مفعّل' : 'صامت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !prefs.cardSoundsEnabled;
              sound.setCardSoundsEnabled(next);
              if (next) sound.previewCardSound(prefs.cardPreset);
              setLastPreviewMsg(
                next
                  ? 'تم تفعيل أصوات الورق (السحب والإنزال والترتيب والتوزيع).'
                  : 'تم إيقاف أصوات أوراق اللعب.'
              );
            }}
            aria-pressed={prefs.cardSoundsEnabled}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              prefs.cardSoundsEnabled
                ? 'bg-[#D9A441]/20 border-[#F3CB6E]/70 text-[#F3CB6E] hover:bg-[#D9A441]/30'
                : 'bg-[#131B24] border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {prefs.cardSoundsEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#F3CB6E]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>أصوات الورق: {prefs.cardSoundsEnabled ? 'مفعّل' : 'صامت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !prefs.autoPowerTriggersEnabled;
              sound.setAutoPowerTriggersEnabled(next);
              setLastPreviewMsg(
                next
                  ? 'تم تفعيل تشغيل مؤثرات القوة تلقائياً حسب المواقف المختارة.'
                  : 'تم إيقاف التشغيل التلقائي لمؤثرات القوة (تعمل يدوياً فقط).'
              );
            }}
            aria-pressed={prefs.autoPowerTriggersEnabled}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              prefs.autoPowerTriggersEnabled
                ? 'bg-indigo-500/20 border-indigo-400/70 text-indigo-200 hover:bg-indigo-500/30'
                : 'bg-[#131B24] border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {prefs.autoPowerTriggersEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-indigo-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>المؤثرات التلقائية: {prefs.autoPowerTriggersEnabled ? 'مفعّل' : 'صامت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !prefs.koSoundEnabled;
              sound.setKoSoundEnabled(next);
              if (next) sound.previewPowerEffect('ko_strike');
              setLastPreviewMsg(
                next
                  ? 'تم تفعيل مؤثرات الصوت عند الضربات القاضية.'
                  : 'تم كتم صوت الضربات القاضية.'
              );
            }}
            aria-pressed={prefs.koSoundEnabled}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              prefs.koSoundEnabled
                ? 'bg-rose-500/20 border-rose-400/70 text-rose-200 hover:bg-rose-500/30'
                : 'bg-[#131B24] border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {prefs.koSoundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-rose-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>الضربة القاضية: {prefs.koSoundEnabled ? 'مفعّل' : 'صامت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !prefs.majorEventsSoundEnabled;
              sound.setMajorEventsSoundEnabled(next);
              if (next) sound.previewVictorySound(prefs.victoryPreset);
              setLastPreviewMsg(
                next
                  ? 'تم تفعيل أصوات الأحداث الكبرى (الفوز، المليون، الخسارة، الترقية، الأوسمة).'
                  : 'تم كتم أصوات الأحداث الكبرى.'
              );
            }}
            aria-pressed={prefs.majorEventsSoundEnabled}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              prefs.majorEventsSoundEnabled
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-[#131B24] border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            {prefs.majorEventsSoundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>الأحداث الكبرى: {prefs.majorEventsSoundEnabled ? 'مفعّل' : 'صامت'}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: 'عرض الكل' },
            { id: 'alert_tones', label: 'نغمات التنبيه والإشعارات' },
            { id: 'exclusive_sfx', label: 'الخلط والتوزيع والقطع' },
            { id: 'power', label: 'مؤثرات القوة (٥)' },
            { id: 'victory', label: 'النصر والاحتفال' },
            { id: 'ambience', label: 'خلفية الطاولة' },
            { id: 'cards_badges', label: 'الورق والأوسمة' },
          ] as { id: AudioStudioTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab(tab.id);
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#D99B26] border-[#F5C542] text-[#0B1117]'
                  : 'bg-[#0B1117] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Section A: 5 Power Effects + Per-Sound Fine Echo & Pitch Tuning */}
      {showPower && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-white inline-flex items-center gap-2">
                <Zap className="w-4 h-4 text-rose-400" />
                <span>مؤثرات القوة والهيبة أثناء اللعب</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                قوة السيف · الضربة القاضية · صقر · تنين · أسد
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !prefs.koSoundEnabled;
                  sound.setKoSoundEnabled(next);
                  if (next) sound.previewPowerEffect('ko_strike');
                  setLastPreviewMsg(
                    next
                      ? 'تم تفعيل إصدار صوت الضربة القاضية.'
                      : 'تم كتم صوت الضربة القاضية (الضربة بدون صوت).'
                  );
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  prefs.koSoundEnabled
                    ? 'bg-rose-500/20 border-rose-400/70 text-rose-200 hover:bg-rose-500/30'
                    : 'bg-[#0B1117] border-white/15 text-slate-400 hover:text-white'
                }`}
              >
                {prefs.koSoundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  {prefs.koSoundEnabled
                    ? 'صوت الضربة القاضية: مفعّل'
                    : 'صوت الضربة القاضية: صامت'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !prefs.powerFxEnabledInGame;
                  sound.setPowerFxEnabledInGame(next);
                  if (next) sound.previewPowerEffect(prefs.activePowerEffect);
                  setLastPreviewMsg(
                    next
                      ? 'تم تفعيل شريط مؤثرات القوة على طاولة اللعب.'
                      : 'تم إخفاء أزرار مؤثرات القوة من طاولة اللعب.'
                  );
                }}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                  prefs.powerFxEnabledInGame
                    ? 'bg-emerald-600/90 border-emerald-400 text-white'
                    : 'bg-[#0B1117] border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                {prefs.powerFxEnabledInGame
                  ? 'مُفعّلة أثناء اللعب (إيقاف)'
                  : 'تفعيل المؤثرات أثناء اللعب'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {POWER_EFFECT_PRESETS.map((preset) => {
              const equipped = prefs.activePowerEffect === preset.id;
              const focused = focusedPowerId === preset.id;
              const tune = prefs.powerTuning[preset.id];
              const echoPct = Math.round(tune.echoLevel * 100);
              return (
                <div
                  key={preset.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                    equipped
                      ? 'bg-rose-500/12 border-rose-400/75'
                      : focused
                        ? 'bg-[#17212C] border-[#F5C542]/55'
                        : 'bg-[#0B1117] border-white/10 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleEquipPowerEffect(preset.id)}
                    className="text-right space-y-1.5 w-full"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-2">
                        {renderPowerIcon(preset.id)}
                        <span>{preset.label}</span>
                        {equipped && <CheckCircle2 className="w-4 h-4 text-rose-300 shrink-0" />}
                      </span>
                      <span className="text-[11px] text-rose-300 font-bold whitespace-nowrap shrink-0">
                        {preset.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>

                  {/* Inline Fine Stepper Bar for Each Power Sound (Dragon, Lion, Falcon, Sword, KO) */}
                  <div className="grid grid-cols-2 gap-2 bg-[#131B24]/90 border border-white/8 rounded-lg p-2 tabular-nums">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-slate-300">
                        صدى {toArabicDigits(echoPct)}٪
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => stepPowerEcho(preset.id, -5)}
                          aria-label={`تقليل صدى ${preset.label}`}
                          className="w-6 h-6 rounded bg-[#0B1117] hover:bg-white/10 border border-white/15 flex items-center justify-center text-slate-200"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepPowerEcho(preset.id, 5)}
                          aria-label={`زيادة صدى ${preset.label}`}
                          className="w-6 h-6 rounded bg-[#0B1117] hover:bg-white/10 border border-white/15 flex items-center justify-center text-slate-200"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-amber-300 truncate">
                        {formatToneLabel(tune.toneShift)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => stepPowerTone(preset.id, -0.5)}
                          aria-label={`خفض نبرة ${preset.label}`}
                          className="w-6 h-6 rounded bg-[#0B1117] hover:bg-white/10 border border-white/15 flex items-center justify-center text-slate-200"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepPowerTone(preset.id, 0.5)}
                          aria-label={`رفع نبرة ${preset.label}`}
                          className="w-6 h-6 rounded bg-[#0B1117] hover:bg-white/10 border border-white/15 flex items-center justify-center text-slate-200"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => setFocusedPowerId(preset.id)}
                      className="text-[11px] font-bold text-sky-300 hover:text-sky-200 underline-offset-2 hover:underline"
                    >
                      {focused ? 'تعديل دقيق مفتوح' : 'ضبط دقيق للمؤثر'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedPowerId(preset.id);
                        sound.previewPowerEffect(preset.id);
                        setLastPreviewMsg(`إطلاق مؤثر القوة: ${preset.label}`);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-[#131B24] hover:bg-rose-950/50 border border-rose-400/35 text-[11px] font-bold text-rose-200 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>إطلاق</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dedicated Per-Character / Weapon Precision Echo & Pitch Studio */}
          <div className="bg-[#0B1117] border border-rose-500/35 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
              <div className="flex items-center gap-2">
                {renderPowerIcon(focusedPowerId)}
                <span className="text-xs sm:text-sm font-extrabold text-white">
                  تحكم دقيق في نبرة وصدى: {focusedPowerPreset.label}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.resetPowerEffectTuning(focusedPowerId);
                    sound.previewPowerEffect(focusedPowerId);
                    setLastPreviewMsg(
                      `تمت إعادة ضبط ${focusedPowerPreset.label} إلى الإعداد القياسي.`
                    );
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131B24] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>افتراضي</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.previewPowerEffect(focusedPowerId);
                    setLastPreviewMsg(
                      `اختبار ${focusedPowerPreset.label} · صدى ${toArabicDigits(focusedEchoPct)}٪ · نبرة ${formatToneLabel(focusedTune.toneShift)}`
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>اختبار الآن</span>
                </button>
              </div>
            </div>

            {/* Quick switcher pills inside precision tuner (Dragon, Lion, Falcon, Sword Power, KO Strike) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {POWER_EFFECT_PRESETS.map((p) => {
                const isTarget = p.id === focusedPowerId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFocusedPowerId(p.id);
                      sound.previewPowerEffect(p.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                      isTarget
                        ? 'bg-rose-600/25 border-rose-400 text-white'
                        : 'bg-[#131B24] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {renderPowerIcon(p.id)}
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Precise Echo Control (1% resolution + -5%/-2%/+2%/+5% fine buttons) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                    <AudioWaveform className="w-3.5 h-3.5 text-rose-400" />
                    <span>صدى {focusedPowerPreset.label}</span>
                  </span>
                  <span className="font-mono font-extrabold text-rose-300">
                    {toArabicDigits(focusedEchoPct)}٪
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label={`مستوى صدى ${focusedPowerPreset.label}`}
                  value={focusedEchoPct}
                  onChange={(e) =>
                    sound.setPowerEffectEcho(focusedPowerId, Number(e.target.value) / 100)
                  }
                  onMouseUp={() => sound.previewPowerEffect(focusedPowerId)}
                  onTouchEnd={() => sound.previewPowerEffect(focusedPowerId)}
                  className="w-full accent-rose-400 cursor-pointer"
                />
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
                  {[
                    { label: '-٥٪', delta: -5 },
                    { label: '-٢٪', delta: -2 },
                    { label: '+٢٪', delta: 2 },
                    { label: '+٥٪', delta: 5 },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => stepPowerEcho(focusedPowerId, btn.delta)}
                      className="px-2.5 py-1 rounded-md bg-[#131B24] hover:bg-rose-500/20 border border-white/12 text-slate-200 font-bold"
                    >
                      {btn.label}
                    </button>
                  ))}
                  {[
                    { label: 'جاف ٠٪', val: 0 },
                    { label: 'ملحمي ٨٥٪', val: 0.85 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        sound.setPowerEffectEcho(focusedPowerId, opt.val);
                        sound.previewPowerEffect(focusedPowerId);
                        setLastPreviewMsg(`${focusedPowerPreset.label} · ${opt.label}`);
                      }}
                      className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                        Math.abs(focusedTune.echoLevel - opt.val) < 0.03
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Precise Pitch / Tone Control (0.5 semitone resolution + fine stepper buttons) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-amber-400" />
                    <span>نبرة {focusedPowerPreset.label}</span>
                  </span>
                  <span className="font-mono font-extrabold text-amber-300">
                    {formatToneLabel(focusedTune.toneShift)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-6}
                  max={6}
                  step={0.5}
                  aria-label={`نبرة صوت ${focusedPowerPreset.label}`}
                  value={focusedTune.toneShift}
                  onChange={(e) => sound.setPowerEffectTone(focusedPowerId, Number(e.target.value))}
                  onMouseUp={() => sound.previewPowerEffect(focusedPowerId)}
                  onTouchEnd={() => sound.previewPowerEffect(focusedPowerId)}
                  className="w-full accent-[#D99B26] cursor-pointer"
                />
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
                  {[
                    { label: '-١ نغمة', delta: -1 },
                    { label: '-٠.٥', delta: -0.5 },
                    { label: '+٠.٥', delta: 0.5 },
                    { label: '+١ نغمة', delta: 1 },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => stepPowerTone(focusedPowerId, btn.delta)}
                      className="px-2.5 py-1 rounded-md bg-[#131B24] hover:bg-[#D99B26]/25 border border-white/12 text-amber-200 font-bold"
                    >
                      {btn.label}
                    </button>
                  ))}
                  {[
                    { label: 'عميقة (-٣)', val: -3 },
                    { label: 'قياسية (٠)', val: 0 },
                    { label: 'حادة (+٣)', val: 3 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        sound.setPowerEffectTone(focusedPowerId, opt.val);
                        sound.previewPowerEffect(focusedPowerId);
                        setLastPreviewMsg(`${focusedPowerPreset.label} · ${opt.label}`);
                      }}
                      className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                        Math.abs(focusedTune.toneShift - opt.val) < 0.05
                          ? 'bg-[#D99B26]/25 border-[#F5C542] text-[#FDE68A]'
                          : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Optional Situational Auto-Triggers (Not Victory Only: Clutch Steal, Opponent Foiled Attempt, Victory) */}
          <div className="bg-[#0B1117] border border-[#D99B26]/35 rounded-2xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
              <div>
                <span className="text-xs sm:text-sm font-extrabold text-[#FDE68A] inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#E9AE3B]" />
                  <span>تخصيص مواقف التفعيل التلقائي أثناء اللعب (اختياري)</span>
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  تعمل في أي وقت بضغطة زر على الطاولة، أو تلقائياً حسب المواقف التي تختارها أدناه:
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {(
                [
                  {
                    key: 'clutch_steal' as PowerSituationKey,
                    title: 'عند لطش فوز أو خطف ضربة حاسمة',
                    subtitle: 'يعمل عند أكل ورقة حاسمة أو خطف نقطة مفصلية باللعب',
                    testLabel: 'تجربة لطش الفوز',
                  },
                  {
                    key: 'attempt_foiled' as PowerSituationKey,
                    title: 'عند قيام الخصم بإفشال المحاولة أو الصد العكسي',
                    subtitle: 'مؤثر درامي يظهر عند خسارة محاولة أو صدة حاسمة من الخصم',
                    testLabel: 'تجربة إفشال المحاولة',
                  },
                  {
                    key: 'victory' as PowerSituationKey,
                    title: 'عند الفوز والتتويج بنهاية الجولة',
                    subtitle: 'اختياري: دمج مؤثر القوة تلقائياً مع صوت النصر النهائي',
                    testLabel: 'تجربة التتويج',
                  },
                ] as const
              ).map((row) => {
                const currentChoice = prefs.powerTriggers[row.key];
                return (
                  <div
                    key={row.key}
                    className="rounded-xl bg-[#131B24] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 text-right">
                      <p className="text-xs font-extrabold text-white">{row.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{row.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={row.title}
                        value={currentChoice}
                        onChange={(e) => {
                          const choice = e.target.value as PowerTriggerChoice;
                          sound.setPowerSituationTrigger(row.key, choice);
                          if (choice !== 'off') {
                            sound.previewPowerEffect(choice, row.key);
                            const label =
                              POWER_EFFECT_PRESETS.find((p) => p.id === choice)?.label ?? '';
                            setLastPreviewMsg(`${row.title}: ${label}`);
                          } else {
                            setLastPreviewMsg(`تم تعطيل التفعيل التلقائي لـ: ${row.title}`);
                          }
                        }}
                        className="h-9 px-2.5 rounded-lg bg-[#0B1117] border border-white/15 text-xs font-bold text-white"
                      >
                        <option value="off">معطّل (يدوي فقط)</option>
                        {POWER_EFFECT_PRESETS.map((fx) => (
                          <option key={fx.id} value={fx.id}>
                            {fx.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          sound.triggerSituation(row.key, true);
                          setLastPreviewMsg(`معاينة الموقف: ${row.title}`);
                        }}
                        className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#0B1117] hover:bg-rose-500/20 border border-rose-400/35 text-[11px] font-bold text-rose-200 whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{row.testLabel}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Section B: Victory & Celebration Sounds */}
      {showVictory && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white inline-flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#F5C542]" />
              <span>أصوات النصر والاحتفال</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              تعمل عند الفوز في أي من الألعاب الـ ٨٨
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {VICTORY_SOUND_PRESETS.map((preset) => {
              const active = prefs.victoryPreset === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-[#D99B26]/12 border-[#F5C542]/70'
                      : 'bg-[#0B1117] border-white/10 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVictoryPreset(preset.id)}
                    className="text-right space-y-1 w-full"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                        {active && <CheckCircle2 className="w-4 h-4 text-[#F5C542] shrink-0" />}
                        <span>{preset.label}</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#E9AE3B] whitespace-nowrap shrink-0">
                        {preset.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                    <span className="text-[11px] font-bold text-slate-400">
                      {active ? 'مُفعّل للنصر' : 'غير مُختار'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        sound.previewVictorySound(preset.id);
                        setLastPreviewMsg(`معاينة صوت النصر: ${preset.label}`);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/15 text-[11px] font-bold text-[#FDE68A] whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>تجربة النصر</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-[#0B1117] border border-[#D99B26]/30 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
              <span className="text-xs font-extrabold text-[#FDE68A] inline-flex items-center gap-1.5">
                <AudioWaveform className="w-4 h-4 text-[#E9AE3B]" />
                <span>ضبط صدى ونبرة الاحتفال والنصر</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.resetCategoryAudio('victory');
                    sound.previewVictorySound();
                    setLastPreviewMsg('تمت إعادة صدى ونبرة النصر إلى الوضع القياسي.');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131B24] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>افتراضي</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.previewVictorySound();
                    setLastPreviewMsg(
                      `معاينة النصر · صدى ${toArabicDigits(victoryEchoPct)}٪ · نبرة ${formatToneLabel(prefs.victoryToneShift)}`
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>اختبار النصر</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                    <AudioWaveform className="w-3.5 h-3.5 text-[#E9AE3B]" />
                    <span>صدى قاعة الاحتفال</span>
                  </span>
                  <span className="font-mono font-extrabold text-[#F5C542]">
                    {toArabicDigits(victoryEchoPct)}٪
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  aria-label="مستوى صدى أصوات النصر"
                  value={victoryEchoPct}
                  onChange={(e) => sound.setVictoryEchoLevel(Number(e.target.value) / 100)}
                  onMouseUp={() => sound.previewVictorySound()}
                  onTouchEnd={() => sound.previewVictorySound()}
                  className="w-full accent-[#D99B26] cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-sky-300" />
                    <span>نبرة صوت النصر</span>
                  </span>
                  <span className="font-mono font-extrabold text-sky-300">
                    {formatToneLabel(prefs.victoryToneShift)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-5}
                  max={5}
                  step={1}
                  aria-label="نبرة صوت النصر"
                  value={prefs.victoryToneShift}
                  onChange={(e) => sound.setVictoryToneShift(Number(e.target.value))}
                  onMouseUp={() => sound.previewVictorySound()}
                  onTouchEnd={() => sound.previewVictorySound()}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
              <div className="text-right">
                <p className="text-xs font-bold text-white">
                  دمج مؤثر القوة المجهّز تلقائياً مع احتفال النصر
                </p>
                <p className="text-[11px] text-slate-400">
                  يُطلق صوت القوة المختار (سيف، ضربة قاضية، صقر، تنين، أو أسد) مباشرة بعد إعلان الفوز.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !prefs.playPowerOnVictory;
                  sound.setPlayPowerOnVictory(next);
                  if (next) {
                    sound.previewVictorySound();
                    window.setTimeout(() => sound.previewPowerEffect(), 240);
                  }
                  setLastPreviewMsg(
                    next
                      ? 'تم تفعيل دمج مؤثر القوة تلقائياً عند الفوز.'
                      : 'تم فصل مؤثر القوة عن صوت الفوز التلقائي.'
                  );
                }}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                  prefs.playPowerOnVictory
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#131B24] border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                {prefs.playPowerOnVictory ? 'مُفعّل مع النصر' : 'تفعيل الدمج التلقائي'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section C: Table Background Ambience */}
      {showAmbience && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white inline-flex items-center gap-2">
              <Waves className="w-4 h-4 text-sky-400" />
              <span>تأثيرات خلفية الطاولة</span>
            </h3>
            <div className="flex items-center gap-2">
              {prefs.tableAmbiencePreset !== 'silent' && (
                <button
                  type="button"
                  onClick={() => sound.togglePreviewAmbience()}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                    ambienceActive
                      ? 'bg-rose-600/25 border-rose-400/60 text-rose-200'
                      : 'bg-sky-600/25 border-sky-400/60 text-sky-200'
                  }`}
                >
                  {ambienceActive ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>إيقاف المعاينة</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>تشغيل المعاينة</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {TABLE_AMBIENCE_PRESETS.map((preset) => {
              const active = prefs.tableAmbiencePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectAmbiencePreset(preset.id)}
                  className={`rounded-xl border p-3.5 text-right space-y-1.5 transition-colors ${
                    active
                      ? 'bg-sky-500/12 border-sky-400/70'
                      : 'bg-[#0B1117] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      {active && <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />}
                      <span>{preset.label}</span>
                    </span>
                    <span className="text-[11px] font-bold text-sky-300 whitespace-nowrap shrink-0">
                      {preset.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{preset.description}</p>
                </button>
              );
            })}
          </div>

          {prefs.tableAmbiencePreset !== 'silent' && (
            <div className="bg-[#0B1117] border border-sky-500/30 rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <span className="text-xs font-extrabold text-sky-300 inline-flex items-center gap-1.5">
                  <Waves className="w-4 h-4 text-sky-400" />
                  <span>موازنة صوت ودفء خلفية الطاولة</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.resetCategoryAudio('ambience');
                    setLastPreviewMsg('تمت إعادة إعدادات خلفية الطاولة إلى التوازن القياسي.');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131B24] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>افتراضي</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200">ارتفاع صوت الخلفية</span>
                    <span className="font-mono font-extrabold text-sky-300">
                      {toArabicDigits(ambienceVolPct)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    aria-label="ارتفاع صوت خلفية الطاولة"
                    value={ambienceVolPct}
                    onChange={(e) => sound.setTableAmbienceVolume(Number(e.target.value) / 100)}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200">صفاء ودفء الخلفية</span>
                    <span className="font-mono font-extrabold text-[#F5C542]">
                      {toArabicDigits(ambienceWarmthPct)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="دفء وصفاء خلفية الطاولة"
                    value={ambienceWarmthPct}
                    onChange={(e) => sound.setTableAmbienceWarmth(Number(e.target.value) / 100)}
                    className="w-full accent-[#D99B26] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section D: Card Throw + Badge Unlock Presets + Custom Echo & Tone */}
      {showCardsBadges && (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-white inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#E9AE3B]" />
                <span>تأثيرات رمي ولعب الورق</span>
              </h3>
              <span className="text-[11px] text-slate-400">اختر النمط واضبط الصدى والنبرة</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CARD_SOUND_PRESETS.map((preset) => {
                const active = prefs.cardPreset === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                      active
                        ? 'bg-[#D99B26]/12 border-[#F5C542]/70'
                        : 'bg-[#0B1117] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCardPreset(preset.id)}
                      className="text-right space-y-1 w-full"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                          {active && <CheckCircle2 className="w-4 h-4 text-[#F5C542] shrink-0" />}
                          <span>{preset.label}</span>
                        </span>
                        <span className="text-[11px] font-bold text-[#E9AE3B] whitespace-nowrap shrink-0">
                          {preset.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {preset.description}
                      </p>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                      <span className="text-[11px] font-bold text-slate-400">
                        {active ? 'مُفعّل حالياً' : 'غير مُختار'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          sound.previewCardSound(preset.id);
                          setLastPreviewMsg(`معاينة تأثير رمي الورق: ${preset.label}`);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/15 text-[11px] font-bold text-[#FDE68A] whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>تجربة الصوت</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#0B1117] border border-[#D99B26]/30 rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <span className="text-xs font-extrabold text-[#FDE68A] inline-flex items-center gap-1.5">
                  <AudioWaveform className="w-4 h-4 text-[#E9AE3B]" />
                  <span>ضبط الصدى ونبرة أصوات رمي الورق</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.resetCategoryAudio('card');
                      sound.previewCardSound();
                      setLastPreviewMsg('تمت إعادة صدى ونبرة رمي الورق إلى الوضع القياسي.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131B24] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>افتراضي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.previewCardSound();
                      setLastPreviewMsg(
                        `معاينة رمي الورق · صدى ${toArabicDigits(cardEchoPct)}٪ · نبرة ${formatToneLabel(prefs.cardToneShift)}`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>اختبار الصدى والنبرة</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <AudioWaveform className="w-3.5 h-3.5 text-[#E9AE3B]" />
                      <span>صدى الطاولة (Echo)</span>
                    </span>
                    <span className="font-mono font-extrabold text-[#F5C542]">
                      {toArabicDigits(cardEchoPct)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="مستوى صدى رمي الورق"
                    value={cardEchoPct}
                    onChange={(e) => sound.setCardEchoLevel(Number(e.target.value) / 100)}
                    onMouseUp={() => sound.previewCardSound()}
                    onTouchEnd={() => sound.previewCardSound()}
                    className="w-full accent-[#D99B26] cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {[
                      { label: 'جاف (٠٪)', val: 0 },
                      { label: 'غرفة (٣٥٪)', val: 0.35 },
                      { label: 'قاعة فخمة (٨٠٪)', val: 0.8 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          sound.setCardEchoLevel(opt.val);
                          sound.previewCardSound();
                          setLastPreviewMsg(`صدى رمي الورق: ${opt.label}`);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                          Math.abs(prefs.cardEchoLevel - opt.val) < 0.06
                            ? 'bg-[#D99B26]/25 border-[#F5C542] text-[#FDE68A]'
                            : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-sky-300" />
                      <span>نبرة رمي الورق</span>
                    </span>
                    <span className="font-mono font-extrabold text-sky-300">
                      {formatToneLabel(prefs.cardToneShift)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={1}
                    aria-label="نبرة صوت رمي الورق"
                    value={prefs.cardToneShift}
                    onChange={(e) => sound.setCardToneShift(Number(e.target.value))}
                    onMouseUp={() => sound.previewCardSound()}
                    onTouchEnd={() => sound.previewCardSound()}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {[
                      { label: 'رخيمة عميقة (-٣)', val: -3 },
                      { label: 'متوازنة (٠)', val: 0 },
                      { label: 'حادة صافية (+٣)', val: 3 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          sound.setCardToneShift(opt.val);
                          sound.previewCardSound();
                          setLastPreviewMsg(`نبرة رمي الورق: ${opt.label}`);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                          prefs.cardToneShift === opt.val
                            ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                            : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-white inline-flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                <span>تأثيرات فتح الأوسمة والإنجازات</span>
              </h3>
              <span className="text-[11px] text-slate-400">تعمل عند نيل الأوسمة وشارات الأندية</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BADGE_SOUND_PRESETS.map((preset) => {
                const active = prefs.badgePreset === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-400/65'
                        : 'bg-[#0B1117] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectBadgePreset(preset.id)}
                      className="text-right space-y-1 w-full"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                          {active && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                          <span>{preset.label}</span>
                        </span>
                        <span className="text-[11px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                          {preset.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {preset.description}
                      </p>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                      <span className="text-[11px] font-bold text-slate-400">
                        {active ? 'مُفعّل حالياً' : 'غير مُختار'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          sound.previewBadgeSound(preset.id);
                          setLastPreviewMsg(`معاينة نغمة الوسام: ${preset.label}`);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/15 text-[11px] font-bold text-emerald-300 whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>تجربة الوسام</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#0B1117] border border-emerald-500/30 rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <span className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                  <AudioWaveform className="w-4 h-4 text-emerald-400" />
                  <span>ضبط الصدى ونبرة أصوات فتح الأوسمة</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.resetCategoryAudio('badge');
                      sound.previewBadgeSound();
                      setLastPreviewMsg('تمت إعادة صدى ونبرة فتح الأوسمة إلى الوضع القياسي.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#131B24] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-300"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>افتراضي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.previewBadgeSound();
                      setLastPreviewMsg(
                        `معاينة الوسام · صدى ${toArabicDigits(badgeEchoPct)}٪ · نبرة ${formatToneLabel(prefs.badgeToneShift)}`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>اختبار الصدى والنبرة</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <AudioWaveform className="w-3.5 h-3.5 text-emerald-400" />
                      <span>صدى التتويج (Reverb)</span>
                    </span>
                    <span className="font-mono font-extrabold text-emerald-300">
                      {toArabicDigits(badgeEchoPct)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="مستوى صدى فتح الأوسمة"
                    value={badgeEchoPct}
                    onChange={(e) => sound.setBadgeEchoLevel(Number(e.target.value) / 100)}
                    onMouseUp={() => sound.previewBadgeSound()}
                    onTouchEnd={() => sound.previewBadgeSound()}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {[
                      { label: 'مباشر (٠٪)', val: 0 },
                      { label: 'صدى دافئ (٤٥٪)', val: 0.45 },
                      { label: 'صدى ملكي (٩٠٪)', val: 0.9 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          sound.setBadgeEchoLevel(opt.val);
                          sound.previewBadgeSound();
                          setLastPreviewMsg(`صدى فتح الأوسمة: ${opt.label}`);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                          Math.abs(prefs.badgeEchoLevel - opt.val) < 0.06
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-[#F5C542]" />
                      <span>نبرة فتح الأوسمة</span>
                    </span>
                    <span className="font-mono font-extrabold text-[#F5C542]">
                      {formatToneLabel(prefs.badgeToneShift)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={1}
                    aria-label="نبرة صوت فتح الأوسمة"
                    value={prefs.badgeToneShift}
                    onChange={(e) => sound.setBadgeToneShift(Number(e.target.value))}
                    onMouseUp={() => sound.previewBadgeSound()}
                    onTouchEnd={() => sound.previewBadgeSound()}
                    className="w-full accent-[#D99B26] cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {[
                      { label: 'وقورة (-٣)', val: -3 },
                      { label: 'قياسية (٠)', val: 0 },
                      { label: 'متألقة (+٣)', val: 3 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          sound.setBadgeToneShift(opt.val);
                          sound.previewBadgeSound();
                          setLastPreviewMsg(`نبرة فتح الأوسمة: ${opt.label}`);
                        }}
                        className={`px-2.5 py-1 rounded-md border font-bold transition-colors ${
                          prefs.badgeToneShift === opt.val
                            ? 'bg-[#D99B26]/25 border-[#F5C542] text-[#FDE68A]'
                            : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {lastPreviewMsg && (
        <div className="bg-[#0B1117] border border-[#D99B26]/35 rounded-xl px-4 py-2.5 text-xs font-bold text-[#FDE68A]">
          {lastPreviewMsg}
        </div>
      )}
    </div>
  );
};

interface AdvancedAudioPanelModalProps {
  open: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
}

export const AdvancedAudioPanelModal: React.FC<AdvancedAudioPanelModalProps> = ({
  open,
  muted,
  onToggleMute,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-[#131B24] border border-[#D99B26]/45 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#0B1117]/95 backdrop-blur-md border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#D99B26]/18 border border-[#F5C542]/45 flex items-center justify-center text-[#F5C542] shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                لوحة التحكم الصوتية المتقدمة
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                تحكم دقيق في نبرة وصدى التنين والأسد والصقر والسيف والضربة القاضية مع تفعيلها أثناء اللعب.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التحكم الصوتية"
            className="w-10 h-10 rounded-xl bg-[#131B24] hover:bg-white/10 border border-white/12 flex items-center justify-center text-slate-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <AdvancedAudioControlsPanel muted={muted} onToggleMute={onToggleMute} />
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#0B1117] border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            تُحفظ الإعدادات الدقيقة لكل مؤثر قوة تلقائياً وتُفعّل أثناء اللعب.
          </span>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            اعتماد وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

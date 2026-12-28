import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Layers,
  Play,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEAL_SFX_PACKS,
  DealSfxPackId,
  ExclusiveSfxPackMeta,
  getAudioStudioProSettings,
  PIECE_SFX_PACKS,
  PieceSfxPackId,
  playDealSfx,
  playPieceSfx,
  playShuffleSfx,
  SHUFFLE_SFX_PACKS,
  ShuffleSfxPackId,
  subscribeAudioStudioPro,
  updateExclusiveSfxSettings,
} from '../utils/audioStudioPro';
import { toArabicDigits } from '../utils/storage';

interface ExclusiveSfxPackPanelProps {
  compact?: boolean;
}

export const ExclusiveSfxPackPanel: React.FC<ExclusiveSfxPackPanelProps> = ({
  compact = false,
}) => {
  const [ex, setEx] = useState(() => getAudioStudioProSettings().exclusiveSfx);
  const [lastMsg, setLastMsg] = useState<string | null>(null);

  useEffect(() => {
    return subscribeAudioStudioPro(() => {
      setEx(getAudioStudioProSettings().exclusiveSfx);
    });
  }, []);

  const flash = (msg: string) => {
    setLastMsg(msg);
    window.setTimeout(() => {
      setLastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleToggleEnabled = () => {
    const nextEnabled = !ex.enabled;
    updateExclusiveSfxSettings({ enabled: nextEnabled });
    if (nextEnabled) {
      playShuffleSfx(ex.shufflePack, true);
      flash('تم تفعيل حزمة مؤثرات الخلط والتوزيع والقطع الحصرية.');
    } else {
      flash('تم إيقاف مؤثرات الخلط والتوزيع والقطع (وضع صامت).');
    }
  };

  const renderPackGrid = <T extends string>(
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    packs: ExclusiveSfxPackMeta<T>[],
    selectedId: T,
    onSelect: (id: T) => void,
    onPreview: (id: T) => void
  ) => (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <h4 className="font-display text-xs sm:text-sm font-extrabold text-white">
              {title}
            </h4>
            <p className="text-[11px] text-zinc-400">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onPreview(selectedId)}
          className="ui-3d-btn h-8 px-3 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-[#D99B26]/40 text-[#FDE68A] text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Play className="w-3 h-3" />
          <span>معاينة المختار</span>
        </button>
      </div>

      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
        {packs.map((pack) => {
          const isSelected = selectedId === pack.id;
          return (
            <div
              key={pack.id}
              onClick={() => onSelect(pack.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(pack.id);
                }
              }}
              className={`ui-3d-card cursor-pointer rounded-xl border p-3 bg-gradient-to-br ${pack.accent} transition-all flex flex-col justify-between gap-2.5 ${
                isSelected
                  ? 'ring-2 ring-[#F3CB6E] border-[#F3CB6E] shadow-[0_8px_24px_rgba(217,164,65,0.2)]'
                  : 'opacity-90 hover:opacity-100'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-extrabold text-white leading-snug">
                    {pack.label}
                  </span>
                  {isSelected && (
                    <CheckCircle2 className="w-4 h-4 text-[#F3CB6E] shrink-0" />
                  )}
                </div>
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/35 text-amber-100/90 border border-white/10">
                  {pack.tag}
                </span>
                <p className="text-[11px] text-zinc-300/95 leading-relaxed">
                  {pack.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                <span className="text-[10px] font-bold text-zinc-300">
                  {isSelected ? 'مُجهّز حالياً' : 'انقر للاختيار'}
                </span>
                {pack.id !== 'silent' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPreview(pack.id);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-black/40 hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/15 text-[10px] font-extrabold text-[#F3CB6E] inline-flex items-center gap-1 transition-colors"
                  >
                    <Play className="w-2.5 h-2.5" />
                    <span>سماع</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="rounded-2xl bg-[#0D131B] border border-[#D99B26]/35 p-4 sm:p-5 space-y-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
      {/* Header & Opt-In Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-white/10">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F3CB6E] to-[#9A6E1B] text-[#15120A] flex items-center justify-center shrink-0 shadow-md">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-white">
              لوحة التأثيرات الصوتية الحصرية للخلط والتوزيع والقطع
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
              تكون هذه التأثيرات متوقفة افتراضياً لراحتك؛ يمكنك معاينة أي حزمة بالضغط على «سماع» أو تفعيلها متى شئت.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleEnabled}
          aria-pressed={ex.enabled}
          className={`ui-3d-btn min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            ex.enabled
              ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200 hover:bg-emerald-600/35'
              : 'bg-[#171E28] border-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          {ex.enabled ? (
            <Volume2 className="w-4 h-4 text-emerald-300" />
          ) : (
            <VolumeX className="w-4 h-4 text-zinc-400" />
          )}
          <span>{ex.enabled ? 'الحزمة الحصرية: مفعّلة' : 'الحزمة الحصرية: صامتة'}</span>
        </button>
      </div>

      {/* Volume & Speed Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#090D12] border border-white/10 rounded-xl p-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-zinc-300">مستوى صوت التأثيرات الحصرية</span>
            <span className="font-mono text-[#F3CB6E] tabular-nums">
              {toArabicDigits(ex.volume)}٪
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={ex.volume}
            aria-label="مستوى صوت التأثيرات الحصرية"
            onChange={(e) => updateExclusiveSfxSettings({ volume: Number(e.target.value) })}
            className="w-full accent-[#D99B26] cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-zinc-300">سرعة الخلط والتوزيع</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 0.85, label: 'هادئ ٠.٨٥x' },
                { value: 1.0, label: 'متوازن ١x' },
                { value: 1.25, label: 'خاطف ١.٢٥x' },
              ] as { value: 0.85 | 1.0 | 1.25; label: string }[]
            ).map((opt) => {
              const active = ex.speed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updateExclusiveSfxSettings({ speed: opt.value });
                    flash(`تم ضبط سرعة المؤثرات: ${opt.label}`);
                  }}
                  className={`h-8 rounded-lg border text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#D99B26] border-[#F3CB6E] text-[#0B1117]'
                      : 'bg-[#131B24] border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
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

      {/* 1. Shuffle Packs */}
      {renderPackGrid<ShuffleSfxPackId>(
        'مؤثرات خلط أوراق اللعب',
        'اختر إيقاع الخلط الذي يظهر عند تجهيز الرزمة لبداية كل جولة.',
        <Shuffle className="w-4 h-4 text-[#F3CB6E] shrink-0" />,
        SHUFFLE_SFX_PACKS,
        ex.shufflePack,
        (id) => {
          updateExclusiveSfxSettings({ shufflePack: id });
          const meta = SHUFFLE_SFX_PACKS.find((p) => p.id === id);
          if (meta && id !== 'silent') playShuffleSfx(id, true);
          flash(`تم اختيار صوت الخلط: ${meta?.label ?? id}`);
        },
        (id) => playShuffleSfx(id, true)
      )}

      <div className="border-t border-white/8" />

      {/* 2. Deal Packs */}
      {renderPackGrid<DealSfxPackId>(
        'مؤثرات توزيع الأوراق على الطاولة',
        'تتزامن النبضات الصوتية مع نزول الأوراق على المقاعد.',
        <Layers className="w-4 h-4 text-emerald-300 shrink-0" />,
        DEAL_SFX_PACKS,
        ex.dealPack,
        (id) => {
          updateExclusiveSfxSettings({ dealPack: id });
          const meta = DEAL_SFX_PACKS.find((p) => p.id === id);
          if (meta && id !== 'silent') playDealSfx(id, true, 4);
          flash(`تم اختيار صوت التوزيع: ${meta?.label ?? id}`);
        },
        (id) => playDealSfx(id, true, 4)
      )}

      <div className="border-t border-white/8" />

      {/* 3. Piece / Dice Packs */}
      {renderPackGrid<PieceSfxPackId>(
        'مؤثرات حركة القطع والنرد',
        'مثالية لألعاب الشطرنج، الطاولة، الداما، الدومينو والقطع الاستراتيجية.',
        <Dices className="w-4 h-4 text-sky-300 shrink-0" />,
        PIECE_SFX_PACKS,
        ex.piecePack,
        (id) => {
          updateExclusiveSfxSettings({ piecePack: id });
          const meta = PIECE_SFX_PACKS.find((p) => p.id === id);
          if (meta && id !== 'silent') playPieceSfx(id, true);
          flash(`تم اختيار صوت القطع: ${meta?.label ?? id}`);
        },
        (id) => playPieceSfx(id, true)
      )}
    </div>
  );
};

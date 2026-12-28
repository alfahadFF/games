import React, { useEffect, useRef } from 'react';
import { Camera, Check, Lamp, Moon, Palette, RotateCcw, Sparkles, Sun, Video, X } from 'lucide-react';
import {
  CAMERA_3D_MODES,
  TABLE_LIGHTING_PRESETS,
  TableLightingPresetId,
  useTablePrefs,
} from '../contexts/TablePrefsContext';
import { toArabicDigits } from '../utils/storage';

interface LiveCameraLightingBarProps {
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  onOpenFullStudio?: () => void;
}

function renderLightingIcon(id: TableLightingPresetId) {
  if (id === 'midnight_noir') return <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
  if (id === 'warm_majlis' || id === 'golden_hour') {
    return <Lamp className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
  }
  if (id === 'royal_spotlight') return <Sparkles className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />;
  return <Sun className="w-3.5 h-3.5 text-sky-200 shrink-0" />;
}

export const LiveCameraLightingBar: React.FC<LiveCameraLightingBarProps> = ({
  open,
  onOpenChange,
  onOpenFullStudio,
}) => {
  const { prefs, updateCustomStudio } = useTablePrefs();
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(ev.target as Node)) {
        onOpenChange(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  const isCustomized =
    prefs.tableLighting !== 'balanced' ||
    prefs.lightingIntensity !== 100 ||
    !prefs.spotlightFocus ||
    prefs.cameraMode !== 'top_flat';

  return (
    <div
      ref={wrapperRef}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative flex flex-col items-start gap-2"
    >
      {open && (
        <div
          role="dialog"
          aria-label="تخصيص إضاءة الطاولة والكاميرا ثلاثية الأبعاد"
          className="bg-[#0B1117]/96 backdrop-blur-md border border-white/15 rounded-2xl p-3 shadow-2xl space-y-3 w-[300px] sm:w-[330px] max-w-[calc(100vw-1.5rem)] animate-[card-pop_0.18s_cubic-bezier(0.16,1,0.3,1)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Camera className="w-3.5 h-3.5 text-sky-300" />
              <span>الإضاءة والكاميرا ٣D</span>
            </span>
            <div className="flex items-center gap-1">
              {isCustomized && (
                <button
                  type="button"
                  onClick={() =>
                    updateCustomStudio({
                      tableLighting: 'balanced',
                      lightingIntensity: 100,
                      spotlightFocus: true,
                      cameraMode: 'top_flat',
                      cameraTiltStrength: 65,
                    })
                  }
                  title="إعادة الوضع الافتراضي"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              {onOpenFullStudio && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenFullStudio();
                  }}
                  title="فتح استوديو التخصيص الكامل"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F3CB6E] transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Lighting Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-300">
              <span>إضاءة الطاولة</span>
              <span className="font-mono text-[#F3CB6E] tabular-nums">
                {toArabicDigits(prefs.lightingIntensity)}٪
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TABLE_LIGHTING_PRESETS.map((opt) => {
                const active = prefs.tableLighting === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCustomStudio({ tableLighting: opt.id })}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-[#D9A441]/20 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                    }`}
                  >
                    {renderLightingIcon(opt.id)}
                    <span className="truncate flex-1 text-right">{opt.label}</span>
                    {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="range"
                min={65}
                max={135}
                step={5}
                aria-label="شدة سطوع إضاءة الطاولة"
                value={prefs.lightingIntensity}
                onChange={(e) =>
                  updateCustomStudio({ lightingIntensity: Number(e.target.value) })
                }
                className="flex-1 accent-[#E5B44D] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => updateCustomStudio({ spotlightFocus: !prefs.spotlightFocus })}
                aria-pressed={prefs.spotlightFocus}
                className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                  prefs.spotlightFocus
                    ? 'bg-amber-500/18 border-[#E5B44D]/60 text-[#FDE68A]'
                    : 'bg-[#131B24] border-white/10 text-zinc-400'
                }`}
              >
                {prefs.spotlightFocus ? 'كشاف مركزي' : 'إضاءة موحّدة'}
              </button>
            </div>
          </div>

          {/* 3D Camera Angle */}
          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-300">
              <span>وضع الكاميرا ٣D</span>
              <span className="font-mono text-sky-300 tabular-nums">
                {toArabicDigits(prefs.cameraTiltStrength)}٪
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMERA_3D_MODES.map((mode) => {
                const active = prefs.cameraMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateCustomStudio({ cameraMode: mode.id })}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/75 text-sky-100'
                        : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                    }`}
                  >
                    <Video
                      className={`w-3 h-3 shrink-0 ${active ? 'text-sky-300' : 'text-zinc-400'}`}
                    />
                    <span className="truncate flex-1 text-right">{mode.label}</span>
                  </button>
                );
              })}
            </div>

            <input
              type="range"
              min={0}
              max={100}
              step={5}
              aria-label="عمق زاوية الكاميرا ثلاثية الأبعاد"
              value={prefs.cameraTiltStrength}
              disabled={prefs.cameraMode === 'top_flat'}
              onChange={(e) =>
                updateCustomStudio({ cameraTiltStrength: Number(e.target.value) })
              }
              className="w-full accent-sky-400 cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        title="تخصيص إضاءة الطاولة والكاميرا ثلاثية الأبعاد"
        aria-label="تخصيص إضاءة الطاولة والكاميرا ثلاثية الأبعاد"
        aria-expanded={open}
        className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          open
            ? 'bg-[#131B24] border-sky-400/75 text-sky-300 opacity-100'
            : isCustomized
              ? 'bg-[#0B1117]/95 border-sky-400/55 text-sky-200 opacity-95 hover:opacity-100'
              : 'bg-[#0B1117]/75 hover:bg-[#131B24] border-white/15 text-slate-300 opacity-75 hover:opacity-100'
        }`}
      >
        <Camera className="w-4 h-4" />
      </button>
    </div>
  );
};

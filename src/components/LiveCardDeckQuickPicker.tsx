import React, { useEffect, useRef, useState } from 'react';
import { Check, FlipHorizontal2, Layers, Palette, X } from 'lucide-react';
import {
  CARD_CORNER_STYLES,
  CARD_DEPTH_FINISHES,
  CARD_FACE_STYLES,
  CARD_PATTERNS,
  useTablePrefs,
} from '../contexts/TablePrefsContext';
import { PlayingCard } from '../games/cards/PlayingCard';

interface LiveCardDeckQuickPickerProps {
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  onOpenFullStudio?: () => void;
}

type DeckPickerTab = 'backs' | 'faces' | 'finish';

export const LiveCardDeckQuickPicker: React.FC<LiveCardDeckQuickPickerProps> = ({
  open,
  onOpenChange,
  onOpenFullStudio,
}) => {
  const { prefs, updateCustomStudio } = useTablePrefs();
  const [tab, setTab] = useState<DeckPickerTab>('backs');
  const [flipped, setFlipped] = useState(false);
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
    prefs.cardPattern !== 'arabesque' ||
    prefs.cardFaceStyle !== 'classic_ivory' ||
    prefs.cardCornerStyle !== 'classic' ||
    prefs.cardDepthFinish !== 'matte_linen';

  return (
    <div
      ref={wrapperRef}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative flex flex-col items-start gap-2"
    >
      {open && (
        <div
          role="dialog"
          aria-label="معاينة واختيار خلفيات ووجوه الأوراق ثلاثية الأبعاد"
          className="bg-[#0B1117]/96 backdrop-blur-md border border-white/15 rounded-2xl p-3 shadow-2xl space-y-2.5 w-[310px] sm:w-[360px] max-w-[calc(100vw-1.5rem)] animate-[card-pop_0.18s_cubic-bezier(0.16,1,0.3,1)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Layers className="w-3.5 h-3.5 text-[#F3CB6E]" />
              <span>خلفيات ووجوه الأوراق ٣D</span>
            </span>
            <div className="flex items-center gap-1">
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

          {/* Instant 3D Flip Live Preview */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#111822]/90 border border-white/10">
            <div className="flex items-center gap-2.5" style={{ perspective: '750px' }}>
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                aria-label="قلب الورقة للمعاينة ثلاثية الأبعاد"
                className="cursor-pointer focus:outline-none"
              >
                <div className={`studio-3d-flip-card relative ${flipped ? 'is-flipped' : ''}`}>
                  <div className="studio-3d-flip-face pointer-events-none">
                    <PlayingCard card={{ id: 'q-pv-as', suit: 'spades', rank: 'A' }} size="md" highlight />
                  </div>
                  <div className="studio-3d-flip-face studio-3d-flip-face-back absolute inset-0 pointer-events-none">
                    <PlayingCard faceDown size="md" />
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                aria-label="قلب الورقة الثانية للمعاينة"
                className="cursor-pointer focus:outline-none"
              >
                <div className={`studio-3d-flip-card relative ${!flipped ? 'is-flipped' : ''}`}>
                  <div className="studio-3d-flip-face pointer-events-none">
                    <PlayingCard card={{ id: 'q-pv-kh', suit: 'hearts', rank: 'K' }} size="md" />
                  </div>
                  <div className="studio-3d-flip-face studio-3d-flip-face-back absolute inset-0 pointer-events-none">
                    <PlayingCard faceDown size="md" />
                  </div>
                </div>
              </button>
            </div>

            <div className="flex flex-col items-end gap-1.5 text-right min-w-0">
              <span className="text-[11px] font-extrabold text-[#FDE68A]">معاينة حية فورية</span>
              <span className="text-[10px] text-zinc-400 leading-snug">
                تتغير جميع أوراق الطاولة فوراً عند الاختيار
              </span>
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[10px] font-bold text-white transition-colors"
              >
                <FlipHorizontal2 className="w-3 h-3 text-[#F3CB6E]" />
                <span>اقلب ٣D</span>
              </button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#070B10] border border-white/10 text-[11px] font-bold">
            {(
              [
                { id: 'backs', label: 'الخلفيات (١٠)' },
                { id: 'faces', label: 'الوجوه (٨)' },
                { id: 'finish', label: 'الملمس ٣D' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  if (item.id === 'backs') setFlipped(true);
                  else if (item.id === 'faces') setFlipped(false);
                }}
                className={`py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#D9A441] text-[#0B1117] font-extrabold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {tab === 'backs' && (
            <div className="grid grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pl-0.5">
              {CARD_PATTERNS.map((pat) => {
                const active = prefs.cardPattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => {
                      updateCustomStudio({ cardPattern: pat.id });
                      setFlipped(true);
                    }}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-xl border text-right text-[10.5px] font-bold transition-colors ${
                      active
                        ? 'bg-[#D9A441]/20 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                    }`}
                  >
                    <span className="shrink-0 pointer-events-none">
                      <PlayingCard faceDown size="sm" patternOverride={pat.id} />
                    </span>
                    <span className="truncate flex-1">{pat.label}</span>
                    {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'faces' && (
            <div className="grid grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pl-0.5">
              {CARD_FACE_STYLES.map((face) => {
                const active = prefs.cardFaceStyle === face.id;
                return (
                  <button
                    key={face.id}
                    type="button"
                    onClick={() => {
                      updateCustomStudio({ cardFaceStyle: face.id });
                      setFlipped(false);
                    }}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-xl border text-right text-[10.5px] font-bold transition-colors ${
                      active
                        ? 'bg-[#D9A441]/20 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                    }`}
                  >
                    <span className="shrink-0 pointer-events-none">
                      <PlayingCard
                        card={{ id: `q-f-${face.id}`, suit: 'hearts', rank: 'A' }}
                        size="sm"
                        faceStyleOverride={face.id}
                      />
                    </span>
                    <span className="truncate flex-1">{face.label}</span>
                    {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'finish' && (
            <div className="space-y-2.5 max-h-[215px] overflow-y-auto pl-0.5">
              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-zinc-400">بريق وسماكة ٣D</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CARD_DEPTH_FINISHES.map((fin) => {
                    const active = prefs.cardDepthFinish === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => updateCustomStudio({ cardDepthFinish: fin.id })}
                        className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors ${
                          active
                            ? 'bg-[#D9A441]/20 border-[#F3CB6E] text-[#FDE68A]'
                            : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                        }`}
                      >
                        <span className="truncate">{fin.label}</span>
                        {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1 pt-1.5 border-t border-white/10">
                <p className="text-[10.5px] font-bold text-zinc-400">وضوح الأرقام والزوايا</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {CARD_CORNER_STYLES.map((cor) => {
                    const active = prefs.cardCornerStyle === cor.id;
                    return (
                      <button
                        key={cor.id}
                        type="button"
                        onClick={() => {
                          updateCustomStudio({ cardCornerStyle: cor.id });
                          setFlipped(false);
                        }}
                        className={`px-1.5 py-2 rounded-xl border text-[10px] font-bold transition-colors truncate ${
                          active
                            ? 'bg-[#D9A441]/20 border-[#F3CB6E] text-[#FDE68A]'
                            : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-zinc-200'
                        }`}
                      >
                        {cor.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        title="معاينة وتغيير خلفيات ووجوه الأوراق ثلاثية الأبعاد أثناء اللعب"
        aria-label="معاينة وتغيير خلفيات ووجوه الأوراق ثلاثية الأبعاد"
        aria-expanded={open}
        className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          open
            ? 'bg-[#131B24] border-[#F3CB6E] text-[#FDE68A] opacity-100'
            : isCustomized
              ? 'bg-[#0B1117]/95 border-[#D9A441]/60 text-[#F3CB6E] opacity-95 hover:opacity-100'
              : 'bg-[#0B1117]/75 hover:bg-[#131B24] border-white/15 text-slate-300 opacity-75 hover:opacity-100'
        }`}
      >
        <Layers className="w-4 h-4" />
      </button>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { resizeImageFileToDataUrl } from '../utils/imageProcessor';
import { sound } from '../utils/sound';

type CrestShape = 'shield' | 'hex' | 'circle' | 'diamond';
type CrestMotif = 'falcon' | 'crown' | 'swords' | 'star' | 'cards' | 'bolt' | 'crescent' | 'lion';
type CrestPattern = 'rays' | 'grid' | 'rings' | 'solid';

interface PalettePreset {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
}

const PALETTES: PalettePreset[] = [
  { id: 'royal-gold', label: 'ذهبي ملكي', primary: '#1E293B', secondary: '#0F172A', accent: '#F5C542' },
  { id: 'emerald-oasis', label: 'زمردي أصيل', primary: '#064E3B', secondary: '#022C22', accent: '#34D399' },
  { id: 'crimson-falcon', label: 'قرمزي ناري', primary: '#881337', secondary: '#4C0519', accent: '#FBBF24' },
  { id: 'sapphire-elite', label: 'ياقوتي أزرق', primary: '#1E3A8A', secondary: '#0F172A', accent: '#38BDF8' },
  { id: 'amethyst-crown', label: 'أرجواني فاخر', primary: '#4C1D95', secondary: '#1E1B4B', accent: '#FDE68A' },
];

const SHAPES: { id: CrestShape; label: string }[] = [
  { id: 'shield', label: 'درع كلاسيكي' },
  { id: 'hex', label: 'شارة سداسية' },
  { id: 'circle', label: 'وسام دائري' },
  { id: 'diamond', label: 'معيّن هجومي' },
];

const MOTIFS: { id: CrestMotif; label: string }[] = [
  { id: 'falcon', label: 'صقر' },
  { id: 'crown', label: 'تاج' },
  { id: 'swords', label: 'سيوف' },
  { id: 'star', label: 'نجمة' },
  { id: 'cards', label: 'ورق لعب' },
  { id: 'bolt', label: 'برق' },
  { id: 'crescent', label: 'هلال' },
  { id: 'lion', label: 'فارس' },
];

const PATTERNS: { id: CrestPattern; label: string }[] = [
  { id: 'rays', label: 'أشعة' },
  { id: 'rings', label: 'حلقات' },
  { id: 'grid', label: 'هندسي' },
  { id: 'solid', label: 'نقي' },
];

function traceCrestPath(ctx: CanvasRenderingContext2D, shape: CrestShape, s: number, pad: number) {
  const cx = s / 2;
  const cy = s / 2;
  const r = s / 2 - pad;

  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, pad);
    ctx.lineTo(s - pad, cy);
    ctx.lineTo(cx, s - pad);
    ctx.lineTo(pad, cy);
    ctx.closePath();
  } else {
    // Heraldic Shield
    ctx.moveTo(cx, pad);
    ctx.lineTo(s - pad * 1.15, pad + r * 0.25);
    ctx.quadraticCurveTo(s - pad * 1.05, cy + r * 0.35, cx, s - pad);
    ctx.quadraticCurveTo(pad * 1.05, cy + r * 0.35, pad * 1.15, pad + r * 0.25);
    ctx.closePath();
  }
}

function drawMotif(ctx: CanvasRenderingContext2D, motif: CrestMotif, s: number, accent: string) {
  const cx = s / 2;
  const cy = s / 2 - 6;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (motif === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-46, 26);
    ctx.lineTo(-56, -24);
    ctx.lineTo(-22, 4);
    ctx.lineTo(0, -36);
    ctx.lineTo(22, 4);
    ctx.lineTo(56, -24);
    ctx.lineTo(46, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-46, 34, 92, 12);
  } else if (motif === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? 54 : 23;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'swords') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * 0.65);
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.lineTo(7, 22);
      ctx.lineTo(-7, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-18, 22, 36, 7);
      ctx.fillRect(-4, 29, 8, 22);
      ctx.restore();
    }
  } else if (motif === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(14, -56);
    ctx.lineTo(-30, 6);
    ctx.lineTo(2, 6);
    ctx.lineTo(-14, 58);
    ctx.lineTo(34, -8);
    ctx.lineTo(2, -8);
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'crescent') {
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0.35, Math.PI * 1.82);
    ctx.arc(16, -8, 36, Math.PI * 1.78, 0.42, true);
    ctx.closePath();
    ctx.fill();
    // Small companion star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? 15 : 6;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = 28 + Math.cos(a) * rad;
      const y = -18 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'cards') {
    ctx.save();
    ctx.rotate(-0.18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-34, -44, 46, 68);
    ctx.strokeRect(-34, -44, 46, 68);
    ctx.restore();
    ctx.save();
    ctx.rotate(0.18);
    ctx.fillStyle = accent;
    ctx.fillRect(-8, -42, 46, 68);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(15, -22);
    ctx.lineTo(27, -6);
    ctx.lineTo(15, 10);
    ctx.lineTo(3, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (motif === 'falcon') {
    // Stylized geometric falcon wings & head
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(14, -28);
    ctx.lineTo(62, -40);
    ctx.lineTo(36, 4);
    ctx.lineTo(54, 18);
    ctx.lineTo(16, 26);
    ctx.lineTo(0, 54);
    ctx.lineTo(-16, 26);
    ctx.lineTo(-54, 18);
    ctx.lineTo(-36, 4);
    ctx.lineTo(-62, -40);
    ctx.lineTo(-14, -28);
    ctx.closePath();
    ctx.fill();
  } else {
    // Knight / Lion Heraldic Helm Crest
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(36, -24);
    ctx.lineTo(28, 34);
    ctx.lineTo(0, 52);
    ctx.lineTo(-28, 34);
    ctx.lineTo(-36, -24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0B1117';
    ctx.fillRect(-20, -10, 40, 9);
    ctx.fillRect(-5, -10, 10, 38);
  }

  ctx.restore();
}

interface ClubEmblemStudioModalProps {
  open: boolean;
  clubName: string;
  initialImageUrl?: string;
  onClose: () => void;
  onApplyEmblem: (imageUrl: string | undefined) => void;
}

export const ClubEmblemStudioModal: React.FC<ClubEmblemStudioModalProps> = ({
  open,
  clubName,
  initialImageUrl,
  onClose,
  onApplyEmblem,
}) => {
  const [mode, setMode] = useState<'studio' | 'upload'>('studio');
  const [shape, setShape] = useState<CrestShape>('shield');
  const [motif, setMotif] = useState<CrestMotif>('falcon');
  const [pattern, setPattern] = useState<CrestPattern>('rays');
  const [paletteId, setPaletteId] = useState<string>('royal-gold');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | undefined>(initialImageUrl);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUploadedDataUrl(initialImageUrl);
  }, [initialImageUrl, open]);

  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];

  const renderCrestCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 320;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);

    // Outer crest clip & metallic gradient fill
    ctx.save();
    traceCrestPath(ctx, shape, size, 18);
    const bgGrad = ctx.createLinearGradient(0, 0, size, size);
    bgGrad.addColorStop(0, palette.primary);
    bgGrad.addColorStop(1, palette.secondary);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.clip();

    // Decorative background texture pattern
    ctx.strokeStyle = `${palette.accent}24`;
    ctx.fillStyle = `${palette.accent}16`;
    if (pattern === 'rays') {
      const cx = size / 2;
      const cy = size / 2;
      for (let i = 0; i < 16; i++) {
        if (i % 2 === 0) continue;
        const a1 = (Math.PI * 2 * i) / 16;
        const a2 = (Math.PI * 2 * (i + 1)) / 16;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * size, cy + Math.sin(a1) * size);
        ctx.lineTo(cx + Math.cos(a2) * size, cy + Math.sin(a2) * size);
        ctx.closePath();
        ctx.fill();
      }
    } else if (pattern === 'rings') {
      ctx.lineWidth = 3;
      for (const rad of [55, 88, 122]) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (pattern === 'grid') {
      ctx.lineWidth = 2;
      for (let x = 20; x < size; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      for (let y = 20; y < size; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }

    // Top sheen
    const sheen = ctx.createLinearGradient(0, 0, 0, size * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size * 0.55);

    // Central emblem motif
    drawMotif(ctx, motif, size, palette.accent);

    // Bottom club ribbon text
    const shortName = (clubName.trim() || 'نادي ألفا').slice(0, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(36, size - 78, size - 72, 34);
    ctx.font = 'bold 18px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(shortName, size / 2, size - 60);

    ctx.restore();

    // Outer metallic border
    traceCrestPath(ctx, shape, size, 18);
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.accent;
    ctx.stroke();

    // Inner hairline accent
    traceCrestPath(ctx, shape, size, 28);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
  }, [clubName, motif, palette.accent, palette.primary, palette.secondary, pattern, shape]);

  useEffect(() => {
    if (open && mode === 'studio') {
      renderCrestCanvas();
    }
  }, [open, mode, renderCrestCanvas]);

  const handleRandomize = () => {
    sound.click();
    setShape(SHAPES[Math.floor(Math.random() * SHAPES.length)].id);
    setMotif(MOTIFS[Math.floor(Math.random() * MOTIFS.length)].id);
    setPattern(PATTERNS[Math.floor(Math.random() * PATTERNS.length)].id);
    setPaletteId(PALETTES[Math.floor(Math.random() * PALETTES.length)].id);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const processed = await resizeImageFileToDataUrl(file, 256, 'image/webp', 0.86);
      setUploadedDataUrl(processed);
      sound.victory();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر معالجة الصورة.');
    }
  };

  const handleConfirm = () => {
    if (mode === 'studio') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dataUrl = canvas.toDataURL('image/png');
      sound.victory();
      onApplyEmblem(dataUrl);
      onClose();
    } else {
      if (!uploadedDataUrl) {
        setUploadError('يرجى اختيار صورة أولاً أو استخدام استوديو تصميم الشعار.');
        return;
      }
      sound.victory();
      onApplyEmblem(uploadedDataUrl);
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#131B24] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#0B1117] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#D99B26]/15 border border-[#D99B26]/45 flex items-center justify-center text-[#F5C542]">
              <Shield className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                استوديو شعار النادي
              </h2>
              <p className="text-xs text-slate-400">
                صمّم شعاراً مبتكراً لنادي «{clubName || 'الأصدقاء'}» أو ارفع صورة جاهزة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#131B24] border border-white/10 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[82dvh] overflow-y-auto">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B1117] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('studio')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'studio'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>مولّد الشعارات الإبداعي</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'upload'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>رفع صورة جاهزة</span>
            </button>
          </div>

          {mode === 'studio' ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 flex flex-col items-center gap-3 bg-[#0B1117] border border-white/10 rounded-xl p-4">
                <canvas
                  ref={canvasRef}
                  className="w-40 h-40 rounded-xl"
                  aria-label="معاينة شعار النادي"
                />
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/12 text-xs font-bold text-[#FDE68A] inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>توليد تصميم مبتكر عشوائي</span>
                </button>
              </div>

              <div className="sm:col-span-7 space-y-3 text-xs">
                <div className="space-y-1.5">
                  <label className="text-slate-300 font-bold block">شكل الدرع</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHAPES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setShape(s.id)}
                        className={`py-2 px-2.5 rounded-lg border font-bold transition-colors ${
                          shape === s.id
                            ? 'bg-[#D99B26]/20 border-[#F5C542] text-[#F5C542]'
                            : 'bg-[#0B1117] border-white/10 text-slate-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-300 font-bold block">الرمز المركزي</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MOTIFS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMotif(m.id)}
                        className={`py-1.5 px-2 rounded-lg border font-bold transition-colors ${
                          motif === m.id
                            ? 'bg-[#D99B26]/20 border-[#F5C542] text-[#F5C542]'
                            : 'bg-[#0B1117] border-white/10 text-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-300 font-bold block">نمط الخلفية والألوان</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {PATTERNS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPattern(p.id)}
                        className={`px-2.5 py-1 rounded-md border font-bold ${
                          pattern === p.id
                            ? 'bg-white/15 border-white/50 text-white'
                            : 'bg-[#0B1117] border-white/10 text-slate-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setPaletteId(pal.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 ${
                          paletteId === pal.id
                            ? 'border-[#F5C542] bg-white/10 text-white'
                            : 'border-white/10 bg-[#0B1117] text-slate-300'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/30"
                          style={{ backgroundColor: pal.accent }}
                        />
                        <span>{pal.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-5 text-center space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />

              {uploadedDataUrl ? (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={uploadedDataUrl}
                    alt="شعار النادي المرفوع"
                    className="w-36 h-36 rounded-2xl object-cover border-2 border-[#D99B26]/65 shadow-xl"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg bg-[#131B24] border border-white/15 text-xs font-bold text-white"
                    >
                      تغيير الصورة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedDataUrl(undefined);
                        onApplyEmblem(undefined);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-rose-950/40 border border-rose-500/35 text-xs font-bold text-rose-300 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة الشعار</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-10 border-2 border-dashed border-[#D99B26]/45 hover:border-[#E9AE3B] rounded-xl flex flex-col items-center justify-center gap-2 text-slate-300 hover:text-white transition-colors"
                >
                  <ImagePlus className="w-8 h-8 text-[#E9AE3B]" />
                  <span className="text-sm font-bold">اضغط لاختيار صورة الشعار من جهازك</span>
                  <span className="text-[11px] text-slate-400">
                    PNG أو JPG أو WebP · يتم قصها وتجهيزها تلقائياً لتزيين واجهة النادي
                  </span>
                </button>
              )}

              {uploadError && (
                <p className="text-xs text-rose-300 font-bold">{uploadError}</p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/8">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-[#0B1117] border border-white/10 text-xs font-bold text-slate-300"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="min-h-[42px] px-6 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>اعتماد الشعار لتزيين النادي</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export type FairPlaySeverity = 'low' | 'medium' | 'high';

export type FairPlayFlagCode =
  | 'same_device_collusion'
  | 'same_ip_warning'
  | 'chat_signal_blocked'
  | 'win_trading_suspected'
  | 'action_rate_limited'
  | 'score_anomaly'
  | 'seat_locked';

export interface FairPlayAlert {
  id: string;
  code: FairPlayFlagCode;
  severity: FairPlaySeverity;
  summary: string;
  createdAt: number;
}

const DEVICE_FP_KEY = 'alfa_device_fp_v1';

export function getClientDeviceFingerprint(): string {
  if (typeof window === 'undefined') return 'srv';
  try {
    const existing = window.localStorage.getItem(DEVICE_FP_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand = Math.random().toString(36).slice(2, 10);
    const created = `dev_${Date.now().toString(36)}_${rand}`;
    window.localStorage.setItem(DEVICE_FP_KEY, created);
    return created;
  } catch {
    return 'dev_volatile';
  }
}

const SIGNAL_PATTERNS: RegExp[] = [
  /(معي|عندي|معاي)\s*(ايس|آيس|إيس|اس|آس|شايب|بنت|ولد|حكم|صن|جوكر|ميكر|هاص|سبيت|ديناري|كوبة|ديمن|بستوني|شيريا|كلفس)/i,
  /(العب|ارمي|انزل|نزل)\s*(لي|لنا)?\s*(هاص|سبيت|ديناري|كوبة|ديمن|بستوني|شيريا|كلفس|حكم|ايس|آيس|شايب|بنت|ولد|جوكر)/i,
  /(خليني\s*افوز|خلني\s*أفوز|اتفقنا|نتفق|خسرني|بخسر|فوزني|حول\s*لي|ارمي\s*خسران|بيع\s*الجولة|غش)/i,
  /\b(my\s+hand|i\s+have\s+(ace|king|queen|trump|spades|hearts)|throw\s+(spades|hearts|diamonds|clubs)|let\s+me\s+win|collude|win\s*trade|chip\s*dump)\b/i,
];

export function detectCollusionSignal(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return SIGNAL_PATTERNS.some((rx) => rx.test(clean));
}

export function getRoomIntegrityLevel(flags: FairPlayAlert[] = []): {
  level: 'clean' | 'watch' | 'alert';
  label: string;
  description: string;
} {
  if (!flags || flags.length === 0) {
    return {
      level: 'clean',
      label: 'نزاهة ممتازة',
      description: 'لا توجد مؤشرات غش أو اتفاق مشبوه على هذه الطاولة.',
    };
  }
  const hasHigh = flags.some((f) => f.severity === 'high');
  if (hasHigh || flags.length >= 3) {
    return {
      level: 'alert',
      label: 'تحذير تواطؤ / غش',
      description: 'رصد النظام نشاطاً يتطلب المراجعة أو الحذر في هذه الطاولة.',
    };
  }
  return {
    level: 'watch',
    label: 'تحت المراقبة',
    description: 'رصد النظام تنبيهاً احترازياً ويجري حماية عدالة اللعب تلقائياً.',
  };
}

export const SEAT_COMPASS_META = [
  { index: 0, label: 'الجنوب', short: 'جنوب', team: 'A' as const, positionClass: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2' },
  { index: 1, label: 'الشرق', short: 'شرق', team: 'B' as const, positionClass: 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2' },
  { index: 2, label: 'الشمال', short: 'شمال', team: 'A' as const, positionClass: 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2' },
  { index: 3, label: 'الغرب', short: 'غرب', team: 'B' as const, positionClass: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2' },
];

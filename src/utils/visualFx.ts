export type MajorMoveKind =
  | 'trick_win'
  | 'power_move'
  | 'combo'
  | 'ko_strike'
  | 'round_win'
  | 'jackpot'
  | 'trump'
  | 'basra'
  | 'meld';

export interface CardTapFxEvent {
  id: number;
  x: number;
  y: number;
  color: string;
  secondaryColor: string;
  symbol?: string;
  label?: string;
  intensity: 'normal' | 'high';
  featured?: boolean;
}

export interface MajorMoveFxEvent {
  id: number;
  kind: MajorMoveKind;
  title: string;
  subtitle?: string;
  color: string;
  accentColor: string;
  x?: number;
  y?: number;
  intensity: 'medium' | 'high' | 'legendary';
}

export interface ArenaRecoilEvent {
  id: number;
  strength: 'soft' | 'medium' | 'heavy';
}

export interface CardDealShowEvent {
  id: number;
  cardCount: number;
  seats: number;
  accentColor: string;
  deckColor: string;
  deckHighlight: string;
}

type VisualFxMessage =
  | { type: 'card_tap'; payload: CardTapFxEvent }
  | { type: 'major_move'; payload: MajorMoveFxEvent }
  | { type: 'arena_recoil'; payload: ArenaRecoilEvent }
  | { type: 'card_deal'; payload: CardDealShowEvent }
  | { type: 'pref_changed'; enabled: boolean };

type FxListener = (msg: VisualFxMessage) => void;

const STORAGE_KEY = 'alfa_visual_3d_fx_v1';

let seq = 1;
let lastMajorAt = 0;
let lastCardTapAt = 0;
let lastDealAt = 0;
const listeners = new Set<FxListener>();

let cachedEnabled: boolean | null = null;

export function isVisual3DFxEnabled(): boolean {
  if (cachedEnabled !== null) return cachedEnabled;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') {
      cachedEnabled = false;
      return false;
    }
  } catch {
    // ignore storage errors
  }
  cachedEnabled = true;
  return true;
}

export function syncVisual3DFxAttribute(enabled: boolean = isVisual3DFxEnabled()): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.fx3d = enabled ? 'on' : 'off';
}

export function setVisual3DFxEnabled(enabled: boolean): void {
  cachedEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }
  syncVisual3DFxAttribute(enabled);
  emit({ type: 'pref_changed', enabled });
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function emit(msg: VisualFxMessage): void {
  listeners.forEach((fn) => {
    try {
      fn(msg);
    } catch {
      // keep FX bus isolated from UI crashes
    }
  });
}

export function subscribeVisualFx(listener: FxListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface TriggerCardTapParams {
  x: number;
  y: number;
  color?: string;
  secondaryColor?: string;
  suit?: 'spades' | 'hearts' | 'diamonds' | 'clubs';
  rank?: string;
  symbol?: string;
  label?: string;
  intensity?: 'normal' | 'high';
  featured?: boolean;
}

export function triggerCardTap3D(params: TriggerCardTapParams): void {
  if (!isVisual3DFxEnabled() || prefersReducedMotion()) return;
  const now = performance.now();
  // Slight throttle to protect 60fps during rapid multi-tap spam
  if (now - lastCardTapAt < 45) return;
  lastCardTapAt = now;

  let color = params.color;
  let secondaryColor = params.secondaryColor;
  let symbol = params.symbol;

  if (params.suit === 'hearts') {
    color = color ?? '#FB7185';
    secondaryColor = secondaryColor ?? '#FDE68A';
    symbol = symbol ?? '♥';
  } else if (params.suit === 'diamonds') {
    color = color ?? '#F43F5E';
    secondaryColor = secondaryColor ?? '#F5C542';
    symbol = symbol ?? '♦';
  } else if (params.suit === 'spades') {
    color = color ?? '#F5C542';
    secondaryColor = secondaryColor ?? '#93C5FD';
    symbol = symbol ?? '♠';
  } else if (params.suit === 'clubs') {
    color = color ?? '#34D399';
    secondaryColor = secondaryColor ?? '#FDE68A';
    symbol = symbol ?? '♣';
  }

  emit({
    type: 'card_tap',
    payload: {
      id: seq++,
      x: params.x,
      y: params.y,
      color: color ?? '#F5C542',
      secondaryColor: secondaryColor ?? '#FDE68A',
      symbol,
      label: params.label,
      intensity: params.intensity ?? 'normal',
      featured: params.featured,
    },
  });
}

const MAJOR_PRESETS: Record<
  MajorMoveKind,
  { title: string; subtitle: string; color: string; accentColor: string; intensity: 'medium' | 'high' | 'legendary'; recoil: 'soft' | 'medium' | 'heavy' }
> = {
  trick_win: {
    title: 'أكلة محسومة!',
    subtitle: 'حركة متقنة على الطاولة',
    color: '#F5C542',
    accentColor: '#34D399',
    intensity: 'medium',
    recoil: 'soft',
  },
  power_move: {
    title: 'حركة كبرى!',
    subtitle: 'ضغط تكتيكي حاسم',
    color: '#38BDF8',
    accentColor: '#FDE68A',
    intensity: 'high',
    recoil: 'medium',
  },
  combo: {
    title: 'سلسلة نقاط متتالية!',
    subtitle: 'إيقاع هجومي مرتفع',
    color: '#A78BFA',
    accentColor: '#F5C542',
    intensity: 'medium',
    recoil: 'soft',
  },
  ko_strike: {
    title: 'ضربة قاضية!',
    subtitle: 'موجة صدمة ثلاثية الأبعاد',
    color: '#FB7185',
    accentColor: '#FDE68A',
    intensity: 'legendary',
    recoil: 'heavy',
  },
  round_win: {
    title: 'انتصار مستحق!',
    subtitle: 'حسم الجولة بنجاح',
    color: '#F5C542',
    accentColor: '#10B981',
    intensity: 'high',
    recoil: 'medium',
  },
  jackpot: {
    title: 'فوز أسطوري!',
    subtitle: 'طاولة المليون توكن',
    color: '#FDE047',
    accentColor: '#FB923C',
    intensity: 'legendary',
    recoil: 'heavy',
  },
  trump: {
    title: 'إعلان الحكم!',
    subtitle: 'تحديد سلاح الجولة',
    color: '#F5C542',
    accentColor: '#818CF8',
    intensity: 'medium',
    recoil: 'soft',
  },
  basra: {
    title: 'بصرة!',
    subtitle: 'مسح الطاولة بالكامل',
    color: '#FB923C',
    accentColor: '#FDE68A',
    intensity: 'high',
    recoil: 'medium',
  },
  meld: {
    title: 'نزول متكامل!',
    subtitle: 'تركيبة ورق احترافية',
    color: '#34D399',
    accentColor: '#F5C542',
    intensity: 'medium',
    recoil: 'soft',
  },
};

export interface TriggerMajorMoveParams {
  kind: MajorMoveKind;
  title?: string;
  subtitle?: string;
  color?: string;
  accentColor?: string;
  x?: number;
  y?: number;
  intensity?: 'medium' | 'high' | 'legendary';
  recoil?: boolean;
}

export function triggerMajorMoveFx(params: TriggerMajorMoveParams): void {
  if (!isVisual3DFxEnabled() || prefersReducedMotion()) return;
  const now = performance.now();
  // Prevent overlapping spam unless it's a legendary victory/jackpot event
  const isLegendary = params.kind === 'jackpot' || params.kind === 'round_win' || params.kind === 'ko_strike';
  if (!isLegendary && now - lastMajorAt < 520) return;
  lastMajorAt = now;

  const preset = MAJOR_PRESETS[params.kind];
  emit({
    type: 'major_move',
    payload: {
      id: seq++,
      kind: params.kind,
      title: params.title ?? preset.title,
      subtitle: params.subtitle ?? preset.subtitle,
      color: params.color ?? preset.color,
      accentColor: params.accentColor ?? preset.accentColor,
      x: params.x,
      y: params.y,
      intensity: params.intensity ?? preset.intensity,
    },
  });

  if (params.recoil !== false) {
    triggerArenaRecoil(preset.recoil);
  }
}

export function triggerArenaRecoil(strength: 'soft' | 'medium' | 'heavy' = 'soft'): void {
  if (!isVisual3DFxEnabled() || prefersReducedMotion()) return;
  emit({
    type: 'arena_recoil',
    payload: {
      id: seq++,
      strength,
    },
  });
}

export interface TriggerCardDealParams {
  cardCount: number;
  seats?: number;
  accentColor?: string;
  deckColor?: string;
  deckHighlight?: string;
}

export function triggerCardDealShow(params: TriggerCardDealParams): void {
  if (!isVisual3DFxEnabled() || prefersReducedMotion()) return;
  const now = performance.now();
  // Debounce rapid double-mounts or simultaneous state updates
  if (now - lastDealAt < 750) return;
  lastDealAt = now;

  emit({
    type: 'card_deal',
    payload: {
      id: seq++,
      cardCount: Math.max(4, Math.min(18, params.cardCount)),
      seats: Math.max(2, Math.min(4, params.seats ?? 4)),
      accentColor: params.accentColor ?? '#F5C542',
      deckColor: params.deckColor ?? '#152942',
      deckHighlight: params.deckHighlight ?? '#FDE68A',
    },
  });
}

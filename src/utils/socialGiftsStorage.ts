export interface GiftItem {
  id: string;
  label: string;
  emoji: string;
  cost: number;
  tag: string;
  description: string;
  accentClass: string;
}

export interface GiftRecord {
  id: string;
  direction: 'sent' | 'received';
  counterpartName: string;
  giftId: string | null;
  giftLabel: string;
  giftEmoji: string;
  tokensAmount: number;
  message: string;
  createdAt: number;
}

export interface IncomingGiftEvent {
  id: string;
  fromClientId: string;
  fromName: string;
  giftId: string | null;
  giftLabel: string;
  giftEmoji: string;
  tokensAmount: number;
  message: string;
  createdAt: number;
}

export const GIFT_CATALOG: GiftItem[] = [
  {
    id: 'royal_rose',
    label: 'وردة ملكية',
    emoji: '🌹',
    cost: 50,
    tag: 'لفتة ودية',
    description: 'تحية أنيقة ورسالة تقدير على الطاولة.',
    accentClass: 'from-rose-500/20 to-rose-900/10 border-rose-400/35 text-rose-200',
  },
  {
    id: 'majlis_coffee',
    label: 'دلة قهوة المجلس',
    emoji: '☕',
    cost: 150,
    tag: 'ضيافة',
    description: 'ضيافة عربية أصيلة لأصدقائك قبل بدء الجولة.',
    accentClass: 'from-amber-500/20 to-amber-900/10 border-amber-400/35 text-amber-200',
  },
  {
    id: 'falcon_emblem',
    label: 'صقر التميز',
    emoji: '🦅',
    cost: 500,
    tag: 'فخم',
    description: 'وسام هيبة وشهامة يليق بالأبطال المحترفين.',
    accentClass: 'from-sky-500/20 to-sky-900/10 border-sky-400/35 text-sky-200',
  },
  {
    id: 'golden_crown',
    label: 'تاج ذهبي فاخر',
    emoji: '👑',
    cost: 1500,
    tag: 'ملكي',
    description: 'هدية ملوك الطاولة مع احتفاء خاص داخل المنصة.',
    accentClass: 'from-[#D9A441]/25 to-[#8C6214]/15 border-[#F3CB6E]/50 text-[#F3CB6E]',
  },
  {
    id: 'diamond_chest',
    label: 'صندوق الجواهر',
    emoji: '💎',
    cost: 5000,
    tag: 'نادر',
    description: 'كنز نادر يترك بصمة مميزة في سجل الهدايا.',
    accentClass: 'from-cyan-500/20 to-indigo-900/15 border-cyan-400/40 text-cyan-200',
  },
  {
    id: 'legend_vault',
    label: 'خزنة الأسطورة',
    emoji: '🏆',
    cost: 25000,
    tag: 'أسطوري',
    description: 'أفخم إهداء داخل Alfa Games لصديقك المفضل.',
    accentClass: 'from-emerald-500/20 to-[#D9A441]/15 border-emerald-400/45 text-emerald-200',
  },
];

const GIFT_HISTORY_KEY = 'alfa_gifts_history_v1';

export function loadGiftHistory(): GiftRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GIFT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GiftRecord[]).slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function saveGiftHistory(records: GiftRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GIFT_HISTORY_KEY, JSON.stringify(records.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendGiftRecord(record: GiftRecord): GiftRecord[] {
  const prev = loadGiftHistory();
  const next = [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 60);
  saveGiftHistory(next);
  return next;
}

export interface SocialInvitePayload {
  inviterName: string;
  gameId?: string;
  gameTitle?: string;
  roomCode?: string;
  stake?: number;
}

export function buildInviteUrl(payload: SocialInvitePayload): string {
  if (typeof window === 'undefined') return 'https://alfagames.app';
  const base = `${window.location.origin}${window.location.pathname}`;
  if (payload.roomCode) {
    const params = new URLSearchParams();
    params.set('room', payload.roomCode);
    if (payload.gameId) params.set('game', payload.gameId);
    if (payload.inviterName) params.set('from', payload.inviterName);
    if (payload.stake) params.set('stake', String(payload.stake));
    return `${base}#invite=${params.toString()}`;
  }
  if (payload.gameId) {
    return `${base}#game=${encodeURIComponent(payload.gameId)}`;
  }
  return base;
}

export function buildInviteMessage(payload: SocialInvitePayload): string {
  const url = buildInviteUrl(payload);
  const gamePart = payload.gameTitle ? `في لعبة ${payload.gameTitle}` : 'في منصة Alfa Games';
  const roomPart = payload.roomCode ? `\nرمز الطاولة: ${payload.roomCode}` : '';
  const stakePart =
    payload.stake && payload.stake > 0
      ? `\nقيمة الدخول: ${payload.stake.toLocaleString('en-US')} توكن`
      : '';
  return `مرحباً! يدعوك ${payload.inviterName} للعب والتحدي ${gamePart}${roomPart}${stakePart}\nانضم الآن عبر الرابط:\n${url}`;
}

export interface SocialShareLink {
  id: 'whatsapp' | 'telegram' | 'x' | 'facebook' | 'messenger' | 'sms' | 'email';
  label: string;
  href: string;
  accentClass: string;
}

export function buildSocialShareLinks(payload: SocialInvitePayload): SocialShareLink[] {
  const url = buildInviteUrl(payload);
  const message = buildInviteMessage(payload);
  const encUrl = encodeURIComponent(url);
  const encMsg = encodeURIComponent(message);
  const encSubject = encodeURIComponent(
    `دعوة للعب ${payload.gameTitle ?? 'في Alfa Games'} من ${payload.inviterName}`
  );
  const shortLine = encodeURIComponent(
    `يدعوك ${payload.inviterName} للعب ${payload.gameTitle ?? 'في Alfa Games'} الآن!`
  );

  return [
    {
      id: 'whatsapp',
      label: 'واتساب',
      href: `https://wa.me/?text=${encMsg}`,
      accentClass: 'bg-[#179B4F]/20 border-[#25D366]/45 text-[#7CF0A9] hover:bg-[#179B4F]/35',
    },
    {
      id: 'telegram',
      label: 'تيليجرام',
      href: `https://t.me/share/url?url=${encUrl}&text=${shortLine}`,
      accentClass: 'bg-sky-500/20 border-sky-400/45 text-sky-200 hover:bg-sky-500/35',
    },
    {
      id: 'x',
      label: 'إكس (تويتر)',
      href: `https://twitter.com/intent/tweet?text=${shortLine}&url=${encUrl}`,
      accentClass: 'bg-zinc-700/40 border-zinc-400/40 text-zinc-100 hover:bg-zinc-700/70',
    },
    {
      id: 'facebook',
      label: 'فيسبوك',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`,
      accentClass: 'bg-blue-600/20 border-blue-400/45 text-blue-200 hover:bg-blue-600/35',
    },
    {
      id: 'messenger',
      label: 'ماسنجر',
      href: `https://www.facebook.com/dialog/send?link=${encUrl}&redirect_uri=${encUrl}`,
      accentClass: 'bg-indigo-500/20 border-indigo-400/45 text-indigo-200 hover:bg-indigo-500/35',
    },
    {
      id: 'sms',
      label: 'رسالة SMS',
      href: `sms:?&body=${encMsg}`,
      accentClass: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25',
    },
    {
      id: 'email',
      label: 'البريد',
      href: `mailto:?subject=${encSubject}&body=${encMsg}`,
      accentClass: 'bg-[#D9A441]/15 border-[#F3CB6E]/40 text-[#F3CB6E] hover:bg-[#D9A441]/25',
    },
  ];
}

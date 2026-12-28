export interface ClubChatMessage {
  id: string;
  clubKey: string;
  clubName: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: 'text' | 'quick' | 'system';
  createdAt: number;
}

export interface DirectMessage {
  id: string;
  threadKey: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  text: string;
  createdAt: number;
  read?: boolean;
  delivery: 'live' | 'saved';
}

const CLUB_CHAT_STORAGE_KEY = 'alfa_club_chat_history_v1';
const DM_STORAGE_KEY = 'alfa_direct_messages_v1';
const MAX_CLUB_MESSAGES = 80;
const MAX_DM_PER_THREAD = 100;

export const CLUB_QUICK_PHRASES: string[] = [
  'السلام عليكم يا أبطال النادي! 👋',
  'مين جاهز لطاولة بلوت الآن؟ ♠️',
  'كفو عليكم يا شباب، فوز مستحق! 🏆',
  'بالتوفيق في بطولة اليوم 🔥',
  'أحتاج شريك في جولة ٢ ضد ٢',
];

export const DM_QUICK_PHRASES: string[] = [
  'هلا وغلا، كيف حالك؟',
  'تدخل معي جولة سريعة الآن؟',
  'يعطيك العافية على اللعب الحلو!',
  'أرسلت لك دعوة للطاولة.',
  'نلتقي في بطولة النادي اليوم!',
];

export function normalizeChatKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
}

/**
 * Canonical pair key so both players share the same local thread key regardless of order.
 */
export function getDmThreadKey(nameOrIdA: string, nameOrIdB: string): string {
  const a = normalizeChatKey(nameOrIdA || 'player_a');
  const b = normalizeChatKey(nameOrIdB || 'player_b');
  return [a, b].sort().join('__');
}

export function loadClubChats(): Record<string, ClubChatMessage[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CLUB_CHAT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ClubChatMessage[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveClubChats(map: Record<string, ClubChatMessage[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLUB_CHAT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeClubMessages(
  existing: ClubChatMessage[],
  incoming: ClubChatMessage[]
): ClubChatMessage[] {
  const seen = new Set<string>();
  const combined: ClubChatMessage[] = [];
  for (const m of [...existing, ...incoming]) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    combined.push(m);
  }
  combined.sort((a, b) => a.createdAt - b.createdAt);
  return combined.slice(-MAX_CLUB_MESSAGES);
}

export function loadDirectMessages(): Record<string, DirectMessage[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DirectMessage[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveDirectMessages(map: Record<string, DirectMessage[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DM_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeDirectMessages(
  existing: DirectMessage[],
  incoming: DirectMessage[]
): DirectMessage[] {
  const seen = new Set<string>();
  const combined: DirectMessage[] = [];
  for (const m of [...existing, ...incoming]) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    combined.push(m);
  }
  combined.sort((a, b) => a.createdAt - b.createdAt);
  return combined.slice(-MAX_DM_PER_THREAD);
}

export function formatChatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

import {
  AllowedDurationMinutes,
  clampRoundsCount,
  sanitizeAllowedDuration,
} from '../components/MatchRulesPicker';

export type ReminderLeadMinutes = 1 | 2 | 5;

export interface DailyClubTournamentItem {
  id: string;
  title: string;
  gameId: string;
  clubLabel: string;
  roundStage: string;
  isDecisive: boolean;
  startsAt: number;
  prizeTokens: number;
  entryStake: number;
  roundsCount: number;
  durationMinutes: AllowedDurationMinutes;
  maxParticipants: number;
  registeredCount: number;
  isCustom?: boolean;
}

export interface TournamentReminderState {
  enabledIds: string[];
  leadMinutes: ReminderLeadMinutes;
  firedKeys: string[];
  registeredIds: string[];
  browserNotifyOptIn: boolean;
}

export interface TournamentReminderAlert {
  key: string;
  tournament: DailyClubTournamentItem;
  stageLabel: string;
  remainingMs: number;
  isPreview?: boolean;
}

const CUSTOM_KEY = 'alfa_custom_daily_tournaments_v1';
const REMINDER_KEY = 'alfa_tourney_reminders_v1';
const UPDATE_EVENT = 'alfa_daily_tourney_update';
const PREVIEW_EVENT = 'alfa_daily_tourney_preview';

const SEED_EPOCH_REF_KEY = 'alfa_daily_tourney_epoch_v1';

function getSessionBaseTimestamp(): number {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(SEED_EPOCH_REF_KEY);
    const parsed = raw ? Number(raw) : 0;
    // Refresh the relative schedule if older than 6 hours so countdowns always stay live
    if (!parsed || !Number.isFinite(parsed) || now - parsed > 6 * 60 * 60 * 1000 || now < parsed) {
      localStorage.setItem(SEED_EPOCH_REF_KEY, String(now));
      return now;
    }
    return parsed;
  } catch {
    return now;
  }
}

export function getSeededDailyClubTournaments(): DailyClubTournamentItem[] {
  const base = getSessionBaseTimestamp();
  const min = 60 * 1000;
  return [
    {
      id: 'daily_club_baloot_semi',
      title: 'نصف نهائي كأس الصقور للبلوت',
      gameId: 'baloot',
      clubLabel: 'نادي الصقور الملكي',
      roundStage: 'نصف النهائي الحاسم',
      isDecisive: true,
      startsAt: base + 4 * min,
      prizeTokens: 4800,
      entryStake: 250,
      roundsCount: 5,
      durationMinutes: 20,
      maxParticipants: 16,
      registeredCount: 14,
    },
    {
      id: 'daily_club_banakil_knockout',
      title: 'تصفيات بناكل الأندية السريعة',
      gameId: 'banakil',
      clubLabel: 'نادي الديوان السريع',
      roundStage: 'دور الثمانية',
      isDecisive: false,
      startsAt: base + 14 * min,
      prizeTokens: 2400,
      entryStake: 100,
      roundsCount: 3,
      durationMinutes: 15,
      maxParticipants: 16,
      registeredCount: 11,
    },
    {
      id: 'daily_club_tarneeb_final',
      title: 'النهائي الكبير لدوري الطرنيب اليومي',
      gameId: 'tarneeb',
      clubLabel: 'نادي القمة الذهبية',
      roundStage: 'النهائي الكبير',
      isDecisive: true,
      startsAt: base + 29 * min,
      prizeTokens: 9500,
      entryStake: 500,
      roundsCount: 7,
      durationMinutes: 25,
      maxParticipants: 8,
      registeredCount: 7,
    },
    {
      id: 'daily_club_trix_open',
      title: 'تحدي الظهيرة المفتوح للتركس',
      gameId: 'trix',
      clubLabel: 'نادي النخبة',
      roundStage: 'مجموعات اليوم',
      isDecisive: false,
      startsAt: base + 52 * min,
      prizeTokens: 1600,
      entryStake: 50,
      roundsCount: 4,
      durationMinutes: 15,
      maxParticipants: 32,
      registeredCount: 22,
    },
    {
      id: 'daily_club_hand_qf',
      title: 'ربع نهائي الهاند ريمي للأندية',
      gameId: 'hand_rummy',
      clubLabel: 'نادي فرسان ألفا',
      roundStage: 'ربع النهائي الحاسم',
      isDecisive: true,
      startsAt: base + 85 * min,
      prizeTokens: 6200,
      entryStake: 320,
      roundsCount: 6,
      durationMinutes: 20,
      maxParticipants: 16,
      registeredCount: 13,
    },
    {
      id: 'daily_club_uno_sprint',
      title: 'سباق الأونو المسائي السريع',
      gameId: 'uno',
      clubLabel: 'نادي الأبطال',
      roundStage: 'جولة إقصائية',
      isDecisive: false,
      startsAt: base + 125 * min,
      prizeTokens: 1900,
      entryStake: 100,
      roundsCount: 3,
      durationMinutes: 10,
      maxParticipants: 24,
      registeredCount: 15,
    },
    {
      id: 'daily_club_chess_crown',
      title: 'كأس العرش اليومي للشطرنج',
      gameId: 'chess',
      clubLabel: 'نادي الأساتذة',
      roundStage: 'النهائي الكبير',
      isDecisive: true,
      startsAt: base + 180 * min,
      prizeTokens: 12000,
      entryStake: 750,
      roundsCount: 5,
      durationMinutes: 30,
      maxParticipants: 16,
      registeredCount: 10,
    },
    {
      id: 'daily_club_kout_midnight',
      title: 'سهرة كوت بو ٦ الليلية للأندية',
      gameId: 'kout_bo_6',
      clubLabel: 'نادي الخليج الذهبي',
      roundStage: 'نصف النهائي الحاسم',
      isDecisive: true,
      startsAt: base + 240 * min,
      prizeTokens: 7800,
      entryStake: 400,
      roundsCount: 5,
      durationMinutes: 25,
      maxParticipants: 16,
      registeredCount: 9,
    },
  ];
}

export function loadCustomDailyTournaments(): DailyClubTournamentItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is DailyClubTournamentItem => Boolean(t && typeof t.id === 'string' && typeof t.title === 'string'))
      .map((t) => ({
        ...t,
        roundsCount: clampRoundsCount(t.roundsCount, 5),
        durationMinutes: sanitizeAllowedDuration(t.durationMinutes),
        isCustom: true,
      }));
  } catch {
    return [];
  }
}

export function saveCustomDailyTournament(input: {
  title: string;
  gameId: string;
  clubLabel: string;
  roundStage: string;
  isDecisive: boolean;
  startsInMinutes: number;
  prizeTokens: number;
  entryStake: number;
  roundsCount: number;
  durationMinutes: AllowedDurationMinutes;
  maxParticipants: number;
}): DailyClubTournamentItem {
  const safeMins = Math.min(1440, Math.max(1, Math.round(Number(input.startsInMinutes) || 15)));
  const item: DailyClubTournamentItem = {
    id: `daily_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim() || 'بطولة نادي يومية خاصة',
    gameId: input.gameId || 'baloot',
    clubLabel: input.clubLabel.trim() || 'نادي فرسان ألفا',
    roundStage: input.roundStage.trim() || (input.isDecisive ? 'مباراة حاسمة' : 'جولة مفتوحة'),
    isDecisive: Boolean(input.isDecisive),
    startsAt: Date.now() + safeMins * 60 * 1000,
    prizeTokens: Math.max(100, Math.round(Number(input.prizeTokens) || 1000)),
    entryStake: Math.max(0, Math.round(Number(input.entryStake) || 50)),
    roundsCount: clampRoundsCount(input.roundsCount, 5),
    durationMinutes: sanitizeAllowedDuration(input.durationMinutes),
    maxParticipants: Math.min(64, Math.max(4, Math.round(Number(input.maxParticipants) || 16))),
    registeredCount: 1,
    isCustom: true,
  };

  try {
    const existing = loadCustomDailyTournaments();
    localStorage.setItem(CUSTOM_KEY, JSON.stringify([item, ...existing].slice(0, 20)));
  } catch {
    // ignore storage errors
  }

  // Automatically enable reminder & register creator
  const rem = loadTournamentReminderState();
  saveTournamentReminderState({
    ...rem,
    enabledIds: Array.from(new Set([...rem.enabledIds, item.id])),
    registeredIds: Array.from(new Set([...rem.registeredIds, item.id])),
  });

  emitDailyTournamentUpdate();
  return item;
}

export function getAllDailyClubTournaments(): DailyClubTournamentItem[] {
  const custom = loadCustomDailyTournaments();
  const seeded = getSeededDailyClubTournaments();
  return [...custom, ...seeded].sort((a, b) => a.startsAt - b.startsAt);
}

const DEFAULT_REMINDER_STATE: TournamentReminderState = {
  enabledIds: ['daily_club_baloot_semi', 'daily_club_tarneeb_final'],
  leadMinutes: 5,
  firedKeys: [],
  registeredIds: [],
  browserNotifyOptIn: false,
};

export function loadTournamentReminderState(): TournamentReminderState {
  try {
    const raw = localStorage.getItem(REMINDER_KEY);
    if (!raw) return DEFAULT_REMINDER_STATE;
    const parsed = JSON.parse(raw) as Partial<TournamentReminderState>;
    const lead: ReminderLeadMinutes =
      parsed.leadMinutes === 1 || parsed.leadMinutes === 2 || parsed.leadMinutes === 5
        ? parsed.leadMinutes
        : 5;
    return {
      enabledIds: Array.isArray(parsed.enabledIds) ? parsed.enabledIds.filter((s) => typeof s === 'string') : DEFAULT_REMINDER_STATE.enabledIds,
      leadMinutes: lead,
      firedKeys: Array.isArray(parsed.firedKeys) ? parsed.firedKeys.slice(-80) : [],
      registeredIds: Array.isArray(parsed.registeredIds) ? parsed.registeredIds.filter((s) => typeof s === 'string') : [],
      browserNotifyOptIn: Boolean(parsed.browserNotifyOptIn),
    };
  } catch {
    return DEFAULT_REMINDER_STATE;
  }
}

export function saveTournamentReminderState(next: TournamentReminderState): void {
  try {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  emitDailyTournamentUpdate();
}

export function toggleTournamentReminder(id: string): TournamentReminderState {
  const curr = loadTournamentReminderState();
  const exists = curr.enabledIds.includes(id);
  const next: TournamentReminderState = {
    ...curr,
    enabledIds: exists ? curr.enabledIds.filter((x) => x !== id) : [...curr.enabledIds, id],
  };
  saveTournamentReminderState(next);
  return next;
}

export function toggleTournamentRegistration(id: string): TournamentReminderState {
  const curr = loadTournamentReminderState();
  const exists = curr.registeredIds.includes(id);
  const next: TournamentReminderState = {
    ...curr,
    registeredIds: exists ? curr.registeredIds.filter((x) => x !== id) : [...curr.registeredIds, id],
    enabledIds: exists ? curr.enabledIds : Array.from(new Set([...curr.enabledIds, id])),
  };
  saveTournamentReminderState(next);
  return next;
}

export function setReminderLeadMinutes(leadMinutes: ReminderLeadMinutes): TournamentReminderState {
  const curr = loadTournamentReminderState();
  const next: TournamentReminderState = { ...curr, leadMinutes };
  saveTournamentReminderState(next);
  return next;
}

export function markReminderFired(key: string): void {
  const curr = loadTournamentReminderState();
  if (curr.firedKeys.includes(key)) return;
  saveTournamentReminderState({
    ...curr,
    firedKeys: [...curr.firedKeys, key].slice(-80),
  });
}

export function emitDailyTournamentUpdate(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
}

export function subscribeDailyTournamentUpdates(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onEvt = () => cb();
  window.addEventListener(UPDATE_EVENT, onEvt);
  window.addEventListener('storage', onEvt);
  return () => {
    window.removeEventListener(UPDATE_EVENT, onEvt);
    window.removeEventListener('storage', onEvt);
  };
}

export function triggerReminderPreview(tournament?: DailyClubTournamentItem): void {
  if (typeof window === 'undefined') return;
  const target =
    tournament ||
    getAllDailyClubTournaments().find((t) => t.isDecisive) ||
    getAllDailyClubTournaments()[0];
  if (!target) return;
  window.dispatchEvent(
    new CustomEvent<TournamentReminderAlert>(PREVIEW_EVENT, {
      detail: {
        key: `preview_${Date.now()}`,
        tournament: target,
        stageLabel: 'معاينة تذكير قبل المباراة الحاسمة',
        remainingMs: Math.max(60 * 1000, target.startsAt - Date.now()),
        isPreview: true,
      },
    })
  );
}

export function subscribeReminderPreview(cb: (alert: TournamentReminderAlert) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onEvt = (e: Event) => {
    const detail = (e as CustomEvent<TournamentReminderAlert>).detail;
    if (detail) cb(detail);
  };
  window.addEventListener(PREVIEW_EVENT, onEvt);
  return () => window.removeEventListener(PREVIEW_EVENT, onEvt);
}

export function maybeShowBrowserNotification(title: string, body: string): void {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const state = loadTournamentReminderState();
    if (!state.browserNotifyOptIn || Notification.permission !== 'granted') return;
    // Silent visual notification only
    new Notification(title, { body, silent: true, tag: 'alfa-daily-tournament' });
  } catch {
    // ignore unsupported contexts
  }
}

export function formatTimeRemainingAr(ms: number): string {
  if (ms <= 0) return 'بدأت الآن';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

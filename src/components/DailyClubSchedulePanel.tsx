import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Layers,
  Play,
  PlusCircle,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { GAMES } from '../data/gamesCatalog';
import { toArabicDigits } from '../utils/storage';
import { ActiveCompetitiveSession } from '../types/social';
import {
  AllowedDurationMinutes,
  DEFAULT_MATCH_DURATION,
  DEFAULT_ROUNDS_COUNT,
  MatchRulesPicker,
} from './MatchRulesPicker';
import {
  DailyClubTournamentItem,
  ReminderLeadMinutes,
  formatTimeRemainingAr,
  getAllDailyClubTournaments,
  loadTournamentReminderState,
  saveCustomDailyTournament,
  saveTournamentReminderState,
  setReminderLeadMinutes,
  subscribeDailyTournamentUpdates,
  toggleTournamentRegistration,
  toggleTournamentReminder,
  triggerReminderPreview,
} from '../utils/tournamentSchedule';

interface DailyClubSchedulePanelProps {
  activeClubName?: string;
  onLaunchGame: (gameId: string, session: ActiveCompetitiveSession) => void;
}

type ScheduleFilter = 'all' | 'decisive' | 'reminded' | 'open';

const LEAD_OPTIONS: { value: ReminderLeadMinutes; label: string }[] = [
  { value: 5, label: 'قبل ٥ د' },
  { value: 2, label: 'قبل دقيقتين' },
  { value: 1, label: 'قبل دقيقة' },
];

export const DailyClubSchedulePanel: React.FC<DailyClubSchedulePanelProps> = ({
  activeClubName = 'نادي فرسان ألفا',
  onLaunchGame,
}) => {
  const [tournaments, setTournaments] = useState<DailyClubTournamentItem[]>(() =>
    getAllDailyClubTournaments()
  );
  const [reminders, setReminders] = useState(() => loadTournamentReminderState());
  const [filter, setFilter] = useState<ScheduleFilter>('all');
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create Daily Club Tournament form states
  const [newTitle, setNewTitle] = useState('');
  const [newGameId, setNewGameId] = useState('baloot');
  const [newStage, setNewStage] = useState('نصف النهائي الحاسم');
  const [newIsDecisive, setNewIsDecisive] = useState(true);
  const [newStartsInMin, setNewStartsInMin] = useState(15);
  const [newPrize, setNewPrize] = useState(3200);
  const [newStake, setNewStake] = useState(150);
  const [newMaxPlayers, setNewMaxPlayers] = useState(16);
  const [newRoundsCount, setNewRoundsCount] = useState(DEFAULT_ROUNDS_COUNT);
  const [newDurationMinutes, setNewDurationMinutes] =
    useState<AllowedDurationMinutes>(DEFAULT_MATCH_DURATION);

  const [browserNoticeFeedback, setBrowserNoticeFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setTournaments(getAllDailyClubTournaments());
      setReminders(loadTournamentReminderState());
    };
    const unsubscribe = subscribeDailyTournamentUpdates(sync);
    const tick = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => {
      unsubscribe();
      window.clearInterval(tick);
    };
  }, []);

  const gameTitleById = useMemo(() => {
    const map = new Map<string, string>();
    GAMES.forEach((g) => map.set(g.id, g.title));
    return map;
  }, []);

  const featuredGames = useMemo(
    () =>
      GAMES.filter((g) =>
        [
          'baloot',
          'banakil',
          'tarneeb',
          'trix',
          'hand_rummy',
          'uno',
          'kout_bo_6',
          'chess',
          'dominoes',
          'backgammon',
          'ludo',
          'basra',
        ].includes(g.id)
      ),
    []
  );

  const filtered = useMemo(() => {
    return tournaments.filter((item) => {
      if (filter === 'decisive') return item.isDecisive;
      if (filter === 'reminded') return reminders.enabledIds.includes(item.id);
      if (filter === 'open') return item.registeredCount < item.maxParticipants;
      return true;
    });
  }, [filter, reminders.enabledIds, tournaments]);

  const nextDecisive = useMemo(() => {
    return tournaments.find((t) => t.isDecisive && t.startsAt > nowTs - 2 * 60 * 1000) || tournaments[0];
  }, [nowTs, tournaments]);

  const handleToggleBrowserNotify = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNoticeFeedback('إشعارات المتصفح غير مدعومة هنا — التذكيرات المرئية داخل المنصة مفعّلة.');
      return;
    }
    if (reminders.browserNotifyOptIn) {
      const next = { ...reminders, browserNotifyOptIn: false };
      saveTournamentReminderState(next);
      setReminders(next);
      setBrowserNoticeFeedback('تم إيقاف إشعارات المتصفح والاعتماد على التذكير داخل المنصة فقط.');
      return;
    }
    try {
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm === 'granted') {
        const next = { ...reminders, browserNotifyOptIn: true };
        saveTournamentReminderState(next);
        setReminders(next);
        setBrowserNoticeFeedback('تم تفعيل إشعارات المتصفح الصامتة بنجاح.');
      } else {
        setBrowserNoticeFeedback('لم يتم منح إذن المتصفح — ستصلك التذكيرات المرئية داخل المنصة.');
      }
    } catch {
      setBrowserNoticeFeedback('ستصلك التذكيرات المرئية الصامتة داخل المنصة.');
    }
  };

  const handleCreateDailyTournament = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomDailyTournament({
      title: newTitle || `بطولة ${gameTitleById.get(newGameId) || 'الأندية'} اليومية`,
      gameId: newGameId,
      clubLabel: activeClubName,
      roundStage: newStage,
      isDecisive: newIsDecisive,
      startsInMinutes: newStartsInMin,
      prizeTokens: newPrize,
      entryStake: newStake,
      roundsCount: newRoundsCount,
      durationMinutes: newDurationMinutes,
      maxParticipants: newMaxPlayers,
    });
    setNewTitle('');
    setShowCreateForm(false);
  };

  const handleEnterMatch = (item: DailyClubTournamentItem) => {
    onLaunchGame(item.gameId, {
      kind: 'tournament',
      id: item.id,
      title: item.title,
      gameId: item.gameId,
      subtitle: `${item.clubLabel} · ${item.roundStage}`,
      stake: item.entryStake,
      roundsCount: item.roundsCount,
      durationMinutes: item.durationMinutes,
    });
  };

  return (
    <section
      dir="rtl"
      className="rounded-2xl border border-[#D99B26]/30 bg-gradient-to-b from-[#171B22] via-[#12161C] to-[#0E1116] p-4 sm:p-5 space-y-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/8 pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#F5C542] text-xs font-extrabold">
            <CalendarClock className="w-4 h-4" />
            <span>جدول البطولات اليومية للأندية والتنبيهات الصامتة</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 flex-wrap">
            <span>مباريات اليوم والمواجهات الحاسمة</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
              {toArabicDigits(tournaments.length)} بطولات
            </span>
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => triggerReminderPreview(nextDecisive)}
            className="h-9 px-3 rounded-xl border border-[#D99B26]/40 bg-[#D99B26]/12 hover:bg-[#D99B26]/22 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>معاينة تذكير</span>
          </button>

          <button
            type="button"
            onClick={handleToggleBrowserNotify}
            className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              reminders.browserNotifyOptIn
                ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
                : 'border-white/12 bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{reminders.browserNotifyOptIn ? 'تنبيه المتصفح مفعّل' : 'تفعيل تنبيه المتصفح'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="h-9 px-3.5 rounded-xl bg-gradient-to-l from-[#5B4CE6] to-[#4338CA] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(79,70,229,0.35)] transition-all"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{showCreateForm ? 'إغلاق النموذج' : 'جدولة بطولة نادي'}</span>
          </button>
        </div>
      </div>

      {browserNoticeFeedback && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{browserNoticeFeedback}</span>
          <button
            type="button"
            onClick={() => setBrowserNoticeFeedback(null)}
            className="text-emerald-300/80 hover:text-white font-bold"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Next Decisive Match Highlight Banner */}
      {nextDecisive && (
        <div className="rounded-xl border border-[#F5C542]/35 bg-gradient-to-l from-[#2A200E]/90 via-[#1B1914] to-[#111722] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#D99B26]/20 border border-[#F5C542]/45 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-[#FDE68A]" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/45 text-rose-200">
                  المباراة الحاسمة القادمة
                </span>
                <span className="text-[11px] text-slate-300 font-bold">{nextDecisive.roundStage}</span>
              </div>
              <div className="text-sm sm:text-base font-black text-white">{nextDecisive.title}</div>
              <div className="text-[11px] text-slate-300 flex items-center gap-3 flex-wrap">
                <span>{gameTitleById.get(nextDecisive.gameId) || nextDecisive.gameId}</span>
                <span className="inline-flex items-center gap-1 text-[#FDE68A]">
                  <Layers className="w-3 h-3" />
                  {toArabicDigits(nextDecisive.roundsCount)} جولات
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Clock className="w-3 h-3" />
                  {toArabicDigits(nextDecisive.durationMinutes)} دقيقة
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-left px-3 py-1.5 rounded-xl bg-black/45 border border-[#F5C542]/30">
              <div className="text-[10px] text-slate-400">تبدأ خلال</div>
              <div className="font-mono text-base font-black text-[#FDE68A] tabular-nums">
                {formatTimeRemainingAr(nextDecisive.startsAt - nowTs)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleEnterMatch(nextDecisive)}
              className="h-10 px-4 rounded-xl bg-gradient-to-l from-[#D99B26] to-[#B47A14] hover:brightness-110 text-[#111317] text-xs font-black inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(217,155,38,0.35)]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>دخول الآن</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Create Custom Daily Club Tournament Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateDailyTournament}
          className="rounded-xl border border-[#5B4CE6]/40 bg-[#0F131A]/95 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-white inline-flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#F5C542]" />
              <span>إنشاء بطولة يومية للنادي</span>
            </h4>
            <span className="text-[11px] text-slate-400">عدد جولات حر • وقت ١٠/١٥/٢٠/٢٥/٣٠ دقيقة فقط</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300 font-bold block">عنوان البطولة</span>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثال: نهائي كأس الأندية المسائي"
                className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-bold block">اللعبة</span>
              <select
                value={newGameId}
                onChange={(e) => setNewGameId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white"
              >
                {featuredGames.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-bold block">المرحلة</span>
              <input
                value={newStage}
                onChange={(e) => setNewStage(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-bold block">تبدأ بعد (دقيقة)</span>
              <input
                type="number"
                min={1}
                max={1440}
                value={newStartsInMin}
                onChange={(e) => setNewStartsInMin(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-bold block">الجائزة (توكنز)</span>
              <input
                type="number"
                min={100}
                step={50}
                value={newPrize}
                onChange={(e) => setNewPrize(Math.max(100, Number(e.target.value) || 100))}
                className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white font-mono"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-300 font-bold block">رسوم الدخول</span>
                <input
                  type="number"
                  min={0}
                  step={25}
                  value={newStake}
                  onChange={(e) => setNewStake(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300 font-bold block">المقاعد</span>
                <input
                  type="number"
                  min={4}
                  max={64}
                  value={newMaxPlayers}
                  onChange={(e) => setNewMaxPlayers(Math.min(64, Math.max(4, Number(e.target.value) || 8)))}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#161D27] border border-white/12 text-white font-mono"
                />
              </label>
            </div>
          </div>

          <MatchRulesPicker
            compact
            roundsCount={newRoundsCount}
            durationMinutes={newDurationMinutes}
            onChangeRounds={setNewRoundsCount}
            onChangeDuration={setNewDurationMinutes}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={newIsDecisive}
                onChange={(e) => setNewIsDecisive(e.target.checked)}
                className="accent-rose-500 w-4 h-4 rounded"
              />
              <span>تصنيف كمباراة حاسمة (تنبيه مميز قبل البدء)</span>
            </label>

            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-gradient-to-l from-emerald-600 to-emerald-700 hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>حفظ وإضافة للجدول اليومي</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar & Reminder Lead Time */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'decisive', label: 'حاسمة ونهائية' },
              { id: 'reminded', label: 'مفعّل التذكير' },
              { id: 'open', label: 'مفتوح للتسجيل' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-8 px-3 rounded-lg border text-xs font-bold transition-colors ${
                filter === tab.id
                  ? 'bg-[#D99B26]/20 border-[#F5C542] text-[#FDE68A]'
                  : 'bg-[#171C24] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
          <span className="text-slate-400 font-bold inline-flex items-center gap-1">
            <Bell className="w-3 h-3 text-[#F5C542]" />
            التنبيه:
          </span>
          {LEAD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setReminders(setReminderLeadMinutes(opt.value))}
              className={`h-7 px-2.5 rounded-lg border font-bold transition-colors ${
                reminders.leadMinutes === opt.value
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-[#171C24] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tournament Timeline Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((item) => {
          const remainingMs = item.startsAt - nowTs;
          const isStarted = remainingMs <= 0;
          const isUrgent = !isStarted && remainingMs <= reminders.leadMinutes * 60 * 1000;
          const isReminded = reminders.enabledIds.includes(item.id);
          const isRegistered = reminders.registeredIds.includes(item.id);
          const countShown = Math.min(item.maxParticipants, item.registeredCount + (isRegistered && !item.isCustom ? 1 : 0));
          const progressPct = Math.min(100, Math.round((countShown / Math.max(1, item.maxParticipants)) * 100));

          return (
            <article
              key={item.id}
              className={`rounded-xl border p-3.5 flex flex-col gap-3 transition-colors ${
                item.isDecisive
                  ? 'border-[#F5C542]/35 bg-gradient-to-br from-[#1C1A15] via-[#15181E] to-[#11151B]'
                  : 'border-white/10 bg-[#141820]'
              } ${isUrgent ? 'ring-1 ring-rose-400/50' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.isDecisive && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 inline-flex items-center gap-1">
                        <Flame className="w-2.5 h-2.5" />
                        مباراة حاسمة
                      </span>
                    )}
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/8 text-slate-300">
                      {item.roundStage}
                    </span>
                    {item.isCustom && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#5B4CE6]/25 border border-[#8B80F9]/40 text-indigo-200">
                        خاصة
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-black text-white truncate">{item.title}</h4>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <Shield className="w-3 h-3 text-[#F5C542]" />
                      {item.clubLabel}
                    </span>
                    <span>•</span>
                    <span>{gameTitleById.get(item.gameId) || item.gameId}</span>
                  </div>
                </div>

                <div
                  className={`px-2.5 py-1.5 rounded-lg border text-left shrink-0 ${
                    isStarted
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                      : isUrgent
                        ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                        : 'bg-black/40 border-white/12 text-[#FDE68A]'
                  }`}
                >
                  <div className="text-[9px] text-slate-300/80">{isStarted ? 'الحالة' : 'متبقي'}</div>
                  <div className="font-mono text-xs font-black tabular-nums">
                    {formatTimeRemainingAr(remainingMs)}
                  </div>
                </div>
              </div>

              {/* Specs chips */}
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                <span className="px-2 py-1 rounded-lg bg-[#D99B26]/14 border border-[#D99B26]/30 text-[#FDE68A] inline-flex items-center gap-1">
                  <Coins className="w-3 h-3" />
                  {toArabicDigits(item.prizeTokens.toLocaleString())}
                </span>
                <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200 inline-flex items-center gap-1">
                  <Layers className="w-3 h-3 text-[#F3CB6E]" />
                  {toArabicDigits(item.roundsCount)} جولات
                </span>
                <span className="px-2 py-1 rounded-lg bg-emerald-500/12 border border-emerald-400/30 text-emerald-200 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {toArabicDigits(item.durationMinutes)}د
                </span>
                <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                  رسوم: {toArabicDigits(item.entryStake)}
                </span>
              </div>

              {/* Seat occupancy bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    المسجلون: {toArabicDigits(countShown)} / {toArabicDigits(item.maxParticipants)}
                  </span>
                  <span className="font-mono">{toArabicDigits(progressPct)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.isDecisive
                        ? 'bg-gradient-to-l from-[#F5C542] to-rose-500'
                        : 'bg-gradient-to-l from-emerald-400 to-emerald-600'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReminders(toggleTournamentRegistration(item.id))}
                  className={`flex-1 h-8 rounded-lg border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-colors ${
                    isRegistered
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                      : 'bg-white/6 hover:bg-white/12 border-white/12 text-white'
                  }`}
                >
                  {isRegistered ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>مسجّل</span>
                    </>
                  ) : (
                    <span>تسجيل المقعد</span>
                  )}
                </button>

                <button
                  type="button"
                  aria-label={isReminded ? 'إيقاف التذكير' : 'تفعيل التذكير'}
                  onClick={() => setReminders(toggleTournamentReminder(item.id))}
                  className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                    isReminded
                      ? 'bg-[#D99B26]/22 border-[#F5C542] text-[#FDE68A]'
                      : 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-300'
                  }`}
                >
                  {isReminded ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{isReminded ? 'مفعّل' : 'تذكير'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleEnterMatch(item)}
                  className="h-8 px-3 rounded-lg bg-gradient-to-l from-[#5B4CE6] to-[#4338CA] hover:brightness-110 text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>دخول</span>
                </button>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="md:col-span-2 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
            لا توجد بطولات مطابقة لهذا الفلتر حالياً. جرّب اختيار «الكل» أو جدولة بطولة جديدة.
          </div>
        )}
      </div>
    </section>
  );
};

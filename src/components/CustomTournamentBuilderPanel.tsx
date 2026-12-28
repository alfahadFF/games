import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Copy,
  Crown,
  Flame,
  Lock,
  Medal,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Shuffle,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GAMES } from '../data/gamesCatalog';
import { ActiveCompetitiveSession } from '../types/social';
import {
  CustomTournament,
  CustomTournamentFormat,
  CustomTournamentVisibility,
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_STATUS_META,
} from '../types/customTournament';
import {
  GeneratedMatchDraft,
  buildFormattedScheduleSummary,
  buildTournamentSchedule,
  createCustomTournament,
  deleteCustomTournament,
  fetchCustomTournamentsCloud,
  getActiveUid,
  getSeededSampleCustomTournaments,
  joinCustomTournament,
  loadLocalCustomTournaments,
  recordCustomTournamentMatchResult,
  subscribeLocalCustomTournaments,
  updateCustomTournamentScheduleTime,
} from '../services/customTournamentService';
import { buildInviteLink } from '../utils/socialStorage';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import {
  AllowedDurationMinutes,
  DEFAULT_MATCH_DURATION,
  DEFAULT_ROUNDS_COUNT,
  MatchRulesPicker,
} from './MatchRulesPicker';

interface CustomTournamentBuilderPanelProps {
  playerName: string;
  activeClubName?: string;
  clubMemberNames?: string[];
  friendNames?: string[];
  onLaunchGame: (gameId: string, session: ActiveCompetitiveSession) => void;
  onAwardPrizeTokens?: (amount: number, title: string) => void;
}

type BuilderStep = 'basics' | 'prizes' | 'schedule';
type ListFilter = 'all' | 'open' | 'active' | 'completed' | 'mine';

const QUICK_GAMES = [
  'baloot',
  'tarneeb',
  'trix',
  'hand_rummy',
  'uno',
  'banakil',
  'kout_bo_6',
  'chess',
  'dominoes',
  'ludo',
  'backgammon',
  'basra',
];

const CHALLENGER_POOL = [
  'سلمان المطيري',
  'ريم السبيعي',
  'طارق الشمري',
  'لجين القحطاني',
  'ماجد الدوسري',
  'شهد الغامدي',
  'تركي العتيبي',
  'ياسمين الحربي',
  'بدر الزهراني',
  'مها الشهراني',
  'فهد العنزي',
  'نورة التميمي',
  'فيصل القحطاني',
  'سارة السليم',
  'عبدالله الخالدي',
  'دلال الماجد',
];

const PRIZE_PRESETS = [
  { id: 'friendly', label: 'ودية', first: 600, second: 300, third: 100, note: 'وسام المركز الأول' },
  { id: 'elite', label: 'النخبة', first: 3000, second: 1500, third: 750, note: 'كأس ذهبي + إطار بروفايل' },
  { id: 'grand', label: 'كأس الكبرى', first: 10000, second: 5000, third: 2500, note: 'كأس الأبطال + لقب حصري' },
  { id: 'legend', label: 'الأسطورية', first: 25000, second: 12000, third: 6000, note: 'تاج الأسطورة + درع النادي' },
];

const SPLIT_RATIOS = [
  { label: '٦٠٪ / ٢٥٪ / ١٥٪', r1: 0.6, r2: 0.25, r3: 0.15 },
  { label: '٥٥٪ / ٣٠٪ / ١٥٪', r1: 0.55, r2: 0.3, r3: 0.15 },
  { label: '٧٠٪ / ٢٠٪ / ١٠٪', r1: 0.7, r2: 0.2, r3: 0.1 },
];

function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocalValue(val: string, fallbackMs: number): number {
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) && parsed > 1700000000000 ? parsed : fallbackMs;
}

function formatArabicDateTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString('ar-SA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const CustomTournamentBuilderPanel: React.FC<CustomTournamentBuilderPanelProps> = ({
  playerName,
  activeClubName = 'نادي فرسان ألفا',
  clubMemberNames = [],
  friendNames = [],
  onLaunchGame,
  onAwardPrizeTokens,
}) => {
  const [tournaments, setTournaments] = useState<CustomTournament[]>(() =>
    getSeededSampleCustomTournaments(playerName)
  );
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [filter, setFilter] = useState<ListFilter>('all');
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderStep, setBuilderStep] = useState<BuilderStep>('basics');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const seeded = getSeededSampleCustomTournaments(playerName);
    return seeded[0]?.id ?? null;
  });
  const [selectedRoundByTid, setSelectedRoundByTid] = useState<Record<string, number>>({});
  const [editingMatchKey, setEditingMatchKey] = useState<string | null>(null);
  const [editingMatchTime, setEditingMatchTime] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Builder State — Step 1: Basics & Game
  const [title, setTitle] = useState('بطولة تحدي الأبطال المخصصة');
  const [description, setDescription] = useState('');
  const [gameId, setGameId] = useState('baloot');
  const [format, setFormat] = useState<CustomTournamentFormat>('knockout');
  const [visibility, setVisibility] = useState<CustomTournamentVisibility>('public');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [entryStake, setEntryStake] = useState(200);
  const [roundsCount, setRoundsCount] = useState(DEFAULT_ROUNDS_COUNT);
  const [durationMinutes, setDurationMinutes] =
    useState<AllowedDurationMinutes>(DEFAULT_MATCH_DURATION);

  // Builder State — Step 2: Prizes
  const [firstPrizeTokens, setFirstPrizeTokens] = useState(3000);
  const [secondPrizeTokens, setSecondPrizeTokens] = useState(1500);
  const [thirdPrizeTokens, setThirdPrizeTokens] = useState(750);
  const [bonusPrizeNote, setBonusPrizeNote] = useState('كأس ذهبي + وسام البطل الحصري');

  // Builder State — Step 3: Schedule & Participants
  const [startsAtMs, setStartsAtMs] = useState<number>(() => Date.now() + 30 * 60 * 1000);
  const [scheduleIntervalMin, setScheduleIntervalMin] = useState(30);
  const [participantNames, setParticipantNames] = useState<string[]>(() => {
    const base = [playerName || 'أنت'];
    const pool = [...clubMemberNames, ...friendNames, ...CHALLENGER_POOL];
    pool.forEach((n) => {
      if (base.length < 8 && n.trim() && !base.includes(n.trim())) {
        base.push(n.trim());
      }
    });
    return base;
  });
  const [newParticipantInput, setNewParticipantInput] = useState('');
  const [previewMatches, setPreviewMatches] = useState<GeneratedMatchDraft[]>([]);

  const totalPrizePool = firstPrizeTokens + secondPrizeTokens + thirdPrizeTokens;
  const activeUid = getActiveUid();

  const gameById = useMemo(() => {
    const map = new Map<string, (typeof GAMES)[number]>();
    GAMES.forEach((g) => map.set(g.id, g));
    return map;
  }, []);

  const quickGameItems = useMemo(
    () => QUICK_GAMES.map((id) => gameById.get(id)).filter(Boolean) as (typeof GAMES)[number][],
    [gameById]
  );

  // Initial sync & local event subscription
  useEffect(() => {
    let mounted = true;
    const syncLocal = () => {
      if (mounted) setTournaments(loadLocalCustomTournaments());
    };
    const unsubLocal = subscribeLocalCustomTournaments(syncLocal);
    setLoadingCloud(true);
    fetchCustomTournamentsCloud()
      .then((list) => {
        if (mounted && list.length > 0) setTournaments(list);
      })
      .finally(() => {
        if (mounted) setLoadingCloud(false);
      });
    return () => {
      mounted = false;
      unsubLocal();
    };
  }, []);

  // Auto-regenerate preview schedule when core schedule inputs change
  const regeneratePreview = useCallback(
    (shuffle = false) => {
      const next = buildTournamentSchedule({
        format,
        maxPlayers,
        participantNames,
        startsAtMs,
        scheduleIntervalMin,
        shuffle,
      });
      setPreviewMatches(next);
    },
    [format, maxPlayers, participantNames, startsAtMs, scheduleIntervalMin]
  );

  useEffect(() => {
    regeneratePreview(false);
  }, [regeneratePreview]);

  const showNotice = useCallback((kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }, []);

  const applySplitRatio = (r1: number, r2: number, r3: number) => {
    const pool = Math.max(100, totalPrizePool);
    const p1 = Math.round((pool * r1) / 10) * 10;
    const p2 = Math.round((pool * r2) / 10) * 10;
    const p3 = Math.max(0, Math.round((pool * r3) / 10) * 10);
    setFirstPrizeTokens(p1);
    setSecondPrizeTokens(p2);
    setThirdPrizeTokens(p3);
    sound.click();
  };

  const handleAddParticipant = () => {
    const name = newParticipantInput.trim().slice(0, 60);
    if (!name) return;
    if (participantNames.includes(name)) {
      showNotice('err', 'هذا المشارك مضاف بالفعل في القائمة.');
      return;
    }
    if (participantNames.length >= maxPlayers) {
      showNotice('err', `اكتمل الحد الأقصى (${toArabicDigits(maxPlayers)}) من المشاركين.`);
      return;
    }
    setParticipantNames((prev) => [...prev, name]);
    setNewParticipantInput('');
    sound.click();
  };

  const handleAutoFillParticipants = () => {
    const next = [...participantNames];
    const pool = [...clubMemberNames, ...friendNames, ...CHALLENGER_POOL];
    for (const candidate of pool) {
      if (next.length >= maxPlayers) break;
      const clean = candidate.trim();
      if (clean && !next.includes(clean)) {
        next.push(clean);
      }
    }
    setParticipantNames(next);
    sound.click();
  };

  const handleUpdatePreviewMatchTime = (idx: number, val: string) => {
    const nextMs = fromDateTimeLocalValue(val, previewMatches[idx]?.scheduledAtMs || startsAtMs);
    setPreviewMatches((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, scheduledAtMs: nextMs } : m))
    );
  };

  const handleUpdatePreviewMatchPlayer = (idx: number, side: 'playerA' | 'playerB', val: string) => {
    setPreviewMatches((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [side]: val.slice(0, 60) } : m))
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setBuilderStep('basics');
      showNotice('err', 'أدخل اسماً واضحاً للبطولة (حرفان على الأقل).');
      return;
    }
    setSaving(true);
    try {
      const created = await createCustomTournament({
        title: title.trim(),
        description: description.trim(),
        gameId,
        format,
        visibility,
        maxPlayers,
        entryStake,
        roundsCount,
        durationMinutes,
        firstPrizeTokens,
        secondPrizeTokens,
        thirdPrizeTokens,
        bonusPrizeNote,
        startsAtMs,
        scheduleIntervalMin,
        participantNames,
        creatorName: playerName || 'منظّم ألفا',
        creatorClubName: activeClubName,
        customMatches: previewMatches,
      });
      setTournaments(loadLocalCustomTournaments());
      setExpandedId(created.id);
      setShowBuilder(false);
      setBuilderStep('basics');
      setTitle('بطولة تحدي الأبطال المخصصة');
      setDescription('');
      sound.roomReady();
      showNotice(
        'ok',
        created.syncedToCloud
          ? `تم إطلاق "${created.title}" ومزامنتها سحابياً بنجاح (${created.code}).`
          : `تم إنشاء "${created.title}" وجدولتها محلياً بنجاح (${created.code}).`
      );
    } catch {
      showNotice('err', 'تعذّر حفظ البطولة حالياً، يرجى المحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
    setLoadingCloud(true);
    try {
      const list = await fetchCustomTournamentsCloud();
      setTournaments(list);
    } finally {
      setLoadingCloud(false);
    }
  };

  const handleJoin = async (trn: CustomTournament) => {
    try {
      const updated = await joinCustomTournament(trn, playerName || 'لاعب ألفا', activeClubName);
      setTournaments((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      sound.playerJoined(true);
      showNotice('ok', `تم تسجيلك في "${trn.title}" بنجاح!`);
    } catch {
      showNotice('err', 'تعذّر إتمام الانضمام، ربما اكتملت المقاعد أو انتهى التسجيل.');
    }
  };

  const handleRecordWinner = async (trn: CustomTournament, matchId: string, winnerName: string) => {
    const target = trn.matches.find((m) => m.id === matchId);
    if (!target) return;
    const scoreA = winnerName === target.playerA ? Math.max(152, target.scoreA || 152) : Math.max(96, target.scoreA || 96);
    const scoreB = winnerName === target.playerB ? Math.max(152, target.scoreB || 152) : Math.max(96, target.scoreB || 96);
    try {
      const updated = await recordCustomTournamentMatchResult({
        tournament: trn,
        matchId,
        winnerName,
        scoreA,
        scoreB,
      });
      setTournaments((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      sound.click();
      if (updated.status === 'completed' && updated.championName) {
        sound.victory3DDecisive();
        if (updated.championName === playerName && onAwardPrizeTokens && updated.firstPrizeTokens > 0) {
          onAwardPrizeTokens(updated.firstPrizeTokens, `جائزة بطل ${updated.title}`);
        }
        showNotice('ok', `تُوج ${updated.championName} بطلاً لـ "${updated.title}"!`);
      } else {
        showNotice('ok', `تم اعتماد فوز ${winnerName} وتحديث الجدول تلقائياً.`);
      }
    } catch {
      showNotice('err', 'لا تملك صلاحية تعديل نتائج هذه البطولة.');
    }
  };

  const handleSaveMatchTime = async (trn: CustomTournament, matchId: string) => {
    const ms = fromDateTimeLocalValue(editingMatchTime, trn.startsAtMs);
    const updated = await updateCustomTournamentScheduleTime({
      tournament: trn,
      matchId,
      scheduledAtMs: ms,
    });
    setTournaments((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setEditingMatchKey(null);
    sound.click();
    showNotice('ok', 'تم تحديث موعد المباراة بنجاح.');
  };

  const handleDelete = async (trn: CustomTournament) => {
    try {
      await deleteCustomTournament(trn);
      setTournaments((prev) => prev.filter((t) => t.id !== trn.id));
      setConfirmDeleteId(null);
      showNotice('ok', 'تم حذف البطولة.');
    } catch {
      showNotice('err', 'لا يمكن حذف هذه البطولة حالياً.');
    }
  };

  const copyText = (key: string, text: string, msg: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    sound.click();
    showNotice('ok', msg);
    window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2200);
  };

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (filter === 'open') return t.status === 'open';
      if (filter === 'active') return t.status === 'active';
      if (filter === 'completed') return t.status === 'completed';
      if (filter === 'mine') {
        return (
          t.creatorUid === activeUid ||
          t.creatorName === playerName ||
          t.participants.some((p) => p.uid === activeUid || p.displayName === playerName)
        );
      }
      return true;
    });
  }, [activeUid, filter, playerName, tournaments]);

  const p1Pct = totalPrizePool > 0 ? Math.round((firstPrizeTokens / totalPrizePool) * 100) : 0;
  const p2Pct = totalPrizePool > 0 ? Math.round((secondPrizeTokens / totalPrizePool) * 100) : 0;
  const p3Pct = totalPrizePool > 0 ? Math.max(0, 100 - p1Pct - p2Pct) : 0;

  return (
    <section
      dir="rtl"
      className="space-y-5"
    >
      {/* Top Banner Header */}
      <div className="rounded-2xl border border-[#D99B26]/30 bg-gradient-to-l from-[#181D25] via-[#131820] to-[#0E1217] p-4 sm:p-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#F5C542] text-xs font-extrabold">
            <Trophy className="w-4 h-4" />
            <span>استوديو البطولات الجماعية المخصصة</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-white">
            أنشئ بطولتك الخاصة وحدّد الجوائز وجدول المباريات
          </h3>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            صمّم بطولات خروج المغلوب أو الدوري أو النظام السويسري أو الفرق الثنائية، مع توزيع جوائز المراكز الثلاثة وجدول مواعيد تلقائي قابل للتعديل والمشاركة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingCloud}
            className="h-10 px-3.5 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.click();
              setShowBuilder((v) => !v);
            }}
            className="h-10 px-4 rounded-xl bg-gradient-to-l from-[#F5C542] to-[#D99B26] hover:brightness-110 text-[#0B1117] text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(217,155,38,0.35)] transition-all"
          >
            {showBuilder ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showBuilder ? 'إغلاق المنشئ' : 'إنشاء بطولة مخصصة'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 ${
            feedback.kind === 'ok'
              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-75 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Step Creation Studio */}
      {showBuilder && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-2xl border border-[#F5C542]/35 bg-[#12171F] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
        >
          {/* Step Tabs */}
          <div className="grid grid-cols-3 border-b border-white/10 bg-[#0D1218]">
            {(
              [
                { id: 'basics', step: '١', label: 'الإعدادات واللعبة', icon: Trophy },
                { id: 'prizes', step: '٢', label: 'توزيع الجوائز', icon: Coins },
                { id: 'schedule', step: '٣', label: 'جدول المباريات', icon: CalendarClock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = builderStep === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    sound.tabSlide();
                    setBuilderStep(tab.id);
                  }}
                  className={`py-3.5 px-2 sm:px-4 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                    active
                      ? 'border-[#F5C542] text-[#FDE68A] bg-[#D99B26]/10'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center font-black ${
                      active ? 'bg-[#F5C542] text-[#0B1117]' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {tab.step}
                  </span>
                  <Icon className="w-3.5 h-3.5 hidden sm:block" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {/* STEP 1: Basics, Game & Rules */}
            {builderStep === 'basics' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">اسم البطولة *</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: كأس الجمعة الكبير للبلوت"
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0F15] border border-white/12 text-white text-sm focus:border-[#F5C542] outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">وصف مختصر (اختياري)</label>
                    <input
                      type="text"
                      maxLength={260}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="قواعد إضافية، طريقة التسليم، أو رسالة للمشاركين..."
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0F15] border border-white/12 text-white text-sm focus:border-[#F5C542] outline-none"
                    />
                  </div>
                </div>

                {/* Game Picker */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-200">اختر اللعبة الجماعية</label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickGameItems.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setGameId(g.id);
                          sound.click();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          gameId === g.id
                            ? 'border-[#F5C542] bg-[#D99B26]/20 text-[#FDE68A]'
                            : 'border-white/10 bg-[#0A0F15] text-slate-300 hover:text-white'
                        }`}
                      >
                        {g.title}
                      </button>
                    ))}
                  </div>
                  <select
                    value={gameId}
                    onChange={(e) => setGameId(e.target.value)}
                    className="w-full sm:w-80 h-10 px-3 rounded-xl bg-[#0A0F15] border border-white/12 text-white text-xs"
                  >
                    {GAMES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {toArabicDigits(g.number)}. {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Format Cards */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-200">نظام البطولة</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {(Object.keys(TOURNAMENT_FORMAT_META) as CustomTournamentFormat[]).map((fmt) => {
                      const meta = TOURNAMENT_FORMAT_META[fmt];
                      const active = format === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setFormat(fmt);
                            sound.click();
                          }}
                          className={`text-right rounded-xl border p-3 transition-all space-y-1 ${
                            active
                              ? 'border-[#F5C542] bg-[#D99B26]/14 shadow-[0_0_20px_rgba(217,155,38,0.16)]'
                              : 'border-white/10 bg-[#0A0F15] hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-black text-white flex items-center justify-between">
                            <span>{meta.shortLabel}</span>
                            {active && <Check className="w-3.5 h-3.5 text-[#F5C542]" />}
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {meta.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Players, Stake, Visibility */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">عدد اللاعبين / الفرق</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[4, 8, 16, 32].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => {
                            setMaxPlayers(count);
                            setParticipantNames((prev) => prev.slice(0, count));
                            sound.click();
                          }}
                          className={`h-9 rounded-lg text-xs font-black border transition-colors ${
                            maxPlayers === count
                              ? 'border-[#F5C542] bg-[#D99B26]/20 text-[#FDE68A]'
                              : 'border-white/10 bg-[#0A0F15] text-slate-300'
                          }`}
                        >
                          {toArabicDigits(count)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">رسوم الدخول (توكن)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step={10}
                        value={entryStake}
                        onChange={(e) => setEntryStake(Math.max(0, Math.min(100000, Number(e.target.value) || 0)))}
                        className="w-full h-9 px-3 rounded-lg bg-[#0A0F15] border border-white/12 text-white text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setEntryStake(0)}
                        className="h-9 px-2.5 rounded-lg border border-white/10 bg-[#0A0F15] text-[11px] text-emerald-300 font-bold shrink-0"
                      >
                        مجاني
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">الخصوصية</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setVisibility('public')}
                        className={`h-9 rounded-lg text-xs font-bold border transition-colors ${
                          visibility === 'public'
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/10 bg-[#0A0F15] text-slate-400'
                        }`}
                      >
                        عامة للجميع
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibility('private')}
                        className={`h-9 rounded-lg text-xs font-bold border inline-flex items-center justify-center gap-1 transition-colors ${
                          visibility === 'private'
                            ? 'border-[#F5C542]/50 bg-[#D99B26]/15 text-[#FDE68A]'
                            : 'border-white/10 bg-[#0A0F15] text-slate-400'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>خاصة بدعوة</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Strict Match Rules Picker */}
                <MatchRulesPicker
                  compact
                  roundsCount={roundsCount}
                  durationMinutes={durationMinutes}
                  onChangeRounds={setRoundsCount}
                  onChangeDuration={setDurationMinutes}
                />
              </div>
            )}

            {/* STEP 2: Prize Distribution */}
            {builderStep === 'prizes' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-200">باقات الجوائز السريعة</label>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {PRIZE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setFirstPrizeTokens(preset.first);
                          setSecondPrizeTokens(preset.second);
                          setThirdPrizeTokens(preset.third);
                          setBonusPrizeNote(preset.note);
                          sound.click();
                        }}
                        className="rounded-xl border border-white/12 hover:border-[#F5C542]/60 bg-[#0A0F15] p-3 text-right space-y-1 transition-colors"
                      >
                        <div className="text-xs font-black text-[#FDE68A]">{preset.label}</div>
                        <div className="text-sm font-mono font-black text-white">
                          {toArabicDigits(preset.first + preset.second + preset.third)} توكن
                        </div>
                        <div className="text-[11px] text-slate-400">{preset.note}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Proportional Bar & Live Total */}
                <div className="rounded-2xl border border-[#D99B26]/30 bg-[#0B1016] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-300">إجمالي مجموع الجوائز</div>
                    <div className="text-2xl font-black text-[#F5C542] tabular-nums">
                      {toArabicDigits(totalPrizePool)} <span className="text-sm text-amber-200">توكن</span>
                    </div>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden bg-white/5 flex">
                    <div
                      style={{ width: `${p1Pct}%` }}
                      className="bg-gradient-to-l from-[#FDE047] to-[#D99B26] transition-all duration-300"
                    />
                    <div
                      style={{ width: `${p2Pct}%` }}
                      className="bg-gradient-to-l from-slate-200 to-slate-400 transition-all duration-300"
                    />
                    <div
                      style={{ width: `${p3Pct}%` }}
                      className="bg-gradient-to-l from-amber-500 to-amber-800 transition-all duration-300"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex flex-wrap gap-3">
                      <span className="text-[#FDE68A] font-bold">الأول {toArabicDigits(p1Pct)}٪</span>
                      <span className="text-slate-200 font-bold">الثاني {toArabicDigits(p2Pct)}٪</span>
                      <span className="text-amber-500 font-bold">الثالث {toArabicDigits(p3Pct)}٪</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SPLIT_RATIOS.map((sr) => (
                        <button
                          key={sr.label}
                          type="button"
                          onClick={() => applySplitRatio(sr.r1, sr.r2, sr.r3)}
                          className="px-2 py-0.5 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 text-[11px] text-slate-200 font-bold"
                        >
                          {sr.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 1st / 2nd / 3rd Editable Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#F5C542]/40 bg-[#D99B26]/10 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-[#FDE68A] text-xs font-black">
                      <Crown className="w-4 h-4" />
                      <span>جائزة المركز الأول (البطل)</span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      step={50}
                      value={firstPrizeTokens}
                      onChange={(e) => setFirstPrizeTokens(Math.max(0, Math.min(500000, Number(e.target.value) || 0)))}
                      className="w-full h-10 px-3 rounded-lg bg-[#0A0F15] border border-[#F5C542]/40 text-white font-mono text-sm font-bold"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-300/30 bg-slate-400/10 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-slate-200 text-xs font-black">
                      <Medal className="w-4 h-4" />
                      <span>جائزة المركز الثاني (الوصيف)</span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={300000}
                      step={50}
                      value={secondPrizeTokens}
                      onChange={(e) => setSecondPrizeTokens(Math.max(0, Math.min(300000, Number(e.target.value) || 0)))}
                      className="w-full h-10 px-3 rounded-lg bg-[#0A0F15] border border-slate-300/30 text-white font-mono text-sm font-bold"
                    />
                  </div>

                  <div className="rounded-xl border border-amber-600/40 bg-amber-700/10 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-amber-400 text-xs font-black">
                      <Award className="w-4 h-4" />
                      <span>جائزة المركز الثالث</span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={200000}
                      step={50}
                      value={thirdPrizeTokens}
                      onChange={(e) => setThirdPrizeTokens(Math.max(0, Math.min(200000, Number(e.target.value) || 0)))}
                      className="w-full h-10 px-3 rounded-lg bg-[#0A0F15] border border-amber-600/35 text-white font-mono text-sm font-bold"
                    />
                  </div>
                </div>

                {/* Bonus Reward Note */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-200">
                    جوائز أو أوسمة إضافية (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={bonusPrizeNote}
                    onChange={(e) => setBonusPrizeNote(e.target.value)}
                    placeholder="مثال: كأس ذهبي + درع النادي + إطار ملف شخصي مميز"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0F15] border border-white/12 text-white text-xs sm:text-sm focus:border-[#F5C542] outline-none"
                  />
                </div>
              </div>
            )}

            {/* STEP 3: Schedule & Participants */}
            {builderStep === 'schedule' && (
              <div className="space-y-5">
                {/* Start Time & Interval */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">موعد انطلاق أول جولة</label>
                    <input
                      type="datetime-local"
                      value={toDateTimeLocalValue(startsAtMs)}
                      onChange={(e) => setStartsAtMs(fromDateTimeLocalValue(e.target.value, startsAtMs))}
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0F15] border border-white/12 text-white text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">الفاصل الزمني بين الجولات</label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { val: 15, label: '١٥ د' },
                        { val: 20, label: '٢٠ د' },
                        { val: 30, label: '٣٠ د' },
                        { val: 60, label: 'ساعة' },
                        { val: 1440, label: 'يوم' },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setScheduleIntervalMin(opt.val)}
                          className={`h-10 rounded-lg text-xs font-bold border transition-colors ${
                            scheduleIntervalMin === opt.val
                              ? 'border-[#F5C542] bg-[#D99B26]/20 text-[#FDE68A]'
                              : 'border-white/10 bg-[#0A0F15] text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Participants Manager */}
                <div className="rounded-xl border border-white/10 bg-[#0A0F15] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#F5C542]" />
                      <span>
                        قائمة المشاركين ({toArabicDigits(participantNames.length)} / {toArabicDigits(maxPlayers)})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAutoFillParticipants}
                        className="px-2.5 py-1 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 text-[11px] font-bold hover:bg-emerald-500/20"
                      >
                        تعبئة تلقائية
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          regeneratePreview(true);
                          sound.click();
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#F5C542]/40 bg-[#D99B26]/12 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>قرعة عشوائية</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={newParticipantInput}
                      onChange={(e) => setNewParticipantInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddParticipant();
                        }
                      }}
                      placeholder="أضف اسم لاعب أو فريق..."
                      className="flex-1 h-9 px-3 rounded-lg bg-[#12171F] border border-white/12 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddParticipant}
                      className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/18 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {participantNames.map((name, idx) => (
                      <span
                        key={`${name}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#151B24] border border-white/10 text-[11px] font-bold text-slate-200"
                      >
                        <span className="text-[#F5C542] font-mono">#{toArabicDigits(idx + 1)}</span>
                        <span>{name}</span>
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => setParticipantNames((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Editable Live Schedule Preview */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-white">
                      معاينة جدول المباريات ({toArabicDigits(previewMatches.length)} مباراة)
                    </span>
                    <span className="text-slate-400 text-[11px]">يمكنك تعديل الوقت أو أسماء المتنافسين مباشرة</span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pl-1">
                    {previewMatches.slice(0, 32).map((m, idx) => (
                      <div
                        key={`prev-${m.matchNumber}-${idx}`}
                        className="rounded-xl border border-white/10 bg-[#0A0F15] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-extrabold text-[#F5C542]">
                            {m.roundLabel} · #{toArabicDigits(m.matchNumber)}
                          </span>
                          <input
                            type="datetime-local"
                            value={toDateTimeLocalValue(m.scheduledAtMs)}
                            onChange={(e) => handleUpdatePreviewMatchTime(idx, e.target.value)}
                            className="bg-[#12171F] border border-white/10 rounded-md px-2 py-0.5 text-[10px] font-mono text-slate-200"
                          />
                        </div>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                          <input
                            type="text"
                            maxLength={60}
                            value={m.playerA}
                            onChange={(e) => handleUpdatePreviewMatchPlayer(idx, 'playerA', e.target.value)}
                            className="h-8 px-2 rounded-lg bg-[#12171F] border border-white/10 text-xs text-white text-center font-bold"
                          />
                          <span className="text-[#E9AE3B] text-xs font-black">×</span>
                          <input
                            type="text"
                            maxLength={60}
                            value={m.playerB}
                            onChange={(e) => handleUpdatePreviewMatchPlayer(idx, 'playerB', e.target.value)}
                            className="h-8 px-2 rounded-lg bg-[#12171F] border border-white/10 text-xs text-white text-center font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Studio Footer Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <div className="flex items-center gap-2">
                {builderStep !== 'basics' && (
                  <button
                    type="button"
                    onClick={() => setBuilderStep(builderStep === 'schedule' ? 'prizes' : 'basics')}
                    className="h-10 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold"
                  >
                    السابق
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {builderStep !== 'schedule' ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.tabSlide();
                      setBuilderStep(builderStep === 'basics' ? 'prizes' : 'schedule');
                    }}
                    className="h-10 px-5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs sm:text-sm font-extrabold"
                  >
                    التالي
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-6 rounded-xl bg-gradient-to-l from-[#F5C542] to-[#D99B26] hover:brightness-110 text-[#0B1117] text-xs sm:text-sm font-black inline-flex items-center gap-2 disabled:opacity-60 shadow-[0_8px_22px_rgba(217,155,38,0.35)]"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>{saving ? 'جارٍ الإطلاق...' : 'إطلاق البطولة وحفظ الجدول'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `الكل (${toArabicDigits(tournaments.length)})` },
            { id: 'open', label: 'التسجيل مفتوح' },
            { id: 'active', label: 'جارية الآن' },
            { id: 'completed', label: 'مكتملة' },
            { id: 'mine', label: 'بطولاتي' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-colors ${
              filter === f.id
                ? 'border-[#F5C542] bg-[#D99B26]/18 text-[#FDE68A]'
                : 'border-white/10 bg-[#12171F] text-slate-400 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Tournaments Cards List */}
      {filteredTournaments.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#12171F] p-10 text-center space-y-2">
          <Trophy className="w-9 h-9 text-[#F5C542]/80 mx-auto" />
          <h4 className="text-base font-extrabold text-white">لا توجد بطولات مطابقة حالياً</h4>
          <p className="text-xs text-slate-400">
            اضغط على «إنشاء بطولة مخصصة» لبناء أول بطولة جماعية بجوائز وجدول مباريات كامل.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTournaments.map((trn) => {
            const game = gameById.get(trn.gameId) ?? GAMES[0];
            const fmtMeta = TOURNAMENT_FORMAT_META[trn.format];
            const stMeta = TOURNAMENT_STATUS_META[trn.status];
            const isCreator =
              trn.creatorUid === activeUid ||
              trn.creatorName === playerName ||
              trn.id === 'ctrn_sample_gold_cup';
            const isJoined = trn.participants.some(
              (p) => p.uid === activeUid || p.displayName === playerName
            );
            const isExpanded = expandedId === trn.id;
            const roundGroups = Array.from(
              new Map(trn.matches.map((m) => [m.roundIndex, m.roundLabel])).entries()
            ).sort((a, b) => a[0] - b[0]);
            const activeRound = selectedRoundByTid[trn.id] ?? roundGroups[0]?.[0] ?? 0;
            const roundMatches = trn.matches
              .filter((m) => m.roundIndex === activeRound)
              .sort((a, b) => a.matchNumber - b.matchNumber);
            const fillPct = Math.min(100, Math.round((trn.participantCount / Math.max(1, trn.maxPlayers)) * 100));
            const nextMatch = trn.matches.find((m) => m.status !== 'completed');
            const standings = [...trn.participants].sort(
              (a, b) => b.wins - a.wins || b.points - a.points || a.seed - b.seed
            );

            return (
              <div
                key={trn.id}
                className="rounded-2xl border border-white/10 hover:border-[#D99B26]/35 bg-[#12171F] overflow-hidden transition-colors shadow-[0_12px_34px_rgba(0,0,0,0.4)]"
              >
                {/* Tournament Summary Header */}
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="font-mono px-2 py-0.5 rounded-md bg-white/8 text-[#F5C542]">
                          {trn.code}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border ${stMeta.badgeClass}`}>
                          {stMeta.label}
                        </span>
                        <span className="text-slate-300">{game.title}</span>
                        <span className="text-slate-600">•</span>
                        <span className="text-slate-300">{fmtMeta.shortLabel}</span>
                        {trn.visibility === 'private' && (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Lock className="w-3 h-3" />
                            <span>خاصة</span>
                          </span>
                        )}
                      </div>
                      <h4 className="text-lg sm:text-xl font-black text-white">{trn.title}</h4>
                      {trn.description && (
                        <p className="text-xs text-slate-400 leading-relaxed">{trn.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#F5C542]" />
                          <span>الانطلاق: {formatArabicDateTime(trn.startsAtMs)}</span>
                        </span>
                        <span>·</span>
                        <span>{toArabicDigits(trn.roundsCount)} جولات / {toArabicDigits(trn.durationMinutes)} د</span>
                        <span>·</span>
                        <span>
                          الدخول: {trn.entryStake === 0 ? 'مجاني' : `${toArabicDigits(trn.entryStake)} توكن`}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {trn.status === 'open' && !isJoined && trn.participantCount < trn.maxPlayers && (
                        <button
                          type="button"
                          onClick={() => handleJoin(trn)}
                          className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04140D] text-xs font-black inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>انضمام للبطولة</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `inv_${trn.id}`,
                            buildInviteLink('tournament', trn.code, trn.title, trn.gameId),
                            'تم نسخ رابط الدعوة للبطولة.'
                          )
                        }
                        className="h-9 px-3 rounded-xl border border-white/12 bg-[#0B1016] hover:bg-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {copiedKey === `inv_${trn.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Share2 className="w-3.5 h-3.5 text-[#F5C542]" />
                        )}
                        <span>دعوة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `sch_${trn.id}`,
                            buildFormattedScheduleSummary(trn, game.title),
                            'تم نسخ جدول المباريات والجوائز بالكامل.'
                          )
                        }
                        className="h-9 px-3 rounded-xl border border-white/12 bg-[#0B1016] hover:bg-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {copiedKey === `sch_${trn.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-sky-400" />
                        )}
                        <span>نسخ الجدول</span>
                      </button>

                      {isCreator && (trn.status === 'open' || trn.status === 'cancelled') && (
                        confirmDeleteId === trn.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(trn)}
                              className="h-9 px-2.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-9 px-2 rounded-xl border border-white/12 text-slate-300 text-[11px]"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(trn.id)}
                            className="h-9 w-9 rounded-xl border border-white/12 bg-[#0B1016] hover:border-rose-500/40 text-slate-400 hover:text-rose-400 flex items-center justify-center"
                            title="حذف البطولة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : trn.id)}
                        className="h-9 px-3 rounded-xl border border-[#D99B26]/40 bg-[#D99B26]/12 hover:bg-[#D99B26]/22 text-[#FDE68A] text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <span>{isExpanded ? 'إخفاء الجدول' : 'عرض الجدول'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Champion Podium Banner if completed */}
                  {trn.status === 'completed' && trn.championName && (
                    <div className="rounded-xl border border-[#F5C542]/50 bg-gradient-to-l from-[#D99B26]/22 via-[#F5C542]/12 to-transparent p-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Crown className="w-6 h-6 text-[#FDE047]" />
                        <div>
                          <div className="text-[11px] font-bold text-[#FDE68A]">بطل البطولة المتوّج</div>
                          <div className="text-base font-black text-white">{trn.championName}</div>
                        </div>
                      </div>
                      <div className="text-xs font-extrabold text-[#FDE68A]">
                        الجائزة الكبرى: +{toArabicDigits(trn.firstPrizeTokens)} توكن
                      </div>
                    </div>
                  )}

                  {/* Prize Distribution Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-[#F5C542]/28 bg-[#D99B26]/10 px-3 py-2 flex items-center gap-2.5">
                      <Crown className="w-4 h-4 text-[#FDE047] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#FDE68A] font-bold">المركز الأول</div>
                        <div className="text-xs font-black text-white tabular-nums">
                          {toArabicDigits(trn.firstPrizeTokens)} توكن
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-300/20 bg-slate-300/5 px-3 py-2 flex items-center gap-2.5">
                      <Medal className="w-4 h-4 text-slate-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-300 font-bold">المركز الثاني</div>
                        <div className="text-xs font-black text-white tabular-nums">
                          {toArabicDigits(trn.secondPrizeTokens)} توكن
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-700/35 bg-amber-800/10 px-3 py-2 flex items-center gap-2.5">
                      <Award className="w-4 h-4 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] text-amber-400 font-bold">المركز الثالث</div>
                        <div className="text-xs font-black text-white tabular-nums">
                          {toArabicDigits(trn.thirdPrizeTokens)} توكن
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0B1016] px-3 py-2 flex flex-col justify-center gap-1">
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400">المقاعد</span>
                        <span className="text-white tabular-nums">
                          {toArabicDigits(trn.participantCount)} / {toArabicDigits(trn.maxPlayers)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          style={{ width: `${fillPct}%` }}
                          className="h-full bg-gradient-to-l from-emerald-400 to-[#F5C542]"
                        />
                      </div>
                    </div>
                  </div>

                  {trn.bonusPrizeNote && (
                    <div className="text-[11px] text-[#FDE68A]/90 font-bold flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-[#F5C542]" />
                      <span>مكافآت إضافية: {trn.bonusPrizeNote}</span>
                    </div>
                  )}

                  {!isExpanded && nextMatch && (
                    <div className="rounded-xl border border-white/8 bg-[#0B1016] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300">
                        المباراة القادمة: <strong className="text-white">{nextMatch.playerA}</strong>{' '}
                        <span className="text-[#F5C542]">×</span>{' '}
                        <strong className="text-white">{nextMatch.playerB}</strong>
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {formatArabicDateTime(nextMatch.scheduledAtMs)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Expandable Schedule & Results Board */}
                {isExpanded && (
                  <div className="border-t border-white/10 bg-[#0B1016] p-4 sm:p-5 space-y-4">
                    {/* Round Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {roundGroups.map(([rIdx, rLabel]) => {
                        const active = activeRound === rIdx;
                        return (
                          <button
                            key={rIdx}
                            type="button"
                            onClick={() => setSelectedRoundByTid((prev) => ({ ...prev, [trn.id]: rIdx }))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                              active
                                ? 'border-[#F5C542] bg-[#D99B26] text-[#0B1117]'
                                : 'border-white/10 bg-[#12171F] text-slate-300 hover:text-white'
                            }`}
                          >
                            {rLabel}
                          </button>
                        );
                      })}
                    </div>

                    {/* Matches Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {roundMatches.map((m) => {
                        const editKey = `${trn.id}_${m.id}`;
                        const isEditingTime = editingMatchKey === editKey;
                        const involvesSelf = m.playerA === playerName || m.playerB === playerName;

                        return (
                          <div
                            key={m.id}
                            className={`rounded-xl border p-3.5 space-y-3 ${
                              involvesSelf
                                ? 'border-[#F5C542]/45 bg-[#D99B26]/10'
                                : 'border-white/10 bg-[#12171F]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-extrabold text-[#F5C542]">
                                مباراة #{toArabicDigits(m.matchNumber)} · {m.roundLabel}
                              </span>
                              <span
                                className={`font-bold ${
                                  m.status === 'completed' ? 'text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {m.status === 'completed' ? 'منتهية' : 'مجدولة'}
                              </span>
                            </div>

                            {/* Scheduled Time (editable by creator) */}
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                              {isEditingTime ? (
                                <div className="flex items-center gap-1.5 w-full">
                                  <input
                                    type="datetime-local"
                                    value={editingMatchTime}
                                    onChange={(e) => setEditingMatchTime(e.target.value)}
                                    className="flex-1 h-7 px-2 rounded-md bg-[#0A0F15] border border-[#F5C542]/50 text-white text-[10px] font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveMatchTime(trn, m.id)}
                                    className="h-7 px-2 rounded-md bg-emerald-500 text-[#04140D] font-bold"
                                  >
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingMatchKey(null)}
                                    className="h-7 px-2 rounded-md border border-white/15 text-slate-300"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1 text-slate-400">
                                    <Clock className="w-3 h-3 text-[#F5C542]" />
                                    <span>{formatArabicDateTime(m.scheduledAtMs)}</span>
                                  </span>
                                  {isCreator && m.status !== 'completed' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingMatchKey(editKey);
                                        setEditingMatchTime(toDateTimeLocalValue(m.scheduledAtMs));
                                      }}
                                      className="text-[#F5C542] hover:underline font-bold"
                                    >
                                      تعديل الموعد
                                    </button>
                                  )}
                                </>
                              )}
                            </div>

                            {/* Opponents Row */}
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs font-extrabold">
                              <div
                                className={`truncate px-2 py-1.5 rounded-lg bg-[#0A0F15] text-center ${
                                  m.winnerName === m.playerA
                                    ? 'text-emerald-400 border border-emerald-400/40'
                                    : 'text-white border border-white/5'
                                }`}
                              >
                                {m.playerA}
                                {m.status === 'completed' && (
                                  <span className="mr-1.5 font-mono text-[10px] opacity-80">
                                    ({toArabicDigits(m.scoreA)})
                                  </span>
                                )}
                              </div>
                              <span className="text-[#F5C542]">×</span>
                              <div
                                className={`truncate px-2 py-1.5 rounded-lg bg-[#0A0F15] text-center ${
                                  m.winnerName === m.playerB
                                    ? 'text-emerald-400 border border-emerald-400/40'
                                    : 'text-white border border-white/5'
                                }`}
                              >
                                {m.playerB}
                                {m.status === 'completed' && (
                                  <span className="mr-1.5 font-mono text-[10px] opacity-80">
                                    ({toArabicDigits(m.scoreB)})
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Match Controls */}
                            {m.status !== 'completed' && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onLaunchGame(trn.gameId, {
                                      kind: 'tournament',
                                      id: `${trn.id}::${m.id}`,
                                      title: `${trn.title} (${m.roundLabel})`,
                                      subtitle: `${m.playerA} × ${m.playerB}`,
                                      gameId: trn.gameId,
                                      matchNumber: m.matchNumber,
                                      stake: trn.entryStake,
                                      roundsCount: trn.roundsCount,
                                      durationMinutes: trn.durationMinutes,
                                    })
                                  }
                                  className="h-8 px-3 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-black inline-flex items-center gap-1"
                                >
                                  <Play className="w-3 h-3" />
                                  <span>العب المباراة</span>
                                </button>

                                {isCreator && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleRecordWinner(trn, m.id, m.playerA)}
                                      className="h-8 px-2.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-200 text-[10px] font-bold"
                                    >
                                      فوز الأول
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRecordWinner(trn, m.id, m.playerB)}
                                      className="h-8 px-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 text-sky-200 text-[10px] font-bold"
                                    >
                                      فوز الثاني
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Standings Mini-Table for Round Robin / Swiss */}
                    {(trn.format === 'round_robin' || trn.format === 'swiss') && standings.length > 0 && (
                      <div className="rounded-xl border border-white/10 bg-[#12171F] p-3.5 space-y-2.5">
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5 text-[#F5C542]" />
                          <span>الترتيب العام للنقاط</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {standings.slice(0, 8).map((p, idx) => (
                            <div
                              key={p.id}
                              className="rounded-lg bg-[#0A0F15] border border-white/8 px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <span className="truncate font-bold text-white">
                                <span className="text-[#F5C542] ml-1.5 font-mono">#{toArabicDigits(idx + 1)}</span>
                                {p.displayName}
                              </span>
                              <span className="text-emerald-300 font-mono text-[11px] shrink-0">
                                {toArabicDigits(p.points)} ن
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  Flame,
  Gauge,
  Search,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { ClubFriendMatchItem, MatchReplayRecord } from '../types/competitive';
import {
  formatMatchDate,
  matchesForFriend,
  summarizeHeadToHead,
} from '../utils/friendMatchups';
import { toArabicDigits } from '../utils/storage';
import { useFingerScroll } from '../hooks/useFingerScroll';
import { WinStreakBadge } from './GroupTableStreak';

interface FriendMatchupCenterProps {
  playerName: string;
  friendNames: string[];
  replays: MatchReplayRecord[];
  clubMatches: ClubFriendMatchItem[];
  onChallengeFriend?: (name: string) => void;
}

const outcomeLabel = { win: 'فوز', loss: 'خسارة', draw: 'تعادل' } as const;

export const FriendMatchupCenter: React.FC<FriendMatchupCenterProps> = ({
  playerName,
  friendNames,
  replays,
  clubMatches,
  onChallengeFriend,
}) => {
  const discoveredNames = useMemo(() => {
    const names = new Set(friendNames);
    for (const replay of replays) {
      if (replay.opponentName && replay.opponentName !== playerName) names.add(replay.opponentName);
    }
    for (const match of clubMatches) {
      if (match.status !== 'finished') continue;
      if (match.playerAName === playerName && match.playerBName !== playerName) names.add(match.playerBName);
      if (match.playerBName === playerName && match.playerAName !== playerName) names.add(match.playerAName);
    }
    return Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [clubMatches, friendNames, playerName, replays]);
  const [selectedName, setSelectedName] = useState('');
  const [search, setSearch] = useState('');
  const friendRail = useFingerScroll<HTMLDivElement>(true);

  useEffect(() => {
    if (!discoveredNames.includes(selectedName)) setSelectedName(discoveredNames[0] ?? '');
  }, [discoveredNames, selectedName]);

  const filteredNames = discoveredNames.filter((name) =>
    name.toLowerCase().includes(search.trim().toLowerCase())
  );
  const matchCounts = useMemo(
    () =>
      new Map(
        discoveredNames.map((name) => [
          name,
          matchesForFriend(replays, clubMatches, playerName, name).length,
        ])
      ),
    [clubMatches, discoveredNames, playerName, replays]
  );
  const matches = useMemo(
    () => (selectedName ? matchesForFriend(replays, clubMatches, playerName, selectedName) : []),
    [clubMatches, playerName, replays, selectedName]
  );
  const summary = useMemo(() => summarizeHeadToHead(matches), [matches]);
  const games = useMemo(() => {
    const grouped = new Map<string, { gameId: string; gameTitle: string; matches: number; wins: number }>();
    for (const match of matches) {
      const current = grouped.get(match.gameId) ?? {
        gameId: match.gameId,
        gameTitle: match.gameTitle,
        matches: 0,
        wins: 0,
      };
      current.matches += 1;
      if (match.outcome === 'win') current.wins += 1;
      grouped.set(match.gameId, current);
    }
    return Array.from(grouped.values()).sort((a, b) => b.matches - a.matches);
  }, [matches]);

  return (
    <div className="space-y-5" data-testid="friend-matchup-center">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D99B26]/15 border border-[#F5C542]/40 flex items-center justify-center text-[#F5C542] shrink-0">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-white">مركز المواجهات المباشرة</h3>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              سجل دائم لنتائجك مع الأصدقاء: النقاط، نسبة الفوز، السلاسل وسرعة القرار.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
          <CalendarClock className="w-3.5 h-3.5" />
          محفوظ على جهازك
        </span>
      </div>

      <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث عن صديق أو عضو..."
              aria-label="ابحث عن صديق للمقارنة"
              className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#131B24] border border-white/12 text-xs text-white placeholder:text-slate-500 focus:border-[#D99B26]/60"
            />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#131B24] border border-white/10 text-[11px] text-slate-400 whitespace-nowrap">
            <Users className="w-3.5 h-3.5" />
            {toArabicDigits(discoveredNames.length)} أصدقاء وأعضاء
          </span>
        </div>
        {filteredNames.length > 0 ? (
          <div
            {...friendRail}
            className="finger-scroll-rail flex gap-2 overflow-x-auto no-scrollbar pb-1"
            aria-label="اختيار صديق للمقارنة"
          >
            {filteredNames.map((name) => {
              const active = selectedName === name;
              return (
                <button
                  key={name}
                  type="button"
                  data-finger-snap
                  onClick={() => setSelectedName(name)}
                  className={`shrink-0 min-w-[150px] px-3 py-2.5 rounded-xl border text-right transition-colors ${
                    active
                      ? 'bg-[#D99B26]/20 border-[#F5C542]/60 text-[#FDE68A]'
                      : 'bg-[#131B24] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="block text-xs font-extrabold truncate">{name}</span>
                  <span className="block text-[10px] mt-0.5 opacity-75">
                    {(matchCounts.get(name) ?? 0) > 0
                      ? `${toArabicDigits(matchCounts.get(name) ?? 0)} مباراة`
                      : 'لا مواجهات بعد'}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-3">لا يوجد اسم مطابق في قائمتك.</p>
        )}
      </div>

      {selectedName ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-stretch">
            <div className="sm:col-span-5 rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/45 to-[#0B1117] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-emerald-300">أنت</span>
                <WinStreakBadge streak={summary.currentStreak} compact />
              </div>
              <p className="font-display text-base font-extrabold text-white truncate mt-2">{playerName}</p>
              <p className="text-xs text-slate-400 mt-1">{toArabicDigits(summary.wins)} فوز من {toArabicDigits(summary.matches)}</p>
            </div>
            <div className="sm:col-span-1 flex items-center justify-center">
              <span className="w-10 h-10 rounded-full border border-[#F5C542]/50 bg-[#D99B26]/15 text-[#F5C542] font-display text-xs font-extrabold flex items-center justify-center">
                VS
              </span>
            </div>
            <div className="sm:col-span-5 rounded-2xl border border-sky-500/35 bg-gradient-to-br from-sky-950/45 to-[#0B1117] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-sky-300">المواجهة</span>
                <ArrowLeftRight className="w-4 h-4 text-sky-300" />
              </div>
              <p className="font-display text-base font-extrabold text-white truncate mt-2">{selectedName}</p>
              <p className="text-xs text-slate-400 mt-1">{toArabicDigits(summary.losses)} خسارة · {toArabicDigits(summary.draws)} تعادل</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {[
              { label: 'نسبة الفوز', value: `${toArabicDigits(summary.winRatePct)}٪`, icon: Trophy, color: 'text-[#F5C542]' },
              { label: 'متوسط نقاطك', value: summary.avgPlayerScore === null ? '—' : toArabicDigits(summary.avgPlayerScore), icon: BarChart3, color: 'text-emerald-300' },
              { label: 'متوسط خصمك', value: summary.avgOpponentScore === null ? '—' : toArabicDigits(summary.avgOpponentScore), icon: Gauge, color: 'text-sky-300' },
              { label: 'دقة القرار', value: summary.decisionAccuracyPct === null ? '—' : `${toArabicDigits(summary.decisionAccuracyPct)}٪`, icon: Gauge, color: 'text-violet-300' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-[#0B1117] p-3">
                <item.icon className={`w-4 h-4 ${item.color}`} />
                <p className="text-[10px] text-slate-500 mt-2">{item.label}</p>
                <p className={`font-mono text-lg font-extrabold mt-0.5 ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/10 bg-[#0B1117] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-white inline-flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" />
                  سلاسل المواجهة
                </h4>
                <WinStreakBadge streak={summary.bestStreak} compact />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-white/5 p-2.5"><p className="text-[10px] text-slate-500">الحالية</p><p className="font-mono text-lg font-bold text-orange-300">{toArabicDigits(summary.currentStreak)}</p></div>
                <div className="rounded-lg bg-white/5 p-2.5"><p className="text-[10px] text-slate-500">الأفضل</p><p className="font-mono text-lg font-bold text-[#F5C542]">{toArabicDigits(summary.bestStreak)}</p></div>
                <div className="rounded-lg bg-white/5 p-2.5"><p className="text-[10px] text-slate-500">أفضل فارق</p><p className="font-mono text-lg font-bold text-emerald-300">{summary.biggestWinMargin === null ? '—' : `+${toArabicDigits(summary.biggestWinMargin)}`}</p></div>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 mb-1.5">أفضل ٥ مباريات أخيراً</p>
                <div className="flex flex-wrap gap-1.5">
                  {summary.recentForm.length === 0 ? <span className="text-[11px] text-slate-500">لا نتائج بعد</span> : summary.recentForm.map((outcome, index) => (
                    <span key={`${outcome}-${index}`} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${outcome === 'win' ? 'bg-emerald-500/15 text-emerald-300' : outcome === 'loss' ? 'bg-rose-500/15 text-rose-300' : 'bg-slate-500/15 text-slate-300'}`}>
                      {outcomeLabel[outcome]}
                    </span>
                  ))}
                </div>
              </div>
              {summary.avgReactionMs !== null && (
                <p className="text-[11px] text-slate-400">متوسط سرعة القرار: <strong className="text-slate-200 font-mono">{toArabicDigits((summary.avgReactionMs / 1000).toFixed(2))} ث</strong></p>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B1117] p-4 space-y-3">
              <h4 className="text-sm font-extrabold text-white">التفوق حسب اللعبة</h4>
              {games.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">ستظهر إحصاءات كل لعبة بعد أول مباراة.</p>
              ) : (
                <div className="space-y-2">
                  {games.map((game) => (
                    <div key={game.gameId} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2 text-xs">
                      <span className="font-bold text-slate-200 truncate">{game.gameTitle}</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">{toArabicDigits(game.wins)} فوز / {toArabicDigits(game.matches)} مباراة</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B1117] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-white">سجل المواجهات</h4>
              {onChallengeFriend && (
                <button type="button" onClick={() => onChallengeFriend(selectedName)} className="px-3 py-1.5 rounded-lg bg-[#D99B26] text-[#0B1117] text-[11px] font-extrabold">
                  تحدّاه مجدداً
                </button>
              )}
            </div>
            {matches.length === 0 ? (
              <div className="p-7 text-center space-y-2">
                <Swords className="w-7 h-7 text-slate-600 mx-auto" />
                <p className="text-xs font-bold text-slate-300">لم تسجل مواجهة مع {selectedName} بعد</p>
                <p className="text-[11px] text-slate-500">ستُحفظ النتيجة والنقاط وسرعة القرار تلقائياً بعد أول مباراة.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/6">
                {matches.slice(0, 10).map((match) => (
                  <div key={match.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-200 truncate">{match.gameTitle} <span className="text-slate-500 font-normal">· {match.roomName}</span></p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{formatMatchDate(match.playedAt)} · {match.source === 'club' ? 'سجل النادي' : 'إعادة المباراة'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${match.outcome === 'win' ? 'bg-emerald-500/15 text-emerald-300' : match.outcome === 'loss' ? 'bg-rose-500/15 text-rose-300' : 'bg-slate-500/15 text-slate-300'}`}>{outcomeLabel[match.outcome]}</span>
                      <span className="font-mono text-slate-200 tabular-nums">{toArabicDigits(match.playerScore)} — {match.opponentScore === null ? '—' : toArabicDigits(match.opponentScore)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#0B1117] p-8 text-center">
          <Users className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-300 mt-3">أضف أصدقاء أو اعثر على مواجهات سابقة لبدء المقارنة</p>
        </div>
      )}
    </div>
  );
};

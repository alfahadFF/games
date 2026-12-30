import React, { useEffect, useState } from 'react';
import { Bell, Clock, Flame, Layers, Play, X } from 'lucide-react';
import { ActiveCompetitiveSession } from '../types/social';
import { toArabicDigits } from '../utils/storage';
import {
  TournamentReminderAlert,
  formatTimeRemainingAr,
  getAllDailyClubTournaments,
  loadTournamentReminderState,
  markReminderFired,
  maybeShowBrowserNotification,
  subscribeReminderPreview,
} from '../utils/tournamentSchedule';

interface TournamentReminderToastProps {
  onEnterTournament: (gameId: string, session: ActiveCompetitiveSession) => void;
}

/**
 * Purely visual & silent reminder banner for upcoming decisive/reminded club tournaments.
 * Never triggers audio automatically.
 */
export const TournamentReminderToast: React.FC<TournamentReminderToastProps> = ({
  onEnterTournament,
}) => {
  const [alert, setAlert] = useState<TournamentReminderAlert | null>(null);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    const unsubPreview = subscribeReminderPreview((preview) => {
      setNowTs(Date.now());
      setAlert(preview);
    });

    const checkReminders = () => {
      const now = Date.now();
      setNowTs(now);
      const state = loadTournamentReminderState();
      const items = getAllDailyClubTournaments();

      for (const item of items) {
        const isWatched = state.enabledIds.includes(item.id) || item.isDecisive;
        if (!isWatched) continue;

        const remaining = item.startsAt - now;
        const leadMs = state.leadMinutes * 60 * 1000;

        let stageKey: string | null = null;
        let stageLabel = '';

        if (remaining > 0 && remaining <= 60 * 1000) {
          stageKey = `${item.id}_final_min`;
          stageLabel = 'تنبيه عاجل: أقل من دقيقة على البدء!';
        } else if (remaining > 60 * 1000 && remaining <= leadMs) {
          stageKey = `${item.id}_lead_${state.leadMinutes}`;
          stageLabel = `تذكير: تقترب بداية المباراة خلال ${toArabicDigits(state.leadMinutes)} دقائق`;
        } else if (remaining <= 0 && remaining >= -90 * 1000) {
          stageKey = `${item.id}_started`;
          stageLabel = 'انطلقت المباراة الحاسمة الآن!';
        }

        if (stageKey && !state.firedKeys.includes(stageKey)) {
          markReminderFired(stageKey);
          setAlert({
            key: stageKey,
            tournament: item,
            stageLabel,
            remainingMs: remaining,
          });
          maybeShowBrowserNotification(item.title, stageLabel);
          break;
        }
      }
    };

    const interval = window.setInterval(checkReminders, 5000);
    const initial = window.setTimeout(checkReminders, 1500);
    return () => {
      unsubPreview();
      window.clearInterval(interval);
      window.clearTimeout(initial);
    };
  }, []);

  if (!alert) return null;

  const remainingNow = alert.isPreview
    ? alert.remainingMs
    : alert.tournament.startsAt - nowTs;

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed top-16 md:top-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-md pointer-events-none"
    >
      <div className="pointer-events-auto rounded-2xl border border-[#F5C542]/55 bg-gradient-to-l from-[#241B0E]/95 via-[#15181F]/95 to-[#121622]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.65),0_0_24px_rgba(245,197,66,0.2)] p-3.5 text-white">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F5C542]/25 to-rose-500/20 border border-[#F5C542]/45 flex items-center justify-center shrink-0">
              {alert.tournament.isDecisive ? (
                <Flame className="w-5 h-5 text-[#FDE68A]" />
              ) : (
                <Bell className="w-5 h-5 text-[#FDE68A]" />
              )}
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-extrabold text-[#FDE68A]">{alert.stageLabel}</div>
              <div className="text-sm font-black truncate">{alert.tournament.title}</div>
              <div className="text-[11px] text-slate-300 flex items-center gap-2 flex-wrap">
                <span>{alert.tournament.clubLabel}</span>
                <span className="inline-flex items-center gap-1 text-emerald-300 font-mono">
                  <Clock className="w-3 h-3" />
                  {formatTimeRemainingAr(remainingNow)}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-200 font-mono">
                  <Layers className="w-3 h-3 text-[#F3CB6E]" />
                  {toArabicDigits(alert.tournament.roundsCount)} جولات • {toArabicDigits(alert.tournament.durationMinutes)}د
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق التذكير"
            onClick={() => setAlert(null)}
            className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const target = alert.tournament;
              setAlert(null);
              onEnterTournament(target.gameId, {
                kind: 'tournament',
                id: target.id,
                title: target.title,
                gameId: target.gameId,
                subtitle: `${target.clubLabel} · ${target.roundStage}`,
                stake: target.entryStake,
                roundsCount: target.roundsCount,
                durationMinutes: target.durationMinutes,
              });
            }}
            className="flex-1 h-9 rounded-xl bg-gradient-to-l from-[#D99B26] to-[#B47A14] hover:brightness-110 text-[#111317] text-xs font-black inline-flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>دخول المباراة الآن</span>
          </button>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="h-9 px-3 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold"
          >
            لاحقاً
          </button>
        </div>
      </div>
    </div>
  );
};

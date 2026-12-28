import React, { useState } from 'react';
import { Award, Bot, BookOpen, BrainCircuit, CheckCircle2, Coins, Crown, Flame, Sliders, Timer, Zap } from 'lucide-react';
import { CATEGORIES } from '../data/gamesCatalog';
import {
  AI_CHALLENGE_IDS,
  BRAIN_BLITZ_IDS,
  EDUCATIONAL_GAME_IDS,
  RULE_LESSONS,
  TIME_CHALLENGE_IDS,
} from '../data/rulesLessons';
import { CompetitiveState, GlobalLeaderboardEntry } from '../types/competitive';
import { GameMeta, LaunchMode, UserProgress } from '../types/game';
import { getPeriodResetTimestamps } from '../utils/competitiveStorage';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { GameArtwork } from './GameArtwork';
import { GlobalLeaderboardPanel } from './GlobalLeaderboardPanel';
import { MatchReplayCoachPanel } from './MatchReplayCoachModal';
import { OfficialRulesEncyclopedia } from './OfficialRulesEncyclopedia';
import { ReportTargetDraft } from './ReportAbuseModal';
import { SeasonAndMissionsPanel } from './SeasonAndMissionsPanel';

interface ChallengesAndLearningHubProps {
  games: GameMeta[];
  dailyGame: GameMeta;
  todayKey: string;
  progress: UserProgress;
  competitive: CompetitiveState;
  leaderboardEntries?: GlobalLeaderboardEntry[];
  cloudLeaderboardEntries?: GlobalLeaderboardEntry[];
  selfClientId?: string;
  selfPlayerName?: string;
  selfClubName?: string;
  periodResets?: {
    dailyResetAt: number;
    weeklyResetAt: number;
    monthlyResetAt: number;
  };
  onLaunchGame: (gameId: string, mode: LaunchMode) => void;
  onMasterRule: (gameId: string) => void;
  onClaimBattlePassTier: (tier: number, rewardTokens: number) => void;
  onClaimMission: (missionId: string) => void;
  onReportTarget: (draft: ReportTargetDraft) => void;
  onOpenAudioPanel?: () => void;
}

type HubTab = 'time' | 'brain_blitz' | 'ai' | 'learning' | 'season' | 'leaderboard' | 'replays';

export const ChallengesAndLearningHub: React.FC<ChallengesAndLearningHubProps> = ({
  games,
  dailyGame,
  todayKey,
  progress,
  competitive,
  leaderboardEntries = [],
  cloudLeaderboardEntries = [],
  selfClientId = 'local_player',
  selfPlayerName = 'لاعب ألفا',
  selfClubName = 'نادي فرسان ألفا',
  periodResets = getPeriodResetTimestamps(),
  onLaunchGame,
  onMasterRule,
  onClaimBattlePassTier,
  onClaimMission,
  onReportTarget,
  onOpenAudioPanel,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('time');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(RULE_LESSONS[0].gameId);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  const isDailyDone = progress.dailyCompletedDates.includes(todayKey);
  const dailyCat = CATEGORIES.find((c) => c.id === dailyGame.category);

  const timeGames = TIME_CHALLENGE_IDS.map((id) => games.find((g) => g.id === id)).filter(
    (g): g is GameMeta => Boolean(g)
  );
  const brainBlitzGames = BRAIN_BLITZ_IDS.map((id) => games.find((g) => g.id === id)).filter(
    (g): g is GameMeta => Boolean(g)
  );
  const aiGames = AI_CHALLENGE_IDS.map((id) => games.find((g) => g.id === id)).filter(
    (g): g is GameMeta => Boolean(g)
  );
  const eduGames = EDUCATIONAL_GAME_IDS.map((id) => games.find((g) => g.id === id)).filter(
    (g): g is GameMeta => Boolean(g)
  );

  const currentLesson =
    RULE_LESSONS.find((l) => l.gameId === selectedLessonId) ?? RULE_LESSONS[0];
  const isRuleMastered = progress.masteredRuleIds.includes(currentLesson.gameId);

  const handleQuizAnswer = (idx: number) => {
    setQuizChoice(idx);
    if (idx === currentLesson.correctIndex) {
      sound.success();
      onMasterRule(currentLesson.gameId);
    } else {
      sound.error();
    }
  };

  return (
    <section
      id="challenges"
      className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 sm:py-12 border-t border-white/8 space-y-10 scroll-mt-16"
    >
      {/* Rewards Summary Strip (unboxed typographic metrics) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            تحدي اليوم والمسارات الخاصة
          </h2>
          <p className="text-sm text-slate-400">
            أكمل التحديات اليومية أو نافس الزمن والذكاء الاصطناعي واجمع العملات الرمزية والأوسمة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
          <div className="flex items-center gap-2 text-[#E9AE3B] font-bold">
            <Coins className="w-4 h-4 shrink-0" />
            <span>الرصيد: {toArabicDigits(progress.coins)} توكن</span>
          </div>
          <div className="flex items-center gap-2 text-slate-200">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <span>السلسلة اليومية: {toArabicDigits(progress.dailyStreak)} يوم</span>
          </div>
          <div className="flex items-center gap-2 text-slate-200">
            <Award className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>الأوسمة: {toArabicDigits(progress.badges.length)}</span>
          </div>
          {onOpenAudioPanel && (
            <button
              type="button"
              onClick={onOpenAudioPanel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/40 text-xs font-bold text-[#FDE68A] transition-colors whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5 text-[#E9AE3B]" />
              <span>أصوات الأوسمة والورق</span>
            </button>
          )}
        </div>
      </div>

      {/* Daily Challenge Card */}
      <div className="bg-[#131B24] border border-[#D99B26]/35 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-4">
          <GameArtwork game={dailyGame} className="h-52 lg:h-full w-full" />
        </div>

        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E9AE3B] font-bold tabular-nums">
              <span>تحدي اليوم</span>
              <span aria-hidden="true">·</span>
              <span>تاريخ {toArabicDigits(todayKey)}</span>
              <span aria-hidden="true">·</span>
              <span>يتغير تلقائياً كل ٢٤ ساعة</span>
            </div>

            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {dailyGame.title}
            </h3>

            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              {dailyGame.subtitle} — أكمل جولة واحدة من لعبة اليوم لتحصل على مكافأة فورية.
            </p>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
              <span>القسم: {dailyCat?.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>المدة المقدرة: {dailyGame.durationLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-bold">
                المكافأة الرمزية: +٥٠ توكن ووسام البطل اليومي
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
            {isDailyDone ? (
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-400">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>أتممت تحدي اليوم وحصلت على المكافأة!</span>
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                أكمل الجولة للنهاية لاحتساب المكافأة تلقائياً في رصيدك
              </span>
            )}

            <button
              type="button"
              onClick={() => onLaunchGame(dailyGame.id, 'daily')}
              className="px-6 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isDailyDone ? 'العب مجدداً' : 'ابدأ تحدي اليوم'}
            </button>
          </div>
        </div>
      </div>

      {/* Special Modes & Educational Hub */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 p-1 bg-[#131B24] border border-white/8 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('time');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'time'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>تحدي الزمن</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('brain_blitz');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'brain_blitz'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>الذكاء السريع (٦٠ ث · ×٢)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('ai');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'ai'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>تحدي الذكاء الاصطناعي</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('learning');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'learning'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>ألعاب تعليمية وفهم القواعد</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('season');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'season'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <Crown className="w-4 h-4" />
              <span>الموسم والمهام</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('leaderboard');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'leaderboard'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>المتصدرون العالميون</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveTab('replays');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'replays'
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              <BrainCircuit className="w-4 h-4" />
              <span>محلل الجولات</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 tabular-nums">
            {activeTab === 'time' && `إنجازات تحدي الزمن: ${toArabicDigits(progress.timeChallengeWins)}`}
            {activeTab === 'brain_blitz' &&
              `جولات ٦٠ ثانية ناجحة: ${toArabicDigits(progress.brainBlitzWins ?? 0)} · الأعلى: ${toArabicDigits(progress.bestBrainBlitzScore ?? 0)}`}
            {activeTab === 'ai' && `انتصارات ضد الذكاء الاصطناعي: ${toArabicDigits(progress.aiChallengeWins)}`}
            {activeTab === 'learning' && `قواعد مُتقنة: ${toArabicDigits(progress.masteredRuleIds.length)} / ${toArabicDigits(RULE_LESSONS.length)}`}
            {activeTab === 'season' && `نقاط التصنيف: ${toArabicDigits(competitive.elo)} ELO`}
            {activeTab === 'leaderboard' && `نقاط الأسبوع: ${toArabicDigits(competitive.periodStats.weeklyPoints)}`}
            {activeTab === 'replays' && `الجولات المحللة: ${toArabicDigits(competitive.replays.length)}`}
          </div>
        </div>

        {/* Tab 1: Time Challenge (Fast Blitz Card Games) */}
        {activeTab === 'time' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              تحدي الزمن السريع في ألعاب الورق: <strong className="text-white">١٠ ثوانٍ فقط لاختيار وإلقاء كل ورقة</strong> (بدلاً من ١٥ ثانية) لحسم الجولة خلال ٤٥ ثانية — الفوز يمنحك <strong className="text-[#E9AE3B]">+٣٥ توكن ووسام قاهر الزمن</strong>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {timeGames.map((g) => (
                <div
                  key={g.id}
                  className="bg-[#131B24] border border-white/8 hover:border-[#D99B26]/45 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#E9AE3B] font-bold">١٠ ثوانٍ للحركة · +٣٥ توكن</p>
                    <h4 className="font-display text-base font-bold text-white">{g.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2">{g.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchGame(g.id, 'time_challenge')}
                    className="w-full py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                  >
                    ابدأ تحدي الزمن (١٠ ث)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 1B: 60-Second Brain & Puzzle Blitz Challenge (2x Points) */}
        {activeTab === 'brain_blitz' && (
          <div className="space-y-5">
            <div className="bg-[#131B24] border border-violet-500/35 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-violet-300 font-bold tabular-nums">
                  <span>وضع السباق الخاطف</span>
                  <span aria-hidden="true">·</span>
                  <span>المدة: ٦٠ ثانية</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F5C542]">نقاط مضاعفة ×٢ تلقائياً</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  تحدي الـ ٦٠ ثانية لألعاب الذكاء والألغاز (نقاط ×٢)
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  اجمع أكبر قدر ممكن من النقاط في أي لعبة ذكاء أو لغز خلال <strong className="text-white">٦٠ ثانية فقط</strong> — تتضاعف جميع نقاطك تلقائياً <strong className="text-[#F5C542]">×٢</strong> فوق مضاعف الغرفة، وتكسب <strong className="text-emerald-400">+٤٥ توكن ووسام «عبقري الـ ٦٠ ثانية»</strong> عند بلوغ ٢٠٠ نقطة مضاعفة أو حل اللغز.
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs tabular-nums bg-[#0B1117] border border-white/10 rounded-xl px-4 py-3">
                <div>
                  <p className="text-slate-400">مضاعف التحدي</p>
                  <p className="font-mono text-lg font-extrabold text-[#F5C542]">×٢ نقاط</p>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div>
                  <p className="text-slate-400">مكافأة الإنجاز</p>
                  <p className="font-mono text-lg font-extrabold text-emerald-400">+٤٥ توكن</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {brainBlitzGames.map((g) => {
                const gameBest = progress.stats[g.id]?.bestScore ?? 0;
                return (
                  <div
                    key={g.id}
                    className="bg-[#131B24] border border-white/8 hover:border-violet-400/55 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                        <span className="text-violet-300">٦٠ ثانية · نقاط ×٢</span>
                        <span className="text-slate-400">#{toArabicDigits(g.number)}</span>
                      </div>
                      <h4 className="font-display text-base font-bold text-white">{g.title}</h4>
                      <p className="text-xs text-slate-400 line-clamp-2">{g.subtitle}</p>
                      <p className="text-[11px] text-emerald-300 font-bold tabular-nums pt-0.5">
                        {gameBest > 0
                          ? `أفضل رصيد: ${toArabicDigits(gameBest)} ${g.scoreUnit}`
                          : 'ابدأ أول سباق ذكاء خلال ٦٠ ثانية'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        onLaunchGame(g.id, 'brain_blitz');
                      }}
                      className="w-full min-h-[40px] py-2 px-3 text-xs font-extrabold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-violet-400/30 hover:border-[#E9AE3B] rounded-lg transition-colors whitespace-nowrap"
                    >
                      ابدأ تحدي ٦٠ ثانية (×٢)
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: AI Challenge */}
        {activeTab === 'ai' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              واجه خصوم الذكاء الاصطناعي في أشهر ألعاب الذكاء والورق والطاولة — كل فوز يمنحك <strong className="text-[#E9AE3B]">+٤٠ توكن رمزية</strong>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {aiGames.map((g) => (
                <div
                  key={g.id}
                  className="bg-[#131B24] border border-white/8 hover:border-[#D99B26]/45 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs text-sky-400 font-medium">مواجهة AI · +٤٠ توكن</p>
                    <h4 className="font-display text-base font-bold text-white">{g.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2">{g.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchGame(g.id, 'ai_challenge')}
                    className="w-full py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                  >
                    تحدَّ الذكاء الاصطناعي
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Educational Games & Rules Academy */}
        {activeTab === 'learning' && (
          <div className="space-y-8">
            {/* Interactive Rules Coach */}
            <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
                <div>
                  <h4 className="font-display text-lg font-extrabold text-white">
                    أكاديمية فهم القواعد التفاعلية
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    تعلّم قواعد أشهر الألعاب وأجب عن سؤال الفهم السريع لربح +٢٠ توكن لكل لعبة.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {RULE_LESSONS.map((lesson) => {
                    const active = lesson.gameId === currentLesson.gameId;
                    const done = progress.masteredRuleIds.includes(lesson.gameId);
                    return (
                      <button
                        key={lesson.gameId}
                        type="button"
                        onClick={() => {
                          sound.click();
                          setSelectedLessonId(lesson.gameId);
                          setQuizChoice(null);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B]'
                            : done
                              ? 'bg-emerald-900/25 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#0B1117] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {lesson.title.replace('قواعد ', '').replace(' الأساسية', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#E9AE3B] font-medium">{currentLesson.categoryLabel}</p>
                    <h5 className="font-display text-xl font-bold text-white">{currentLesson.title}</h5>
                    <p className="text-sm text-slate-300 leading-relaxed">{currentLesson.summary}</p>
                  </div>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                    {currentLesson.keyRules.map((rule, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="font-mono text-[#E9AE3B] font-bold shrink-0">
                          {toArabicDigits(i + 1)}.
                        </span>
                        <span className="leading-relaxed">{rule}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => onLaunchGame(currentLesson.gameId, 'learning')}
                    className="px-5 py-2 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg transition-colors"
                  >
                    طبّق القواعد والعب الآن ←
                  </button>
                </div>

                <div className="lg:col-span-6 bg-[#0B1117] border border-white/10 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#E9AE3B]">اختبار فهم القاعدة</span>
                    {isRuleMastered && (
                      <span className="text-emerald-400 font-bold">مُتقن (+٢٠ توكن)</span>
                    )}
                  </div>

                  <p className="text-sm font-bold text-white leading-relaxed">
                    {currentLesson.quizQuestion}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentLesson.quizOptions.map((opt, idx) => {
                      const isCorrect = idx === currentLesson.correctIndex;
                      let cls = 'bg-[#131B24] border-white/12 hover:border-[#D99B26] text-white';
                      if (quizChoice !== null) {
                        if (isCorrect) cls = 'bg-emerald-600/30 border-emerald-400 text-emerald-200';
                        else if (quizChoice === idx) cls = 'bg-rose-600/30 border-rose-400 text-rose-200';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleQuizAnswer(idx)}
                          className={`p-3 rounded-lg border text-right text-xs font-bold transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizChoice !== null && (
                    <p
                      className={`text-xs leading-relaxed ${
                        quizChoice === currentLesson.correctIndex ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {currentLesson.explanation}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Curated Educational Games */}
            <div className="space-y-3">
              <h4 className="font-display text-lg font-bold text-white">
                ألعاب تعليمية وتدريبية مختارة
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {eduGames.map((g) => (
                  <div
                    key={g.id}
                    className="bg-[#131B24] border border-white/8 hover:border-[#D99B26]/45 rounded-xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-emerald-400 font-medium">مسار تعليمي</p>
                      <h5 className="font-display text-base font-bold text-white">{g.title}</h5>
                      <p className="text-xs text-slate-400 line-clamp-2">{g.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchGame(g.id, 'learning')}
                      className="w-full py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                    >
                      ابدأ التعلم واللعب
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Full 56-Game Official Rules Encyclopedia */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-lg font-extrabold text-white">
                    موسوعة قوانين الألعاب الفعلية
                  </h4>
                  <p className="text-xs text-slate-400">
                    القوانين الرسمية الكاملة والتفصيلية لجميع الألعاب (٥٦ دليل قواعد شامل ومفهرس وقابل للبحث).
                  </p>
                </div>
              </div>
              <OfficialRulesEncyclopedia variant="embedded" />
            </div>
          </div>
        )}

        {/* Tab 4: Ranked Season, Battle Pass & Daily/Weekly Missions */}
        {activeTab === 'season' && (
          <SeasonAndMissionsPanel
            competitive={competitive}
            onClaimBattlePassTier={onClaimBattlePassTier}
            onClaimMission={onClaimMission}
          />
        )}

        {/* Tab 5: Global Daily / Weekly / Monthly Leaderboard */}
        {activeTab === 'leaderboard' && (
          <GlobalLeaderboardPanel
            entries={leaderboardEntries}
            cloudEntries={cloudLeaderboardEntries}
            selfClientId={selfClientId}
            selfPlayerName={selfPlayerName}
            selfElo={competitive.elo}
            selfClubName={selfClubName}
            selfWins={competitive.wins}
            selfMatchesPlayed={competitive.matchesPlayed}
            selfBestStreak={competitive.winStreak}
            periodStats={competitive.periodStats}
            claimedPrizes={competitive.claimedLeaderboardPrizes}
            periodResets={periodResets}
            onReportPlayer={onReportTarget}
          />
        )}

        {/* Tab 6: Match Replay & Tactical Decision Coach */}
        {activeTab === 'replays' && (
          <MatchReplayCoachPanel
            replays={competitive.replays}
            onReportMatch={onReportTarget}
          />
        )}
      </div>
    </section>
  );
};

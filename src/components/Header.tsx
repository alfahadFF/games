import React from 'react';
import {
  BarChart3,
  Coins,
  Gamepad2,
  Home,
  LogIn,
  Palette,
  Plus,
  Shield,
  ShieldAlert,
  Sliders,
  Store,
  Swords,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useFamily } from '../contexts/FamilyContext';
import { toArabicDigits } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';
import { StageActionsMenu } from './StageActionsMenu';
import type { StageActionItem } from './StageActionsMenu';

export type HomeSectionId = 'games' | 'challenges' | 'social' | 'stats' | 'store';

interface HeaderProps {
  activeSection: HomeSectionId;
  inGame: boolean;
  guestTokens: number;
  onGoHome: () => void;
  onSelectSection: (section: HomeSectionId) => void;
  onPlayRandom: () => void;
  onOpenProfile?: () => void;
  onOpenReportCenter?: () => void;
  onOpenAudioPanel?: () => void;
  onOpenThemeStudio?: () => void;
  onOpenFriendsModal?: () => void;
  friendCount?: number;
  muted?: boolean;
  onToggleMute?: () => void;
}

const MAIN_SECTIONS: { id: HomeSectionId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'games', label: 'الألعاب', icon: Gamepad2 },
  { id: 'challenges', label: 'التحديات', icon: Swords },
  { id: 'social', label: 'الأندية والغرف', icon: Shield },
  { id: 'stats', label: 'الإحصائيات', icon: BarChart3 },
  { id: 'store', label: 'المتجر', icon: Store },
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  inGame,
  guestTokens,
  onGoHome,
  onSelectSection,
  onPlayRandom,
  onOpenProfile,
  onOpenReportCenter,
  onOpenAudioPanel,
  onOpenThemeStudio,
  onOpenFriendsModal,
  friendCount = 0,
  muted = true,
  onToggleMute,
}) => {
  const { parentAccount, activeChild, isChildMode, coPlayChild, activeAvatarUrl, openAuthModal } =
    useFamily();
  const activeProfile = isChildMode && activeChild ? activeChild : parentAccount;
  const displayTokens = activeProfile ? activeProfile.tokens : guestTokens;

  const formattedTokens = toArabicDigits(
    Math.round(displayTokens).toLocaleString('en-US').replace(/,/g, '،')
  );

  const mobileHeaderActions: StageActionItem[] = [
    {
      id: 'random',
      label: 'لعبة عشوائية',
      icon: <Gamepad2 className="w-4 h-4" />,
      onClick: onPlayRandom,
      tone: 'gold',
    },
    ...(inGame
      ? MAIN_SECTIONS.filter((item) => item.id !== 'stats').map((item) => ({
          id: `section-${item.id}`,
          label: item.label,
          icon: React.createElement(item.icon, { className: 'w-4 h-4' }),
          onClick: () => onSelectSection(item.id),
          active: activeSection === item.id,
        }))
      : []),
    {
      id: 'stats',
      label: 'الإحصائيات وسجل المباريات',
      icon: <BarChart3 className="w-4 h-4" />,
      onClick: () => onSelectSection('stats'),
    },
    ...(onOpenFriendsModal
      ? [{
          id: 'friends',
          label: 'الأصدقاء والهدايا والدعوات',
          icon: <Users className="w-4 h-4" />,
          onClick: () => onOpenFriendsModal(),
        }]
      : []),
    ...(onToggleMute
      ? [{
          id: 'mute',
          label: muted ? 'تفعيل الصوت' : 'كتم الصوت',
          icon: muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />,
          onClick: onToggleMute,
        }]
      : []),
    ...(onOpenThemeStudio
      ? [{
          id: 'theme',
          label: 'استوديو الطاولة والأوراق',
          icon: <Palette className="w-4 h-4" />,
          onClick: onOpenThemeStudio,
          tone: 'gold' as const,
        }]
      : []),
    ...(onOpenAudioPanel
      ? [{
          id: 'audio',
          label: 'لوحة التحكم الصوتية المتقدمة',
          icon: <Sliders className="w-4 h-4" />,
          onClick: onOpenAudioPanel,
        }]
      : []),
    ...(onOpenReportCenter
      ? [{
          id: 'report',
          label: 'مركز النزاهة والإبلاغ',
          icon: <ShieldAlert className="w-4 h-4" />,
          onClick: onOpenReportCenter,
          tone: 'danger' as const,
        }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#141519]/95 backdrop-blur-md border-b border-white/[0.07] shadow-[0_6px_24px_rgba(0,0,0,0.42)]">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-[58px] sm:h-16 flex items-center justify-between gap-2.5 sm:gap-6">
        {/* Zone 1: Brand Wordmark + Compact Profile HUD on desktop/mobile */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            dir="ltr"
            className="ui-3d-nav-item rounded-lg px-1.5 py-1 font-display text-lg sm:text-xl font-extrabold tracking-tight text-white hover:text-[#F3CB6E] transition-colors whitespace-nowrap shrink-0"
          >
            Alfa Games
          </button>

          {/* Compact Matte Charcoal Player HUD Capsule */}
          <button
            type="button"
            onClick={onOpenProfile ?? openAuthModal}
            aria-label="فتح الملف الشخصي"
            className="ui-3d-nav-item hidden sm:inline-flex items-center gap-2.5 pr-1.5 pl-3 py-1 rounded-full bg-[#1E2026] hover:bg-[#262932] border border-white/[0.09] hover:border-[#E5B44D]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors shrink-0 max-w-[235px]"
          >
            <div className="relative w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-br from-[#F3CB6E] via-[#D9A441] to-[#8C6214] shrink-0 shadow-[0_0_10px_rgba(217,164,65,0.28)]">
              <div className="w-full h-full rounded-full bg-[#141519] overflow-hidden flex items-center justify-center">
                {activeAvatarUrl ? (
                  <img
                    src={activeAvatarUrl}
                    alt={activeProfile?.displayName ?? 'الملف الشخصي'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : activeProfile ? (
                  coPlayChild ? (
                    <Users className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                  )
                ) : (
                  <LogIn className="w-3.5 h-3.5 text-[#F3CB6E]" />
                )}
              </div>
            </div>

            <div className="flex flex-col items-start min-w-0 leading-tight">
              <span className="text-xs font-extrabold text-[#F4F5F7] truncate max-w-[130px]">
                {activeProfile
                  ? coPlayChild
                    ? `${activeProfile.displayName} × ${coPlayChild.displayName}`
                    : activeProfile.displayName
                  : 'تسجيل الدخول'}
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: Desktop Clean Typography Navigation */}
        <nav className="hidden min-[1440px]:flex items-center gap-6 text-sm font-medium text-zinc-300">
          {MAIN_SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = !inGame && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`ui-3d-nav-item inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-[#F3CB6E] border-[#E5B44D] font-bold bg-[#E5B44D]/[0.06]'
                    : 'border-transparent hover:text-white hover:border-white/30 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Coin Balance Capsule (+ green quick store), Utility Icons, Quick Play */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="inline-flex items-center h-9 rounded-full bg-[#111215] border border-white/[0.11] shadow-[inset_0_2px_5px_rgba(0,0,0,0.55)] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => onSelectSection('store')}
              title="رصيد التوكنز — فتح المتجر"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-full text-xs font-extrabold text-[#F8FAFC] hover:text-[#F3CB6E] transition-colors tabular-nums whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />
              <span className="font-mono">{formattedTokens}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('store')}
              aria-label="إضافة توكنز من المتجر"
              className="h-full w-7 sm:w-8 flex items-center justify-center bg-[#18984C] hover:bg-[#1EB25A] text-white transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenProfile ?? openAuthModal}
            aria-label="فتح الملف الشخصي"
            className="sm:hidden w-9 h-9 rounded-full p-[1.5px] bg-gradient-to-br from-[#F3CB6E] to-[#9A6E1B] shrink-0"
          >
            <div className="w-full h-full rounded-full bg-[#191B20] overflow-hidden flex items-center justify-center">
              {activeAvatarUrl ? (
                <img
                  src={activeAvatarUrl}
                  alt="الملف الشخصي"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : activeProfile ? (
                <UserCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <LogIn className="w-4 h-4 text-[#F3CB6E]" />
              )}
            </div>
          </button>

          <PWAInstallButton />

          {onOpenFriendsModal && (
            <button
              type="button"
              onClick={onOpenFriendsModal}
              title="الأصدقاء والهدايا والدعوات"
              aria-label="الأصدقاء والهدايا والدعوات"
              className="ui-3d-nav-item relative hidden min-[1440px]:flex h-9 px-2.5 items-center justify-center gap-1 rounded-lg bg-[#1E2026] hover:bg-[#282B33] border border-white/[0.09] hover:border-[#D9A441]/50 text-zinc-200 hover:text-[#F3CB6E] transition-colors shrink-0"
            >
              <Users className="w-4 h-4" />
              {friendCount > 0 && (
                <span className="hidden sm:inline text-[10px] font-mono font-extrabold text-[#F3CB6E]">
                  {toArabicDigits(friendCount)}
                </span>
              )}
            </button>
          )}

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'الصوت متوقف (انقر للتفعيل)' : 'الصوت مفعّل (انقر للكتم)'}
              aria-label={muted ? 'تفعيل الصوت' : 'كتم الصوت'}
              aria-pressed={!muted}
              className={`ui-3d-nav-item hidden min-[1440px]:flex w-9 h-9 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                muted
                  ? 'bg-[#1E2026] hover:bg-[#282B33] border-white/[0.09] text-zinc-400 hover:text-white'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/55 text-emerald-300'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}

          {onOpenThemeStudio && (
            <button
              type="button"
              onClick={onOpenThemeStudio}
              title="استوديو تخصيص الطاولة والأوراق ٣D"
              aria-label="استوديو تخصيص الطاولة والأوراق ٣D"
              className="ui-3d-nav-item hidden min-[1440px]:flex w-9 h-9 items-center justify-center rounded-lg bg-[#1E2026] hover:bg-[#282B33] border border-[#D9A441]/35 hover:border-[#F3CB6E] text-[#F3CB6E] transition-colors shrink-0"
            >
              <Palette className="w-4 h-4" />
            </button>
          )}

          {onOpenAudioPanel && (
            <button
              type="button"
              onClick={onOpenAudioPanel}
              title="لوحة التحكم الصوتية المتقدمة"
              aria-label="لوحة التحكم الصوتية المتقدمة"
              className="ui-3d-nav-item hidden min-[1440px]:flex w-9 h-9 items-center justify-center rounded-lg bg-[#1E2026] hover:bg-[#282B33] border border-white/[0.09] hover:border-[#D9A441]/50 text-zinc-300 hover:text-[#F3CB6E] transition-colors shrink-0"
            >
              <Sliders className="w-4 h-4" />
            </button>
          )}

          {onOpenReportCenter && (
            <button
              type="button"
              onClick={onOpenReportCenter}
              title="مركز النزاهة والإبلاغ"
              aria-label="مركز النزاهة والإبلاغ"
              className="ui-3d-nav-item hidden min-[1440px]:flex w-9 h-9 items-center justify-center rounded-lg bg-[#1E2026] hover:bg-rose-950/55 border border-white/[0.09] hover:border-rose-400/45 text-zinc-300 hover:text-rose-300 transition-colors shrink-0"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
          )}

          <div className="min-[1440px]:hidden">
            <StageActionsMenu items={mobileHeaderActions} label="خيارات اللعبة والحساب" />
          </div>

          <div className="hidden min-[1440px]:block">
            <button
              type="button"
              onClick={onPlayRandom}
              className="pro-gold-btn px-3 sm:px-4 h-9 text-xs sm:text-sm font-extrabold rounded-lg whitespace-nowrap shrink-0"
            >
              عشوائي
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

interface MobileBottomDockProps {
  activeSection: HomeSectionId;
  onSelectSection: (section: HomeSectionId) => void;
  onGoHome: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activeSection,
  onSelectSection,
  onGoHome,
}) => {
  const items: {
    id: HomeSectionId | 'home';
    label: string;
    icon: React.FC<{ className?: string }>;
    action: () => void;
    active: boolean;
    featured?: boolean;
  }[] = [
    {
      id: 'store',
      label: 'المتجر',
      icon: Store,
      action: () => onSelectSection('store'),
      active: activeSection === 'store',
    },
    {
      id: 'games',
      label: 'الألعاب',
      icon: Gamepad2,
      action: () => onSelectSection('games'),
      active: activeSection === 'games',
    },
    {
      id: 'home',
      label: 'الرئيسية',
      icon: Home,
      action: onGoHome,
      active: activeSection === 'games',
      featured: true,
    },
    {
      id: 'social',
      label: 'الأندية',
      icon: Shield,
      action: () => onSelectSection('social'),
      active: activeSection === 'social',
    },
    {
      id: 'challenges',
      label: 'التحديات',
      icon: Swords,
      action: () => onSelectSection('challenges'),
      active: activeSection === 'challenges',
    },
  ];

  return (
    <nav
      aria-label="التنقل السفلي"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[62px] bg-[#141519]/96 backdrop-blur-lg border-t border-white/[0.09] shadow-[0_-10px_28px_rgba(0,0,0,0.55)] px-2 pb-[env(safe-area-inset-bottom)] flex items-center justify-around"
    >
      {items.map((item) => {
        const Icon = item.icon;
        if (item.featured) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className="relative -mt-4 flex flex-col items-center justify-center gap-0.5 shrink-0"
            >
              <span className="w-11 h-11 rounded-2xl pro-gold-btn flex items-center justify-center shadow-[0_8px_20px_rgba(217,164,65,0.38)]">
                <Icon className="w-5 h-5 text-[#15120A] stroke-[2.3]" />
              </span>
              <span className="text-[10px] font-extrabold text-[#F3CB6E] leading-none">
                {item.label}
              </span>
            </button>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={item.action}
            className={`ui-3d-dock-btn flex flex-col items-center justify-center gap-1 min-w-[54px] h-11 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
              item.active
                ? 'text-[#F3CB6E]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Icon className={`w-4.5 h-4.5 ${item.active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className={`text-[10px] leading-none ${item.active ? 'font-extrabold' : 'font-semibold'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Eye,
  Gift,
  History,
  Lock,
  Palette,
  Plus,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFamily } from '../contexts/FamilyContext';
import {
  FRAME_THEMES,
  FrameThemeId,
  TABLE_THEMES,
  TableThemeId,
  ThemeOption,
  useTablePrefs,
} from '../contexts/TablePrefsContext';
import { PlayerSeatFrame } from '../games/cards/CardTableHUD';
import { PlayingCard } from '../games/cards/PlayingCard';
import {
  DAILY_FREE_TOKENS,
  REWARD_PRIZES,
  TOKEN_PACKAGES,
} from '../data/rewardsCatalog';
import {
  claimDailyFreeTokens,
  createCustomFamilyPrize,
  deleteCustomFamilyPrize,
  markPrizeDelivered,
  purchaseTokenPackage,
  redeemPrizeWithTokens,
} from '../services/familyService';
import { TokenPackageItem } from '../types/account';
import { sound } from '../utils/sound';
import { getTodayDateKey, toArabicDigits } from '../utils/storage';
import { AdvancedAudioControlsPanel } from './AdvancedAudioPanelModal';

type StoreTab = 'free' | 'cosmetics' | 'audio' | 'prizes' | 'buy' | 'ledger';
type CosmeticFilter = 'all' | 'tables' | 'frames' | 'free';

interface RewardsAndTokenStoreProps {
  guestTokens: number;
  muted?: boolean;
  onToggleMute?: () => void;
  onPurchaseGuestCosmetic?: (costTokens: number, unlockKey: string, title: string) => boolean;
}

export const RewardsAndTokenStore: React.FC<RewardsAndTokenStoreProps> = ({
  guestTokens,
  muted,
  onToggleMute,
  onPurchaseGuestCosmetic,
}) => {
  const {
    authUser,
    parentAccount,
    hasPinSet,
    childrenList,
    customPrizes,
    transactions,
    activeChild,
    isChildMode,
    openAuthModal,
    verifyParentPin,
  } = useFamily();

  const {
    prefs,
    playerBadges,
    setTableTheme,
    setFrameTheme,
    isCosmeticUnlocked,
    unlockCosmetic,
  } = useTablePrefs();

  const [activeTab, setActiveTab] = useState<StoreTab>('cosmetics');
  const [cosmeticFilter, setCosmeticFilter] = useState<CosmeticFilter>('all');
  const [previewTableId, setPreviewTableId] = useState<TableThemeId>(prefs.tableTheme);
  const [previewFrameId, setPreviewFrameId] = useState<FrameThemeId>(prefs.frameTheme);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Custom Prize creation state (Parent only)
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customCost, setCustomCost] = useState(200);

  // Token package purchase confirmation state (Parent + PIN required)
  const [selectedPackage, setSelectedPackage] = useState<TokenPackageItem | null>(null);
  const [purchaseTargetId, setPurchaseTargetId] = useState<string>('parent');
  const [purchasePin, setPurchasePin] = useState('');

  const todayKey = getTodayDateKey();
  const activeProfile = isChildMode && activeChild ? activeChild : parentAccount;
  const activeProfileName = activeProfile ? activeProfile.displayName : 'زائر';
  const currentTokens = activeProfile ? activeProfile.tokens : guestTokens;
  const dailyFreeClaimed = activeProfile ? activeProfile.lastFreeClaimDate === todayKey : false;

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const handleEquipOrBuyCosmetic = async (
    kind: 'table' | 'frame',
    item: ThemeOption<TableThemeId> | ThemeOption<FrameThemeId>
  ) => {
    const unlocked = isCosmeticUnlocked(item.unlockKey, item.costTokens);

    if (unlocked) {
      sound.click();
      if (kind === 'table') {
        setTableTheme(item.id as TableThemeId);
        setPreviewTableId(item.id as TableThemeId);
      } else {
        setFrameTheme(item.id as FrameThemeId);
        setPreviewFrameId(item.id as FrameThemeId);
      }
      showNotice('ok', `تم تجهيز «${item.label}» بنجاح للطاولات المباشرة!`);
      return;
    }

    if (currentTokens < item.costTokens) {
      sound.error();
      showNotice(
        'err',
        `رصيدك (${toArabicDigits(currentTokens)} توكن) غير كافٍ لشراء «${item.label}» (${toArabicDigits(item.costTokens)} توكن).`
      );
      return;
    }

    if (authUser && parentAccount && activeProfile) {
      setBusy(true);
      try {
        await redeemPrizeWithTokens({
          parentUid: parentAccount.uid,
          childId: isChildMode && activeChild ? activeChild.id : null,
          profileName: activeProfile.displayName,
          prizeId: item.unlockKey,
          prizeTitle: `${kind === 'table' ? 'طاولة' : 'إطار'}: ${item.label}`,
          costTokens: item.costTokens,
          requiresParentDelivery: false,
        });
        unlockCosmetic(item.unlockKey);
        if (kind === 'table') {
          setTableTheme(item.id as TableThemeId);
          setPreviewTableId(item.id as TableThemeId);
        } else {
          setFrameTheme(item.id as FrameThemeId);
          setPreviewFrameId(item.id as FrameThemeId);
        }
        sound.victory();
        showNotice('ok', `مبارك! تم شراء وتجهيز «${item.label}» في حسابك.`);
      } catch (err) {
        sound.error();
        showNotice('err', err instanceof Error ? err.message : 'تعذر إتمام عملية الشراء.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Guest purchase flow using earned coins
    if (onPurchaseGuestCosmetic) {
      const ok = onPurchaseGuestCosmetic(item.costTokens, item.unlockKey, item.label);
      if (!ok) {
        sound.error();
        showNotice('err', 'رصيد التوكنز غير كافٍ — اجمع توكنز مجانية أو من اللعب أولاً.');
        return;
      }
      unlockCosmetic(item.unlockKey);
      if (kind === 'table') {
        setTableTheme(item.id as TableThemeId);
        setPreviewTableId(item.id as TableThemeId);
      } else {
        setFrameTheme(item.id as FrameThemeId);
        setPreviewFrameId(item.id as FrameThemeId);
      }
      sound.victory();
      showNotice('ok', `مبارك! تم فتح وتجهيز «${item.label}» مقابل ${toArabicDigits(item.costTokens)} توكن.`);
    }
  };

  const handleClaimFreeDaily = async () => {
    if (!authUser || !parentAccount || !activeProfile) {
      openAuthModal();
      return;
    }
    if (dailyFreeClaimed) return;
    setBusy(true);
    try {
      const gained = await claimDailyFreeTokens({
        parentUid: parentAccount.uid,
        childId: isChildMode && activeChild ? activeChild.id : null,
        profileName: activeProfile.displayName,
        todayKey,
      });
      if (gained > 0) {
        sound.victory();
        showNotice('ok', `تمت إضافة +${toArabicDigits(gained)} توكن مجاني إلى رصيد ${activeProfile.displayName}!`);
      } else {
        showNotice('err', 'تم استلام مكافأة اليوم المجانية مسبقاً.');
      }
    } catch {
      sound.error();
      showNotice('err', 'تعذر استلام المكافأة الآن، حاول مجدداً.');
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async (params: {
    prizeId: string;
    title: string;
    costTokens: number;
    requiresParentDelivery: boolean;
    badgeText?: string;
  }) => {
    if (!authUser || !parentAccount || !activeProfile) {
      openAuthModal();
      return;
    }
    if (activeProfile.tokens < params.costTokens) {
      sound.error();
      showNotice('err', 'رصيد التوكنز غير كافٍ — اجمع توكنز مجانية أو اشحن رصيدك.');
      return;
    }
    setBusy(true);
    try {
      await redeemPrizeWithTokens({
        parentUid: parentAccount.uid,
        childId: isChildMode && activeChild ? activeChild.id : null,
        profileName: activeProfile.displayName,
        prizeId: params.prizeId,
        prizeTitle: params.title,
        costTokens: params.costTokens,
        requiresParentDelivery: params.requiresParentDelivery,
        badgeText: params.badgeText,
      });
      sound.victory();
      showNotice(
        'ok',
        params.requiresParentDelivery
          ? `تم طلب جائزة «${params.title}» — بانتظار تسليم الأب أو الأم.`
          : `مبارك! حصلت على جائزة «${params.title}» وتمت إضافتها لملفك.`
      );
    } catch (err) {
      sound.error();
      showNotice('err', err instanceof Error ? err.message : 'تعذر استبدال الجائزة.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomPrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAccount || isChildMode) return;
    if (!customTitle.trim()) return;
    setBusy(true);
    try {
      await createCustomFamilyPrize({
        parentUid: parentAccount.uid,
        title: customTitle.trim(),
        description: customDesc.trim() || 'جائزة عائلية مخصصة من الأب أو الأم',
        costTokens: customCost,
      });
      sound.victory();
      setCustomTitle('');
      setCustomDesc('');
      setCustomCost(200);
      showNotice('ok', 'تمت إضافة الجائزة العائلية المخصصة لقائمة الأسرة!');
    } catch {
      sound.error();
      showNotice('err', 'تعذر حفظ الجائزة المخصصة.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAccount || !selectedPackage || isChildMode) return;
    setBusy(true);
    try {
      if (hasPinSet) {
        const ok = await verifyParentPin(purchasePin.trim());
        if (!ok) {
          sound.error();
          showNotice('err', 'رمز أمان الوالدين غير صحيح — لم يتم الشراء.');
          setBusy(false);
          return;
        }
      }

      const targetChild =
        purchaseTargetId !== 'parent'
          ? childrenList.find((c) => c.id === purchaseTargetId) ?? null
          : null;

      const added = await purchaseTokenPackage({
        parentUid: parentAccount.uid,
        targetChildId: targetChild ? targetChild.id : null,
        targetName: targetChild ? targetChild.displayName : parentAccount.displayName,
        pkg: selectedPackage,
      });

      sound.victory();
      setSelectedPackage(null);
      setPurchasePin('');
      showNotice(
        'ok',
        `تم شحن +${toArabicDigits(added)} توكن بنجاح لحساب ${
          targetChild ? targetChild.displayName : parentAccount.displayName
        }!`
      );
    } catch {
      sound.error();
      showNotice('err', 'تعذر إتمام عملية الشحن التجريبية.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkDelivered = async (txId: string) => {
    if (!parentAccount || isChildMode) return;
    setBusy(true);
    try {
      await markPrizeDelivered(parentAccount.uid, txId);
      sound.victory();
      showNotice('ok', 'تم تأكيد تسليم الجائزة للطفل!');
    } catch {
      sound.error();
      showNotice('err', 'تعذر تحديث حالة الجائزة.');
    } finally {
      setBusy(false);
    }
  };

  const previewTableMeta = TABLE_THEMES.find((t) => t.id === previewTableId) ?? TABLE_THEMES[0];
  const previewFrameMeta = FRAME_THEMES.find((f) => f.id === previewFrameId) ?? FRAME_THEMES[0];

  const visibleTables = TABLE_THEMES.filter((t) => {
    if (cosmeticFilter === 'frames') return false;
    if (cosmeticFilter === 'free') return t.costTokens === 0;
    return true;
  });

  const visibleFrames = FRAME_THEMES.filter((f) => {
    if (cosmeticFilter === 'tables') return false;
    if (cosmeticFilter === 'free') return f.costTokens === 0;
    return true;
  });

  return (
    <section
      id="rewards-store"
      className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-12 border-t border-white/8 space-y-8 scroll-mt-16"
    >
      {/* Store Header & Active Wallet */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            متجر التوكنز ومظاهر الطاولات والجوائز
          </h2>
          <p className="text-sm text-slate-400">
            جهّز طاولتك بالمظاهر المجانية أو اشترِ خلفيات وإطارات فاخرة مثل الطراز الخشبي الملكي والنجمي الفاخر.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="bg-[#131B24] border border-white/10 rounded-xl px-4 py-2.5 flex items-center gap-3 tabular-nums">
            <Coins className="w-5 h-5 text-[#E9AE3B] shrink-0" />
            <div className="text-xs">
              <p className="text-slate-400">
                رصيد {activeProfileName}
                {isChildMode ? ' (حساب طفل)' : parentAccount ? ' (حساب الوالدين)' : ''}
              </p>
              <p className="font-display text-base font-extrabold text-[#E9AE3B]">
                {toArabicDigits(currentTokens)} توكن
              </p>
            </div>
          </div>

          {!parentAccount && (
            <button
              type="button"
              onClick={openAuthModal}
              className="px-4 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              سجّل حسابك (+١٠٠ توكن مجاني)
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-bold border ${
            notice.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/45 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Store Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 pro-panel-recessed rounded-xl">
          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('cosmetics');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'cosmetics'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>خلفيات الطاولات والإطارات</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('audio');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'audio'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>المؤثرات الصوتية</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('free');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'free'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>توكنز مجانية</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('prizes');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'prizes'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>الجوائز والمكافآت</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('buy');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'buy'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>شراء التوكنز</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setActiveTab('ledger');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'ledger'
                ? 'pro-gold-btn font-extrabold'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <History className="w-4 h-4" />
            <span>السجل ومتابعة الوالدين</span>
          </button>
        </div>
      </div>

      {/* Tab 0: Custom Table Backgrounds & Seat Frames Store */}
      {activeTab === 'cosmetics' && (
        <div className="space-y-8">
          {/* Live Interactive Preview Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div
              data-table-theme={previewTableId}
              data-store-preview="true"
              className="lg:col-span-8 felt-surface wood-rim rounded-2xl border border-white/15 p-5 sm:p-6 flex flex-col justify-between gap-4 relative overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/10 pb-2.5">
                <span className="font-extrabold text-[#FDE68A]">
                  معاينة حية للطاولة والإطار
                </span>
                <span className="text-slate-200/85 font-bold">
                  {previewTableMeta.label} · {previewFrameMeta.label}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-around gap-4 py-2">
                <PlayerSeatFrame
                  name={activeProfileName}
                  isTurn
                  timerProgress={0.78}
                  isSelf
                  avatar="player"
                  frameThemeOverride={previewFrameId}
                  subText="معاينة الإطار"
                  achievementsOverride={
                    playerBadges.length > 0 ? playerBadges : ['قاهر الزمن', 'متفوق الذكاء']
                  }
                />

                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-black/25">
                  <PlayingCard card={{ id: 'store-kh', suit: 'hearts', rank: 'K' }} size="sm" />
                  <PlayingCard
                    card={{ id: 'store-as', suit: 'spades', rank: 'A' }}
                    size="sm"
                    highlight
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200/80 border-t border-white/10 pt-2.5">
                <span>اضغط «معاينة» على أي خلفية أو إطار لمشاهدته هنا فوراً قبل الشراء.</span>
                {(previewTableId !== prefs.tableTheme || previewFrameId !== prefs.frameTheme) && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setPreviewTableId(prefs.tableTheme);
                      setPreviewFrameId(prefs.frameTheme);
                    }}
                    className="text-[#FDE68A] hover:text-white font-bold"
                  >
                    إعادة للمجهّز حالياً
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#131B24] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-extrabold text-[#E9AE3B]">ملخص المظهر المعروض</p>
                <div className="space-y-2 text-xs">
                  <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">خلفية الطاولة</span>
                      <span className="font-bold text-[#F5C542] tabular-nums">
                        {previewTableMeta.costTokens === 0
                          ? 'مجاني'
                          : `${toArabicDigits(previewTableMeta.costTokens)} توكن`}
                      </span>
                    </div>
                    <p className="font-bold text-white">{previewTableMeta.label}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {previewTableMeta.description}
                    </p>
                  </div>

                  <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">إطار المقعد والصورة</span>
                      <span className="font-bold text-[#F5C542] tabular-nums">
                        {previewFrameMeta.costTokens === 0
                          ? 'مجاني'
                          : `${toArabicDigits(previewFrameMeta.costTokens)} توكن`}
                      </span>
                    </div>
                    <p className="font-bold text-white">{previewFrameMeta.label}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {previewFrameMeta.description}
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 leading-relaxed border-t border-white/8 pt-3">
                تشمل المكتبة <strong className="text-emerald-400">٥ ثيمات مجانية بالكامل</strong> إلى جانب الطراز الخشبي الملكي والطراز النجمي الفاخر.
              </div>
            </div>
          </div>

          {/* Cosmetics Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#131B24] border border-white/8 rounded-lg">
              {(
                [
                  { id: 'all', label: 'جميع المظاهر' },
                  { id: 'tables', label: 'خلفيات الطاولات' },
                  { id: 'frames', label: 'إطارات اللاعب' },
                  { id: 'free', label: 'المجانية فقط' },
                ] as const
              ).map((f) => {
                const active = cosmeticFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      sound.tabSlide();
                      setCosmeticFilter(f.id);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D99B26] text-[#0B1117]'
                        : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-slate-400 tabular-nums">
              {toArabicDigits(visibleTables.length + visibleFrames.length)} عنصر متاح
            </span>
          </div>

          {/* Table Backgrounds Catalog */}
          {visibleTables.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-lg font-extrabold text-white">
                خلفيات وأسطح طاولات اللعب
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {visibleTables.map((item) => {
                  const unlocked = isCosmeticUnlocked(item.unlockKey, item.costTokens);
                  const equipped = prefs.tableTheme === item.id;
                  const previewing = previewTableId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`bg-[#131B24] rounded-xl overflow-hidden border flex flex-col justify-between transition-colors ${
                        equipped
                          ? 'border-emerald-400/65'
                          : previewing
                            ? 'border-[#F5C542]/70'
                            : 'border-white/10 hover:border-[#D99B26]/45'
                      }`}
                    >
                      <div
                        data-table-theme={item.id}
                        data-store-preview="true"
                        className="felt-surface wood-rim h-24 p-3 flex items-end justify-between border-b border-white/10"
                      >
                        <span
                          className={`text-[11px] font-extrabold ${
                            item.costTokens === 0
                              ? 'text-emerald-300'
                              : item.tierLabel === 'فاخر'
                                ? 'text-[#FDE68A]'
                                : 'text-sky-300'
                          }`}
                        >
                          {item.tierLabel}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-[#F5C542] tabular-nums bg-black/55 px-2 py-0.5 rounded">
                          {item.costTokens === 0
                            ? 'مجاني'
                            : `${toArabicDigits(item.costTokens)} توكن`}
                        </span>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1">
                          <h4 className="font-display text-base font-bold text-white">
                            {item.label}
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sound.click();
                              setPreviewTableId(item.id);
                            }}
                            aria-label={`معاينة ${item.label}`}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-white/10 text-xs font-bold text-slate-200 whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>

                          {equipped ? (
                            <div className="flex-1 py-2 text-center text-xs font-bold text-emerald-400 bg-emerald-950/35 border border-emerald-500/35 rounded-lg">
                              مجهّزة ✓
                            </div>
                          ) : unlocked ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleEquipOrBuyCosmetic('table', item)}
                              className="flex-1 py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                            >
                              تجهيز الآن
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleEquipOrBuyCosmetic('table', item)}
                              className="flex-1 py-2 text-xs font-extrabold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg transition-colors tabular-nums"
                            >
                              شراء ({toArabicDigits(item.costTokens)})
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Avatar & Seat Frames Catalog */}
          {visibleFrames.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-lg font-extrabold text-white">
                إطارات مقاعد اللاعبين المخصصة
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {visibleFrames.map((item) => {
                  const unlocked = isCosmeticUnlocked(item.unlockKey, item.costTokens);
                  const equipped = prefs.frameTheme === item.id;
                  const previewing = previewFrameId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`bg-[#131B24] rounded-xl overflow-hidden border flex flex-col justify-between transition-colors ${
                        equipped
                          ? 'border-emerald-400/65'
                          : previewing
                            ? 'border-[#F5C542]/70'
                            : 'border-white/10 hover:border-[#D99B26]/45'
                      }`}
                    >
                      <div
                        className="h-24 p-3 flex items-center justify-between border-b border-white/10"
                        style={{
                          background: `radial-gradient(circle at 25% 30%, ${item.swatchPrimary}33, ${item.swatchSecondary})`,
                        }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-10 h-10 rounded-full border-2 flex items-center justify-center text-xs font-extrabold text-white shadow-md"
                            style={{
                              borderColor: item.swatchPrimary,
                              backgroundColor: item.swatchSecondary,
                            }}
                          >
                            أنت
                          </span>
                          <span
                            className={`text-[11px] font-extrabold ${
                              item.costTokens === 0
                                ? 'text-emerald-300'
                                : item.tierLabel === 'فاخر'
                                  ? 'text-[#FDE68A]'
                                  : 'text-sky-300'
                            }`}
                          >
                            {item.tierLabel}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-extrabold text-[#F5C542] tabular-nums bg-black/55 px-2 py-0.5 rounded">
                          {item.costTokens === 0
                            ? 'مجاني'
                            : `${toArabicDigits(item.costTokens)} توكن`}
                        </span>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1">
                          <h4 className="font-display text-base font-bold text-white">
                            {item.label}
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sound.click();
                              setPreviewFrameId(item.id);
                            }}
                            aria-label={`معاينة ${item.label}`}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-white/10 text-xs font-bold text-slate-200 whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>

                          {equipped ? (
                            <div className="flex-1 py-2 text-center text-xs font-bold text-emerald-400 bg-emerald-950/35 border border-emerald-500/35 rounded-lg">
                              مجهّز ✓
                            </div>
                          ) : unlocked ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleEquipOrBuyCosmetic('frame', item)}
                              className="flex-1 py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                            >
                              تجهيز الآن
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleEquipOrBuyCosmetic('frame', item)}
                              className="flex-1 py-2 text-xs font-extrabold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg transition-colors tabular-nums"
                            >
                              شراء ({toArabicDigits(item.costTokens)})
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 1: Free Tokens */}
      {activeTab === 'free' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-[#131B24] border border-[#D99B26]/35 rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#E9AE3B]">مكافأة مجانية كل ٢٤ ساعة</p>
              <h3 className="font-display text-2xl font-extrabold text-white">
                هدية الحضور اليومية
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                سجّل حضورك يومياً سواء بحساب الأب أو الأم أو حساب الطفل التابع لتحصل على{' '}
                <strong className="text-[#E9AE3B]">+{toArabicDigits(DAILY_FREE_TOKENS)} توكن مجاني</strong> فوراً.
              </p>
            </div>

            {dailyFreeClaimed ? (
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-400 bg-emerald-950/35 border border-emerald-500/30 rounded-xl px-4 py-3">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>استلمت توكنز اليوم المجانية — عد غداً لهدية جديدة!</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleClaimFreeDaily}
                className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-sm rounded-lg transition-colors"
              >
                {parentAccount
                  ? `استلم +${toArabicDigits(DAILY_FREE_TOKENS)} توكن مجاني الآن`
                  : 'سجّل الدخول لاستلام التوكنز المجانية'}
              </button>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#131B24] border border-white/8 rounded-xl p-5 space-y-2">
              <p className="text-xs font-bold text-emerald-400">+١٠٠ / +٥٠ توكن ترحيبي</p>
              <h4 className="font-display text-base font-bold text-white">التسجيل وإنشاء حساب طفل</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                تُمنح +١٠٠ توكن مجاناً عند تسجيل حساب الأب/الأم و+٥٠ توكن مجاناً عند تسجيل كل حساب طفل تابع.
              </p>
            </div>

            <div className="bg-[#131B24] border border-white/8 rounded-xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#E9AE3B]">+٥٠ توكن يومياً</p>
              <h4 className="font-display text-base font-bold text-white">تحدي اليوم</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                أكمل جولة من اللعبة المختارة يومياً لربح +٥٠ توكن ووسام البطل اليومي.
              </p>
            </div>

            <div className="bg-[#131B24] border border-white/8 rounded-xl p-5 space-y-2">
              <p className="text-xs font-bold text-sky-400">+٣٥ إلى +٤٠ توكن</p>
              <h4 className="font-display text-base font-bold text-white">تحدي الزمن والذكاء الاصطناعي</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                اربح +٣٥ توكن عند الفوز في تحدي الزمن السريع (١٠ ثوانٍ للحركة)، و+٤٠ توكن عند هزيمة الذكاء الاصطناعي.
              </p>
            </div>

            <div className="bg-[#131B24] border border-white/8 rounded-xl p-5 space-y-2">
              <p className="text-xs font-bold text-purple-300">+٢٠ توكن ومكافآت الوالدين</p>
              <h4 className="font-display text-base font-bold text-white">أكاديمية القواعد ومنح الأسرة</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                تعلّم قواعد الألعاب وأجب عن أسئلة الفهم، أو استقبل توكنز تشجيعية من الأب أو الأم.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Prizes & Rewards */}
      {activeTab === 'prizes' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {REWARD_PRIZES.map((prize) => {
              const ownedDigital =
                !prize.requiresParentDelivery &&
                Boolean(activeProfile?.redeemedPrizeIds.includes(prize.id));
              return (
                <div
                  key={prize.id}
                  className="bg-[#131B24] border border-white/8 hover:border-[#D99B26]/45 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-bold ${
                          prize.category === 'family' ? 'text-emerald-400' : 'text-sky-400'
                        }`}
                      >
                        {prize.category === 'family' ? 'جائزة عائلية' : 'وسام رقمي'}
                      </span>
                      <span className="font-mono font-bold text-[#E9AE3B] tabular-nums">
                        {toArabicDigits(prize.costTokens)} توكن
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-white">{prize.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{prize.description}</p>
                  </div>

                  {ownedDigital ? (
                    <div className="py-2 text-center text-xs font-bold text-emerald-400 bg-emerald-950/35 border border-emerald-500/30 rounded-lg">
                      مملوكة في ملفك ✓
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleRedeem({
                          prizeId: prize.id,
                          title: prize.title,
                          costTokens: prize.costTokens,
                          requiresParentDelivery: prize.requiresParentDelivery,
                          badgeText: prize.badgeText,
                        })
                      }
                      className="w-full py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                    >
                      استبدال الجائزة
                    </button>
                  )}
                </div>
              );
            })}

            {customPrizes.map((cp) => (
              <div
                key={cp.id}
                className="bg-[#131B24] border border-emerald-500/30 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-400">جائزة الأسرة المخصصة</span>
                    <span className="font-mono font-bold text-[#E9AE3B] tabular-nums">
                      {toArabicDigits(cp.costTokens)} توكن
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-white">{cp.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{cp.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleRedeem({
                        prizeId: cp.id,
                        title: cp.title,
                        costTokens: cp.costTokens,
                        requiresParentDelivery: true,
                      })
                    }
                    className="flex-1 py-2 text-xs font-bold bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-white border border-white/10 rounded-lg transition-colors"
                  >
                    استبدال الجائزة
                  </button>
                  {parentAccount && !isChildMode && (
                    <button
                      type="button"
                      onClick={() => deleteCustomFamilyPrize(parentAccount.uid, cp.id)}
                      aria-label="حذف الجائزة"
                      className="p-2 rounded-lg bg-[#0B1117] border border-white/10 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Parent Custom Family Prize Creator */}
          {parentAccount && !isChildMode && (
            <form
              onSubmit={handleCreateCustomPrize}
              className="bg-[#131B24] border border-white/10 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Plus className="w-4 h-4 text-[#E9AE3B]" />
                <span>أضف جائزة عائلية مخصصة لأطفالك (يحددها الأب أو الأم)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="اسم الجائزة (مثال: رحلة للحديقة)"
                  className="h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="وصف قصير للجائزة..."
                  className="sm:col-span-2 h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs sm:text-sm text-white"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={10}
                    max={100000}
                    value={customCost}
                    onChange={(e) => setCustomCost(Number(e.target.value))}
                    className="w-28 h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs sm:text-sm text-white font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 h-10 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg transition-colors"
                  >
                    إضافة
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 3: Buy Token Packages */}
      {activeTab === 'buy' && (
        <div className="space-y-6">
          {!parentAccount ? (
            <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-bold text-white">سجّل دخولك بحساب الأب أو الأم أولاً</p>
              <p className="text-xs text-slate-400">
                شراء حزم التوكنز يتطلب حساب الوالدين وتأكيد رمز الأمان (PIN).
              </p>
              <button
                type="button"
                onClick={openAuthModal}
                className="px-6 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg"
              >
                تسجيل الدخول / إنشاء حساب
              </button>
            </div>
          ) : isChildMode ? (
            <div className="bg-[#131B24] border border-amber-500/35 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-white">
                    الشراء محمي بإشراف الوالدين
                  </p>
                  <p className="text-xs text-slate-400">
                    لا يمكن إتمام الشراء من حساب الطفل مباشرة — انتقل إلى وضع الأب أو الأم برمز الأمان لإتمام العملية.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openAuthModal}
                className="px-5 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg whitespace-nowrap"
              >
                فتح وضع الأب/الأم برمز PIN
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {TOKEN_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`bg-[#131B24] rounded-xl p-5 flex flex-col justify-between gap-4 border ${
                      pkg.highlight ? 'border-[#D99B26]/60' : 'border-white/10'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#E9AE3B]">{pkg.title}</span>
                        {pkg.highlight && (
                          <span className="text-emerald-400 font-bold">الأكثر توفيراً</span>
                        )}
                      </div>
                      <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                        {toArabicDigits(pkg.baseTokens)} توكن
                      </p>
                      <p className="text-xs text-emerald-400 font-bold">
                        {pkg.bonusTokens > 0
                          ? `+ ${toArabicDigits(pkg.bonusTokens)} توكن إضافي مجاناً`
                          : 'حزمة أساسية فورية'}
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-200 pt-1">
                        {pkg.priceLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setSelectedPackage(pkg);
                        setPurchasePin('');
                      }}
                      className="w-full py-2.5 text-xs font-bold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg transition-colors"
                    >
                      اختيار الحزمة
                    </button>
                  </div>
                ))}
              </div>

              {selectedPackage && (
                <form
                  onSubmit={handleConfirmPurchase}
                  className="bg-[#131B24] border border-[#D99B26]/45 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-bold text-white">
                        تأكيد شحن {selectedPackage.title} (
                        {toArabicDigits(selectedPackage.baseTokens + selectedPackage.bonusTokens)} توكن)
                      </h4>
                      <p className="text-xs text-slate-400">
                        بوابة شحن تجريبية آمنة — تتم إضافة التوكنز فوراً دون خصم مالي حقيقي.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPackage(null)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className={`grid grid-cols-1 ${hasPinSet ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
                    <select
                      value={purchaseTargetId}
                      onChange={(e) => setPurchaseTargetId(e.target.value)}
                      className="h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs sm:text-sm text-white"
                    >
                      <option value="parent">
                        إضافة إلى رصيدي ({parentAccount.displayName})
                      </option>
                      {childrenList.map((c) => (
                        <option key={c.id} value={c.id}>
                          إضافة إلى حساب الطفل: {c.displayName}
                        </option>
                      ))}
                    </select>

                    {hasPinSet && (
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        required
                        value={purchasePin}
                        onChange={(e) => setPurchasePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="رمز أمان الوالدين (٤ أرقام)"
                        className="h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs sm:text-sm text-white font-mono tracking-widest"
                      />
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="h-10 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors"
                    >
                      {busy ? 'جاري الشحن...' : `تأكيد الشحن (${selectedPackage.priceLabel})`}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 4: Ledger & Parent Delivery Approval */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          {!parentAccount ? (
            <p className="text-sm text-slate-400 bg-[#131B24] border border-white/8 rounded-xl p-6 text-center">
              سجّل دخولك لعرض سجل التوكنز واستبدال الجوائز الخاصة بعائلتك.
            </p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-slate-400 bg-[#131B24] border border-white/8 rounded-xl p-6 text-center">
              لا توجد عمليات مسجلة بعد.
            </p>
          ) : (
            <div className="bg-[#131B24] border border-white/8 rounded-xl divide-y divide-white/8">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-white">{tx.title}</p>
                    <p className="text-xs text-slate-400">
                      الحساب: {tx.profileName} ·{' '}
                      {tx.status === 'pending_delivery'
                        ? 'بانتظار تسليم الوالدين'
                        : tx.status === 'delivered'
                          ? 'تم التسليم للطفل ✓'
                          : 'مكتملة'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        tx.amount >= 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {toArabicDigits(tx.amount)} توكن
                    </span>

                    {tx.status === 'pending_delivery' && !isChildMode && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMarkDelivered(tx.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>تأكيد التسليم</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Integrated Advanced Audio Customization */}
      {activeTab === 'audio' && (
        <div className="bg-[#131B24] border border-[#D99B26]/35 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="border-b border-white/10 pb-3 space-y-1">
            <h3 className="font-display text-lg font-extrabold text-white">
              تخصيص المؤثرات الصوتية المتقدمة
            </h3>
            <p className="text-xs text-slate-400">
              بدّل بين أصوات رمي الورق وأصوات فتح الأوسمة والإنجازات وجرّب كل تأثير مباشرة.
            </p>
          </div>
          <AdvancedAudioControlsPanel muted={muted} onToggleMute={onToggleMute} />
        </div>
      )}
    </section>
  );
};

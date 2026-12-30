import React, { useRef, useState } from 'react';
import {
  Baby,
  Camera,
  Crown,
  Gamepad2,
  Gift,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  Plus,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useFamily } from '../contexts/FamilyContext';
import {
  deleteChildAccount,
  giftTokensToChild,
  mapAuthErrorToArabic,
  registerChildAccount,
  registerParentAccount,
  reloadCurrentUser,
  sendVerificationEmailToCurrentUser,
  signInWithEmail,
  signOutAccount,
  signUpWithEmail,
  upgradeToFamilyMode,
} from '../services/familyService';
import { ChildAgeGroup, ChildAvatarIcon, ParentRole } from '../types/account';
import { resizeImageFileToDataUrl } from '../utils/imageProcessor';
import { loadProgress, toArabicDigits } from '../utils/storage';
import { sound } from '../utils/sound';

const AVATAR_OPTIONS: {
  id: ChildAvatarIcon;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'star', label: 'نجمة', Icon: Star },
  { id: 'rocket', label: 'صاروخ', Icon: Rocket },
  { id: 'crown', label: 'تاج', Icon: Crown },
  { id: 'shield', label: 'درع', Icon: Shield },
  { id: 'sparkles', label: 'تألق', Icon: Sparkles },
  { id: 'gamepad', label: 'لعب', Icon: Gamepad2 },
];

export const ChildAvatarBadge: React.FC<{ icon: ChildAvatarIcon; className?: string }> = ({
  icon,
  className = 'w-5 h-5',
}) => {
  const found = AVATAR_OPTIONS.find((a) => a.id === icon) ?? AVATAR_OPTIONS[0];
  const Comp = found.Icon;
  return <Comp className={className} />;
};

interface AccountAuthModalProps {
  guestTokensCarryover?: number;
}

export const AccountAuthModal: React.FC<AccountAuthModalProps> = ({
  guestTokensCarryover = 0,
}) => {
  const {
    authUser,
    parentAccount,
    parentLoading,
    hasPinSet,
    childrenList,
    activeChild,
    isChildMode,
    coPlayChild,
    activeAvatarUrl,
    hasCustomAvatar,
    authModalOpen,
    closeAuthModal,
    switchToChild,
    switchToParentWithPin,
    startCoPlay,
    stopCoPlay,
    setActiveAvatar,
    clearActiveAvatar,
    refreshAuthUser,
  } = useFamily();

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Account onboarding form (default: personal independent player)
  const [accountName, setAccountName] = useState('');
  const [accountRole, setAccountRole] = useState<ParentRole>('player');
  const [parentPin, setParentPin] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');

  // Upgrade personal account to family mode
  const [upgradeRole, setUpgradeRole] = useState<'father' | 'mother'>('father');
  const [upgradePin, setUpgradePin] = useState('');

  // Unlock parent mode PIN
  const [unlockPin, setUnlockPin] = useState('');

  // Add child form
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState<ChildAgeGroup>('7-9');
  const [childAvatar, setChildAvatar] = useState<ChildAvatarIcon>('star');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Gift tokens to child inline
  const [giftChildId, setGiftChildId] = useState<string | null>(null);
  const [giftAmount, setGiftAmount] = useState<number>(30);
  const [giftReason, setGiftReason] = useState('مكافأة اللعب المشترك');

  if (!authModalOpen) return null;

  const handleEmailAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = authEmail.trim();
    if (!email || !authPassword) {
      setErrorMsg('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    if (authMode === 'register' && authPassword.length < 6) {
      setErrorMsg('كلمة المرور يجب أن تكون ٦ أحرف على الأقل.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (authMode === 'register') {
        const result = await signUpWithEmail(
          email,
          authPassword,
          authDisplayName.trim() || email.split('@')[0] || 'لاعب ألفا'
        );
        refreshAuthUser();
        sound.victory();
        setSuccessMsg(
          result.needsConfirmation
            ? 'تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.'
            : 'تم إنشاء حسابك بنجاح. يمكنك الآن إكمال بياناتك الشخصية.'
        );
      } else {
        await signInWithEmail(email, authPassword);
        refreshAuthUser();
        sound.victory();
        setSuccessMsg('تم تسجيل الدخول بنجاح.');
      }
      setAuthPassword('');
    } catch (err) {
      setErrorMsg(
        mapAuthErrorToArabic(err, authMode === 'register' ? 'إنشاء الحساب' : 'تسجيل الدخول')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendVerifyEmail = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await sendVerificationEmailToCurrentUser();
      setSuccessMsg('تم إرسال رسالة تأكيد البريد الإلكتروني — افتح بريدك ثم اضغط "تحديث الحالة".');
    } catch {
      setErrorMsg('تعذر إرسال رسالة التفعيل حالياً.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const ok = await reloadCurrentUser();
      refreshAuthUser();
      if (ok) {
        sound.victory();
        setSuccessMsg('تم توثيق البريد الإلكتروني بنجاح!');
      } else {
        setErrorMsg('لم يتم تأكيد البريد بعد. افتح رابط التأكيد في بريدك ثم اضغط تحديث الحالة.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 160, 'image/webp', 0.86);
      setActiveAvatar(dataUrl);
      sound.victory();
      setSuccessMsg('تم رفع صورة الملف الشخصي وحفظها بنجاح!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signOutAccount();
      sound.click();
      closeAuthModal();
    } catch {
      setErrorMsg('تعذر تسجيل الخروج حالياً.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    if (accountRole !== 'player' && !/^\d{4}$/.test(parentPin.trim())) {
      setErrorMsg('يرجى إدخال رمز أمان مكوّن من ٤ أرقام إنجليزية (مثال: 1234).');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await registerParentAccount({
        uid: authUser.uid,
        email: authUser.email ?? 'user@alfagames.app',
        displayName:
          accountName.trim() ||
          authUser.displayName ||
          (accountRole === 'player' ? 'لاعب' : accountRole === 'father' ? 'الأب' : 'الأم'),
        parentRole: accountRole,
        pin: accountRole === 'player' ? undefined : parentPin.trim(),
        initialBonusTokens: guestTokensCarryover,
        initialProgress: loadProgress(),
      });
      sound.victory();
      setSuccessMsg('تم تسجيل حسابك بنجاح وإضافة ١٠٠ توكن ترحيبي!');
    } catch {
      setErrorMsg('تعذر حفظ بيانات الحساب، يرجى المحاولة مجدداً.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpgradeFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAccount) return;
    if (!/^\d{4}$/.test(upgradePin.trim())) {
      setErrorMsg('أدخل رمز أمان مكوّن من ٤ أرقام لإضافة حسابات الأطفال.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await upgradeToFamilyMode({
        uid: parentAccount.uid,
        parentRole: upgradeRole,
        pin: upgradePin.trim(),
      });
      sound.victory();
      setUpgradePin('');
      setSuccessMsg('تم تفعيل حساب العائلة! يمكنك الآن تسجيل حسابات الأطفال واللعب معهم.');
    } catch {
      setErrorMsg('تعذر تفعيل الوضع العائلي.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    const ok = await switchToParentWithPin(unlockPin.trim());
    setBusy(false);
    if (ok) {
      sound.click();
      setUnlockPin('');
      setSuccessMsg('تم التبديل إلى الحساب الرئيسي.');
    } else {
      sound.error();
      setErrorMsg('رمز أمان الوالدين غير صحيح.');
    }
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAccount) return;
    if (!childName.trim()) {
      setErrorMsg('يرجى كتابة اسم الطفل.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await registerChildAccount({
        parentUid: parentAccount.uid,
        displayName: childName.trim(),
        ageGroup: childAge,
        avatarIcon: childAvatar,
      });
      sound.victory();
      setChildName('');
      setSuccessMsg('تم تسجيل حساب الطفل بنجاح (+٥٠ توكن ترحيبي) — جاهز للعب المشترك!');
    } catch {
      setErrorMsg('تعذر تسجيل حساب الطفل.');
    } finally {
      setBusy(false);
    }
  };

  const handleGiftSubmit = async (childId: string, name: string) => {
    if (!parentAccount) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await giftTokensToChild({
        parentUid: parentAccount.uid,
        childId,
        childName: name,
        amount: giftAmount,
        reason: giftReason,
      });
      sound.victory();
      setGiftChildId(null);
      setSuccessMsg(`تم إرسال +${toArabicDigits(giftAmount)} توكن إلى ${name}!`);
    } catch {
      setErrorMsg('تعذر إرسال التوكنز للطفل.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteChild = async (childId: string) => {
    if (!parentAccount) return;
    if (confirmDeleteId !== childId) {
      setConfirmDeleteId(childId);
      return;
    }
    setBusy(true);
    try {
      await deleteChildAccount(parentAccount.uid, childId);
      setConfirmDeleteId(null);
      sound.click();
    } finally {
      setBusy(false);
    }
  };

  const roleLabel =
    parentAccount?.parentRole === 'father'
      ? 'حساب الأب'
      : parentAccount?.parentRole === 'mother'
        ? 'حساب الأم'
        : 'حساب شخصي';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="إدارة الحسابات واللعب العائلي"
    >
      <div className="w-full max-w-2xl bg-[#131B24] border border-white/12 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden my-0 sm:my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/8 bg-[#0E151D]">
          <div>
            <h2 className="font-display text-base sm:text-xl font-extrabold text-white">
              الحساب الشخصي والعائلي · التوكنز والجوائز
            </h2>
            <p className="text-xs text-slate-400">
              سجّل كلاعب مستقل أو كأب/أم للعب المشترك مع أطفالك
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleAvatarUpload(e)}
            className="hidden"
          />

          {errorMsg && (
            <div className="bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs font-bold px-4 py-3 rounded-lg leading-relaxed">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs font-bold px-4 py-3 rounded-lg leading-relaxed">
              {successMsg}
            </div>
          )}

          {/* Case 1: Not Signed In */}
          {!authUser && (
            <div className="space-y-5 text-center py-2">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-extrabold text-white">
                  سجّل دخولك في Alfa Games
                </h3>
                <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                  يمكنك التسجيل بحساب شخصي للعب الفردي وتحديات الورق، أو تفعيل الحساب العائلي للعب المشترك مع أطفالك وحفظ التوكنز والجوائز.
                </p>
              </div>

              {/* Guest Profile Picture Upload Card */}
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-right">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-[#131B24] border border-[#D99B26]/45 flex items-center justify-center shrink-0">
                    {activeAvatarUrl ? (
                      <img
                        src={activeAvatarUrl}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera className="w-5 h-5 text-[#E9AE3B]" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">صورة الملف الشخصي (الزائر / اللاعب)</p>
                    <p className="text-[11px] text-slate-400">تظهر على طاولات اللعب وفي الشريط العلوي</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/40 text-[#FDE68A] rounded-lg"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{activeAvatarUrl ? 'تغيير الصورة' : 'رفع صورة'}</span>
                  </button>
                  {hasCustomAvatar && (
                    <button
                      type="button"
                      onClick={() => {
                        clearActiveAvatar();
                        sound.click();
                      }}
                      className="px-2.5 py-2 text-xs font-bold text-rose-300 hover:text-rose-200"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-right text-xs">
                <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3.5 space-y-1">
                  <p className="font-bold text-[#E9AE3B]">+١٠٠ توكن ترحيبي</p>
                  <p className="text-slate-400">رصيد مجاني فوري عند إنشاء أي حساب جديد</p>
                </div>
                <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3.5 space-y-1">
                  <p className="font-bold text-emerald-400">حساب فردي أو عائلي</p>
                  <p className="text-slate-400">حرية التسجيل للاعب المستقل أو للأب والأم</p>
                </div>
                <div className="bg-[#0B1117] border border-white/8 rounded-xl p-3.5 space-y-1">
                  <p className="font-bold text-sky-400">حفظ سحابي عبر Supabase</p>
                  <p className="text-slate-400">بريد وكلمة مرور، بدون اعتماد على Google</p>
                </div>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3 text-right">
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B1117] border border-white/10 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold ${authMode === 'login' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold ${authMode === 'register' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
                  >
                    إنشاء حساب جديد
                  </button>
                </div>
                {authMode === 'register' && (
                  <input
                    type="text"
                    maxLength={60}
                    value={authDisplayName}
                    onChange={(event) => setAuthDisplayName(event.target.value)}
                    placeholder="الاسم الظاهر (اختياري)"
                    className="w-full h-11 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-sm text-white focus:border-[#D99B26]"
                  />
                )}
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={authEmail}
                  onChange={(event) => setAuthEmail(event.target.value)}
                  placeholder="البريد الإلكتروني"
                  className="w-full h-11 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-sm text-white focus:border-[#D99B26]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  value={authPassword}
                  onChange={(event) => setAuthPassword(event.target.value)}
                  placeholder="كلمة المرور (٦ أحرف على الأقل)"
                  className="w-full h-11 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-sm text-white focus:border-[#D99B26]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-60 text-[#0B1117] font-bold text-sm rounded-lg transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {busy
                      ? 'جاري تنفيذ العملية...'
                      : authMode === 'register'
                        ? 'إنشاء الحساب'
                        : 'تسجيل الدخول'}
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* Case 2: Signed In, Email Verification Pending */}
          {authUser && !authUser.emailVerified && (
            <div className="bg-[#0B1117] border border-amber-500/35 rounded-xl p-5 space-y-4 text-right">
              <div className="flex items-center gap-2.5 text-amber-300 font-bold text-sm">
                <MailCheck className="w-5 h-5 shrink-0" />
                <span>توثيق الحساب مطلوب قبل حفظ البيانات السحابية</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                أنت مسجل حالياً بحساب ({authUser.email || 'الحساب الحالي'}) غير موثق البريد بعد. افتح رسالة التأكيد في بريدك لإكمال حماية الحساب.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSendVerifyEmail()}
                  className="px-4 py-2 rounded-lg bg-[#131B24] border border-white/15 text-xs font-bold text-white"
                >
                  إرسال رسالة التوثيق
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCheckVerified()}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-bold text-emerald-300"
                >
                  تحديث الحالة
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className="px-3 py-2 text-xs text-slate-400 hover:text-white"
                >
                  تسجيل الخروج
                </button>
              </div>
            </div>
          )}

          {/* Case 2b: Signed In & Verified, Loading or Needs Onboarding */}
          {authUser && authUser.emailVerified && parentLoading && (
            <p className="text-sm text-slate-300 text-center py-8">جاري تحميل بيانات الحساب...</p>
          )}

          {authUser && authUser.emailVerified && !parentLoading && !parentAccount && (
            <form onSubmit={handleRegisterAccount} className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-extrabold text-white">
                  اختر نوع حسابك وأكمل التسجيل
                </h3>
                <p className="text-xs text-slate-400">
                  مرحباً {authUser.email} — يمكنك البدء بحساب شخصي مباشر أو حساب عائلي لإضافة الأبناء.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">نوع الحساب</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountRole('player')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors ${
                      accountRole === 'player'
                        ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B]'
                        : 'bg-[#0B1117] text-slate-300 border-white/12'
                    }`}
                  >
                    حساب شخصي (لاعب مستقل)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountRole('father')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors ${
                      accountRole === 'father'
                        ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B]'
                        : 'bg-[#0B1117] text-slate-300 border-white/12'
                    }`}
                  >
                    حساب عائلي (الأب)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountRole('mother')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors ${
                      accountRole === 'mother'
                        ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B]'
                        : 'bg-[#0B1117] text-slate-300 border-white/12'
                    }`}
                  >
                    حساب عائلي (الأم)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">الاسم الظاهر</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder={authUser.displayName || 'مثال: فهد'}
                    className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-sm text-white focus:border-[#D99B26]"
                  />
                </div>

                {accountRole !== 'player' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      رمز أمان الوالدين (٤ أرقام)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={parentPin}
                      onChange={(e) => setParentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="مثال: 1234"
                      className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-sm text-white tracking-widest font-mono focus:border-[#D99B26]"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  تبديل الحساب
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-sm rounded-lg transition-colors"
                >
                  {busy ? 'جاري التسجيل...' : 'إنشاء الحساب واستلام +١٠٠ توكن'}
                </button>
              </div>
            </form>
          )}

          {/* Case 3: Registered Account */}
          {authUser && parentAccount && (
            <div className="space-y-5">
              {/* Active Account Banner + Profile Photo Upload */}
              <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      title="اضغط لرفع صورة شخصية"
                      className="relative w-12 h-12 rounded-full overflow-hidden bg-[#D99B26]/15 border-2 border-[#D99B26]/50 flex items-center justify-center text-[#E9AE3B] group shrink-0"
                    >
                      {activeAvatarUrl ? (
                        <img
                          src={activeAvatarUrl}
                          alt={parentAccount.displayName}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : isChildMode && activeChild ? (
                        <ChildAvatarBadge icon={activeChild.avatarIcon} className="w-5 h-5" />
                      ) : coPlayChild ? (
                        <Users className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <UserCheck className="w-5 h-5" />
                      )}
                      <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-4 h-4 text-white" />
                      </span>
                    </button>
                    <div>
                      <p className="text-sm font-bold text-white">
                        {isChildMode && activeChild
                          ? `${activeChild.displayName} (حساب طفل)`
                          : coPlayChild
                            ? `${parentAccount.displayName} × ${coPlayChild.displayName} (لعب مشترك)`
                            : `${parentAccount.displayName} (${roleLabel})`}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        الرصيد:{' '}
                        <strong className="text-[#E9AE3B]">
                          {toArabicDigits(
                            isChildMode && activeChild ? activeChild.tokens : parentAccount.tokens
                          )}{' '}
                          توكن
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/35 text-[#FDE68A] rounded-lg"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#E9AE3B]" />
                      <span>{hasCustomAvatar ? 'تغيير الصورة' : 'رفع صورة شخصية'}</span>
                    </button>
                    {hasCustomAvatar && (
                      <button
                        type="button"
                        onClick={() => {
                          clearActiveAvatar();
                          sound.click();
                          setSuccessMsg('تمت استعادة الصورة الافتراضية للملف الشخصي.');
                        }}
                        className="px-2.5 py-2 text-xs font-bold bg-[#131B24] border border-white/10 text-rose-300 hover:text-rose-200 rounded-lg"
                      >
                        إزالة
                      </button>
                    )}
                    {coPlayChild && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          stopCoPlay();
                        }}
                        className="px-3 py-2 text-xs font-bold bg-[#131B24] border border-white/10 text-slate-300 hover:text-white rounded-lg"
                      >
                        إنهاء اللعب المشترك
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#131B24] hover:bg-rose-950/50 border border-white/10 hover:border-rose-500/40 text-slate-200 hover:text-rose-200 rounded-lg transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Child Solo Mode Unlock Gate */}
              {isChildMode ? (
                <form
                  onSubmit={handleUnlockParent}
                  className="bg-[#0B1117] border border-amber-500/30 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Lock className="w-4 h-4" />
                    <span>وضع الطفل النشط · العودة للحساب الرئيسي</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {hasPinSet
                      ? 'أدخل رمز أمان الوالدين (٤ أرقام) للعودة إلى الحساب الرئيسي أو بدء جلسة لعب مشتركة.'
                      : 'اضغط للعودة إلى الحساب الرئيسي.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {hasPinSet && (
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        required
                        value={unlockPin}
                        onChange={(e) => setUnlockPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="رمز الوالدين (٤ أرقام)"
                        className="h-10 w-44 px-3 rounded-lg bg-[#131B24] border border-white/12 text-sm text-white font-mono tracking-widest"
                      />
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg"
                    >
                      العودة للحساب الرئيسي
                    </button>
                  </div>
                </form>
              ) : parentAccount.parentRole === 'player' && !hasPinSet && childrenList.length === 0 ? (
                /* Optional Family Upgrade Card for Solo Players */
                <form
                  onSubmit={handleUpgradeFamily}
                  className="bg-[#0B1117] border border-white/10 rounded-xl p-5 space-y-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>هل ترغب بإضافة أطفال واللعب معهم؟ (اختياري)</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      حسابك يعمل الآن كحساب شخصي كامل. يمكنك اختيارياً تفعيل الحساب العائلي لإضافة حسابات أطفالك واللعب معهم في نفس الجلسة.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={upgradeRole}
                      onChange={(e) => setUpgradeRole(e.target.value as 'father' | 'mother')}
                      className="h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white"
                    >
                      <option value="father">تفعيل كحساب الأب</option>
                      <option value="mother">تفعيل كحساب الأم</option>
                    </select>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={upgradePin}
                      onChange={(e) => setUpgradePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="رمز أمان الوالدين (٤ أرقام)"
                      className="h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white font-mono tracking-widest"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-10 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg"
                    >
                      تفعيل الوضع العائلي
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Family Co-Play & Children List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                        <Baby className="w-4 h-4 text-[#E9AE3B]" />
                        <span>أبناؤك المشاركون في اللعب ({toArabicDigits(childrenList.length)})</span>
                      </h3>
                    </div>

                    {childrenList.length === 0 ? (
                      <p className="text-xs text-slate-400 bg-[#0B1117] border border-white/8 rounded-xl p-4">
                        أضف اسم طفلك بالأسفل لتشاركه اللعب معاً في ألعاب العائلة والأطفال وتكسبا التوكنز سوياً.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {childrenList.map((child) => {
                          const isCoPlaying = coPlayChild?.id === child.id;
                          return (
                            <div
                              key={child.id}
                              className={`bg-[#0B1117] border rounded-xl p-4 space-y-3 ${
                                isCoPlaying ? 'border-emerald-500/50' : 'border-white/10'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                                    <ChildAvatarBadge icon={child.avatarIcon} className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold text-white">{child.displayName}</p>
                                    <p className="text-xs text-slate-400 tabular-nums">
                                      {toArabicDigits(child.ageGroup)} سنوات · الرصيد:{' '}
                                      <span className="text-[#E9AE3B] font-bold">
                                        {toArabicDigits(child.tokens)} توكن
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sound.victory();
                                      startCoPlay(child.id);
                                      closeAuthModal();
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
                                  >
                                    <Users className="w-3.5 h-3.5" />
                                    <span>العب معه الآن</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sound.click();
                                      switchToChild(child.id);
                                      closeAuthModal();
                                    }}
                                    className="px-3 py-1.5 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-white/12 text-slate-200 rounded-lg transition-colors"
                                  >
                                    حساب الطفل فقط
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGiftChildId((cur) => (cur === child.id ? null : child.id))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-white/10 text-[#E9AE3B] rounded-lg"
                                  >
                                    <Gift className="w-3.5 h-3.5" />
                                    <span>مكافأة</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteChild(child.id)}
                                    className={`p-1.5 rounded-lg border text-xs transition-colors ${
                                      confirmDeleteId === child.id
                                        ? 'bg-rose-600/30 border-rose-400 text-rose-200 px-2.5'
                                        : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-rose-300'
                                    }`}
                                  >
                                    {confirmDeleteId === child.id ? 'تأكيد الحذف؟' : <Trash2 className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>

                              {giftChildId === child.id && (
                                <div className="pt-3 border-t border-white/8 flex flex-wrap items-center gap-2.5">
                                  <select
                                    value={giftAmount}
                                    onChange={(e) => setGiftAmount(Number(e.target.value))}
                                    className="h-9 px-2.5 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white"
                                  >
                                    <option value={20}>+٢٠ توكن</option>
                                    <option value={50}>+٥٠ توكن</option>
                                    <option value={100}>+١٠٠ توكن</option>
                                  </select>
                                  <input
                                    type="text"
                                    maxLength={80}
                                    value={giftReason}
                                    onChange={(e) => setGiftReason(e.target.value)}
                                    placeholder="سبب المكافأة..."
                                    className="flex-1 min-w-[140px] h-9 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleGiftSubmit(child.id, child.displayName)}
                                    className="px-4 h-9 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg"
                                  >
                                    إرسال
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Register New Child Form */}
                  <form
                    onSubmit={handleAddChild}
                    className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-4"
                  >
                    <h4 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#E9AE3B]" />
                      <span>إضافة حساب طفل للعب المشترك</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        maxLength={50}
                        required
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        placeholder="اسم الطفل (مثال: سارة أو فهد)"
                        className="h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs sm:text-sm text-white focus:border-[#D99B26]"
                      />
                      <select
                        value={childAge}
                        onChange={(e) => setChildAge(e.target.value as ChildAgeGroup)}
                        className="h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs sm:text-sm text-white"
                      >
                        <option value="4-6">الفئة العمرية: ٤ – ٦ سنوات</option>
                        <option value="7-9">الفئة العمرية: ٧ – ٩ سنوات</option>
                        <option value="10-12">الفئة العمرية: ١٠ – ١٢ سنة</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {AVATAR_OPTIONS.map(({ id, label, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setChildAvatar(id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                              childAvatar === id
                                ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B] font-bold'
                                : 'bg-[#131B24] text-slate-300 border-white/10'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="px-5 py-2 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        إضافة الطفل (+٥٠ توكن)
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

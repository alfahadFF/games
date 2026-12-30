import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppAuthUser, EmailAuthResult } from '../types/auth';

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
const supabasePublishableKey = String(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
).trim();

export const isSupabaseAuthConfigured = Boolean(supabaseUrl && supabasePublishableKey);

let client: SupabaseClient | null = null;
let cachedUser: AppAuthUser | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseAuthConfigured) {
    throw new Error('Supabase Authentication is not configured.');
  }
  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'alfa_supabase_auth_v1',
      },
    });
  }
  return client;
}

function toAppAuthUser(user: User | null): AppAuthUser | null {
  if (!user) return null;
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    typeof metadata.display_name === 'string' && metadata.display_name.trim()
      ? metadata.display_name.trim()
      : typeof metadata.displayName === 'string' && metadata.displayName.trim()
        ? metadata.displayName.trim()
        : user.email?.split('@')[0] || 'لاعب ألفا';
  const photoURL =
    typeof metadata.avatar_url === 'string'
      ? metadata.avatar_url
      : typeof metadata.photoURL === 'string'
        ? metadata.photoURL
        : null;
  return {
    uid: user.id,
    email: user.email ?? '',
    displayName,
    photoURL,
    emailVerified: Boolean(user.email_confirmed_at ?? user.confirmed_at),
  };
}

export function getCachedSupabaseUser(): AppAuthUser | null {
  return cachedUser;
}

export function mapSupabaseAuthError(error: unknown, fallback = 'الحساب'): string {
  const candidate = error as { code?: string; message?: string; status?: number };
  const code = candidate?.code ?? '';
  const message = candidate?.message ?? '';

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (code === 'email_exists' || /already registered|already been registered/i.test(message)) {
    return 'هذا البريد مسجل بالفعل. يمكنك تسجيل الدخول أو استخدام بريد آخر.';
  }
  if (code === 'weak_password' || /password.*(short|weak)/i.test(message)) {
    return 'كلمة المرور ضعيفة. استخدم ٦ أحرف على الأقل.';
  }
  if (code === 'over_email_send_rate_limit' || /rate limit/i.test(message)) {
    return 'تم الوصول لحد الطلبات. انتظر قليلاً ثم حاول مرة أخرى.';
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم حاول الدخول.';
  }
  if (code === 'user_not_found' || /user not found/i.test(message)) {
    return 'لا يوجد حساب بهذا البريد. يمكنك إنشاء حساب جديد.';
  }
  if (code === 'session_not_found' || /session.*not found/i.test(message)) {
    return 'انتهت الجلسة. سجّل الدخول مرة أخرى.';
  }
  if (candidate?.status === 429) {
    return 'عدد المحاولات كبير. انتظر قليلاً ثم حاول مرة أخرى.';
  }
  return `تعذر إتمام عملية ${fallback}. يرجى المحاولة مرة أخرى.`;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<EmailAuthResult> {
  const auth = getSupabaseClient().auth;
  const { data, error } = await auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { display_name: displayName.trim() } },
  });
  if (error) throw error;
  const user = toAppAuthUser(data.user);
  if (!user) throw new Error('Supabase did not return a user.');
  cachedUser = data.session ? user : null;
  return { user, needsConfirmation: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<AppAuthUser> {
  const auth = getSupabaseClient().auth;
  const { data, error } = await auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  const user = toAppAuthUser(data.user);
  if (!user) throw new Error('Supabase did not return a user.');
  cachedUser = user;
  return user;
}

export async function signOutSupabase(): Promise<void> {
  if (!isSupabaseAuthConfigured) return;
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
  cachedUser = null;
}

export async function sendSupabaseVerificationEmail(email: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
  });
  if (error) throw error;
}

export async function refreshSupabaseUser(): Promise<AppAuthUser | null> {
  if (!isSupabaseAuthConfigured) return null;
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error) throw error;
  cachedUser = toAppAuthUser(data.user);
  return cachedUser;
}

export function subscribeToSupabaseAuth(
  callback: (user: AppAuthUser | null) => void
): () => void {
  if (!isSupabaseAuthConfigured) {
    cachedUser = null;
    callback(null);
    return () => {};
  }
  const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
    cachedUser = toAppAuthUser(session?.user ?? null);
    callback(cachedUser);
  });
  return () => data.subscription.unsubscribe();
}

import { ApiError } from './api.js';
import { getSupabase, isSupabaseConfigured, SUPABASE_CONFIG_MESSAGE } from './supabase.js';

function authErrorMessage(error) {
  const message = String(error?.message ?? '').toLowerCase();
  if (message.includes('invalid login credentials')) {
    return 'الإيميل أو كلمة السر غلط.';
  }
  if (message.includes('email not confirmed')) {
    return 'الإيميل لسه مش متأكد. أكّد الحساب من لوحة Supabase.';
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'مش قادر أوصل للسيرفر. اتأكد من الاتصال وجرّب تاني.';
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'محاولات كتير، استنى شوية وجرّب تاني.';
  }
  console.error('Supabase auth request failed:', error);
  return 'تعذر تسجيل الدخول. جرّب تاني.';
}

export function authAvailable() {
  return isSupabaseConfigured();
}

export async function getCurrentSession() {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session ?? null;
}

export function onAuthChange(callback) {
  const supabase = getSupabase();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function signIn(email, password) {
  const supabase = getSupabase();
  if (!supabase) throw new ApiError(SUPABASE_CONFIG_MESSAGE, { status: 503 });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email ?? '').trim(),
    password: String(password ?? ''),
  });
  if (error) throw new ApiError(authErrorMessage(error), { status: error.status ?? 0 });
  return data.session;
}

export async function signOut() {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error && error.name !== 'AuthSessionMissingError') {
    console.error('Supabase sign out failed:', error);
    throw new ApiError('تعذر تسجيل الخروج. جرّب تاني.', { status: error.status ?? 0 });
  }
}

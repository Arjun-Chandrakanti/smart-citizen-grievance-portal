import { createClient } from '@supabase/supabase-js';

// Fallback public credentials
const FALLBACK_URL = 'https://hfbvwouynrejssfqcsrw.supabase.co';
const FALLBACK_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmYnZ3b3V5bnJlanNzZnFjc3J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4Nzk0MjYsImV4cCI6MjEwNTQ1NTQyNn0.VEPOXTJrH4niwLqYulqG_4L1y4zR7gs5HIOkZpEk0W8';

function resolveSupabaseConfig(): { url: string; key: string } {
  const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
  const nodeEnv = typeof process !== 'undefined' ? process.env : undefined;

  const rawUrl = (metaEnv?.VITE_SUPABASE_URL || nodeEnv?.VITE_SUPABASE_URL || nodeEnv?.SUPABASE_URL || '').trim();
  const rawKey = (metaEnv?.VITE_SUPABASE_ANON_KEY || nodeEnv?.VITE_SUPABASE_ANON_KEY || nodeEnv?.SUPABASE_ANON_KEY || '').trim();

  const isHttpUrl = (val: string) => val.startsWith('http://') || val.startsWith('https://');

  let url = FALLBACK_URL;
  let key = FALLBACK_ANON_KEY;

  if (isHttpUrl(rawUrl)) {
    url = rawUrl;
  } else if (isHttpUrl(rawKey)) {
    // Handled swapped env values
    url = rawKey;
  }

  if (rawKey && !isHttpUrl(rawKey)) {
    key = rawKey;
  } else if (rawUrl && !isHttpUrl(rawUrl)) {
    // Handled swapped env values
    key = rawUrl;
  }

  return { url, key };
}

const { url: supabaseUrl, key: supabaseAnonKey } = resolveSupabaseConfig();

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

// Capture URL recovery/verification hints synchronously before Supabase client clears URL hash/params
export const initialAuthUrlState = (() => {
  if (typeof window === 'undefined') {
    return {
      pathname: '/',
      hasRecoveryHint: false,
      hasRecoveryError: false,
      hasSignupHint: false
    };
  }
  const pathname = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const hash = window.location.hash || '';
  const action = searchParams.get('action');
  const view = searchParams.get('view');
  const type = searchParams.get('type');

  const isResetRoute =
    pathname === '/reset-password' ||
    action === 'reset-password' ||
    view === 'reset-password' ||
    hash === '#reset-password';
  const hasRecoveryType = hash.includes('type=recovery') || type === 'recovery';
  const hasAuthError =
    hash.includes('error=') ||
    hash.includes('error_code=') ||
    searchParams.has('error') ||
    searchParams.has('error_code');

  return {
    pathname,
    hasRecoveryHint: isResetRoute || hasRecoveryType,
    hasRecoveryError: (isResetRoute || hasRecoveryType) && hasAuthError,
    hasSignupHint:
      pathname === '/verify-email' ||
      action === 'verify-email' ||
      view === 'verify-email' ||
      hash === '#verify-email' ||
      hash.includes('type=signup') ||
      type === 'signup'
  };
})();

let recoveryEventActive = false;
const recoveryListeners = new Set<(active: boolean) => void>();

supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    recoveryEventActive = true;
    recoveryListeners.forEach((listener) => listener(true));
  } else if (event === 'SIGNED_OUT') {
    recoveryEventActive = false;
    recoveryListeners.forEach((listener) => listener(false));
  }
});

export function getRecoveryEventActive(): boolean {
  return recoveryEventActive;
}

export function clearRecoveryEventState(): void {
  recoveryEventActive = false;
  recoveryListeners.forEach((listener) => listener(false));
}

export function subscribeRecoveryEvent(listener: (active: boolean) => void): () => void {
  recoveryListeners.add(listener);
  return () => {
    recoveryListeners.delete(listener);
  };
}

/**
 * Returns the exact application URL for Supabase email redirect.
 * Uses VITE_APP_URL if defined, otherwise window.location.origin
 */
export function getEmailRedirectUrl(): string {
  const envUrl = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl) {
    return `${envUrl}/verify-email`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/verify-email`;
  }
  return 'http://localhost:5173/verify-email';
}

/**
 * Returns the exact application URL for Supabase password reset redirect.
 * Uses VITE_APP_URL if defined, otherwise window.location.origin (e.g. http://localhost:5173/reset-password or http://localhost:3000/reset-password).
 */
export function getPasswordResetRedirectUrl(): string {
  const envUrl = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl) {
    return `${envUrl}/reset-password`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/reset-password`;
  }
  return 'http://localhost:5173/reset-password';
}


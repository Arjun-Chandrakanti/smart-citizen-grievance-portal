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

/**
 * Returns the exact application URL for Supabase email redirect.
 * Uses VITE_APP_URL if defined, otherwise window.location.origin
 * Ensures local dev uses localhost:3000 and production uses deployed URL
 */
export function getEmailRedirectUrl(): string {
  const envUrl = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl) {
    return `${envUrl}/?action=verify-email`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?action=verify-email`;
  }
  return 'http://localhost:3000/?action=verify-email';
}

/**
 * Returns the exact application URL for Supabase password reset redirect.
 * Returns ?action=reset-password dynamically.
 */
export function getPasswordResetRedirectUrl(): string {
  const envUrl = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl) {
    return `${envUrl}/?action=reset-password`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?action=reset-password`;
  }
  return 'http://localhost:3000/?action=reset-password';
}


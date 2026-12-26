/**
 * Centralized server-side environment & Supabase configuration.
 *
 * NOTE:
 * - Private secrets (SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET, GEMINI_API_KEY) MUST ONLY
 *   be read from server-side process.env and MUST NEVER be hardcoded or exposed to the client.
 * - The Supabase URL and public anon key below are public client-safe identifiers kept solely
 *   as a compatibility fallback until SUPABASE_URL / SUPABASE_ANON_KEY are configured in
 *   runtime environment variables. They do NOT bypass Row Level Security.
 */

const isHttpUrl = (val?: string): boolean =>
  Boolean(val && (val.startsWith('http://') || val.startsWith('https://')));

// Compatibility fallback for existing deployment (public project URL & public anon role key only)
const COMPAT_SUPABASE_URL = 'https://hfbvwouynrejssfqcsrw.supabase.co';
const COMPAT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmYnZ3b3V5bnJlanNzZnFjc3J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4Nzk0MjYsImV4cCI6MjEwNTQ1NTQyNn0.VEPOXTJrH4niwLqYulqG_4L1y4zR7gs5HIOkZpEk0W8';

export interface SupabaseServerConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  isUsingEnvConfig: boolean;
  hasServiceRoleKey: boolean;
}

export function getSupabaseServerConfig(): SupabaseServerConfig {
  const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const rawAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const rawServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  // Safely handle inverted env variables if accidentally swapped
  let url = '';
  let anonKey = '';

  if (isHttpUrl(rawUrl)) {
    url = rawUrl;
  } else if (isHttpUrl(rawAnonKey)) {
    url = rawAnonKey;
  }

  if (rawAnonKey && !isHttpUrl(rawAnonKey)) {
    anonKey = rawAnonKey;
  } else if (rawUrl && !isHttpUrl(rawUrl)) {
    anonKey = rawUrl;
  }

  const isUsingEnvConfig = Boolean(url && anonKey);

  if (!url) url = COMPAT_SUPABASE_URL;
  if (!anonKey) anonKey = COMPAT_SUPABASE_ANON_KEY;

  const serviceRoleKey = rawServiceRoleKey && !isHttpUrl(rawServiceRoleKey) ? rawServiceRoleKey : '';

  return {
    url,
    anonKey,
    serviceRoleKey,
    isUsingEnvConfig,
    hasServiceRoleKey: Boolean(serviceRoleKey)
  };
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function hasGeminiApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

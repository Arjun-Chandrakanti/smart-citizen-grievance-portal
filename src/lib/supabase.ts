import { createClient } from '@supabase/supabase-js';

// Load Supabase public credentials
// CRITICAL: Only the anonymous/publishable key is used in the frontend.
// The service-role key is strictly forbidden and never imported or exposed here.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://hfbvwouynrejssfqcsrw.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmYnZ3b3V5bnJlanNzZnFjc3J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4Nzk0MjYsImV4cCI6MjEwNTQ1NTQyNn0.VEPOXTJrH4niwLqYulqG_4L1y4zR7gs5HIOkZpEk0W8';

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

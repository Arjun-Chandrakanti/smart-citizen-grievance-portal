import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, 
  Lock, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  RefreshCw,
  KeyRound
} from 'lucide-react';
import {
  supabase,
  getRecoveryEventActive,
  clearRecoveryEventState,
  subscribeRecoveryEvent,
  initialAuthUrlState
} from '../../lib/supabase.ts';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface ResetPasswordPageProps {
  onNavigateToLogin: (prefilledEmail?: string, notice?: string) => void;
  onRequestNewLink: () => void;
}

// Guard against React StrictMode double-exchanging the same single-use PKCE code
const exchangedRecoveryCodes = new Set<string>();

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  onNavigateToLogin,
  onRequestNewLink
}) => {
  const { t } = useLanguage();

  // Verification state: 'checking' | 'valid' | 'invalid' | 'success'
  const [sessionStatus, setSessionStatus] = useState<'checking' | 'valid' | 'invalid' | 'success'>('checking');
  const [userEmail, setUserEmail] = useState<string>('');
  const [invalidReason, setInvalidReason] = useState<string | null>(null);

  // Form inputs
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & loading
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const markValidSession = (email?: string) => {
      if (isCancelled) return;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      setSessionStatus((prev) => (prev === 'success' ? 'success' : 'valid'));
      if (email) {
        setUserEmail(email);
      }
    };

    const unsubscribeRecovery = subscribeRecoveryEvent(async (active) => {
      if (active && !isCancelled) {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.user) {
          markValidSession(data.session.user.email || '');
        }
      }
    });

    // Listen to Supabase Auth state changes (especially PASSWORD_RECOVERY)
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (isCancelled) return;
      if (event === 'PASSWORD_RECOVERY') {
        if (session?.user) {
          markValidSession(session.user.email || '');
        }
      } else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
        if (
          getRecoveryEventActive() ||
          initialAuthUrlState.hasRecoveryHint ||
          window.location.pathname === '/reset-password'
        ) {
          markValidSession(session.user.email || '');
        }
      }
    });

    const initRecoverySession = async () => {
      if (typeof window === 'undefined') return;

      const hash = window.location.hash || '';
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(hash.replace(/^#/, ''));

      // 1. Check for Supabase Auth redirect errors (e.g. otp_expired, access_denied)
      const hasUrlError =
        hash.includes('error=') ||
        hash.includes('error_code=') ||
        searchParams.has('error') ||
        searchParams.has('error_code') ||
        initialAuthUrlState.hasRecoveryError;

      if (hasUrlError) {
        const errorCode = hashParams.get('error_code') || searchParams.get('error_code') || '';
        const errorDesc = hashParams.get('error_description') || searchParams.get('error_description') || '';
        if (!isCancelled) {
          if (errorCode === 'otp_expired') {
            setInvalidReason(
              t(
                'otpExpiredResetMsg',
                'This password reset link has expired or was already used. Please request a new reset link.'
              )
            );
          } else if (errorDesc) {
            setInvalidReason(decodeURIComponent(errorDesc.replace(/\+/g, ' ')));
          }
          setSessionStatus('invalid');
        }
        return;
      }

      // 2. Check existing / initialized Supabase recovery session first
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user) {
          markValidSession(sessionData.session.user.email || '');
          return;
        }
      } catch (e) {
        console.warn('[Supabase session check error]:', e);
      }

      // 3. Exchange PKCE code once if detectSessionInUrl has not exchanged it yet
      const code = searchParams.get('code');
      if (code && !exchangedRecoveryCodes.has(code)) {
        exchangedRecoveryCodes.add(code);
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data?.session?.user) {
            markValidSession(data.session.user.email || '');
            return;
          }
        } catch (e) {
          console.warn('[Supabase PKCE code exchange error]:', e);
        }
      }

      // 4. Give Supabase detectSessionInUrl a brief window to finish initializing from hash/code
      const hasRecoveryParams =
        getRecoveryEventActive() ||
        Boolean(code) ||
        hash.includes('access_token') ||
        hash.includes('type=recovery');

      fallbackTimer = setTimeout(async () => {
        if (isCancelled) return;
        try {
          const { data } = await supabase.auth.getSession();
          if (isCancelled) return;
          if (data?.session?.user) {
            markValidSession(data.session.user.email || '');
          } else {
            setSessionStatus((prev) => (prev === 'valid' || prev === 'success' ? prev : 'invalid'));
          }
        } catch {
          if (!isCancelled) {
            setSessionStatus((prev) => (prev === 'valid' || prev === 'success' ? prev : 'invalid'));
          }
        }
      }, hasRecoveryParams ? 1500 : 400);
    };

    initRecoverySession();

    return () => {
      isCancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      unsubscribeRecovery();
      authListener?.subscription?.unsubscribe();
    };
  }, [t]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Step 3: Mandatory field & password validation
    if (!newPassword) {
      setErrorMessage(t('passwordRequired', 'Please enter a new password.'));
      return;
    }

    if (!newPassword.trim()) {
      setErrorMessage(t('passwordWhitespaceError', 'Password cannot be empty or contain only spaces.'));
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage(t('passwordMinLength', 'Password must be at least 6 characters long.'));
      return;
    }

    if (!confirmPassword) {
      setErrorMessage(t('confirmPasswordRequired', 'Please re-enter your new password.'));
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(t('passwordsDoNotMatch', 'New password and re-entered password do not match.'));
      return;
    }

    setIsLoading(true);

    try {
      // Step 4: Verify active recovery session before allowing password update
      const { data: sessionCheck, error: sessionErr } = await supabase.auth.getSession();
      const activeSession = sessionCheck?.session;

      if (sessionErr || !activeSession || !activeSession.user) {
        setSessionStatus('invalid');
        setInvalidReason(
          t(
            'recoverySessionExpired',
            'Your password recovery session has expired or is invalid. Please request a new reset link.'
          )
        );
        return;
      }

      // Update password via Supabase Auth
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        console.error('[Supabase Auth updateUser Error]:', error);
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('expired') || msg.includes('invalid') || msg.includes('session')) {
          setSessionStatus('invalid');
          return;
        }
        if (msg.includes('same password') || msg.includes('different from the old password')) {
          setErrorMessage(
            t('samePasswordError', 'Your new password must be different from your previous password.')
          );
          return;
        }
        setErrorMessage(
          error.message ||
            t(
              'resetPasswordFailed',
              'Unable to reset password. Please ensure your link is still valid or request a new reset link.'
            )
        );
        return;
      }

      const emailToSync = data?.user?.email || activeSession.user.email || userEmail;

      // Synchronize profile password hash with backend using verified Supabase access token
      if (emailToSync) {
        try {
          await apiClient.resetPassword(
            {
              email: emailToSync,
              newPassword,
              confirmPassword
            },
            activeSession.access_token
          );
        } catch (syncErr) {
          console.warn('[Profile password sync notice]:', syncErr);
        }
      }

      // Clear recovery state and end temporary recovery session cleanly
      clearRecoveryEventState();
      await supabase.auth.signOut().catch(() => {});

      const doneMsg = t(
        'passwordResetSuccessfully',
        'Password reset successfully. You can now sign in with your new password.'
      );
      setSessionStatus('success');
      setSuccessMessage(doneMsg);

      // Redirect user to Login page after showing confirmation
      redirectTimerRef.current = setTimeout(() => {
        onNavigateToLogin(emailToSync, doneMsg);
      }, 2200);
    } catch (err: any) {
      console.error('[Reset Password Exception]:', err);
      setErrorMessage(
        t('resetPasswordFailed', 'Unable to update password. Please try again or request a new reset link.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900 transition-colors">
      <div className="w-full max-w-md">
        
        {/* Main Card */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 sm:p-8 transition-colors">
          
          {/* Header & Branding */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900 mb-3">
              <Building2 className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t('portalTitle', 'Smart Citizen Grievance Portal')}
            </h1>
            <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200 mt-2">
              {t('resetYourPassword', 'Reset Your Password')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t('chooseNewPasswordDesc', 'Create a new, strong password for your account.')}
            </p>
          </div>

          {/* STATE 1: CHECKING SESSION */}
          {sessionStatus === 'checking' && (
            <div className="py-8 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
                {t('validatingResetLink', 'Verifying password reset security link...')}
              </p>
            </div>
          )}

          {/* STATE 2: INVALID OR EXPIRED LINK */}
          {sessionStatus === 'invalid' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {t('invalidOrExpiredTitle', 'Link Expired or Invalid')}
                  </p>
                  <p className="leading-relaxed">
                    {invalidReason ||
                      t(
                        'invalidOrExpiredMsg',
                        'This password reset link is invalid or has expired. Please request a new reset link.'
                      )}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={onRequestNewLink}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t('requestNewResetLink', 'Request New Reset Link')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToLogin()}
                  className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-center cursor-pointer"
                >
                  {t('backToSignIn', 'Back to Sign In')}
                </button>
              </div>
            </div>
          )}

          {/* STATE 3: SUCCESS */}
          {sessionStatus === 'success' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                    {t('passwordResetSuccessTitle', 'Password reset successfully.')}
                  </p>
                  <p className="leading-relaxed text-emerald-800 dark:text-emerald-300">
                    {successMessage ||
                      t(
                        'passwordResetSuccessDesc',
                        'Your password has been securely updated. Redirecting you to the Login page...'
                      )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
                  onNavigateToLogin(
                    userEmail,
                    successMessage || t('passwordResetSuccessfully', 'Password reset successfully.')
                  );
                }}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{t('goToLogin', 'Go to Login')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STATE 4: VALID SESSION - RESET FORM */}
          {sessionStatus === 'valid' && (
            <form onSubmit={handleResetPassword} noValidate className="space-y-4 animate-in fade-in duration-150">
              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{errorMessage}</span>
                </div>
              )}

              {userEmail && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>{t('accountEmail', 'Account')}:</span>
                  <span className="font-semibold text-slate-900 dark:text-white font-mono">{userEmail}</span>
                </div>
              )}

              {/* New Password */}
              <div>
                <label 
                  htmlFor="new-password" 
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t('newPassword', 'New Password')} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder={t('enterNewPasswordPlaceholder', 'Minimum 6 characters')}
                    autoComplete="new-password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showNewPassword ? t('hidePassword', 'Hide password') : t('showPassword', 'Show password')}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Re-enter New Password */}
              <div>
                <label 
                  htmlFor="confirm-password" 
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t('reenterNewPassword', 'Re-enter New Password')} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder={t('reenterNewPasswordPlaceholder', 'Re-enter your new password')}
                    autoComplete="new-password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showConfirmPassword ? t('hidePassword', 'Hide password') : t('showPassword', 'Show password')}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{t('updatingPassword', 'Updating Password...')}</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>{t('resetPasswordBtn', 'Reset Password')}</span>
                  </>
                )}
              </button>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};


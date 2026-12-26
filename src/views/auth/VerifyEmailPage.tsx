import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  ArrowRight, 
  ShieldCheck, 
  Mail
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { supabase } from '../../lib/supabase.ts';
import { ThemeToggle } from '../../context/ThemeContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { LanguageSelector } from '../../components/common/LanguageSelector.tsx';

interface VerifyEmailPageProps {
  token?: string;
  onNavigateToLogin: (prefilledEmail?: string, verifiedBanner?: boolean) => void;
  onNavigateToRegister?: (verifiedEmail: string, token: string) => void;
}

export const VerifyEmailPage: React.FC<VerifyEmailPageProps> = ({
  token: initialToken,
  onNavigateToLogin,
  onNavigateToRegister
}) => {
  const { t } = useLanguage();
  const [token, setToken] = useState<string>(initialToken || '');
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState<string>('');
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const [isRegistration, setIsRegistration] = useState<boolean>(false);
  
  // Resend state
  const [resendEmail, setResendEmail] = useState<string>('');
  const [isResending, setIsResending] = useState<boolean>(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const checkVerification = async () => {
      const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
      const emailParam = (searchParams.get('email') || '').trim().toLowerCase();

      if (typeof window !== 'undefined') {
        const hash = window.location.hash || '';

        // 1a. Check for Supabase Auth redirect errors (e.g. #error=access_denied&error_code=otp_expired)
        if (hash.includes('error=') || hash.includes('error_code=')) {
          const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
          const errorCode = hashParams.get('error_code') || '';
          const rawDesc = hashParams.get('error_description') || '';
          const cleanDesc = rawDesc ? decodeURIComponent(rawDesc.replace(/\+/g, ' ')) : '';

          if (emailParam) {
            setResendEmail(emailParam);
            // Determine if this user is already verified (e.g. link was already clicked/used)
            try {
              const statusRes = await apiClient.checkRegistrationStatus('', emailParam);
              if (statusRes && statusRes.isVerified && !isCancelled) {
                setStatus('success');
                setMessage(t('emailAlreadyVerified', 'Your email address is already verified! You can proceed to log in.'));
                setVerifiedEmail(emailParam);
                return;
              }
            } catch {
              // Not yet verified
            }
          }

          if (!isCancelled) {
            setStatus('error');
            if (errorCode === 'otp_expired') {
              setMessage(cleanDesc || t('otpExpiredMsg', 'Email confirmation link is invalid or has expired. If you recently registered, request a new link below or proceed to log in if already confirmed.'));
            } else {
              setMessage(cleanDesc || t('verificationFailed', 'Verification link expired or invalid.'));
            }
          }
          return;
        }

        // Helper to invoke server-side verification and surface real account status
        const applyVerificationResult = async (addr: string, supaAccessToken?: string): Promise<boolean> => {
          setResendEmail(addr);
          try {
            const res = await apiClient.verifyEmail(addr, supaAccessToken);
            if (isCancelled) return true;
            setStatus('success');
            setVerifiedEmail(res.email || addr);
            setMessage(
              res.message ||
                (res.accountStatus === 'ACTIVE'
                  ? 'Email verified successfully! Account active — you can now log in.'
                  : t('emailVerifiedSuccess', 'Email verified successfully!'))
            );
            return true;
          } catch (err: any) {
            if (isCancelled) return true;
            if (err?.accountStatus === 'SUSPENDED' || err?.accountStatus === 'REJECTED') {
              setStatus('error');
              setVerifiedEmail(addr);
              setMessage(
                err.message ||
                  'Email verified successfully, but your account is suspended or access is restricted.'
              );
              return true;
            }
            if (err?.accountStatus === 'PENDING_VERIFICATION' || err?.status === 403) {
              setStatus('error');
              setMessage(
                err.message ||
                  'Email verification pending. Please click the verification link sent to your email.'
              );
              return true;
            }
            return false;
          }
        };

        // 1b. Check if redirected from Supabase with hash tokens (e.g. #access_token=...&type=signup)
        if (hash && (hash.includes('access_token') || hash.includes('type=signup'))) {
          try {
            const { data } = await supabase.auth.getSession();
            if (!isCancelled) {
              const sessionEmail = (data?.session?.user?.email || '').trim().toLowerCase();
              const isAdminSession = sessionEmail === 'admin@grievance.gov.in';
              const verifiedAddr = (!isAdminSession && sessionEmail) ? sessionEmail : emailParam;
              const accessToken = data?.session?.access_token;

              if (verifiedAddr) {
                const handled = await applyVerificationResult(verifiedAddr, accessToken);
                if (handled) return;
              }
            }
          } catch (e) {
            console.warn('Session check error from hash:', e);
          }
        }

        // 1c. Check PKCE code in URL search params (e.g. ?code=...)
        const code = searchParams.get('code');
        if (code) {
          try {
            const { data } = await supabase.auth.exchangeCodeForSession(code);
            if (!isCancelled) {
              const sessionEmail = (data?.session?.user?.email || '').trim().toLowerCase();
              const isAdminSession = sessionEmail === 'admin@grievance.gov.in';
              const verifiedAddr = (!isAdminSession && sessionEmail) ? sessionEmail : emailParam;
              const accessToken = data?.session?.access_token;

              if (verifiedAddr) {
                const handled = await applyVerificationResult(verifiedAddr, accessToken);
                if (handled) return;
              }
            }
          } catch (e) {
            console.warn('[Supabase PKCE code exchange notice]:', e);
          }
        }

        // 1d. Direct status check via URL email parameter (ONLY succeeds if Supabase Auth actually confirmed it)
        const hasOtherToken = Boolean(initialToken || searchParams.get('token') || searchParams.get('token_hash'));
        if (emailParam && emailParam.includes('@') && !hasOtherToken) {
          const handled = await applyVerificationResult(emailParam);
          if (handled) return;
        }
      }

      // 2. Read token or token_hash from query string
      let activeToken = initialToken;
      let tokenHash = '';

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (!activeToken) {
          activeToken = params.get('token') || '';
        }
        tokenHash = params.get('token_hash') || '';
      }

      // Without a valid verification token/hash or PKCE code, do NOT use unrelated cached session
      if (!activeToken && !tokenHash) {
        if (!isCancelled) {
          setStatus('error');
          setMessage(t('verificationFailed', 'Verification link expired or invalid.'));
          if (emailParam) {
            setResendEmail(emailParam);
          }
        }
        return;
      }

      try {
        setToken(activeToken || tokenHash);
        const res = await apiClient.verifyRegistrationToken(activeToken || tokenHash);
        if (!isCancelled) {
          if (res.success && res.email) {
            setStatus('success');
            setMessage(res.message || t('emailVerifiedSuccess', 'Email verified successfully!'));
            setVerifiedEmail(res.email);
            setResendEmail(res.email);
            setIsRegistration(true);

            if (onNavigateToRegister) {
              setTimeout(() => {
                if (!isCancelled) {
                  onNavigateToRegister(res.email, activeToken || tokenHash);
                }
              }, 1200);
            }
          } else {
            setStatus('error');
            setMessage(res.message || t('verificationFailed', 'Verification link expired or invalid.'));
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          setStatus('error');
          setMessage(err.message || t('verificationFailed', 'Verification link expired or invalid.'));
        }
      }
    };

    checkVerification();

    return () => {
      isCancelled = true;
    };
  }, [initialToken]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim() || isResending) return;

    setIsResending(true);
    setResendNotice(null);
    setResendError(null);

    try {
      await apiClient.resendVerificationEmail(resendEmail.trim().toLowerCase());
      setResendNotice(t('verificationCodeSent', 'Verification code sent to your email.'));
    } catch (err: any) {
      console.error('[Supabase Resend Error]:', err);
      setResendError(err.message || t('error', 'Unable to send verification email.'));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0b1220] flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-end items-center gap-2 px-4 mb-2">
          <ThemeToggle />
          <LanguageSelector variant="compact" className="scale-90" />
        </div>
        <div className="flex justify-center mb-3">
          <div className="w-12 h-12 bg-navy-900 rounded-md flex items-center justify-center text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          {t('verifyEmail', 'Verify Email')}
        </h2>
        <p className="mt-1 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {t('portalTitle', 'Smart Citizen Grievance Portal')}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white dark:bg-slate-800 py-8 px-6 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xs text-center space-y-6 transition-colors">
          
          {/* STATE 1: VERIFYING IN PROGRESS */}
          {status === 'verifying' && (
            <div className="py-6 space-y-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 animate-spin">
                <RefreshCw className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t('verifyingEmail', 'Verifying your email address...')}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                {t('waitingForVerification', 'Waiting for email verification...')}
              </p>
            </div>
          )}

          {/* STATE 2: VERIFICATION SUCCESSFUL */}
          {status === 'success' && (
            <div className="py-4 space-y-5">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-2 border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {t('emailVerifiedSuccess', 'Email verified successfully!')}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                  {message || t('emailVerifiedSuccess', 'Email verified successfully!')}
                </p>
                {verifiedEmail && (
                  <div className="inline-block mt-2 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    ✓ {t('emailVerifiedBadge', 'Email Verified')}: {verifiedEmail}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => onNavigateToLogin(verifiedEmail, true)}
                  className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{t('proceedToLogin', 'Proceed to Login')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STATE 3: VERIFICATION ERROR / EXPIRED */}
          {status === 'error' && (
            <div className="py-4 space-y-5 text-left">
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-2 border-rose-200 dark:border-rose-800 mb-3">
                  <AlertCircle className="w-9 h-9" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('verificationFailed', 'Verification link expired or invalid.')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-sm mx-auto leading-relaxed">
                  {message || t('verificationFailed', 'Verification link expired or invalid.')}
                </p>
              </div>

              {resendNotice && (
                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{resendNotice}</span>
                </div>
              )}

              {resendError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{resendError}</span>
                </div>
              )}

              {/* Resend Verification Form */}
              <form onSubmit={handleResend} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t('resendVerification', 'Resend Verification Email')}
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder={t('enterEmail', 'Enter your email')}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>

                <button
                  type="submit"
                  disabled={isResending || !resendEmail.trim()}
                  className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 disabled:opacity-60 text-white rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isResending ? 'animate-spin' : ''}`} />
                  <span>{isResending ? t('sending', 'Sending...') : t('resendVerification', 'Resend Verification Email')}</span>
                </button>
              </form>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => onNavigateToLogin()}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium underline cursor-pointer"
                >
                  {t('backToSignIn', 'Back to Sign In')}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default VerifyEmailPage;

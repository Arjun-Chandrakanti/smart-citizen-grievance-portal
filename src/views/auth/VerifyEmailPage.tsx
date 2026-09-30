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
      // 1. Check if redirected from Supabase with hash tokens (e.g. #access_token=...&type=signup)
      if (typeof window !== 'undefined') {
        const hash = window.location.hash;
        if (hash && (hash.includes('access_token') || hash.includes('type=signup'))) {
          console.log('[Supabase Auth] Detected confirmation hash in URL:', hash);
          try {
            const { data, error } = await supabase.auth.getSession();
            if (!isCancelled) {
              if (data?.session?.user) {
                const email = data.session.user.email || '';
                if (email) {
                  await apiClient.verifyEmail(email).catch(() => {});
                }
                setStatus('success');
                setMessage('Email verified successfully! Proceeding to complete registration details...');
                setVerifiedEmail(email);
                setResendEmail(email);
                setIsRegistration(true);
                if (onNavigateToRegister && email) {
                  setTimeout(() => {
                    if (!isCancelled) {
                      onNavigateToRegister(email, 'supabase-verified');
                    }
                  }, 800);
                }
                // Clear hash for clean URL
                window.history.replaceState(null, '', window.location.pathname);
                return;
              }
            }
          } catch (e) {
            console.warn('Session check error from hash:', e);
          }
        }

        // 1b. Check PKCE code in URL search params (e.g. ?code=...)
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get('code');
        if (code) {
          console.log('[Supabase Auth] Detected PKCE confirmation code in URL:', code);
          try {
            const { data, error } = await supabase.auth.exchangeCodeForSession(code);
            if (!isCancelled && data?.session?.user) {
              const email = data.session.user.email || '';
              if (email) {
                await apiClient.verifyEmail(email).catch(() => {});
              }
              setStatus('success');
              setMessage('Email verified successfully! Proceeding to complete registration details...');
              setVerifiedEmail(email);
              setResendEmail(email);
              setIsRegistration(true);
              if (onNavigateToRegister && email) {
                setTimeout(() => {
                  if (!isCancelled) {
                    onNavigateToRegister(email, 'supabase-verified');
                  }
                }, 800);
              }
              window.history.replaceState(null, '', window.location.pathname);
              return;
            }
          } catch (e) {
            console.warn('[Supabase PKCE code exchange notice]:', e);
          }
        }
      }

      // 2. Read token or token_hash from query string
      let activeToken = initialToken;
      let tokenHash = '';
      let type = 'signup';

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (!activeToken) {
          activeToken = params.get('token') || '';
        }
        tokenHash = params.get('token_hash') || '';
        if (params.get('type')) {
          type = params.get('type')!;
        }
      }

      if (!activeToken && !tokenHash) {
        // Also check if current session is already confirmed
        const { data } = await supabase.auth.getSession();
        if (data?.session?.user && (data.session.user.confirmed_at || (data.session.user as any).email_confirmed_at)) {
          if (!isCancelled) {
            setStatus('success');
            setMessage('Email verified successfully! Your account is active.');
            setVerifiedEmail(data.session.user.email || '');
            return;
          }
        }

        if (!isCancelled) {
          setStatus('error');
          setMessage('No verification token found. Please check your verification link or request a new one.');
        }
        return;
      }

      setToken(activeToken || tokenHash);

      // 3. Verify with Supabase Auth or API backend
      try {
        if (tokenHash) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as any
          });

          if (error) {
            throw error;
          }

          if (!isCancelled) {
            setStatus('success');
            setMessage('Email verified successfully! Proceeding to complete registration details...');
            const verifiedAddr = data.user?.email || '';
            if (verifiedAddr) {
              setVerifiedEmail(verifiedAddr);
              setResendEmail(verifiedAddr);
              setIsRegistration(true);
              if (onNavigateToRegister) {
                setTimeout(() => {
                  if (!isCancelled) {
                    onNavigateToRegister(verifiedAddr, 'supabase-verified');
                  }
                }, 800);
              }
            }
          }
          return;
        }

        // Standard token verification via API client
        const res = await apiClient.verifyEmail(activeToken!);
        if (!isCancelled) {
          setStatus('success');
          const isReg = (res as any).isRegistrationVerification || !res.message?.includes('activated');
          setIsRegistration(isReg);
          setMessage('Email verified successfully.');
          if (res.email) {
            setVerifiedEmail(res.email);
            setResendEmail(res.email);
          }
          if (isReg && onNavigateToRegister && res.email) {
            setTimeout(() => {
              if (!isCancelled) {
                onNavigateToRegister(res.email, activeToken!);
              }
            }, 1000);
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          setStatus('error');
          setMessage(err.message || 'This verification link is invalid or has expired. Please request a new verification email.');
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
      setResendNotice('Verification email sent. Please check your inbox and click the verification link to activate your account.');
    } catch (err: any) {
      console.error('[Supabase Resend Error]:', err);
      setResendError(err.message || 'Unable to send verification email. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-end px-4 mb-2">
          <ThemeToggle />
        </div>
        <div className="flex justify-center mb-3">
          <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-md">
            <ShieldCheck className="w-8 h-8" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account Verification
        </h2>
        <p className="mt-1 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Smart Citizen Grievance Portal &bull; Supabase Authentication
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white dark:bg-slate-800 py-8 px-6 shadow-sm border border-slate-200 dark:border-slate-700 rounded-2xl text-center space-y-6 transition-colors">
          
          {/* STATE 1: VERIFYING IN PROGRESS */}
          {status === 'verifying' && (
            <div className="py-6 space-y-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 animate-spin">
                <RefreshCw className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Verifying Email Address...</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Please wait while we validate your Supabase verification token and activate your account.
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
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Email verified successfully.</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                  {isRegistration 
                    ? 'Your email address has been verified. Redirecting to registration details...'
                    : 'Your email address has been verified and your account is now activated. You can now log in to the portal.'}
                </p>
                {verifiedEmail && (
                  <div className="inline-block mt-2 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    ✓ Email Verified: {verifiedEmail}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                {isRegistration && onNavigateToRegister ? (
                  <button
                    type="button"
                    onClick={() => onNavigateToRegister(verifiedEmail, token)}
                    className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Continue to Registration Details</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateToLogin(verifiedEmail, true)}
                    className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Proceed to Login</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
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
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Verification Link Invalid or Expired</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-sm mx-auto leading-relaxed">
                  {message || 'This verification link is invalid, has expired, or has already been used.'}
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
                  Request a New Verification Link:
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter your registered email"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>

                <button
                  type="submit"
                  disabled={isResending || !resendEmail.trim()}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isResending ? 'animate-spin' : ''}`} />
                  <span>{isResending ? 'Sending...' : 'Resend Verification Email'}</span>
                </button>
              </form>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => onNavigateToLogin()}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium underline"
                >
                  Return to Login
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

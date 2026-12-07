import React, { useState } from 'react';
import { 
  Building2, 
  Mail, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle,
  Send
} from 'lucide-react';
import { supabase, getPasswordResetRedirectUrl } from '../../lib/supabase.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface ForgotPasswordPageProps {
  onNavigateToLogin: (prefilledEmail?: string, notice?: string) => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onNavigateToLogin
}) => {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail) {
      setError(t('emailRequired', 'Please enter your registered email address.'));
      return;
    }

    if (!emailRegex.test(cleanEmail)) {
      setError(t('validEmailRequired', 'Please enter a valid email address.'));
      return;
    }

    setIsLoading(true);

    try {
      const redirectUrl = getPasswordResetRedirectUrl();

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: redirectUrl
      });

      if (resetError) {
        const msg = (resetError.message || '').toLowerCase();
        const code = ((resetError as any).code || '').toLowerCase();
        if (
          resetError.status === 429 ||
          code.includes('over_email_send_rate_limit') ||
          msg.includes('rate limit')
        ) {
          setError(
            t(
              'emailRateLimitExceeded',
              'Too many password reset requests. Please wait a minute before trying again.'
            )
          );
          return;
        }
        console.warn('[Supabase resetPasswordForEmail notice]:', resetError.message);
      }

      // Privacy-safe generic success message
      setSuccessMessage(
        t(
          'resetLinkSentGeneric',
          'If an account exists for this email, a password reset link has been sent.'
        )
      );
    } catch (err: any) {
      console.error('[Forgot Password Error]:', err);
      setSuccessMessage(
        t(
          'resetLinkSentGeneric',
          'If an account exists for this email, a password reset link has been sent.'
        )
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
              {t('forgotPasswordTitle', 'Forgot Password')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t(
                'forgotPasswordDesc',
                'Enter your registered email address and we will send you a secure password reset link.'
              )}
            </p>
          </div>

          {/* Success Banner */}
          {successMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-start gap-2.5 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{successMessage}</p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  {t(
                    'checkInboxInstructions',
                    'Please check your inbox (and spam folder) and click the link in the email to set a new password.'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{error}</span>
            </div>
          )}

          {/* Form */}
          {!successMessage ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label 
                  htmlFor="forgot-email" 
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t('registeredEmail', 'Registered Email')} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('enterEmailPlaceholder', 'name@example.com')}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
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
                    <span>{t('sending', 'Sending...')}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{t('sendResetLink', 'Send Reset Link')}</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigateToLogin(email.trim().toLowerCase())}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer text-center"
              >
                {t('goToLogin', 'Go to Login')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage(null);
                  setEmail('');
                }}
                className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-center cursor-pointer"
              >
                {t('sendAnotherLink', 'Send to another email')}
              </button>
            </div>
          )}

          {/* Back to Login Footer */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-700 text-center">
            <button
              type="button"
              onClick={() => onNavigateToLogin(email.trim().toLowerCase())}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('backToLogin', 'Back to Login')}</span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};

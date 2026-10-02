import React, { useState, useEffect, useRef } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Lock, 
  MapPin, 
  AlertCircle, 
  ArrowRight, 
  ShieldCheck, 
  RefreshCw, 
  CheckCircle2
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { LanguageSelector } from '../../components/common/LanguageSelector.tsx';

export interface EmailVerificationProps {
  email: string;
  setEmail: (email: string) => void;
  onSendVerification: (e: React.FormEvent) => void;
  isLoading: boolean;
  step: 'ENTER_EMAIL' | 'EMAIL_SENT';
  isCheckingStatus: boolean;
  onResendVerification: () => void;
  onUseDifferentEmail: () => void;
  clearError?: () => void;
}

export const EmailVerification: React.FC<EmailVerificationProps> = ({
  email,
  setEmail,
  onSendVerification,
  isLoading,
  step,
  isCheckingStatus,
  onResendVerification,
  onUseDifferentEmail,
  clearError
}) => {
  const { t } = useLanguage();

  return (
    <div className="email-verification-component">
      {/* STEP 1: Email Input Field and 'Verify Email' Button */}
      {step === 'ENTER_EMAIL' && (
        <form onSubmit={onSendVerification} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              {t('emailAddress', 'Email Address')} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (clearError) clearError();
                }}
                placeholder={t('enterEmail', 'user@example.com')}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {t('enterEmailToVerify', 'Enter your email address and click Verify Email.')}
            </p>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading || !email.trim()}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{t('sending', 'Sending...')}</span>
                </>
              ) : (
                <>
                  <span>{t('verifyEmail', 'Verify Email')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* STEP 2: Email Dispatched State */}
      {step === 'EMAIL_SENT' && (
        <div className="space-y-5 text-center">
          <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 mb-1">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-20"></span>
            <Mail className="w-8 h-8 relative z-10" />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {t('checkInbox', 'Check Your Inbox')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
              {t('verificationEmailSentTo', 'Verification email sent to')} <strong className="text-slate-900 dark:text-white">{email}</strong>.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
              {t('clickToVerifyInstruction', 'Please open your email inbox and click the verification link to activate your account.')}
            </p>
          </div>

          {/* Live waiting indicator */}
          <div className="py-2.5 px-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 dark:text-blue-400 ${isCheckingStatus ? 'animate-spin' : 'animate-spin'}`} />
            <span>{t('waitingForVerification', 'Waiting for email verification...')}</span>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-normal max-w-xs mx-auto">
            {t('didntReceiveEmail', "Didn't receive the email? Check Spam or click resend below.")}
          </p>

          {/* Action options */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={onResendVerification}
              disabled={isLoading}
              className="w-full py-2 px-4 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? t('resending', 'Resending...') : t('resendVerification', 'Resend Verification Email')}</span>
            </button>

            <button
              type="button"
              onClick={onUseDifferentEmail}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium py-1"
            >
              {t('useDifferentEmail', 'Use a different email address')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface RegisterPageProps {
  initialToken?: string;
  initialVerifiedEmail?: string;
  onNavigateToLogin: (prefilledEmail?: string) => void;
  onSuccess?: () => void;
}

type RegistrationStep = 'ENTER_EMAIL' | 'EMAIL_SENT' | 'ENTER_DETAILS';

export const RegisterPage: React.FC<RegisterPageProps> = ({
  initialToken,
  initialVerifiedEmail,
  onNavigateToLogin,
  onSuccess
}) => {
  const { t } = useLanguage();

  const [step, setStep] = useState<RegistrationStep>(() => {
    if (initialVerifiedEmail && initialToken) return 'ENTER_DETAILS';
    return 'ENTER_EMAIL';
  });

  const [email, setEmail] = useState<string>(initialVerifiedEmail || '');
  const [registrationToken, setRegistrationToken] = useState<string>(initialToken || '');

  const [formData, setFormData] = useState({
    fullName: '',
    mobile: '',
    address: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(() => {
    if (initialVerifiedEmail && initialToken) return t('emailVerifiedSuccess', 'Email verified successfully!');
    return null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const checkUrlToken = async () => {
      let activeToken = initialToken;
      if (!activeToken && typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        activeToken = params.get('token') || undefined;
      }

      if (activeToken) {
        setIsLoading(true);
        try {
          const res = await apiClient.verifyRegistrationToken(activeToken);
          if (res.success && res.email) {
            setEmail(res.email);
            setRegistrationToken(activeToken);
            setNotice(t('emailVerifiedSuccess', 'Email verified successfully!'));
            setStep('ENTER_DETAILS');
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', window.location.pathname);
            }
          }
        } catch {
          // Token invalid or already consumed
        } finally {
          setIsLoading(false);
        }
      }
    };

    if (step === 'ENTER_EMAIL' && !initialVerifiedEmail) {
      checkUrlToken();
    }
  }, [initialToken, initialVerifiedEmail]);

  useEffect(() => {
    if (step !== 'EMAIL_SENT' || !email) {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      return;
    }

    const pollStatus = async () => {
      try {
        setIsCheckingStatus(true);
        const status = await apiClient.checkRegistrationStatus(registrationToken, email);
        if (status.isVerified) {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          if (status.token) {
            setRegistrationToken(status.token);
          }
          setNotice(t('emailVerifiedSuccess', 'Email verified successfully!'));
          setStep('ENTER_DETAILS');
        }
      } catch {
        // Continue polling until verified
      } finally {
        setIsCheckingStatus(false);
      }
    };

    pollingRef.current = setInterval(pollStatus, 3000);

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [step, email, registrationToken]);

  const handleSendVerificationEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError(t('emailRequired', 'Please enter your email address.'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.sendVerificationEmail(cleanEmail);
      if (res.token) {
        setRegistrationToken(res.token);
      }
      setStep('EMAIL_SENT');
    } catch (err: any) {
      console.error('[Send Verification Error]:', err);
      const detail = err.details || err.message || '';
      if (detail.toLowerCase().includes('already registered') || detail.toLowerCase().includes('already exists')) {
        setError(detail);
      } else {
        setError(detail || t('error', 'Error occurred'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDetailsChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.fullName.trim()) {
      setError(t('enterFullName', 'Please enter your full name.'));
      return;
    }

    if (!formData.mobile.trim()) {
      setError(t('enterMobileNumber', 'Please enter your mobile number.'));
      return;
    }

    if (!formData.password) {
      setError(t('passwordRequired', 'Please enter your password.'));
      return;
    }

    if (formData.password.length < 6) {
      setError(t('passwordMinLength', 'Password must be at least 6 characters long.'));
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t('passwordsDoNotMatch', 'New password and confirm password do not match.'));
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.registerCitizen({
        email: email.trim().toLowerCase(),
        token: registrationToken,
        fullName: formData.fullName.trim(),
        mobile: formData.mobile.trim(),
        address: formData.address.trim(),
        password: formData.password
      });

      onNavigateToLogin(email.trim().toLowerCase());
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error('[Create Account Error]:', err);
      const detail = err.details || err.message || '';
      setError(detail || t('error', 'Unable to create account. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const isEmailVerified = step === 'ENTER_DETAILS';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-2">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-md">
            <ShieldCheck className="w-7 h-7" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t('createAccount', 'Create Citizen Account')}
        </h2>
        
        {/* Step indicator subtitle */}
        <p className="mt-1 text-center text-sm text-slate-600 dark:text-slate-400">
          {step === 'ENTER_EMAIL' && t('enterEmailToVerify', 'Enter your email address and click Verify Email.')}
          {step === 'EMAIL_SENT' && t('checkInbox', 'Check Your Inbox')}
          {step === 'ENTER_DETAILS' && t('completeProfileToRegister', 'Complete your citizen profile to register.')}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white dark:bg-slate-800 py-8 px-6 shadow-sm border border-slate-200 dark:border-slate-700 rounded-xl transition-colors relative">
          
          <div className="absolute top-4 right-4">
            <LanguageSelector variant="compact" className="scale-90 origin-top-right" />
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-6 p-3.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg flex items-start gap-2.5 text-rose-800 dark:text-rose-300 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1 leading-snug">
                <span>{error}</span>
                {(error.toLowerCase().includes('already registered') || error.toLowerCase().includes('already exists')) && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToLogin(email.trim().toLowerCase())}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline underline-offset-2 cursor-pointer"
                    >
                      <span>{t('login', 'Login')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notice Banner */}
          {notice && (
            <div className="mb-6 p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-start gap-2.5 text-emerald-800 dark:text-emerald-300 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <span className="flex-1 leading-snug font-medium">{notice}</span>
            </div>
          )}

          {/* Step 1 or 2 */}
          {!isEmailVerified ? (
            <EmailVerification
              email={email}
              setEmail={setEmail}
              onSendVerification={handleSendVerificationEmail}
              isLoading={isLoading}
              step={step}
              isCheckingStatus={isCheckingStatus}
              onResendVerification={() => handleSendVerificationEmail()}
              onUseDifferentEmail={() => {
                setStep('ENTER_EMAIL');
                setError(null);
                setNotice(null);
              }}
              clearError={() => setError(null)}
            />
          ) : (
            /* Step 3: Details */
            <form onSubmit={handleCreateAccount} className="space-y-4">
              
              {/* Verified Email Field */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">{t('emailAddress', 'Email Address')}:</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3" />
                    {t('emailVerifiedBadge', 'Email Verified')}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white break-all">
                  {email}
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('fullName', 'Full Name')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleDetailsChange}
                    placeholder={t('enterFullName', 'Enter your full name')}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Mobile Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('mobileNumber', 'Mobile Number')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleDetailsChange}
                    placeholder={t('enterMobileNumber', '10-digit mobile number')}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Address (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('residentialAddress', 'Residential Address / Locality')}
                </label>
                <div className="relative">
                  <div className="absolute top-2.5 left-0 pl-3 flex items-start pointer-events-none text-slate-400">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleDetailsChange}
                    placeholder={t('enterAddress', 'Enter your street address, ward or landmark')}
                    rows={2}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('password', 'Password')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleDetailsChange}
                    placeholder={t('min6Characters', 'At least 6 characters')}
                    required
                    minLength={6}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('confirmPassword', 'Confirm Password')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleDetailsChange}
                    placeholder={t('confirmPassword', 'Confirm Password')}
                    required
                    minLength={6}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{t('creatingAccount', 'Creating Account...')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('createAccount', 'Create Account')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Navigation to Login */}
          <div className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-700 pt-4">
            {t('alreadyRegistered', 'Already have an account?')}{' '}
            <button
              type="button"
              onClick={() => onNavigateToLogin()}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold hover:underline cursor-pointer"
            >
              {t('signIn', 'Sign In')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;

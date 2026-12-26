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
import { useAuth } from '../../context/AuthContext.tsx';

interface RegisterPageProps {
  initialToken?: string;
  initialVerifiedEmail?: string;
  onNavigateToLogin: (prefilledEmail?: string) => void;
  onSuccess?: () => void;
}

type RegistrationStep = 'REGISTER_FORM' | 'EMAIL_SENT' | 'ENTER_DETAILS';

export const RegisterPage: React.FC<RegisterPageProps> = ({
  initialToken,
  initialVerifiedEmail,
  onNavigateToLogin,
  onSuccess
}) => {
  const { t } = useLanguage();
  const { user } = useAuth();

  // Guard: NEVER use an admin email or unrelated cached session
  const isSuspectEmail = (e?: string) => {
    if (!e) return false;
    const lower = e.toLowerCase().trim();
    if (user?.email && user.email.toLowerCase() === lower && user.role === 'ADMIN') return true;
    return false;
  };

  const hasValidInitialVerification = Boolean(
    initialVerifiedEmail && 
    initialToken && 
    initialToken !== 'supabase-verified' &&
    initialVerifiedEmail.includes('@') &&
    !isSuspectEmail(initialVerifiedEmail)
  );

  const [step, setStep] = useState<RegistrationStep>(() => {
    if (hasValidInitialVerification) return 'ENTER_DETAILS';
    return 'REGISTER_FORM';
  });

  const [email, setEmail] = useState<string>(() => {
    if (hasValidInitialVerification && initialVerifiedEmail && !isSuspectEmail(initialVerifiedEmail)) {
      return initialVerifiedEmail.trim().toLowerCase();
    }
    return '';
  });

  const [registrationToken, setRegistrationToken] = useState<string>(() => {
    if (hasValidInitialVerification && initialToken) {
      return initialToken;
    }
    return '';
  });

  const [formData, setFormData] = useState({
    fullName: '',
    mobile: '',
    address: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(() => {
    if (hasValidInitialVerification) return t('emailVerifiedSuccess', 'Email verified successfully!');
    return null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isPollVerified, setIsPollVerified] = useState(false);

  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Check URL token for verified email callbacks if not already verified
  useEffect(() => {
    const checkUrlToken = async () => {
      let activeToken = initialToken;
      if (!activeToken && typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        activeToken = params.get('token') || undefined;
      }

      if (activeToken && activeToken !== 'supabase-verified') {
        setIsLoading(true);
        try {
          const res = await apiClient.verifyRegistrationToken(activeToken);
          if (res.success && res.email && !isSuspectEmail(res.email)) {
            setEmail(res.email);
            setRegistrationToken(activeToken);
            setNotice(t('emailVerifiedSuccess', 'Email verified successfully!'));
            setStep('ENTER_DETAILS');
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', window.location.pathname);
            }
          }
        } catch {
          // Token invalid or expired
        } finally {
          setIsLoading(false);
        }
      }
    };

    if (step === 'REGISTER_FORM' && !initialVerifiedEmail) {
      checkUrlToken();
    }
  }, [initialToken, initialVerifiedEmail]);

  // Polling for email confirmation status while waiting on the check-inbox screen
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
          setIsPollVerified(true);
          setNotice(t('emailVerifiedSuccess', 'Email verified successfully!'));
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'email') {
      setEmail(value);
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (error) setError(null);
  };

  // Submit registration: Pass entered email & password to Supabase Auth
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanFullName = formData.fullName.trim();
    const cleanMobile = formData.mobile.trim().replace(/\D/g, '');

    if (!cleanFullName) {
      setError(t('enterFullName', 'Please enter your full name.'));
      return;
    }

    if (!cleanEmail) {
      setError(t('emailRequired', 'Please enter your email address.'));
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError(t('invalidEmail', 'Please enter a valid email address.'));
      return;
    }

    if (cleanMobile.length < 10) {
      setError(t('enterMobileNumber', 'Please enter a valid 10-digit mobile number.'));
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
      const res = await apiClient.registerCitizen({
        fullName: cleanFullName,
        email: cleanEmail,
        mobile: cleanMobile,
        address: formData.address.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword
      });

      // Crucial: The verification page MUST display the exact email entered/confirmed
      const confirmedEmail = (res.email || cleanEmail).trim().toLowerCase();
      setEmail(confirmedEmail);
      if (res.token) {
        setRegistrationToken(res.token);
      }
      setIsPollVerified(false);
      setNotice(
        res.message ||
          `Account created successfully. Verification email sent to ${confirmedEmail}. Email verification pending.`
      );
      setStep('EMAIL_SENT');
    } catch (err: any) {
      console.error('[Registration Submission Error]:', err);
      const detail = err.error || err.details || err.message || '';
      const rawCode = (err.code || '').toLowerCase();

      if (err.accountStatus === 'SUSPENDED' || err.accountStatus === 'REJECTED') {
        setError(detail || 'Account suspended or access restricted. Please contact the portal administrator.');
      } else if (detail.toLowerCase().includes('already registered') || detail.toLowerCase().includes('already exists')) {
        setError(detail);
      } else if (
        err.status === 429 || 
        rawCode.includes('over_email_send_rate_limit') || 
        detail.toLowerCase().includes('rate limit') || 
        detail.toLowerCase().includes('over_email_send_rate_limit')
      ) {
        setError(t('emailRateLimitExceeded', 'Supabase email rate limit exceeded. Please wait a few minutes before trying again.'));
      } else {
        setError(detail || t('error', 'Unable to send verification email. Please try again.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Resend Verification Email
  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || isLoading) return;

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      await apiClient.resendVerificationEmail(cleanEmail);
      setNotice(t('verificationCodeSent', `Verification email resent to ${cleanEmail}. Please check your inbox.`));
    } catch (err: any) {
      console.error('[Resend Verification Error]:', err);
      const detail = err.details || err.message || '';
      const rawCode = (err.code || '').toLowerCase();

      if (err.accountStatus === 'SUSPENDED' || err.accountStatus === 'REJECTED') {
        setError(detail || 'Account suspended or access restricted. Please contact the portal administrator.');
      } else if (
        err.status === 429 || 
        rawCode.includes('over_email_send_rate_limit') || 
        detail.toLowerCase().includes('rate limit')
      ) {
        setError(t('emailRateLimitExceeded', 'Supabase email rate limit exceeded. Please wait a few minutes before trying again.'));
      } else {
        setError(detail || t('error', 'Unable to resend verification email.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Complete profile for token-verified callbacks (Case A)
  const handleCompleteProfile = async (e: React.FormEvent) => {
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

    if (!formData.password || formData.password.length < 6) {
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
        registrationToken,
        fullName: formData.fullName.trim(),
        mobile: formData.mobile.trim(),
        address: formData.address.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword
      });

      onNavigateToLogin(email.trim().toLowerCase());
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error('[Complete Profile Error]:', err);
      setError(err.details || err.message || t('error', 'Unable to create account. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0b1220] flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-2">
          <div className="w-11 h-11 bg-navy-900 rounded-md flex items-center justify-center text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          {t('createAccount', 'Create Citizen Account')}
        </h2>

        {/* Step indicator subtitle */}
        <p className="mt-1 text-center text-sm text-slate-600 dark:text-slate-400">
          {step === 'REGISTER_FORM' && t('enterDetailsToRegister', 'Enter your details to register as a citizen.')}
          {step === 'EMAIL_SENT' && t('checkInbox', 'Check Your Inbox')}
          {step === 'ENTER_DETAILS' && t('completeProfileToRegister', 'Complete your citizen profile to register.')}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white dark:bg-slate-800 py-8 px-6 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xs transition-colors">
          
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

          {/* STEP 1: CITIZEN REGISTRATION FORM */}
          {step === 'REGISTER_FORM' && (
            <form onSubmit={handleRegister} className="space-y-4">
              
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
                    onChange={handleInputChange}
                    placeholder={t('enterFullName', 'Enter your full name')}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Email Address */}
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
                    name="email"
                    value={email}
                    onChange={handleInputChange}
                    placeholder={t('enterEmail', 'user@example.com')}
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
                    onChange={handleInputChange}
                    placeholder={t('enterMobileNumber', '10-digit mobile number')}
                    required
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Residential Address (Optional) */}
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                  className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 disabled:opacity-60 text-white rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{t('creatingAccount', 'Creating Account...')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('createAccount', 'Create Citizen Account')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: CHECK INBOX DISPATCHED STATE */}
          {step === 'EMAIL_SENT' && (
            <div className="space-y-5 text-center">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-lg bg-navy-50 dark:bg-navy-900/70 border border-navy-200 dark:border-navy-700 text-navy-800 dark:text-sky-300 mb-1">
                <Mail className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('checkInbox', 'Check Your Inbox')}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                  {t('verificationEmailSentTo', 'Verification email sent to')} <strong className="text-slate-900 dark:text-white break-all">{email}</strong>.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                  {t('clickToVerifyInstruction', 'Please open your email inbox and click the verification link to activate your account.')}
                </p>
              </div>

              {/* Status Indicator */}
              {isPollVerified ? (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">{t('emailVerifiedSuccess', 'Email verified successfully!')}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                    <span>Status: {t('pendingVerification', 'Pending Verification')}</span>
                  </div>
                  <div className="py-2.5 px-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <RefreshCw className={`w-3.5 h-3.5 text-blue-600 dark:text-blue-400 ${isCheckingStatus ? 'animate-spin' : 'animate-spin'}`} />
                    <span>{t('waitingForVerification', 'Email verification pending... Waiting for confirmation.')}</span>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-normal max-w-xs mx-auto">
                {t('didntReceiveEmail', "Didn't receive the email? Check Spam or click resend below.")}
              </p>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col gap-2">
                {isPollVerified ? (
                  <button
                    type="button"
                    onClick={() => onNavigateToLogin(email)}
                    className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{t('proceedToLogin', 'Proceed to Login')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={isLoading}
                    className="w-full py-2 px-4 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>{isLoading ? t('resending', 'Resending...') : t('resendVerification', 'Resend Verification Email')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setStep('REGISTER_FORM');
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium py-1 cursor-pointer"
                >
                  {t('useDifferentEmail', 'Use a different email address')}
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: DETAILS FORM (IF TOKEN VERIFIED FROM LINK) */}
          {step === 'ENTER_DETAILS' && (
            <form onSubmit={handleCompleteProfile} className="space-y-4">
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                    onChange={handleInputChange}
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
                  className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 disabled:opacity-60 text-white rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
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

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeft, 
  KeyRound, 
  User, 
  Briefcase, 
  ShieldAlert 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { apiClient } from '../../api/client.ts';
import type { UserRole } from '../../types.ts';

export interface LoginPageProps {
  initialRole?: UserRole;
  prefilledEmail?: string;
  verifiedBanner?: boolean;
  initialNotice?: string;
  onNavigateToRegister: () => void;
  onSuccess?: (role: UserRole) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  initialRole = 'CITIZEN',
  prefilledEmail = '',
  verifiedBanner = false,
  initialNotice,
  onNavigateToRegister,
  onSuccess
}) => {
  const { login } = useAuth();
  const { t } = useLanguage();

  // Role Selection State (CITIZEN, OFFICER, ADMIN)
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);

  // Form State
  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Status & Feedback
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    initialNotice || (verifiedBanner ? t('registrationSuccessful', 'Registration successful! Please log in to access your dashboard.') : null)
  );
  const [isLoading, setIsLoading] = useState(false);

  // Forgot Password Flow State
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState<'REQUEST' | 'RESET'>('REQUEST');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialRole) {
      setSelectedRole(initialRole);
    }
    if (prefilledEmail) {
      setEmail(prefilledEmail);
    }
    if (verifiedBanner) {
      setNotice(t('registrationSuccessful', 'Registration successful! Please log in to access your dashboard.'));
    }
  }, [initialRole, prefilledEmail, verifiedBanner]);

  // Handle Standard Email + Password Sign In
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setError(t('emailRequired', 'Please enter your email address.'));
      return;
    }

    if (!password) {
      setError(t('passwordRequired', 'Please enter your password.'));
      return;
    }

    setIsLoading(true);

    try {
      const res = await login(cleanEmail.toLowerCase(), password, selectedRole, rememberMe);
      
      if (res.user) {
        if (onSuccess) {
          onSuccess(res.user.role);
        }
      }
    } catch (err: any) {
      console.error('[Sign In Failed]:', err);
      const rawMessage = (err?.message || '').toLowerCase();

      if (rawMessage.includes('invalid role') || rawMessage.includes('role')) {
        setError(t('invalidRoleAccount', 'Invalid role for this account. Please select the corresponding role tab above.'));
      } else if (rawMessage.includes('deactivated') || rawMessage.includes('inactive')) {
        setError(t('accountInactive', 'Your account is currently inactive. Please contact the portal administrator.'));
      } else if (rawMessage.includes('verify your email') || rawMessage.includes('not verified')) {
        setError(t('verificationRequired', 'Please verify your email address before logging in.'));
      } else if (rawMessage.includes('invalid') || rawMessage.includes('credential') || rawMessage.includes('password') || rawMessage.includes('not found') || rawMessage.includes('user')) {
        setError(t('invalidCredentials', 'Invalid email or password.'));
      } else if (err?.message && !err.message.includes('object Object')) {
        setError(err.message);
      } else {
        setError(t('invalidCredentials', 'Invalid email or password.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Step 1: Request Password Reset Verification Code
  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotNotice(null);

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setForgotError(t('emailRequired', 'Please enter your email address.'));
      return;
    }

    setForgotLoading(true);

    try {
      const res = await apiClient.requestPasswordReset(cleanEmail);
      setForgotNotice(
        res.message || t('verificationCodeSent', 'Verification code has been generated. Please check your email or enter your code below.')
      );
      if (res.code) {
        setResetCode(res.code);
      }
      setForgotStep('RESET');
    } catch (err: any) {
      console.error('[Forgot Password Error]:', err);
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('not found') || err?.status === 404) {
        setForgotError(t('noAccountFound', 'No account found with this email address. Please verify your email.'));
      } else {
        setForgotError(t('resetRequestFailed', 'Unable to process password reset request. Please try again.'));
      }
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 2: Set New Password with Code
  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotNotice(null);

    if (!resetCode.trim()) {
      setForgotError(t('enterVerificationCode', 'Please enter the verification code.'));
      return;
    }

    if (!newPassword) {
      setForgotError(t('passwordRequired', 'Please enter a new password.'));
      return;
    }

    if (newPassword.length < 6) {
      setForgotError(t('passwordMinLength', 'Password must be at least 6 characters long.'));
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setForgotError(t('passwordsDoNotMatch', 'New password and confirm password do not match.'));
      return;
    }

    setForgotLoading(true);

    try {
      await apiClient.resetPassword({
        email: forgotEmail.trim().toLowerCase(),
        code: resetCode.trim(),
        newPassword,
        confirmPassword: confirmNewPassword
      });

      setEmail(forgotEmail.trim().toLowerCase());
      setPassword('');
      setIsForgotPassword(false);
      setForgotStep('REQUEST');
      setNotice(t('passwordResetSuccessful', 'Password reset successfully! Please sign in with your new password.'));
      setError(null);
    } catch (err: any) {
      console.error('[Reset Password Error]:', err);
      setForgotError(err?.message || t('resetPasswordFailed', 'Failed to reset password. Please try again.'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900 transition-colors">
      <div className="w-full max-w-md">
        
        {/* Main Card */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 sm:p-8 transition-colors">
          {/* Header / Branding */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900 mb-3">
              <Building2 className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t('portalTitle', 'Smart Citizen Grievance Portal')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isForgotPassword 
                ? t('resetPasswordTitle', 'Reset your portal account password') 
                : t('centralizedCivicRedressal', 'Centralized Civic Grievance Redressal')}
            </p>
          </div>

          {/* Success / Notice Banner */}
          {notice && !isForgotPassword && (
            <div className="mb-5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{notice}</span>
            </div>
          )}

          {/* Error Banner */}
          {error && !isForgotPassword && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{error}</span>
            </div>
          )}

          {/* PASSWORD RESET FLOW */}
          {isForgotPassword ? (
            <div className="space-y-4">
              {forgotNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{forgotNotice}</span>
                </div>
              )}

              {forgotError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{forgotError}</span>
                </div>
              )}

              {forgotStep === 'REQUEST' ? (
                <form onSubmit={handleRequestPasswordReset} className="space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {t('emailAddress', 'Email Address')}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder={t('enterEmail', 'Enter your email')}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer"
                  >
                    {forgotLoading ? t('sending', 'Sending...') : t('sendResetCode', 'Send Reset Code')}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        setForgotError(null);
                        setForgotNotice(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{t('backToSignIn', 'Back to Sign In')}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleCompletePasswordReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {t('verificationCode', 'Verification Code')}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        id="reset-code"
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder={t('enterVerificationCode', 'Enter 6-digit code')}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors font-mono tracking-wider"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {t('newPassword', 'New Password')}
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
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={t('password', 'Password')}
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

                  <div>
                    <label htmlFor="confirm-new-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {t('confirmNewPassword', 'Confirm New Password')}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="confirm-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder={t('confirmPassword', 'Confirm Password')}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer"
                  >
                    {forgotLoading ? t('updating', 'Updating...') : t('updatePassword', 'Update Password')}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('REQUEST');
                        setForgotError(null);
                        setForgotNotice(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{t('backToEmailInput', 'Back to Email Input')}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* PRIMARY SIGN IN FORM */
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Role Selection Tabs */}
              <div className="mb-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  {t('loginAs', 'Login As')}
                </label>
                <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-900/80 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole('CITIZEN');
                      setError(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedRole === 'CITIZEN'
                        ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs border border-transparent dark:border-slate-700'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    {t('citizen', 'Citizen')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole('OFFICER');
                      setError(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedRole === 'OFFICER'
                        ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs border border-transparent dark:border-slate-700'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    {t('officer', 'Officer')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole('ADMIN');
                      setError(null);
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedRole === 'ADMIN'
                        ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 shadow-xs border border-transparent dark:border-slate-700'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t('admin', 'Admin')}
                  </button>
                </div>
              </div>

              {/* Email Address */}
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('emailAddress', 'Email Address')}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t('enterEmail', 'Enter your email')}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                    autoComplete="email"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t('password', 'Password')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setForgotEmail(email);
                      setForgotError(null);
                      setForgotNotice(null);
                    }}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors cursor-pointer"
                  >
                    {t('forgotPassword', 'Forgot Password?')}
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t('enterPassword', 'Enter your password')}
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showPassword ? t('hidePassword', 'Hide password') : t('showPassword', 'Show password')}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me Checkbox */}
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span>{t('rememberMe', 'Remember me')}</span>
                </label>
              </div>

              {/* Sign In Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full py-2.5 px-4 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2 ${
                    selectedRole === 'CITIZEN' ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400' :
                    selectedRole === 'OFFICER' ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400' :
                    'bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400'
                  }`}
                >
                  {isLoading ? t('signingIn', 'Signing in...') : t('signIn', 'Sign In')}
                </button>
              </div>
            </form>
          )}

          {/* Footer: Register Link */}
          {!isForgotPassword && (
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-700 text-center">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t('dontHaveAccount', "Don't have an account?")}{' '}
                <button
                  type="button"
                  onClick={onNavigateToRegister}
                  className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold transition-colors underline underline-offset-2 cursor-pointer"
                >
                  {t('register', 'Register')}
                </button>
              </p>
            </div>
          )}

        </div>

        {/* Municipal Public-Service Tagline */}
        <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-4">
          {t('municipalPortalTagline', 'Municipal Public Service & Civic Grievance Portal')}
        </p>

      </div>
    </div>
  );
};

export default LoginPage;

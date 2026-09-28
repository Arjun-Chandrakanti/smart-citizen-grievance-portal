import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  User, 
  Briefcase, 
  ShieldAlert, 
  Lock, 
  Mail, 
  AlertCircle, 
  ArrowRight,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { apiClient } from '../../api/client.ts';
import { LanguageSelector } from '../../components/common/LanguageSelector.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { UserRole } from '../../types.ts';

interface LoginPageProps {
  initialRole?: UserRole;
  prefilledEmail?: string;
  verifiedBanner?: boolean;
  initialNotice?: string;
  onNavigateToRegister: () => void;
  onSuccess: (role: UserRole) => void;
}

// Demo registered accounts for role-switching convenience
const REGISTERED_ROLE_EMAILS: Record<UserRole, string> = {
  CITIZEN: 'chandrakantiarjun@gmail.com',
  OFFICER: 'chandrakantiarjun1@gmail.com',
  ADMIN: '239x1a0551@gmail.com'
};

const DEMO_PASSWORD = '15042006';

export const LoginPage: React.FC<LoginPageProps> = ({
  initialRole = 'CITIZEN',
  prefilledEmail,
  verifiedBanner = false,
  initialNotice,
  onNavigateToRegister,
  onSuccess
}) => {
  const { login } = useAuth();
  const { t } = useLanguage();
  
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(prefilledEmail || REGISTERED_ROLE_EMAILS[initialRole] || '');
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    initialNotice || (verifiedBanner ? 'Registration successful! Please log in to access your dashboard.' : null)
  );
  const [isLoading, setIsLoading] = useState(false);

  // Email verification state
  const [isUnverified, setIsUnverified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (prefilledEmail) {
      setEmail(prefilledEmail);
      if (verifiedBanner) {
        setNotice('Registration successful! Please log in to access your dashboard.');
      }
    } else {
      setSelectedRole(initialRole);
      setEmail(REGISTERED_ROLE_EMAILS[initialRole] || '');
    }
  }, [initialRole, prefilledEmail, verifiedBanner]);

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setNotice(null);
    setIsUnverified(false);
    setResendSuccess(null);
    setEmail(REGISTERED_ROLE_EMAILS[role] || '');
    setPassword(DEMO_PASSWORD);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setIsUnverified(false);
    setResendSuccess(null);
    setIsLoading(true);

    try {
      const res = await login(email.trim(), password, selectedRole, rememberMe);
      if (res.user) {
        onSuccess(res.user.role);
      }
    } catch (err: any) {
      const errMsg: string = err.message || 'Login failed. Please verify your credentials.';
      if (
        errMsg.toLowerCase().includes('verify your email') ||
        err.isUnverified ||
        errMsg.includes('Please verify your email address before logging in.')
      ) {
        setIsUnverified(true);
        setError('Please verify your email address before logging in.');
      } else {
        setError(errMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!email.trim() || isResending) return;
    setIsResending(true);
    setResendSuccess(null);
    try {
      await apiClient.resendVerificationEmail(email.trim().toLowerCase());
      setResendSuccess('Verification email sent. Please check your inbox and click the verification link to activate your account.');
    } catch (err: any) {
      console.error('[Supabase Resend Error in Login]:', err);
      const detail = err.details || err.message || '';
      setError(`Unable to send verification email. Please try again.${detail ? ` (${detail})` : ''}`);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 sm:p-8 relative">
        {/* Language selector in top right of login card */}
        <div className="flex justify-end mb-2">
          <LanguageSelector variant="compact" />
        </div>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-blue-600 mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{t('login', 'Portal Login')}</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Authenticate to access your role-specific dashboard
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-medium flex-1">{error}</span>
            </div>

            {/* If unverified account, show "Resend Verification Email" button as required */}
            {isUnverified && (
              <div className="mt-3 pt-2.5 border-t border-rose-200/60 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleResendVerificationEmail}
                  disabled={isResending}
                  className="w-full py-1.5 px-3 bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
                  <span>{isResending ? 'Sending...' : 'Resend Verification Email'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Resend Success Banner */}
        {resendSuccess && (
          <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{resendSuccess}</span>
          </div>
        )}

        {/* Notice Alert */}
        {notice && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Role Selection Tabs */}
        <div className="mb-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            LOGIN AS:
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleRoleSelect('CITIZEN')}
              className={`py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedRole === 'CITIZEN'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Citizen
            </button>
            <button
              type="button"
              onClick={() => handleRoleSelect('OFFICER')}
              className={`py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedRole === 'OFFICER'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Officer
            </button>
            <button
              type="button"
              onClick={() => handleRoleSelect('ADMIN')}
              className={`py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedRole === 'ADMIN'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Admin
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address / Username
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 text-slate-900"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 text-slate-900"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
              <span>Demo password for all roles: <code className="font-mono font-semibold text-slate-600 bg-slate-100 px-1 py-0.5 rounded">15042006</code></span>
            </p>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Keep me logged in
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-3 text-white font-medium text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
              selectedRole === 'CITIZEN' ? 'bg-blue-600 hover:bg-blue-700' :
              selectedRole === 'OFFICER' ? 'bg-emerald-600 hover:bg-emerald-700' :
              'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {isLoading ? 'Logging in...' : t('login', 'Login')}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer / Switch to Citizen Register */}
        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500">
            Don't have a citizen account yet?{' '}
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer underline underline-offset-2"
            >
              Register as Citizen
            </button>
          </p>
          <p className="text-[11px] text-slate-400 mt-2">
            Officer and Admin accounts are provisioned administratively.
          </p>
        </div>
      </div>
    </div>
  );
};
export default LoginPage;

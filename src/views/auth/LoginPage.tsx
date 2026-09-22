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
  KeyRound,
  RefreshCw,
  ArrowLeft,
  Clock
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { UserRole } from '../../types.ts';

interface LoginPageProps {
  initialRole?: UserRole;
  onNavigateToRegister: () => void;
  onSuccess: (role: UserRole) => void;
}

// Exact registered accounts for role-switching convenience
const REGISTERED_ROLE_EMAILS: Record<UserRole, string> = {
  CITIZEN: 'chandrakantiarjun@gmail.com',
  OFFICER: 'chandrakantiarjun1@gmail.com',
  ADMIN: '239x1a0551@gmail.com'
};

export const LoginPage: React.FC<LoginPageProps> = ({
  initialRole = 'CITIZEN',
  onNavigateToRegister,
  onSuccess
}) => {
  const { login, requestOtp, verifyOtp, resendOtp } = useAuth();
  
  // Login Mode: 'password' (default Method A) | 'otp_request' (Method B) | 'otp_verify'
  const [loginMode, setLoginMode] = useState<'password' | 'otp_request' | 'otp_verify'>('password');
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(REGISTERED_ROLE_EMAILS[initialRole] || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // OTP Verification state
  const [otpValue, setOtpValue] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(300);

  useEffect(() => {
    setSelectedRole(initialRole);
    setEmail(REGISTERED_ROLE_EMAILS[initialRole] || '');
  }, [initialRole]);

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setNotice(null);
    setEmail(REGISTERED_ROLE_EMAILS[role] || '');
    setPassword('');
    setOtpValue('');
  };

  // Cooldown and expiry ticker for active OTP session
  useEffect(() => {
    if (loginMode !== 'otp_verify') return;
    const interval = setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
      setOtpExpirySeconds(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [loginMode]);

  // METHOD A: Normal Password Login (Default)
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setIsLoading(true);

    try {
      const res = await login(email.trim(), password, selectedRole, rememberMe);
      if (res.user) {
        onSuccess(res.user.role);
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // METHOD B: Send OTP for Email OTP Login
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setIsLoading(true);

    try {
      const res = await requestOtp(email.trim(), selectedRole);
      setLoginMode('otp_verify');
      setOtpCooldown(res.cooldownSeconds || 45);
      setOtpExpirySeconds(300);
      setNotice(res.message || `A verification code has been sent to ${email}.`);
      setOtpValue('');
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch verification code. Please check your email.');
    } finally {
      setIsLoading(false);
    }
  };

  // METHOD B: Verify Email OTP and Sign In
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = otpValue.trim();
    if (!/^\d{6}$/.test(clean)) {
      setError('Please enter a valid 6-digit numerical code.');
      return;
    }

    setError(null);
    setNotice(null);
    setIsLoading(true);

    try {
      const user = await verifyOtp(email.trim(), clean, selectedRole, rememberMe);
      onSuccess(user.role);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please check the code and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Resend OTP during verification
  const handleResendOtp = async () => {
    if (otpCooldown > 0 || isLoading) return;
    setError(null);
    setNotice(null);
    setIsLoading(true);

    try {
      const res = await resendOtp(email.trim());
      setOtpCooldown(res.cooldownSeconds || 45);
      setOtpExpirySeconds(300);
      setNotice(res.message || `A fresh verification code has been dispatched to ${email}.`);
      setOtpValue('');
    } catch (err: any) {
      setError(err.message || 'Failed to resend code. Please wait for the cooldown to finish.');
    } finally {
      setIsLoading(false);
    }
  };

  const switchToPasswordLogin = () => {
    setLoginMode('password');
    setError(null);
    setNotice(null);
    setOtpValue('');
  };

  const switchToOtpLogin = () => {
    setLoginMode('otp_request');
    setError(null);
    setNotice(null);
    setOtpValue('');
  };

  const formatExpiryTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 sm:p-8">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-blue-600 mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Portal Login</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Authenticate to access your role-specific dashboard
          </p>
        </div>

        {/* Global Error Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Global Notice Alert */}
        {notice && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 1: OTP VERIFICATION SCREEN (Section 9)             */}
        {/* ========================================================= */}
        {loginMode === 'otp_verify' ? (
          <div className="space-y-5">
            <div className="p-4 bg-blue-50/80 border border-blue-200/90 rounded-2xl text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-100 text-blue-700 mb-2.5 shadow-xs">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Verify Your Email</h3>
              <p className="text-xs text-slate-600 mt-1">
                A verification code has been sent to:
              </p>
              <p className="text-xs font-semibold text-blue-800 break-all mt-1.5 bg-blue-100/60 py-1.5 px-3 rounded-lg inline-block border border-blue-200/60">
                {email}
              </p>
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Enter verification code
                  </label>
                  <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Expires in: <span className={otpExpirySeconds < 60 ? 'text-rose-600 font-bold' : 'text-slate-700 font-semibold'}>{formatExpiryTime(otpExpirySeconds)}</span>
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoFocus
                    required
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="------"
                    className="w-full text-center tracking-[0.6em] font-mono font-bold text-2xl py-3 px-4 rounded-xl border border-slate-300 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 transition-all placeholder:text-slate-300 placeholder:tracking-[0.6em]"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-2 text-center">
                  This code expires in 5 minutes.
                </p>
              </div>

              {/* Verify Button */}
              <button
                type="submit"
                disabled={isLoading || otpValue.length !== 6 || otpExpirySeconds === 0}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify OTP</span>
                  </>
                )}
              </button>

              {/* Actions: Back to Password Login and Resend OTP */}
              <div className="pt-3 flex items-center justify-between text-xs border-t border-slate-100">
                <button
                  type="button"
                  onClick={switchToPasswordLogin}
                  className="text-slate-600 hover:text-slate-900 flex items-center gap-1 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Password Login
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={otpCooldown > 0 || isLoading}
                  className={`font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    otpCooldown > 0 || isLoading
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-blue-600 hover:text-blue-800'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                  {otpCooldown > 0 ? `Resend OTP (${otpCooldown}s)` : 'Resend OTP'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* ========================================================= */
          /* ROLE SELECTION & LOGIN FORMS                             */
          /* ========================================================= */
          <>
            {/* LOGIN AS: Role Selection Tabs */}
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

            {/* ========================================================= */}
            {/* METHOD A: NORMAL PASSWORD LOGIN (Default)               */}
            {/* ========================================================= */}
            {loginMode === 'password' && (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your registered email"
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
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Keep me signed in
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
                  {isLoading ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Alternative: Login with OTP */}
                <div className="pt-3 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={switchToOtpLogin}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center justify-center gap-1.5 mx-auto cursor-pointer py-1 px-3 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Login with OTP</span>
                  </button>
                </div>
              </form>
            )}

            {/* ========================================================= */}
            {/* METHOD B: LOGIN WITH OTP (Request Screen)                */}
            {/* ========================================================= */}
            {loginMode === 'otp_request' && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 text-slate-900"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    We will send a 6-digit verification code to your registered email.
                  </p>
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
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Send Verification Code</span>
                    </>
                  )}
                </button>

                {/* Back to Password Login */}
                <div className="pt-3 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={switchToPasswordLogin}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Password Login</span>
                  </button>
                </div>
              </form>
            )}
          </>
        )}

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

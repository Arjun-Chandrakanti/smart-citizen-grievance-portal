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
import { apiClient } from '../../api/client.ts';
import type { UserRole } from '../../types.ts';

interface LoginPageProps {
  initialRole?: UserRole;
  onNavigateToRegister: () => void;
  onSuccess: (role: UserRole) => void;
}

const CONFIGURED_ACCOUNTS: Record<UserRole, { email: string; label: string; roleTitle: string; badge: string }> = {
  CITIZEN: {
    email: 'chandrakantiarjun@gmail.com',
    label: 'Citizen Account',
    roleTitle: 'Resident Citizen',
    badge: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  OFFICER: {
    email: 'chandrkantiarjun1@gmail.com',
    label: 'Field Officer Account',
    roleTitle: 'Field Officer',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  ADMIN: {
    email: '239x1a0551@gmail.com',
    label: 'Central Administrator',
    roleTitle: 'Central Admin',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200'
  }
};

export const LoginPage: React.FC<LoginPageProps> = ({
  initialRole = 'CITIZEN',
  onNavigateToRegister,
  onSuccess
}) => {
  const { login, verifyOtp, resendOtp } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(CONFIGURED_ACCOUNTS[initialRole]?.email || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Email OTP state
  const [isAwaitingOtp, setIsAwaitingOtp] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(300);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [deliveredTo, setDeliveredTo] = useState<string | null>(null);
  const [isTestingRedirect, setIsTestingRedirect] = useState(false);

  // Admin init helper state
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [showAdminInit, setShowAdminInit] = useState(false);
  const [adminInitData, setAdminInitData] = useState({ fullName: '', email: '', password: '', mobile: '' });
  const [adminInitSuccess, setAdminInitSuccess] = useState(false);

  useEffect(() => {
    setSelectedRole(initialRole);
    setEmail(CONFIGURED_ACCOUNTS[initialRole]?.email || '');
  }, [initialRole]);

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setEmail(CONFIGURED_ACCOUNTS[role].email);
  };

  useEffect(() => {
    // Check if an admin account exists
    apiClient.checkAdminExists().then(res => {
      setHasAdmin(res.hasAdmin);
    }).catch(() => {});
  }, []);

  // Cooldown and expiry ticker for active OTP session
  useEffect(() => {
    if (!isAwaitingOtp) return;
    const interval = setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
      setOtpExpirySeconds(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isAwaitingOtp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOtpNotice(null);
    setIsLoading(true);

    try {
      const res = await login(email, password, selectedRole, rememberMe);
      if (res.requiresOtp) {
        setIsAwaitingOtp(true);
        setOtpCooldown(res.cooldownSeconds || 45);
        setOtpExpirySeconds(300); // 5 minutes
        setDeliveredTo(res.deliveredTo || null);
        setIsTestingRedirect(Boolean(res.isTestingRedirect));
        setOtpNotice(res.notice || res.message || 'A 6-digit verification code has been sent to your email.');
        setOtpValue('');
      } else if (res.user) {
        onSuccess(res.user.role);
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = otpValue.trim();
    if (!/^\d{6}$/.test(clean)) {
      setError('Please enter a valid 6-digit numerical code.');
      return;
    }

    setError(null);
    setOtpNotice(null);
    setIsLoading(true);

    try {
      const user = await verifyOtp(email, clean, selectedRole, rememberMe);
      onSuccess(user.role);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please check the code and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (otpCooldown > 0 || isLoading) return;
    setError(null);
    setOtpNotice(null);
    setIsLoading(true);

    try {
      const res = await resendOtp(email);
      setOtpCooldown(res.cooldownSeconds || 45);
      setOtpExpirySeconds(300);
      setDeliveredTo(res.deliveredTo || null);
      setIsTestingRedirect(Boolean(res.isTestingRedirect));
      setOtpNotice(res.notice || res.message || 'A fresh verification code has been dispatched to your email.');
      setOtpValue('');
    } catch (err: any) {
      setError(err.message || 'Failed to resend code. Please wait for the cooldown to finish.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setIsAwaitingOtp(false);
    setOtpValue('');
    setError(null);
    setOtpNotice(null);
  };

  const formatExpiryTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleAdminInitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await apiClient.initAdmin(adminInitData);
      setAdminInitSuccess(true);
      setHasAdmin(true);
      setShowAdminInit(false);
      setEmail(res.user.email);
      setSelectedRole('ADMIN');
    } catch (err: any) {
      setError(err.message || 'Admin initialization failed.');
    } finally {
      setIsLoading(false);
    }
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

        {/* Conditional Rendering: OTP Verification Screen vs Credentials Form */}
        {isAwaitingOtp ? (
          <div className="space-y-5">
            {/* Header / Step indicator */}
            <div className="p-4 bg-blue-50/80 border border-blue-200/90 rounded-2xl text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-100 text-blue-700 mb-2.5 shadow-xs">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Verify Your Email</h3>
              <p className="text-xs text-slate-600 mt-1">
                A verification code has been sent to:
              </p>
              <p className="text-xs font-semibold text-blue-800 break-all mt-1 bg-blue-100/60 py-1 px-2.5 rounded-lg inline-block">
                {email}
              </p>

              {isTestingRedirect && deliveredTo && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200/90 rounded-xl text-left">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 mb-1">
                    <span>⚠️ Resend Sandbox Mode Active</span>
                  </div>
                  <p className="text-[11px] text-amber-700 leading-relaxed">
                    Resend default testing mode (<code>onboarding@resend.dev</code>) restricts delivery to your verified account. Your 6-digit OTP was delivered to:
                  </p>
                  <p className="font-mono text-xs font-bold text-amber-900 mt-1.5 break-all bg-amber-100/80 py-1 px-2 rounded-md inline-block border border-amber-200">
                    {deliveredTo}
                  </p>
                  <p className="text-[10px] text-amber-600 mt-1.5">
                    Check that inbox for your code. (Verify a domain at resend.com to deliver to any email address).
                  </p>
                </div>
              )}
            </div>

            {/* Error Alert */}
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Notice Alert */}
            {otpNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{otpNotice}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Enter Verification Code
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

              {/* Resend and Back Actions */}
              <div className="pt-3 flex items-center justify-between text-xs border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to login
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
          <>
            {/* Ready-made Role Selection Tabs (NO switch-role after login) */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Login As:
                </label>
                <span className="text-[11px] font-medium text-slate-500">
                  Select your portal
                </span>
              </div>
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

            {/* Configured Role Account Banner */}
            <div className={`mb-4 p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${CONFIGURED_ACCOUNTS[selectedRole].badge}`}>
              <div className="truncate">
                <div className="text-[10px] uppercase font-bold tracking-wider opacity-75">
                  Configured {CONFIGURED_ACCOUNTS[selectedRole].roleTitle}
                </div>
                <div className="font-mono font-semibold truncate text-[11px] mt-0.5">
                  {CONFIGURED_ACCOUNTS[selectedRole].email}
                </div>
              </div>
              {email !== CONFIGURED_ACCOUNTS[selectedRole].email && (
                <button
                  type="button"
                  onClick={() => setEmail(CONFIGURED_ACCOUNTS[selectedRole].email)}
                  className="px-2 py-1 bg-white rounded-md text-[11px] font-semibold shadow-xs shrink-0 cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  Fill Email
                </button>
              )}
            </div>

            {/* Role Description Note */}
            <div className="mb-4 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60">
              {selectedRole === 'CITIZEN' && (
                <span>For residents to submit complaints, upload photo evidence, and track SLA timelines.</span>
              )}
              {selectedRole === 'OFFICER' && (
                <span>For municipal field officers assigned to inspect and update ground-level issues.</span>
              )}
              {selectedRole === 'ADMIN' && (
                <span>For central authority to assign officers, oversee SLA metrics, and manage civic departments.</span>
              )}
            </div>

            {/* Error Alert */}
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {adminInitSuccess && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Admin account created successfully! Please enter your password to sign in.</span>
              </div>
            )}

            {/* Initial System Admin Setup Notice (if no Admin exists yet) */}
            {!hasAdmin && selectedRole === 'ADMIN' && !showAdminInit && (
              <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <p className="font-semibold mb-1">No Administrator Account Detected</p>
                <p className="text-amber-800 mb-2 leading-relaxed">
                  To conduct the multi-laptop demonstration, you can initialize the system Administrator account right now.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAdminInit(true)}
                  className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-medium text-xs cursor-pointer shadow-xs"
                >
                  Initialize System Admin &rarr;
                </button>
              </div>
            )}

            {/* Admin Init Form */}
            {showAdminInit && selectedRole === 'ADMIN' ? (
              <form onSubmit={handleAdminInitSubmit} className="space-y-4">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Initialize System Administrator
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Admin Full Name</label>
                  <input
                    type="text"
                    required
                    value={adminInitData.fullName}
                    onChange={(e) => setAdminInitData({ ...adminInitData, fullName: e.target.value })}
                    placeholder="e.g. Chief Municipal Administrator"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={adminInitData.email}
                    onChange={(e) => setAdminInitData({ ...adminInitData, email: e.target.value })}
                    placeholder="admin@civicportal.org"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminInitData.password}
                    onChange={(e) => setAdminInitData({ ...adminInitData, password: e.target.value })}
                    placeholder="Min. 6 characters"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {isLoading ? 'Creating...' : 'Create Admin Account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAdminInit(false)}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              /* Standard Login Form */
              <form onSubmit={handleSubmit} className="space-y-4">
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
                      placeholder={CONFIGURED_ACCOUNTS[selectedRole].email}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <span className="text-[11px] text-slate-500">
                      Demo password: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-800 font-mono font-semibold">password123</code>
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password (e.g. password123)"
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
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
                  {isLoading ? 'Authenticating...' : `Sign in as ${selectedRole}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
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

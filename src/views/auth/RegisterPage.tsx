import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Lock, 
  MapPin, 
  AlertCircle, 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  RefreshCw,
  Send,
  Inbox
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';

interface RegisterPageProps {
  onNavigateToLogin: (prefilledEmail?: string) => void;
  onSuccess?: () => void;
}

type RegistrationStep = 'form' | 'verification_sent';

export const RegisterPage: React.FC<RegisterPageProps> = ({
  onNavigateToLogin,
}) => {
  const [step, setStep] = useState<RegistrationStep>('form');
  
  // Registration Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    confirmEmail: '',
    mobile: '',
    confirmMobile: '',
    password: '',
    confirmPassword: '',
    address: ''
  });

  // Verification state & Cooldown
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verificationUrl, setVerificationUrl] = useState<string>('');
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Status & Feedback
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  // STEP 1: Validate Form & Register Account in Pending Verification State
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    // 1. Mandatory Fields Validation
    if (!formData.fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!formData.email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (!formData.confirmEmail.trim()) {
      setError('Please confirm your email address.');
      return;
    }

    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanConfirmEmail = formData.confirmEmail.trim().toLowerCase();

    // 2. Email Matching Validation
    if (cleanEmail !== cleanConfirmEmail) {
      setError('Email and Confirm Email do not match.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!formData.mobile.trim()) {
      setError('Please enter your phone number.');
      return;
    }

    if (!formData.confirmMobile.trim()) {
      setError('Please confirm your phone number.');
      return;
    }

    const cleanPhone = formData.mobile.replace(/\D/g, '');
    const cleanConfirmPhone = formData.confirmMobile.replace(/\D/g, '');

    // 3. Phone Matching Validation
    if (cleanPhone !== cleanConfirmPhone) {
      setError('Phone Number and Confirm Phone Number do not match.');
      return;
    }

    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    if (!formData.password) {
      setError('Please enter a password.');
      return;
    }

    if (!formData.confirmPassword) {
      setError('Please confirm your password.');
      return;
    }

    // 4. Password Matching Validation
    if (formData.password !== formData.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await apiClient.registerCitizen({
        fullName: formData.fullName.trim(),
        email: cleanEmail,
        confirmEmail: cleanConfirmEmail,
        mobile: cleanPhone,
        confirmMobile: cleanConfirmPhone,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        address: formData.address.trim()
      });

      setRegisteredEmail(cleanEmail);
      if (res.verificationUrl) {
        setVerificationUrl(res.verificationUrl);
      }
      setSuccessNotice('Registration successful. Please check your email and click the confirmation link to activate your account.');
      setCooldownSeconds(30);
      setStep('verification_sent');
    } catch (err: any) {
      console.error('[Registration Error in Browser]:', err);
      const detail = err.details || err.message || '';
      setError(
        detail.toLowerCase().includes('already exists') || detail.toLowerCase().includes('already registered')
          ? 'An account with this email address already exists. Please log in.'
          : `Unable to process registration. Please try again.${detail ? ` (${detail})` : ''}`
      );
    } finally {
      setIsLoading(false);
    }
  };

  // STEP 2: Resend Verification Email
  const handleResendVerification = async () => {
    if (cooldownSeconds > 0 || isLoading || !registeredEmail) return;

    setError(null);
    setSuccessNotice(null);
    setIsLoading(true);

    try {
      const res = await apiClient.resendVerificationEmail(registeredEmail);
      if (res.verificationUrl) {
        setVerificationUrl(res.verificationUrl);
      }
      setSuccessNotice('Registration successful. Please check your email and click the confirmation link to activate your account.');
      setCooldownSeconds(res.cooldownSeconds || 30);
    } catch (err: any) {
      console.error('[Resend Error in Browser]:', err);
      const detail = err.details || err.message || '';
      setError(`Unable to send verification email. Please try again.${detail ? ` (${detail})` : ''}`);
    } finally {
      setIsLoading(false);
    }
  };

  // RENDER: STEP 2 - VERIFICATION EMAIL SENT SCREEN
  if (step === 'verification_sent') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center mb-3">
            <div className="w-16 h-16 bg-blue-50 border-2 border-blue-200 rounded-2xl flex items-center justify-center text-blue-600 shadow-sm">
              <Inbox className="w-8 h-8 animate-pulse text-blue-600" />
            </div>
          </div>
          <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900">
            Confirm Your Email Address
          </h2>
          <p className="mt-1 text-center text-sm text-slate-600 max-w-sm mx-auto">
            Your account has been registered and is pending email confirmation.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
          <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-xl space-y-6">
            
            {/* Required Notification Banner */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-5 text-blue-900">
              <div className="flex items-start gap-3.5">
                <Send className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <div className="font-bold text-sm text-blue-950">
                    Registration successful!
                  </div>
                  <p className="text-xs text-blue-800 leading-relaxed">
                    Please check your email and click the verification link to activate your account.
                  </p>
                  <div className="pt-2 border-t border-blue-200/60">
                    <span className="text-[11px] font-medium text-blue-700 block uppercase tracking-wider">
                      Verification email sent to:
                    </span>
                    <span className="text-sm font-bold text-blue-950 break-all block mt-0.5">
                      {registeredEmail}
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-700 italic pt-1">
                    After verification, return to the portal and sign in.
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-rose-800 text-sm">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <span className="flex-1 leading-snug">{error}</span>
              </div>
            )}

            {successNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-emerald-800 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            {/* How It Works Steps */}
            <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-600">
              <div className="font-semibold text-slate-800 text-xs uppercase tracking-wider">
                Next Steps to Activate:
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">1</span>
                <span>Open the confirmation email sent to your inbox.</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">2</span>
                <span>Click the <strong>"Confirm Email Address"</strong> button in the email.</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-700">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">3</span>
                <span>Return here and log in with your credentials to access your dashboard.</span>
              </div>
            </div>

            {/* Resend Verification Email Section */}
            <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={isLoading || cooldownSeconds > 0}
                className={`inline-flex items-center gap-2 text-sm font-semibold transition-colors ${
                  cooldownSeconds > 0 || isLoading
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-blue-600 hover:text-blue-700 hover:underline'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span>
                  {cooldownSeconds > 0 
                    ? `Resend Confirmation Email (${cooldownSeconds}s)`
                    : 'Resend Confirmation Email'}
                </span>
              </button>
              <p className="text-xs text-slate-500 text-center">
                Didn't receive the email? Check your spam/junk folder or click above to resend.
              </p>
            </div>

            {/* Proceed to Login Button */}
            <div className="pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => onNavigateToLogin(registeredEmail)}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <span>Proceed to Login</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      </div>
    );
  }

  // RENDER: STEP 1 - REGISTRATION FORM
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-2">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-md">
            <ShieldCheck className="w-7 h-7" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900">
          Create Citizen Account
        </h2>
        <p className="mt-1 text-center text-sm text-slate-600">
          Register to file, track, and monitor public municipal grievances
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-xl">
          
          {error && (
            <div className="mb-6 p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <span className="flex-1 leading-snug">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* 1. Full Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="e.g. Ramesh Kumar"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 2. Email Address */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="your.email@example.com"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 3. Confirm Email Address */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  name="confirmEmail"
                  value={formData.confirmEmail}
                  onChange={handleChange}
                  placeholder="Re-enter your email address"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 4. Phone Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 5. Confirm Phone Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm Phone Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  name="confirmMobile"
                  value={formData.confirmMobile}
                  onChange={handleChange}
                  placeholder="Re-enter 10-digit mobile number"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 6. Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="At least 6 characters"
                  required
                  minLength={6}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 7. Confirm Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter your password"
                  required
                  minLength={6}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 8. Address (Optional) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Residential Address <span className="text-xs text-slate-400 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <div className="absolute top-2.5 left-0 pl-3 flex items-start pointer-events-none text-slate-400">
                  <MapPin className="w-4 h-4" />
                </div>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Street, Ward, Locality, Pincode"
                  rows={2}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Verification Process Notice */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 leading-relaxed">
              📧 <strong>Email Verification:</strong> A secure verification link will be sent to your email address. You will need to click the link to activate your account before logging in.
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sending Verification Email...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account & Send Verification Link</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Navigation to Login */}
          <div className="mt-6 text-center text-sm text-slate-600 border-t border-slate-100 pt-4">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigateToLogin()}
              className="text-blue-600 hover:text-blue-700 font-semibold hover:underline"
            >
              Sign In
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
export default RegisterPage;

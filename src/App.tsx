import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, LogOut, ShieldCheck } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { NeoLogo, PadlockIcon, PhoneUserIcon, PinIcon } from './components/NeoLogo';
import { PrivacyModal } from './components/PrivacyModal';

type AuthView = 'signin' | 'otp' | 'forgot' | 'authenticated';

const REMEMBER_PHONE_KEY = 'neo_remembered_phone';
const SESSION_USER_KEY = 'neo_active_session';

function isAdminLocation(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path === '/admin' || path === '/admin/' || hash === '#admin' || params.get('admin') === '1';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminLocation());

  const [view, setView] = useState<AuthView>(() => {
    const savedSession = localStorage.getItem(SESSION_USER_KEY);
    return savedSession ? 'authenticated' : 'signin';
  });

  const [phone, setPhone] = useState(() => localStorage.getItem(REMEMBER_PHONE_KEY) || '');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');

  // OTP session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot password state
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotGeneratedOtp, setForgotGeneratedOtp] = useState<string | null>(null);

  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBER_PHONE_KEY)));
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [activeUserPhone, setActiveUserPhone] = useState(
    () => localStorage.getItem(SESSION_USER_KEY) || ''
  );

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isAdminLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCountdown]);

  const navigateToApp = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
  };

  if (isAdminRoute) {
    return <AdminDashboard onBackToApp={navigateToApp} />;
  }

  const switchView = (nextView: AuthView) => {
    setErrorMessage('');
    setStatusMessage('');
    setPassword('');
    setPin('');
    setOtpInput('');
    setOtpSent(false);
    setSessionId(null);
    setForgotOtpCode('');
    setForgotGeneratedOtp(null);
    setOtpCountdown(0);
    setShowPassword(false);
    setShowPin(false);
    setView(nextView);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleanedPhone = phone.trim();
    const cleanedPin = pin.trim();
    if (!cleanedPhone) {
      setErrorMessage('Please enter your phone number.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (!cleanedPin) {
      setErrorMessage('Please enter your PIN.');
      return;
    }
    if (!agreedPrivacy) {
      setErrorMessage('Please agree to the User Privacy Agreement to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanedPhone,
          password,
          pin: cleanedPin,
          rememberMe,
          agreedPrivacy,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; sessionId?: string; error?: string };
      if (!res.ok || !data.ok || !data.sessionId) {
        setErrorMessage(data.error || 'Unable to submit. Please try again.');
        return;
      }

      setSessionId(data.sessionId);
      setOtpInput('');
      setOtpSent(false);
      setOtpCountdown(0);
      setErrorMessage('');
      setStatusMessage('');
      setView('otp');
    } catch {
      setErrorMessage('Unable to connect to server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (!sessionId || otpCountdown > 0 || isSubmitting) return;
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await res.json()) as { ok?: boolean; countdown?: number; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || 'Failed to send OTP.');
        return;
      }
      setOtpSent(true);
      setOtpCountdown(data.countdown || 60);
    } catch {
      setErrorMessage('Unable to send OTP. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanedOtp = otpInput.trim();
    if (!cleanedOtp) {
      setErrorMessage('Please enter OTP.');
      return;
    }
    if (!sessionId) {
      setErrorMessage('Session expired. Please try again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, otp: cleanedOtp }),
      });
      const data = (await res.json()) as { ok?: boolean; phone?: string; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || 'Invalid OTP.');
        return;
      }

      const verifiedPhone = data.phone || phone.trim();
      if (rememberMe) {
        localStorage.setItem(REMEMBER_PHONE_KEY, verifiedPhone);
      } else {
        localStorage.removeItem(REMEMBER_PHONE_KEY);
      }

      localStorage.setItem(SESSION_USER_KEY, verifiedPhone);
      setActiveUserPhone(verifiedPhone);
      setPassword('');
      setPin('');
      setOtpInput('');
      setOtpSent(false);
      setSessionId(null);
      setView('authenticated');
    } catch {
      setErrorMessage('Unable to verify OTP. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSendCode = () => {
    setErrorMessage('');
    setStatusMessage('');
    const cleanedPhone = phone.trim();
    if (cleanedPhone.length < 6) {
      setErrorMessage('Please enter a valid phone number first.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setForgotGeneratedOtp(code);
    setOtpCountdown(60);
    setStatusMessage(`Verification code sent to ${cleanedPhone}`);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleanedPhone = phone.trim();
    if (cleanedPhone.length < 6) {
      setErrorMessage('Please enter your registered phone number.');
      return;
    }
    if (!forgotGeneratedOtp || forgotOtpCode.trim() !== forgotGeneratedOtp) {
      setErrorMessage('Please request and enter the verification code.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('New password must be at least 6 characters.');
      return;
    }

    switchView('signin');
    setPhone(cleanedPhone);
    setStatusMessage('Password updated successfully. You can now submit.');
  };

  const handleSignOut = () => {
    localStorage.removeItem(SESSION_USER_KEY);
    setActiveUserPhone('');
    if (!rememberMe) {
      setPhone('');
    }
    switchView('signin');
  };

  // Realistic NEO OTP verification screen: NEO icon + Verify Your Phone Number + Send 6-digit OTP to <phone> + OTP input
  if (view === 'otp') {
    const cleanedPhone = phone.trim();

    return (
      <div className="min-h-screen w-full bg-[#F6F9FB] text-[#161C24] flex flex-col justify-between px-6 pt-16 pb-8">
        <div className="w-full max-w-[360px] mx-auto my-auto flex flex-col items-center">
          <div className="mb-10 flex justify-center">
            <NeoLogo />
          </div>

          <div className="text-center mb-6 space-y-1.5">
            <h1 className="text-[20px] font-semibold text-[#161C24] tracking-tight">
              Verify Your Phone Number
            </h1>
            <p className="text-[14px] text-[#64707D] tabular-nums">
              Send 6-digit OTP to{' '}
              <span className="font-semibold text-[#161C24]">{cleanedPhone}</span>
            </p>
          </div>

          <form onSubmit={handleVerifyOtp} className="w-full flex flex-col gap-4" noValidate>
            {/* Single OTP input pill with Send OTP / Timer / Resend OTP right beside it */}
            <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[54px] pl-5 pr-1.5 focus-within:border-[#0E8354] transition-colors">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                aria-label="OTP"
                placeholder="OTP"
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, ''));
                  if (errorMessage) setErrorMessage('');
                }}
                className="w-full bg-transparent text-[16px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none pr-3 tabular-nums"
              />
              <button
                type="button"
                disabled={otpCountdown > 0 || isSubmitting}
                onClick={handleSendOtp}
                className="shrink-0 h-[42px] px-4 rounded-full bg-[#0E8354] hover:bg-[#0B6E46] disabled:bg-[#E8EEF2] disabled:text-[#64707D] text-white text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:cursor-default tabular-nums"
              >
                {!otpSent
                  ? 'Send OTP'
                  : otpCountdown > 0
                    ? `${otpCountdown}s`
                    : 'Resend OTP'}
              </button>
            </div>

            {errorMessage && (
              <p role="alert" className="text-xs text-red-600 text-center px-2">
                {errorMessage}
              </p>
            )}

            {otpSent && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[52px] rounded-full bg-[#0E8354] hover:bg-[#0B6E46] active:scale-[0.99] text-white text-[17px] font-semibold tracking-wide shadow-[0_8px_20px_-6px_rgba(14,131,84,0.45)] transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8354]"
              >
                Verify OTP
              </button>
            )}
          </form>
        </div>

        <div className="w-full flex justify-end pt-8">
          <span className="text-[13px] font-normal text-[#8A949E] tabular-nums">v1.1.8</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F6F9FB] text-[#161C24] lg:grid lg:grid-cols-12">
      {/* Desktop Brand Showcase Panel (hidden on mobile so mobile stays 1:1 with the reference screen) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#0B0E11] text-white flex-col justify-between p-12 xl:p-16 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <NeoLogo className="px-6 py-3.5 border border-white/15" />
          <span className="text-xs tracking-wide text-slate-400">Account Access</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-4xl xl:text-[2.75rem] font-semibold tracking-tight leading-[1.15] text-balance">
            Fast, direct sign-in built around your phone.
          </h1>
          <p className="text-[15px] leading-relaxed text-slate-400">
            Access your NEO account with your mobile number, save trusted device preferences with
            Remember Me, or recover access anytime.
          </p>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-6 text-sm">
            <div>
              <p className="font-medium text-white">Quick Recovery</p>
              <p className="text-slate-400 mt-1 text-xs leading-relaxed">
                Sign in with your credentials or reset forgotten passwords in seconds.
              </p>
            </div>
            <div>
              <p className="font-medium text-white">Privacy First</p>
              <p className="text-slate-400 mt-1 text-xs leading-relaxed">
                Explicit privacy agreement consent before every session begins.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>NEO Mobile Authentication</span>
          <span>v1.1.8</span>
        </div>
      </aside>

      {/* Main Authentication Surface */}
      <main className="min-h-screen lg:col-span-7 xl:col-span-6 bg-[#F6F9FB] relative flex flex-col justify-between px-6 pt-16 pb-8 sm:px-10">
        <div className="w-full max-w-[360px] mx-auto my-auto flex flex-col items-center">
          <div className="mb-12 flex justify-center">
            <NeoLogo />
          </div>

          {/* Authenticated State */}
          {view === 'authenticated' && (
            <div className="w-full bg-white rounded-3xl border border-[#E5EAEE] p-7 text-center shadow-[0_6px_24px_-8px_rgba(16,24,40,0.06)] space-y-5">
              <div className="w-12 h-12 rounded-full bg-[#0E8354]/10 text-[#0E8354] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold text-[#161C24]">Verified &amp; Signed In</h2>
                <p className="text-sm text-slate-500 tabular-nums">
                  Active account:{' '}
                  <span className="font-medium text-[#161C24]">{activeUserPhone}</span>
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full min-h-[48px] rounded-full bg-[#0E8354] hover:bg-[#0B6E46] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 shadow-[0_8px_20px_-6px_rgba(14,131,84,0.45)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8354]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* Main Input View */}
          {view === 'signin' && (
            <form onSubmit={handleSubmit} className="w-full flex flex-col" noValidate>
              {/* Phone Pill Input */}
              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[54px] px-4 focus-within:border-[#0E8354] transition-colors">
                <span className="shrink-0 mr-3.5 flex items-center justify-center">
                  <PhoneUserIcon />
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  aria-label="Phone"
                  placeholder="Phone"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full bg-transparent text-[16px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none"
                />
              </div>

              {/* Password Pill Input */}
              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[54px] px-4 mt-4 focus-within:border-[#0E8354] transition-colors">
                <span className="shrink-0 mr-3.5 flex items-center justify-center">
                  <PadlockIcon />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-label="Password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full bg-transparent text-[16px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none pr-8"
                />
                {password.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#9AA3AD] hover:text-[#161C24] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* PIN Pill Input */}
              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[54px] px-4 mt-4 focus-within:border-[#0E8354] transition-colors">
                <span className="shrink-0 mr-3.5 flex items-center justify-center">
                  <PinIcon />
                </span>
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={8}
                  autoComplete="off"
                  aria-label="PIN"
                  placeholder="PIN"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value.replace(/\D/g, ''));
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full bg-transparent text-[16px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none pr-8 tabular-nums"
                />
                {pin.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                    className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#9AA3AD] hover:text-[#161C24] transition-colors"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* Remember Me Circle Toggle */}
              <div className="flex items-center justify-end mt-3 px-1">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={rememberMe}
                  onClick={() => setRememberMe((prev) => !prev)}
                  className="min-h-[44px] flex items-center gap-2 text-[15px] font-medium text-[#0E8354] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0E8354] rounded"
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors ${
                      rememberMe
                        ? 'bg-[#0E8354] border-[#0E8354] text-white'
                        : 'bg-white border-[#CBD3DA]'
                    }`}
                  >
                    {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span>Remember Me</span>
                </button>
              </div>

              {/* Validation / Status Feedback */}
              {(errorMessage || statusMessage) && (
                <div
                  role="alert"
                  className={`mt-2 px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    errorMessage
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-emerald-50 text-[#0E8354] border border-emerald-200'
                  }`}
                >
                  <p>{errorMessage || statusMessage}</p>
                </div>
              )}

              {/* Agree "User Privacy Agreement" Centered Row */}
              <div className="flex items-center justify-center mt-5 mb-2">
                <div className="flex items-center gap-2 text-[15px]">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={agreedPrivacy}
                    aria-label="Agree to User Privacy Agreement"
                    onClick={() => {
                      setAgreedPrivacy((prev) => !prev);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="min-h-[44px] min-w-[44px] -ml-2 -mr-2 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0E8354] rounded-full"
                  >
                    <span
                      className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors ${
                        agreedPrivacy
                          ? 'bg-[#0E8354] border-[#0E8354] text-white'
                          : 'bg-white border-[#CBD3DA]'
                      }`}
                    >
                      {agreedPrivacy && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                  <span className="text-[#0E8354]">
                    Agree
                    <button
                      type="button"
                      onClick={() => setPrivacyModalOpen(true)}
                      className="text-[#0E8354] underline underline-offset-4 decoration-[#0E8354]/85 hover:text-[#0B6E46] focus-visible:outline-2 focus-visible:outline-[#0E8354] rounded"
                    >
                      &ldquo;User Privacy Agreement&rdquo;
                    </button>
                  </span>
                </div>
              </div>

              {/* Primary Submit Pill Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[52px] rounded-full bg-[#0E8354] hover:bg-[#0B6E46] active:scale-[0.99] text-white text-[18px] font-semibold tracking-wide shadow-[0_8px_20px_-6px_rgba(14,131,84,0.45)] transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8354]"
              >
                {isSubmitting ? 'Submitting...' : 'Submit'}
              </button>

              {/* Forget Password Link */}
              <div className="flex justify-center mt-8">
                <button
                  type="button"
                  onClick={() => switchView('forgot')}
                  className="min-h-[44px] px-3 flex items-center text-[15px] font-medium text-[#0E8354] underline underline-offset-4 decoration-[#0E8354]/85 hover:text-[#0B6E46] transition-colors focus-visible:outline-2 focus-visible:outline-[#0E8354] rounded"
                >
                  Forget Password
                </button>
              </div>
            </form>
          )}

          {/* Forget Password View */}
          {view === 'forgot' && (
            <form onSubmit={handleResetPassword} className="w-full flex flex-col space-y-3.5" noValidate>
              <div className="flex items-center justify-between mb-1">
                <button
                  type="button"
                  onClick={() => switchView('signin')}
                  className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#0E8354] hover:text-[#0B6E46]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <span className="text-sm font-semibold text-[#161C24]">Reset Password</span>
              </div>

              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[52px] px-4 focus-within:border-[#0E8354] transition-colors">
                <span className="shrink-0 mr-3.5">
                  <PhoneUserIcon />
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="Registered Phone"
                  aria-label="Registered Phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-transparent text-[15px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none"
                />
              </div>

              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[52px] pl-4 pr-2 focus-within:border-[#0E8354] transition-colors">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Verification Code"
                  aria-label="Verification Code"
                  value={forgotOtpCode}
                  onChange={(e) => setForgotOtpCode(e.target.value)}
                  className="w-full bg-transparent text-[15px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  disabled={otpCountdown > 0}
                  onClick={handleForgotSendCode}
                  className="shrink-0 min-h-[38px] px-4 rounded-full text-xs font-semibold bg-[#0E8354]/10 text-[#0E8354] hover:bg-[#0E8354]/15 disabled:opacity-50 transition-colors tabular-nums"
                >
                  {otpCountdown > 0 ? `${otpCountdown}s` : 'Send Code'}
                </button>
              </div>

              <div className="relative flex items-center bg-white rounded-full border border-[#E5EAEE] h-[52px] px-4 focus-within:border-[#0E8354] transition-colors">
                <span className="shrink-0 mr-3.5">
                  <PadlockIcon />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="New Password"
                  aria-label="New Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-[15px] text-[#161C24] placeholder:text-[#BEC5CC] focus:outline-none"
                />
              </div>

              {(errorMessage || statusMessage) && (
                <div
                  role="alert"
                  className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    errorMessage
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-emerald-50 text-[#0E8354] border border-emerald-200'
                  }`}
                >
                  {errorMessage || statusMessage}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-[52px] mt-2 rounded-full bg-[#0E8354] hover:bg-[#0B6E46] active:scale-[0.99] text-white text-[17px] font-semibold shadow-[0_8px_20px_-6px_rgba(14,131,84,0.45)] transition-all cursor-pointer"
              >
                Reset Password
              </button>
            </form>
          )}
        </div>

        {/* Bottom footer: subtle Admin access + v1.1.8 version tag */}
        <div className="w-full flex items-center justify-between pt-8">
          <button
            type="button"
            onClick={navigateToAdmin}
            className="min-h-[44px] px-2 -ml-2 text-[12px] font-normal text-[#8A949E] hover:text-[#0E8354] transition-colors focus-visible:outline-2 focus-visible:outline-[#0E8354] rounded"
          >
            Admin
          </button>
          <span className="text-[13px] font-normal text-[#8A949E] tabular-nums">v1.1.8</span>
        </div>
      </main>

      <PrivacyModal
        isOpen={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
        onAccept={() => {
          setAgreedPrivacy(true);
          if (errorMessage) setErrorMessage('');
        }}
      />
    </div>
  );
}

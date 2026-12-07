import { useEffect, useState } from "react";
import { X, Mail, Lock, User, ShieldCheck, ArrowRight, KeyRound, Settings2, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/authContext";

export const AuthModal = () => {
  const {
    modalOpen,
    modalTab,
    setModalTab,
    closeAuthModal,
    login,
    signup,
    verifyOtp,
    resendOtp,
    loading,
    authApiUrl,
    setAuthApiUrl,
    backendStatus,
    checkHealth,
  } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginMethod, setLoginMethod] = useState("password"); // password | otp
  const [otpCode, setOtpCode] = useState("");
  const [otpPurpose, setOtpPurpose] = useState("signup");
  const [pendingEmail, setPendingEmail] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [apiInput, setApiInput] = useState(authApiUrl || "");

  useEffect(() => {
    setApiInput(authApiUrl || "");
  }, [authApiUrl]);

  useEffect(() => {
    if (!modalOpen) return;
    checkHealth();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.__lenis?.stop?.();
    const onKey = (e) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.__lenis?.start?.();
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen, closeAuthModal, checkHealth]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!modalOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (loginMethod === "otp") {
        const res = await login({ email, mode: "otp" });
        if (res.requiresOtp) {
          setPendingEmail(email.trim().toLowerCase());
          setOtpPurpose("login");
          setOtpCode("");
          setCooldown(30);
          setModalTab("verify");
          toast.success(`Sign-in code sent to ${email}`);
        }
        return;
      }

      const res = await login({ email, password, mode: "password" });
      if (res.requiresVerification) {
        setPendingEmail(email.trim().toLowerCase());
        setOtpPurpose("signup");
        setOtpCode("");
        setCooldown(30);
        setModalTab("verify");
        toast.info(
          res.emailSent
            ? `Verification code sent to ${email}`
            : res.emailError || "Please verify your email to finish signing in."
        );
        return;
      }
      if (res.emailNotification?.sent) {
        toast.success(`Welcome back, ${res.user?.name || "Trader"}! Check your inbox for your welcome guide.`);
      } else {
        toast.success(`Welcome back, ${res.user?.name || "Trader"}!`);
      }
      closeAuthModal();
    } catch (err) {
      setError(err.message || "Sign in failed.");
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await signup({ name, email, password });
      if (res.requiresVerification) {
        setPendingEmail(email.trim().toLowerCase());
        setOtpPurpose("signup");
        setOtpCode("");
        setCooldown(30);
        setModalTab("verify");
        if (res.emailSent) {
          toast.success(`Verification code sent to ${email}`);
        } else {
          setError(res.emailError || "Account created, but email delivery failed. Check email configuration.");
        }
        return;
      }
      toast.success(res.notice || `Account created! Welcome, ${res.user?.name || name}`);
      closeAuthModal();
    } catch (err) {
      setError(err.message || "Could not create account.");
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await verifyOtp({ email: pendingEmail || email, code: otpCode, purpose: otpPurpose });
      toast.success(`Signed in as ${res.user?.name || res.user?.email}`);
      closeAuthModal();
    } catch (err) {
      setError(err.message || "Invalid verification code.");
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError("");
    try {
      await resendOtp({ email: pendingEmail || email, purpose: otpPurpose });
      setCooldown(30);
      toast.success(`New 6-digit code sent to ${pendingEmail || email}`);
    } catch (err) {
      setError(err.message || "Could not resend verification code.");
    }
  };

  const handleSaveApiUrl = async () => {
    setError("");
    setAuthApiUrl(apiInput);
    setTimeout(() => {
      checkHealth();
    }, 50);
    toast.success("Auth API URL updated");
  };

  const needsApiUrl =
    typeof window !== "undefined" &&
    window.location.hostname.endsWith("github.io") &&
    !authApiUrl;

  return (
    <div
      data-testid="auth-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account Sign In & Registration"
        data-testid="auth-modal"
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#0A0E17] shadow-2xl shadow-black/70"
      >
        {/* Top Accent Glow */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/80 via-emerald-400/70 to-amber-500/80" />

        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/[0.07] px-6 py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-400">
              LiquidityLens Terminal Access
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              {modalTab === "signup"
                ? "Create your account"
                : modalTab === "verify"
                ? "Verify your email"
                : "Sign in to your account"}
            </h2>
          </div>
          <button
            type="button"
            data-testid="auth-modal-close"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="rounded-lg border border-white/10 p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        {modalTab !== "verify" && (
          <div className="grid grid-cols-2 border-b border-white/[0.07] bg-[#080B12] p-1.5">
            <button
              type="button"
              data-testid="auth-tab-login"
              onClick={() => {
                setError("");
                setModalTab("login");
              }}
              className={`rounded-lg py-2 font-mono text-xs font-semibold transition-colors ${
                modalTab === "login"
                  ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              data-testid="auth-tab-signup"
              onClick={() => {
                setError("");
                setModalTab("signup");
              }}
              className={`rounded-lg py-2 font-mono text-xs font-semibold transition-colors ${
                modalTab === "signup"
                  ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <div className="p-6 space-y-4">
          {/* API Connection Notice if hosted on GitHub Pages without Vercel URL */}
          {(needsApiUrl || showApiConfig) && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between text-amber-300 font-mono text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5" /> Vercel Auth API Endpoint
                </span>
                {backendStatus?.ok && (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> Connected
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Enter your deployed Vercel API URL (e.g. <code className="text-amber-300">https://your-app.vercel.app</code>) to connect Resend email &amp; the registered users DB.
              </p>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={apiInput}
                  onChange={(e) => setApiInput(e.target.value)}
                  placeholder="https://your-project.vercel.app"
                  className="flex-1 rounded-lg border border-white/15 bg-[#06080C] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-500/60"
                />
                <button
                  type="button"
                  onClick={handleSaveApiUrl}
                  className="rounded-lg bg-amber-500/20 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300 border border-amber-500/40 hover:bg-amber-500/30"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              data-testid="auth-error-banner"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* SIGN IN FORM */}
          {modalTab === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5" data-testid="auth-login-form">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    data-testid="auth-login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trader@desk.com"
                    className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              {loginMethod === "password" && (
                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      data-testid="auth-login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setLoginMethod((m) => (m === "password" ? "otp" : "password"));
                  }}
                  className="font-mono text-[11px] text-amber-400 hover:text-amber-300 underline-offset-2 hover:underline"
                >
                  {loginMethod === "password" ? "Email me a 6-digit login code instead" : "Use password instead"}
                </button>
              </div>

              <button
                type="submit"
                data-testid="auth-login-submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-black transition-all hover:bg-amber-400 disabled:opacity-50"
              >
                {loading
                  ? "Signing in..."
                  : loginMethod === "otp"
                  ? "Send Sign-In Code"
                  : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* SIGN UP FORM */}
          {modalTab === "signup" && (
            <form onSubmit={handleSignupSubmit} className="space-y-3.5" data-testid="auth-signup-form">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    data-testid="auth-signup-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    data-testid="auth-signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trader@desk.com"
                    className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Password (8+ chars)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    data-testid="auth-signup-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="auth-signup-submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-black transition-all hover:bg-amber-400 disabled:opacity-50"
              >
                {loading ? "Creating account..." : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* OTP VERIFICATION FORM */}
          {modalTab === "verify" && (
            <form onSubmit={handleVerifySubmit} className="space-y-4" data-testid="auth-verify-form">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-xs text-slate-300">
                <div className="flex items-center gap-2 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  Check {pendingEmail || email}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Enter the 6-digit verification code sent to your inbox to verify your account.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  6-Digit Verification Code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    data-testid="auth-verify-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="w-full rounded-xl border border-white/10 bg-[#06080C] py-2.5 pl-9 pr-3 font-mono text-lg tracking-[0.35em] text-amber-300 placeholder:text-slate-600 outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="auth-verify-submit"
                disabled={loading || otpCode.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-black transition-all hover:bg-amber-400 disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify & Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0}
                  className="font-mono text-[11px] text-amber-400 hover:text-amber-300 disabled:text-slate-600"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend verification code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setModalTab("login");
                  }}
                  className="font-mono text-[11px] text-slate-400 hover:text-white"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* Footer status bar inside modal */}
          <div className="flex items-center justify-between border-t border-white/[0.07] pt-3 text-[10px] font-mono text-slate-500">
            <span>
              {backendStatus?.ok
                ? `API: ${backendStatus.db?.provider || "connected"} · Email ${
                    backendStatus.smtp?.configured
                      ? `SMTP (${backendStatus.smtp.user})`
                      : backendStatus.resend?.configured
                      ? "Resend ready"
                      : "not set"
                  }`
                : "API: waiting for endpoint"}
            </span>
            <button
              type="button"
              onClick={() => setShowApiConfig((s) => !s)}
              className="text-slate-400 hover:text-amber-300"
            >
              {showApiConfig ? "Hide API URL" : "API Settings"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Pin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Location, useLocation, useNavigate } from 'react-router-dom';
import { SplitLine } from '../components/landing/SplitTextReveal';
import { WebGLFallback } from '../components/landing/WebGLFallback';
import { PageTransition } from '../components/layout/PageTransition';
import { Button, Input, Tabs, TabOption } from '../components/primitives';
import { config } from '../config/acsConfig';
import { useACS } from '../context/ACSContext';
import { useAuth } from '../context/AuthContext';
import { tokens } from '../design-system/tokens';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { RoleView } from '../types/acs';
import { supportsWebGL } from '../utils/webgl';

const CalmNetworkScene = React.lazy(
  () => import('../components/login/CalmNetworkScene')
);

const ROLE_TABS: TabOption<RoleView>[] = [
  { id: 'student', label: 'Student' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'cr', label: 'CR' },
];

const ROLE_HINTS: Record<RoleView, string> = {
  student: 'Ask doubts, book cabin hours.',
  faculty: 'Triage, answer, protect your time.',
  cr: 'Collect, digest, relay.',
};

const DEMO_CREDENTIALS: Record<RoleView, { email: string; password: string }> = {
  student: { email: 'aarav.sharma@cse.univ.edu', password: 'acs-student-2026' },
  faculty: { email: 'm.iyer@cse.univ.edu', password: 'acs-faculty-2026' },
  cr: { email: 'rohan.aggarwal@cse.univ.edu', password: 'acs-rep-2026' },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const { availableUsers, login } = useAuth();
  const { setRole, setActiveFacultyId, showToast } = useACS();

  const [selectedRole, setSelectedRole] = useState<RoleView>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSsoLoading, setIsSsoLoading] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [isSmallMobile, setIsSmallMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const webglAvailable = useMemo(() => supportsWebGL(), []);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 1024);
      setIsSmallMobile(window.innerWidth < 640);
    };
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const fromPath =
    (location.state as { from?: Location } | null)?.from?.pathname ?? '/app';

  const validateFields = (nextEmail: string, nextPassword: string): boolean => {
    let valid = true;
    const trimmedEmail = nextEmail.trim();

    if (!trimmedEmail) {
      setEmailError('Campus email is required.');
      valid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Enter a valid email address.');
      valid = false;
    } else {
      setEmailError('');
    }

    if (!nextPassword) {
      setPasswordError('Password is required.');
      valid = false;
    } else if (nextPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      valid = false;
    } else {
      setPasswordError('');
    }

    return valid;
  };

  const resolveUserForRole = (role: RoleView, enteredEmail?: string) => {
    const trimmed = enteredEmail?.trim().toLowerCase();
    const matchedByEmail = trimmed
      ? availableUsers.find(
          (u) => u.email.toLowerCase() === trimmed && u.role === role
        )
      : undefined;
    const fallback =
      availableUsers.find((u) => u.role === role) ?? availableUsers[0];
    const base = matchedByEmail ?? fallback;
    return trimmed ? { ...base, email: trimmed } : base;
  };

  const completeSignIn = (role: RoleView, enteredEmail?: string) => {
    const user = resolveUserForRole(role, enteredEmail);
    login(user);
    setRole(role);
    if (user.facultyId) {
      setActiveFacultyId(user.facultyId);
    }
    navigate(fromPath, { replace: true });
  };

  const handleRoleChange = (nextRole: RoleView) => {
    setSelectedRole(nextRole);
    setEmailError('');
    setPasswordError('');
  };

  const handleDemoFill = () => {
    const creds = DEMO_CREDENTIALS[selectedRole];
    setEmail(creds.email);
    setPassword(creds.password);
    setEmailError('');
    setPasswordError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasSubmitted(true);

    if (!validateFields(email, password)) {
      showToast(
        'Check your credentials',
        'Please fix the highlighted fields to sign in.',
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    window.setTimeout(() => {
      // Simulate invalid credentials when explicitly testing failure input
      if (password === 'wrongpass' || email.trim().toLowerCase().startsWith('error@')) {
        setIsSubmitting(false);
        setPasswordError('Incorrect email or password.');
        showToast(
          'Sign-in failed',
          'Incorrect university credentials. Use Demo access or try again.',
          'error'
        );
        return;
      }

      setIsSubmitting(false);
      completeSignIn(selectedRole, email);
    }, 500);
  };

  const handleSsoSignIn = () => {
    setIsSsoLoading(true);
    window.setTimeout(() => {
      setIsSsoLoading(false);
      completeSignIn(selectedRole);
    }, 550);
  };

  return (
    <PageTransition className="relative flex min-h-[100dvh] flex-col bg-[#050508] text-white lg:flex-row">
      {/* Left 60% (Desktop) / Compact Top Banner (<1024px): Ordered Thread Scene + Left Editorial Content */}
      <motion.section
        aria-label="ACS Overview"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0, scale: 0.99 }}
        transition={{ duration: tokens.motion.page.duration, ease: tokens.motion.page.ease }}
        className="relative flex min-h-[200px] w-full flex-col justify-between overflow-hidden px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 sm:min-h-[248px] sm:px-10 sm:py-8 lg:min-h-[100dvh] lg:w-[60%] lg:p-12 xl:p-14"
      >
        {/* Faint Blue-Violet Radial Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_75%_65%_at_76%_50%,rgba(79,70,229,0.16),rgba(139,92,246,0.06)_44%,transparent_76%)]"
        />

        {/* Lazy-loaded Calm Ordered Thread Field Canvas */}
        {webglAvailable && config.fx.login3D ? (
          <Suspense fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
            <CalmNetworkScene
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              isSmallMobile={isSmallMobile}
              paused={tabHidden}
            />
          </Suspense>
        ) : (
          <WebGLFallback reducedMotion={reducedMotion} />
        )}

        {/* Dark Readability Masks behind all text (Desktop L->R, Mobile Banner top-down) */}
        <div
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(to right, rgba(5, 5, 8, 0.94) 0%, rgba(5, 5, 8, 0.72) 44%, rgba(5, 5, 8, 0.08) 72%, rgba(5, 5, 8, 0.42) 100%)',
          }}
          className="pointer-events-none absolute inset-0 z-[2] hidden lg:block"
        />
        <div
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(to bottom, rgba(5, 5, 8, 0.92) 0%, rgba(5, 5, 8, 0.55) 60%, rgba(5, 5, 8, 0.96) 100%)',
          }}
          className="pointer-events-none absolute inset-0 z-[2] lg:hidden"
        />

        {/* Top-left Brand */}
        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to ACS landing page"
            className="acs-focus-ring inline-flex items-center gap-3 rounded-[12px] text-left transition hover:opacity-85"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15">
              <Layers className="h-4 w-4 text-[#A78BFA]" />
            </div>
            <span className="font-hero text-sm font-bold tracking-tight text-white">
              ACS
            </span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-white/15 md:block" />
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400 md:inline-block">
              ACADEMIC COMMUNICATION SYSTEM
            </span>
          </button>
        </div>

        {/* Centre-left Editorial Copy + Tilted Floating Verified Answer Mini Card */}
        <div className="relative z-10 my-auto flex flex-col gap-6 pt-5 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start lg:gap-8 lg:py-8 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-lg">
            <h1
              style={{ fontSize: 'clamp(36px, 4.2vw, 68px)' }}
              className="font-hero font-medium tracking-[-0.035em] leading-[1] text-white"
            >
              <SplitLine delay={0.05} reducedMotion={reducedMotion} className="sm:whitespace-nowrap">
                Heard in class.
              </SplitLine>
              <SplitLine
                delay={0.14}
                reducedMotion={reducedMotion}
                className="font-editorial italic font-normal tracking-[-0.02em] bg-gradient-to-r from-[#A78BFA] via-[#DDD6FE] to-[#F5F3FF] bg-clip-text text-transparent sm:whitespace-nowrap"
              >
                Never lost after.
              </SplitLine>
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400 sm:text-base">
              Your academic workspace, one calm place.
            </p>
          </div>

          {/* Small Floating Mini Glass Card (hidden below 640px, never overlapping text) */}
          <div
            aria-hidden="true"
            className="hidden w-[220px] shrink-0 rotate-[2deg] rounded-[16px] border border-white/[0.15] bg-black/60 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_48px_rgba(0,0,0,0.68)] backdrop-blur-2xl sm:block lg:self-end xl:self-center"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C4B5FD]">
                  <Pin className="h-3 w-3 text-[#8B5CF6]" />
                  Verified answer
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  CS301
                </span>
              </div>
              <p className="text-xs leading-snug text-zinc-200">
                Clear R=1 on fault and advance hand; keep R=1 on hit.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom-left Quiet Note + Copyright (Desktop) */}
        <div className="relative z-10 hidden items-center justify-between gap-4 border-t border-white/[0.06] pt-4 lg:flex">
          <p className="font-hero text-xs text-white/60">
            Built to protect the time of those who teach.
          </p>
          <span className="font-mono text-[11px] text-zinc-500">© 2026</span>
        </div>
      </motion.section>

      {/* Right 40% (Desktop) / Centered Below Banner (<1024px): Frosted Glass Sign-In Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-8 lg:min-h-[100dvh] lg:w-[40%] lg:px-10 lg:py-12">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-md overflow-hidden rounded-[20px] border border-white/[0.11] bg-[linear-gradient(180deg,rgba(22,22,28,0.82)_0%,rgba(14,14,18,0.9)_100%)] p-7 shadow-[inset_0_1px_0_rgba(196,181,253,0.16),0_28px_72px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-9"
        >
          {/* Soft Violet Top-Edge Highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#8B5CF6]/70 to-transparent"
          />

          {/* Heading & Muted Subline */}
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Sign in to your academic workspace.
            </p>
          </div>

          {/* Role Selector Segmented Control + Dynamic One-Line Role Hint */}
          <div className="mt-6 space-y-2.5">
            <Tabs
              items={ROLE_TABS}
              value={selectedRole}
              onChange={handleRoleChange}
              layoutId="login-role-segmented"
              fullWidth
              ariaLabel="Select account role"
            />
            <p className="px-1 text-xs text-zinc-400">
              {ROLE_HINTS[selectedRole]}
            </p>
          </div>

          {/* Sign-In Form */}
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <Input
              label="University email"
              type="email"
              autoComplete="email"
              floatingLabel
              value={email}
              onChange={(e) => {
                const next = e.target.value;
                setEmail(next);
                if (hasSubmitted) validateFields(next, password);
                else if (emailError) setEmailError('');
              }}
              error={emailError}
              className="!h-12 !pt-5 !pb-1 focus:shadow-[0_0_0_3px_rgba(139,92,246,0.22)]"
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              floatingLabel
              value={password}
              onChange={(e) => {
                const next = e.target.value;
                setPassword(next);
                if (hasSubmitted) validateFields(email, next);
                else if (passwordError) setPasswordError('');
              }}
              error={passwordError}
              className="!h-12 !pt-5 !pb-1 focus:shadow-[0_0_0_3px_rgba(139,92,246,0.22)]"
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="acs-focus-ring rounded-lg p-1 text-zinc-400 transition hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
            />

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={handleDemoFill}
                className="acs-focus-ring inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-medium text-[#DDD6FE] transition hover:border-[#8B5CF6]/75 hover:bg-[#8B5CF6]/25 hover:text-white"
              >
                <Sparkles className="h-3 w-3 text-[#A78BFA]" />
                Demo access
              </button>
            </div>

            <div className="space-y-3 pt-1">
              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={isSubmitting}
                disabled={isSsoLoading}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Continue
              </Button>

              <Button
                type="button"
                variant="secondary"
                fullWidth
                size="lg"
                loading={isSsoLoading}
                disabled={isSubmitting}
                onClick={handleSsoSignIn}
                leftIcon={<ShieldCheck className="h-4 w-4 text-[#A78BFA]" />}
              >
                Continue with university SSO
              </Button>
            </div>
          </form>

          <p className="mt-6 border-t border-white/[0.06] pt-4 text-center text-[11px] text-zinc-400">
            Demo prototype. No data leaves your device.
          </p>
        </motion.div>
      </main>
    </PageTransition>
  );
};

export default LoginPage;

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Layers, ShieldCheck } from 'lucide-react';
import { Location, useLocation, useNavigate } from 'react-router-dom';
import { WebGLFallback } from '../components/landing/WebGLFallback';
import { PageTransition } from '../components/layout/PageTransition';
import { Button, Card, Input, Tabs, TabOption } from '../components/primitives';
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
  const webglAvailable = useMemo(() => supportsWebGL(), []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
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
    <PageTransition className="relative flex min-h-screen bg-[#050505] text-white">
      {/* Left 60%: Calmer 3D Network Continuation (Desktop) + Background Aura (Mobile) */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
        transition={{ duration: tokens.motion.page.duration, ease: tokens.motion.page.ease }}
        className="fixed inset-0 z-0 lg:relative lg:block lg:w-[60%]"
      >
        {webglAvailable ? (
          <Suspense fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
            <CalmNetworkScene reducedMotion={reducedMotion} isMobile={isMobile} />
          </Suspense>
        ) : (
          <WebGLFallback reducedMotion={reducedMotion} />
        )}

        {/* Seamless Edge Vignette into Right Auth Column */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#050505]" />
        <div className="pointer-events-none absolute inset-0 bg-[#050505]/45 lg:bg-transparent" />
      </motion.div>

      {/* Right 40%: Centered Glass Card */}
      <main className="relative z-10 flex min-h-screen w-full items-center justify-center px-6 py-12 lg:w-[40%] lg:px-10">
        <Card variant="glass" padding="lg" className="w-full max-w-md">
          {/* ACS Logo */}
          <div>
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Back to ACS landing page"
              className="acs-focus-ring inline-flex items-center gap-2.5 rounded-[12px] text-left transition hover:opacity-85"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15">
                <Layers className="h-4 w-4 text-[#A78BFA]" />
              </div>
              <span className="font-display text-sm font-semibold tracking-tight text-white">
                ACS
              </span>
            </button>
            <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-zinc-400">
              Academic Communication System
            </p>
          </div>

          {/* Heading & Muted Subline */}
          <div className="mt-6">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Sign in to your academic workspace.
            </p>
          </div>

          {/* Role Selector Segmented Control */}
          <div className="mt-6">
            <Tabs
              items={ROLE_TABS}
              value={selectedRole}
              onChange={handleRoleChange}
              layoutId="login-role-segmented"
              fullWidth
              ariaLabel="Select account role"
            />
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

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDemoFill}
                className="acs-focus-ring rounded px-1 py-0.5 text-xs font-medium text-[#C4B5FD] transition hover:text-white"
              >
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
        </Card>
      </main>
    </PageTransition>
  );
};

export default LoginPage;

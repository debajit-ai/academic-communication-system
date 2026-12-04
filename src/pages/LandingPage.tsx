import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowDown,
  ArrowRight,
  CalendarClock,
  Layers,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BrandedLoader } from '../components/landing/BrandedLoader';
import {
  FloatingGlassPanels,
  HeroShowcaseCardsCompact,
} from '../components/landing/FloatingGlassPanels';
import { MagneticButton } from '../components/landing/MagneticButton';
import { PillarCard3D } from '../components/landing/PillarCard3D';
import { RolePreviewShowcase } from '../components/landing/RolePreviewShowcase';
import { SplitLine } from '../components/landing/SplitTextReveal';
import type { RippleTrigger, ThreadSceneState } from '../components/landing/ThreadFieldCanvas';
import { WebGLFallback } from '../components/landing/WebGLFallback';
import { PageTransition } from '../components/layout/PageTransition';
import { config } from '../config/acsConfig';
import { useAuth } from '../context/AuthContext';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { supportsWebGL } from '../utils/webgl';

gsap.registerPlugin(ScrollTrigger);

const ThreadFieldCanvas = React.lazy(
  () => import('../components/landing/ThreadFieldCanvas')
);

const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { auth } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const leftMaskRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [navScrolled, setNavScrolled] = useState(false);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [inViewport, setInViewport] = useState(true);

  const webglAvailable = useMemo(() => supportsWebGL(), []);
  const showLanding3D = webglAvailable && config.fx.landing3D;
  const introStagger =
    showLanding3D && config.fx.landingIntroSequence && !reducedMotion ? 0.55 : 0;

  const rippleTriggerRef = useRef<RippleTrigger | null>(null);

  const sceneStateRef = useRef<ThreadSceneState>({
    progress: 0,
    order: 0,
    drift: 0,
    portal: 0,
    heroMask: 1,
    leftMask: 0,
    camZ: 8.6,
    camY: 0,
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);

    const el = containerRef.current;
    let obs: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      obs = new IntersectionObserver(
        ([entry]) => setInViewport(entry.isIntersecting),
        { threshold: 0.01 }
      );
      obs.observe(el);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      obs?.disconnect();
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (reducedMotion || !showLanding3D) return;
    const onPointerDown = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      rippleTriggerRef.current = {
        x: nx * 4.3,
        y: ny * 2.5,
        timestamp: performance.now(),
      };
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [reducedMotion, showLanding3D]);

  // GSAP ScrollTrigger + Lenis camera dolly & thread-field morph (chaos -> order)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let lenis: Lenis | null = null;
    let tickerFn: ((time: number) => void) | null = null;

    if (!reducedMotion) {
      lenis = new Lenis({
        duration: 1.2,
        smoothWheel: true,
        touchMultiplier: 1.35,
      });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);

      tickerFn = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      const state = sceneStateRef.current;
      state.progress = 0;
      state.order = 0;
      state.drift = 0;
      state.portal = 0;
      state.heroMask = 1;
      state.leftMask = 0;
      state.camZ = 8.6;
      state.camY = 0;
      if (leftMaskRef.current) leftMaskRef.current.style.opacity = '0';

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.4,
          onUpdate: (self) => {
            state.progress = self.progress;
            if (leftMaskRef.current) {
              leftMaskRef.current.style.opacity = String(state.leftMask);
            }
          },
        },
      });

      // 1 -> 2. THE PROBLEM: panels drift apart, hero mask opens smoothly
      tl.to(state, {
        drift: 1.0,
        heroMask: 0.15,
        leftMask: 0.0,
        portal: 0.0,
        camZ: 8.2,
        duration: 0.22,
        ease: 'power1.inOut',
      })
        // 2 -> 3. THE SHIFT: slim ordered band on right + dark L-to-R mask on left
        .to(state, {
          drift: 0.0,
          order: 1.0,
          heroMask: 0.0,
          leftMask: 1.0,
          portal: 0.0,
          camZ: 8.8,
          duration: 0.24,
          ease: 'power2.inOut',
        })
        // 3 -> 4. THREE PILLARS: mask clears cleanly, gentle dolly back
        .to(state, {
          leftMask: 0.0,
          portal: 0.28,
          camZ: 10.4,
          camY: 0.35,
          duration: 0.2,
          ease: 'power1.inOut',
        })
        // 4 -> 5. FOR EVERYONE: calm transition toward rings
        .to(state, {
          leftMask: 0.0,
          portal: 0.58,
          camZ: 9.6,
          camY: -0.15,
          duration: 0.16,
          ease: 'power1.inOut',
        })
        // 5 -> 6. FINAL CTA: symmetrical 6-ring Portal composition
        .to(state, {
          leftMask: 0.0,
          portal: 1.0,
          camZ: 8.4,
          camY: 0,
          duration: 0.18,
          ease: 'power2.out',
        });
    }, container);

    return () => {
      ctx.revert();
      if (tickerFn) gsap.ticker.remove(tickerFn);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  const handleScrollToProblem = () => {
    const el = document.getElementById('problem');
    if (!el) return;
    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(el);
    } else {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <PageTransition className="relative min-h-[100dvh] bg-[#050508] text-white">
      {/* Very faint blue-violet radial atmosphere behind the right-side scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_62%_56%_at_76%_48%,rgba(79,70,229,0.14),rgba(139,92,246,0.06)_42%,transparent_72%)]"
      />

      {/* Layer A: Living 3D Communication Network (Particles + Ribbons + Centerpiece) */}
      {showLanding3D ? (
        <Suspense fallback={<BrandedLoader />}>
          <ThreadFieldCanvas
            sceneStateRef={sceneStateRef}
            rippleTriggerRef={rippleTriggerRef}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            paused={tabHidden || !inViewport}
          />
        </Suspense>
      ) : (
        <WebGLFallback reducedMotion={reducedMotion} />
      )}

      {/* Readability Mask for Ordered State (over 3D scene z-0, under Glass Panels z-[6] and Text z-10) */}
      <div
        ref={leftMaskRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          background:
            'linear-gradient(to right, rgba(5, 5, 8, 0.98) 0%, rgba(5, 5, 8, 0.94) 40%, rgba(5, 5, 8, 0) 60%)',
        }}
        className="pointer-events-none fixed inset-0 z-[4] hidden md:block"
      />

      {/* Layer B: 3 Floating 3D Glass UI Product Panels */}
      <FloatingGlassPanels
        sceneStateRef={sceneStateRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {/* Minimal Sticky Navbar (transparent -> backdrop blur on scroll) */}
      <header
        className={`fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)] transition-all duration-200 ${
          navScrolled
            ? 'border-b border-white/[0.08] bg-[#050508]/75 backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-8 sm:py-4 2xl:max-w-[1440px]">
          <button
            type="button"
            onClick={() =>
              window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
            }
            aria-label="Scroll to top"
            className="acs-focus-ring flex min-h-[44px] items-center gap-3 rounded-[12px] text-left transition hover:opacity-90 sm:min-h-0"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15">
              <Layers className="h-4 w-4 text-[#A78BFA]" />
            </div>
            <span className="font-hero text-sm font-bold tracking-tight text-white">
              ACS
            </span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-white/15 md:block" />
            <span className="hidden font-mono text-[12px] uppercase tracking-[0.12em] text-zinc-400 md:inline-block">
              Academic Communication System
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="acs-focus-ring inline-flex min-h-[44px] items-center rounded-[10px] px-4 py-2 text-xs font-medium text-zinc-300 transition duration-200 hover:bg-white/[0.06] hover:text-white sm:min-h-0"
          >
            Login
          </button>
        </div>
      </header>

      {/* Scroll-Driven 6-Section Story */}
      <div ref={containerRef} className="relative z-10">
        {/* 1. HERO (Text strictly on left; scene masked clear on left 45%) */}
        <section className="relative flex min-h-[100dvh] flex-col px-5 pt-[calc(6.5rem+env(safe-area-inset-top))] pb-14 sm:px-8 sm:pt-32 lg:pt-28 lg:pb-20">
          <div className="mx-auto my-auto w-full max-w-7xl 2xl:max-w-[1440px]">
            <div className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-[44vw] lg:text-left">
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.22 + introStagger, ease: EDITORIAL_EASE }}
                className="inline-flex flex-wrap items-center justify-center gap-2.5 lg:justify-start"
              >
                <span className="rounded-md border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-[#DDD6FE]">
                  ACS
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#A78BFA]/90 sm:text-[11px] sm:tracking-[0.22em]">
                  ACADEMIC COMMUNICATION SYSTEM
                </span>
              </motion.div>

              <h1
                style={{ fontSize: 'clamp(36px, 5.4vw, 88px)' }}
                className="mt-6 font-hero font-medium tracking-[-0.035em] leading-[1] text-white"
              >
                <SplitLine
                  delay={0.08 + introStagger}
                  reducedMotion={reducedMotion}
                  className="sm:whitespace-nowrap"
                >
                  Heard in class.
                </SplitLine>
                <SplitLine
                  delay={0.18 + introStagger}
                  reducedMotion={reducedMotion}
                  className="font-editorial italic font-normal tracking-[-0.02em] bg-gradient-to-r from-[#A78BFA] via-[#DDD6FE] to-[#F5F3FF] bg-clip-text text-transparent sm:whitespace-nowrap"
                >
                  Never lost after.
                </SplitLine>
              </h1>

              <motion.p
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.34 + introStagger, ease: EDITORIAL_EASE }}
                className="mx-auto mt-8 max-w-md text-sm leading-relaxed text-zinc-400 [text-wrap:balance] sm:text-base lg:mx-0"
              >
                Predictable academic communication. No inbox overload.
              </motion.p>

              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.44 + introStagger, ease: EDITORIAL_EASE }}
                className="mt-12 flex flex-wrap items-center justify-center gap-5 lg:justify-start"
              >
                <MagneticButton
                  variant="primary"
                  reducedMotion={reducedMotion}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() => navigate('/login')}
                >
                  Get Started
                </MagneticButton>

                <MagneticButton
                  variant="glass"
                  reducedMotion={reducedMotion}
                  rightIcon={<ArrowDown className="h-4 w-4" />}
                  onClick={handleScrollToProblem}
                >
                  See how it works
                </MagneticButton>
              </motion.div>
            </div>

            <HeroShowcaseCardsCompact />
          </div>

          {/* Subtle Scroll Indicator */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-8 hidden justify-center lg:flex"
          >
            <div className="relative h-12 w-px overflow-hidden bg-white/10">
              {!reducedMotion && (
                <motion.span
                  animate={{ y: ['-100%', '200%'] }}
                  transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                  className="block h-1/2 w-full bg-gradient-to-b from-transparent via-[#A78BFA] to-transparent"
                />
              )}
            </div>
          </div>
        </section>

        {/* 2. THE PROBLEM */}
        <section
          id="problem"
          className="flex min-h-[95dvh] flex-col items-center justify-center px-5 py-24 text-center sm:px-8 sm:py-32"
        >
          <h2
            style={{ fontSize: 'clamp(40px, 6.4vw, 96px)' }}
            className="font-hero font-medium tracking-[-0.035em] leading-[1] text-white [text-wrap:balance] drop-shadow-[0_12px_40px_rgba(0,0,0,0.85)]"
          >
            <SplitLine mode="inView" delay={0.04} reducedMotion={reducedMotion}>
              Chaos. Unread.{' '}
              <span className="font-editorial italic font-normal tracking-[-0.02em] text-amber-300/95">
                Lost.
              </span>
            </SplitLine>
          </h2>
        </section>

        {/* 3. THE SHIFT (Left-aligned statement over dark readability mask, clear of right cards & focal node) */}
        <section className="relative flex min-h-[100dvh] flex-col px-5 py-24 sm:px-8 sm:pt-28 lg:pt-24 lg:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-[#050508]/95 via-[#050508]/80 to-transparent md:hidden"
          />
          <div className="relative z-10 mx-auto my-auto w-full max-w-7xl 2xl:max-w-[1440px]">
            <div className="mx-auto max-w-lg text-center lg:mx-0 lg:max-w-[38vw] lg:text-left">
              <h2
                style={{ fontSize: 'clamp(34px, 4.6vw, 72px)' }}
                className="font-hero font-medium tracking-[-0.035em] leading-[1] text-white"
              >
                <SplitLine mode="inView" delay={0.04} reducedMotion={reducedMotion}>
                  Make it{' '}
                  <span className="font-editorial italic font-normal tracking-[-0.02em] bg-gradient-to-r from-[#A78BFA] via-[#DDD6FE] to-[#F5F3FF] bg-clip-text text-transparent">
                    predictable.
                  </span>
                </SplitLine>
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-zinc-400 [text-wrap:balance] sm:text-base">
                Every question triaged once, every cabin slot purposeful.
              </p>
            </div>
          </div>
        </section>

        {/* 4. THREE PILLARS */}
        <section className="flex min-h-[92dvh] flex-col items-center justify-center px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto w-full max-w-5xl space-y-12">
            <div className="text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA]/85">
                CORE ARCHITECTURE
              </p>
              <h2
                style={{ fontSize: 'clamp(36px, 5vw, 64px)' }}
                className="mt-4 font-hero font-medium tracking-[-0.035em] leading-[1] text-white [text-wrap:balance]"
              >
                <SplitLine mode="inView" delay={0.04} reducedMotion={reducedMotion}>
                  Built for{' '}
                  <span className="font-editorial italic font-normal text-[#C4B5FD]">
                    order.
                  </span>
                </SplitLine>
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <PillarCard3D
                icon={<Sparkles className="h-5 w-5" />}
                title="Ask once"
                subtitle="Per-course FAQ layer"
                reducedMotion={reducedMotion}
              />
              <PillarCard3D
                icon={<CalendarClock className="h-5 w-5" />}
                title="Book smart"
                subtitle="15-min cabin slots"
                reducedMotion={reducedMotion}
              />
              <PillarCard3D
                icon={<SlidersHorizontal className="h-5 w-5" />}
                title="Triaged"
                subtitle="Upvote priority routing"
                reducedMotion={reducedMotion}
              />
            </div>
          </div>
        </section>

        {/* 5. FOR EVERYONE */}
        <section className="flex min-h-[92dvh] flex-col items-center justify-center px-5 py-24 text-center sm:px-8 sm:py-32">
          <div className="mx-auto w-full max-w-4xl space-y-12">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA]/85">
                THREE PERSPECTIVES
              </p>
              <h2
                style={{ fontSize: 'clamp(36px, 5vw, 64px)' }}
                className="mt-4 font-hero font-medium tracking-[-0.035em] leading-[1] text-white [text-wrap:balance]"
              >
                <SplitLine mode="inView" delay={0.04} reducedMotion={reducedMotion}>
                  For{' '}
                  <span className="font-editorial italic font-normal text-[#C4B5FD]">
                    everyone.
                  </span>
                </SplitLine>
              </h2>
            </div>

            <RolePreviewShowcase />
          </div>
        </section>

        {/* 6. FINAL CTA (Symmetrical Portal composition with protected center island) */}
        <section className="relative flex min-h-[100dvh] flex-col items-center justify-center px-5 py-24 text-center sm:px-8 sm:py-32">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[580px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(5,5,8,0.96)_0%,rgba(5,5,8,0.88)_52%,rgba(5,5,8,0)_76%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.16)_0%,rgba(99,102,241,0.06)_48%,transparent_72%)] blur-2xl sm:h-[420px] sm:w-[420px]"
          />

          <div className="relative z-10 flex max-w-md flex-col items-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-400">
              ACADEMIC COMMUNICATION SYSTEM
            </p>

            <h2
              style={{ fontSize: 'clamp(40px, 6vw, 88px)' }}
              className="mt-4 font-hero font-medium tracking-[-0.035em] leading-[1] text-white"
            >
              <SplitLine mode="inView" delay={0.04} reducedMotion={reducedMotion}>
                Enter{' '}
                <span className="font-editorial italic font-normal tracking-[-0.02em] bg-gradient-to-r from-[#A78BFA] via-[#DDD6FE] to-[#F5F3FF] bg-clip-text text-transparent">
                  ACS.
                </span>
              </SplitLine>
            </h2>

            <div className="mt-9">
              <MagneticButton
                variant="primary"
                reducedMotion={reducedMotion}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate(auth.isAuthenticated ? '/app' : '/login')}
              >
                Enter ACS
              </MagneticButton>
            </div>

            <p className="mt-7 font-hero text-[15px] leading-relaxed text-white/70 [text-wrap:balance]">
              Built to protect the time of those who teach.
            </p>
          </div>
        </section>

        {/* Tiny Footer */}
        <footer className="relative z-10 border-t border-white/[0.06] bg-[#050508]/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 text-xs sm:px-8 2xl:max-w-[1440px]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-hero font-bold text-white">ACS</span>
              <span className="text-zinc-400">Academic Communication System</span>
            </div>
            <span className="shrink-0 font-mono text-zinc-500">© 2026</span>
          </div>
        </footer>
      </div>
    </PageTransition>
  );
};

export default LandingPage;

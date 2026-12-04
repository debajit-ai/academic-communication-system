import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { config } from '../../config/acsConfig';
import { useACS } from '../../context/ACSContext';
import { OnboardingProvider } from '../../context/OnboardingContext';
import { useTheme } from '../../context/ThemeContext';
import { tokens } from '../../design-system/tokens';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useTabNotificationBadge } from '../../hooks/useTabNotificationBadge';
import { emitOnboardingAction } from '../../utils/onboarding';
import { supportsWebGL } from '../../utils/webgl';
import { RoleView } from '../../types/acs';
import { Skeleton } from '../primitives';
import { AskDoubtModal } from '../student/AskDoubtModal';
import { CommandPalette } from './CommandPalette';
import { DemoTourOverlay } from './DemoTourOverlay';
import { GoldNotificationToast } from './GoldNotificationToast';
import { MobileBottomNav } from './MobileBottomNav';
import { ShortcutsModal } from './ShortcutsModal';
import { MobileNavDrawer, Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { BookView } from './views/BookView';
import { CalendarView } from './views/CalendarView';
import { DigestView } from './views/DigestView';
import { DoubtsView } from './views/DoubtsView';
import { AskDoubtPrefill, HomeView } from './views/HomeView';
import { ImpactView } from './views/ImpactView';
import { SettingsView } from './views/SettingsView';

const WorkspaceAmbient3D = React.lazy(() => import('./WorkspaceAmbient3D'));

function resolveSection(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/app') return 'home';
  const parts = clean.split('/');
  return parts[2] ?? 'home';
}

const SECTION_TITLES: Record<string, string> = {
  home: 'Home',
  doubts: 'Doubts',
  book: 'Book',
  calendar: 'Calendar',
  digest: 'Digest',
  impact: 'Impact',
  settings: 'Settings',
};

export const WorkspaceShell: React.FC = () => {
  const { state, setRole, unreadNotificationCount } = useACS();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  useTabNotificationBadge(unreadNotificationCount, state.role === 'faculty');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [demoModeOpen, setDemoModeOpen] = useState(false);
  const [askDoubtOpen, setAskDoubtOpen] = useState(false);
  const [askPrefill, setAskPrefill] = useState<AskDoubtPrefill | undefined>(undefined);
  const [routeSkeleton, setRouteSkeleton] = useState(false);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const webglAvailable = useMemo(() => supportsWebGL(), []);

  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const section = resolveSection(location.pathname);
  const sectionTitle = SECTION_TITLES[section] ?? 'Home';

  useEffect(() => {
    document.body.setAttribute('data-acs-theme', theme);
    return () => {
      document.body.removeAttribute('data-acs-theme');
    };
  }, [theme]);

  useEffect(() => {
    if (reducedMotion) return;
    setRouteSkeleton(true);
    const id = window.setTimeout(() => setRouteSkeleton(false), 120);
    return () => window.clearTimeout(id);
  }, [section, reducedMotion]);

  useEffect(() => {
    if (state.role === 'faculty' && section === 'book') {
      navigate('/app/calendar', { replace: true });
    } else if (state.role === 'student' && (section === 'digest' || section === 'impact')) {
      navigate('/app/doubts', { replace: true });
    } else if (state.role === 'cr' && section === 'impact') {
      navigate('/app/digest', { replace: true });
    }
  }, [state.role, section, navigate]);

  const openAskModal = (prefill?: AskDoubtPrefill) => {
    setAskPrefill(prefill);
    setAskDoubtOpen(true);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'SELECT' ||
          target?.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => {
          const next = !prev;
          if (next) emitOnboardingAction('student_try_cmdk');
          return next;
        });
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      // Hidden Demo Mode: Shift+D
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDemoModeOpen((prev) => !prev);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setPaletteOpen(true);
        emitOnboardingAction('student_try_cmdk');
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === 'n' && !paletteOpen && !shortcutsOpen) {
        e.preventDefault();
        openAskModal();
      } else if (e.key.toLowerCase() === 'b' && !paletteOpen && !shortcutsOpen) {
        e.preventDefault();
        navigate(state.role === 'faculty' ? '/app/calendar' : '/app/book');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, paletteOpen, shortcutsOpen, state.role]);

  const handleSwitchRole = (nextRole: RoleView) => {
    setRole(nextRole);
  };

  const renderSection = () => {
    if (routeSkeleton) {
      return (
        <div className="space-y-6">
          <Skeleton className="h-8 w-44" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton variant="card" className="h-24" />
            <Skeleton variant="card" className="h-24" />
            <Skeleton variant="card" className="h-24" />
          </div>
          <Skeleton variant="card" className="h-56" />
        </div>
      );
    }

    switch (section) {
      case 'doubts':
        return <DoubtsView onOpenAskDoubt={() => openAskModal()} />;
      case 'book':
        return <BookView />;
      case 'calendar':
        return <CalendarView />;
      case 'digest':
        return <DigestView />;
      case 'impact':
        return <ImpactView />;
      case 'settings':
        return <SettingsView onOpenShortcuts={() => setShortcutsOpen(true)} />;
      case 'home':
      default:
        return <HomeView onOpenAskDoubt={(prefill) => openAskModal(prefill)} />;
    }
  };

  return (
    <OnboardingProvider
      demoModeOpen={demoModeOpen}
      onStopDemoMode={() => setDemoModeOpen(false)}
      onOpenShortcuts={() => setShortcutsOpen(true)}
    >
      <div
        data-acs-theme={theme}
        className="relative flex min-h-[100dvh] bg-[var(--ws-bg)] text-[var(--ws-text)] transition-colors duration-200"
      >
        {webglAvailable && config.fx.workspaceAmbient3D && !reducedMotion && (
          <Suspense fallback={null}>
            <WorkspaceAmbient3D
              theme={theme}
              reducedMotion={reducedMotion}
              paused={tabHidden}
            />
          </Suspense>
        )}

        <div className="relative z-10 flex shrink-0">
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        </div>

        <div className="relative z-20 flex min-w-0 flex-1 flex-col">
          <TopBar
            sectionTitle={sectionTitle}
            onOpenCommandPalette={() => {
              setPaletteOpen(true);
              emitOnboardingAction('student_try_cmdk');
            }}
            onOpenMobileMenu={() => setMobileDrawerOpen(true)}
          />

          <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 pt-5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-10 md:pb-10 xl:max-w-6xl 2xl:max-w-[1360px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={
                  reducedMotion || !config.fx.pageTransition3D
                    ? false
                    : { opacity: 0, y: 8, scale: 0.992 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reducedMotion || !config.fx.pageTransition3D
                    ? undefined
                    : { opacity: 0, y: -5, scale: 0.996 }
                }
                transition={{
                  duration: config.fx.pageTransition3D ? 0.24 : tokens.motion.ui.duration,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {renderSection()}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <MobileBottomNav />

        <MobileNavDrawer
          isOpen={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <CommandPalette
          isOpen={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onOpenAskDoubt={() => openAskModal()}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onSwitchRole={handleSwitchRole}
        />

        <ShortcutsModal
          isOpen={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />

        <DemoTourOverlay
          isOpen={demoModeOpen}
          onClose={() => setDemoModeOpen(false)}
          onOpenAskDoubt={(prefill) => openAskModal(prefill)}
        />

        <AskDoubtModal
          isOpen={askDoubtOpen}
          onClose={() => {
            setAskDoubtOpen(false);
            setAskPrefill(undefined);
          }}
          prefill={askPrefill}
        />

        <GoldNotificationToast />
      </div>
    </OnboardingProvider>
  );
};

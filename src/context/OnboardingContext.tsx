import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useACS } from '../context/ACSContext';
import { tokens } from '../design-system/tokens';
import {
  ChecklistTaskDef,
  OnboardingRoleState,
  OnboardingTaskId,
  ROLE_CHECKLIST_TASKS,
  ROLE_TOUR_STEPS,
  readOnboardingState,
  subscribeOnboardingActions,
  writeOnboardingState,
} from '../utils/onboarding';

const LazyWelcomeModal = React.lazy(() => import('../components/onboarding/WelcomeModal'));
const LazySpotlightTour = React.lazy(() => import('../components/onboarding/SpotlightTour'));
const LazyHelpCentreDrawer = React.lazy(
  () => import('../components/onboarding/HelpCentreDrawer')
);

interface OnboardingContextValue {
  roleState: OnboardingRoleState;
  welcomeOpen: boolean;
  tourOpen: boolean;
  helpOpen: boolean;
  checklistTasks: ChecklistTaskDef[];
  completedCount: number;
  openHelp: () => void;
  closeHelp: () => void;
  replayTour: () => void;
  dismissChecklist: () => void;
  completeTask: (taskId: OnboardingTaskId) => void;
  isTipDismissed: (tipId: string) => boolean;
  dismissTip: (tipId: string) => void;
  showMeElement: (route: string, target: string) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

interface OnboardingProviderProps {
  demoModeOpen: boolean;
  onStopDemoMode: () => void;
  onOpenShortcuts: () => void;
  children: React.ReactNode;
}

export const OnboardingProvider: React.FC<OnboardingProviderProps> = ({
  demoModeOpen,
  onStopDemoMode,
  onOpenShortcuts,
  children,
}) => {
  const { state } = useACS();
  const navigate = useNavigate();
  const location = useLocation();

  const [roleState, setRoleState] = useState<OnboardingRoleState>(() =>
    readOnboardingState(state.role)
  );
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pulseRect, setPulseRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];
  const displayName =
    state.role === 'student'
      ? state.studentName
      : state.role === 'faculty'
      ? activeFaculty.name
      : state.crName;

  // Load persisted onboarding state whenever active role switches
  useEffect(() => {
    const next = readOnboardingState(state.role);
    setRoleState(next);
    setTourOpen(false);
    setHelpOpen(false);
    setWelcomeOpen(!next.welcomeDismissed && !demoModeOpen);
  }, [state.role]);

  // Never allow tours / welcome / help drawer to run alongside Demo Mode (Shift+D)
  useEffect(() => {
    if (demoModeOpen) {
      setWelcomeOpen(false);
      setTourOpen(false);
      setHelpOpen(false);
    }
  }, [demoModeOpen]);

  const updateAndPersist = useCallback(
    (updater: (prev: OnboardingRoleState) => OnboardingRoleState) => {
      setRoleState((prev) => {
        const next = updater(prev);
        writeOnboardingState(state.role, next);
        return next;
      });
    },
    [state.role]
  );

  // Auto-complete Getting Started checklist items from action events across any role
  useEffect(() => {
    return subscribeOnboardingActions((taskId) => {
      const targetRole = taskId.startsWith('student_')
        ? 'student'
        : taskId.startsWith('faculty_')
        ? 'faculty'
        : 'cr';

      if (targetRole === state.role) {
        updateAndPersist((prev) =>
          prev.tasks[taskId]
            ? prev
            : { ...prev, tasks: { ...prev.tasks, [taskId]: true } }
        );
      } else {
        const stored = readOnboardingState(targetRole);
        if (!stored.tasks[taskId]) {
          writeOnboardingState(targetRole, {
            ...stored,
            tasks: { ...stored.tasks, [taskId]: true },
          });
        }
      }
    });
  }, [state.role, updateAndPersist]);

  const handleDismissWelcome = useCallback(() => {
    setWelcomeOpen(false);
    updateAndPersist((prev) => ({ ...prev, welcomeDismissed: true }));
  }, [updateAndPersist]);

  const replayTour = useCallback(() => {
    onStopDemoMode();
    setWelcomeOpen(false);
    setHelpOpen(false);
    updateAndPersist((prev) => ({ ...prev, welcomeDismissed: true }));
    if (location.pathname !== '/app') {
      navigate('/app');
    }
    window.setTimeout(() => setTourOpen(true), 60);
  }, [onStopDemoMode, updateAndPersist, location.pathname, navigate]);

  const handleFinishTour = useCallback(() => {
    setTourOpen(false);
    updateAndPersist((prev) => ({
      ...prev,
      welcomeDismissed: true,
      tourCompleted: true,
    }));
  }, [updateAndPersist]);

  const handleSkipTour = useCallback(() => {
    setTourOpen(false);
    updateAndPersist((prev) => ({ ...prev, welcomeDismissed: true }));
  }, [updateAndPersist]);

  const dismissChecklist = useCallback(() => {
    updateAndPersist((prev) => ({ ...prev, checklistHidden: true }));
  }, [updateAndPersist]);

  const completeTask = useCallback(
    (taskId: OnboardingTaskId) => {
      updateAndPersist((prev) =>
        prev.tasks[taskId]
          ? prev
          : { ...prev, tasks: { ...prev.tasks, [taskId]: true } }
      );
    },
    [updateAndPersist]
  );

  const isTipDismissed = useCallback(
    (tipId: string) => Boolean(roleState.tips[tipId]),
    [roleState.tips]
  );

  const dismissTip = useCallback(
    (tipId: string) => {
      updateAndPersist((prev) => ({
        ...prev,
        tips: { ...prev.tips, [tipId]: true },
      }));
    },
    [updateAndPersist]
  );

  const showMeElement = useCallback(
    (route: string, target: string) => {
      if (location.pathname !== route) {
        navigate(route);
      }

      let attempts = 0;
      const locate = () => {
        const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            window.setTimeout(() => {
              const fresh = el.getBoundingClientRect();
              setPulseRect({
                top: fresh.top,
                left: fresh.left,
                width: fresh.width,
                height: fresh.height,
              });
              window.setTimeout(() => setPulseRect(null), 2100);
            }, 220);
            return;
          }
        }
        attempts += 1;
        if (attempts < 9) {
          window.setTimeout(locate, 60);
        }
      };

      window.setTimeout(locate, location.pathname !== route ? 160 : 30);
    },
    [location.pathname, navigate]
  );

  const checklistTasks = ROLE_CHECKLIST_TASKS[state.role];
  const completedCount = checklistTasks.filter((t) => Boolean(roleState.tasks[t.id])).length;

  const value = useMemo<OnboardingContextValue>(
    () => ({
      roleState,
      welcomeOpen,
      tourOpen,
      helpOpen,
      checklistTasks,
      completedCount,
      openHelp: () => {
        onStopDemoMode();
        setHelpOpen(true);
      },
      closeHelp: () => setHelpOpen(false),
      replayTour,
      dismissChecklist,
      completeTask,
      isTipDismissed,
      dismissTip,
      showMeElement,
    }),
    [
      roleState,
      welcomeOpen,
      tourOpen,
      helpOpen,
      checklistTasks,
      completedCount,
      onStopDemoMode,
      replayTour,
      dismissChecklist,
      completeTask,
      isTipDismissed,
      dismissTip,
      showMeElement,
    ]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}

      {/* Brief "Show me" highlight ring */}
      {pulseRect && (
        <div
          aria-hidden="true"
          style={{
            top: pulseRect.top - 5,
            left: pulseRect.left - 5,
            width: pulseRect.width + 10,
            height: pulseRect.height + 10,
            borderRadius: tokens.radii.md,
          }}
          className="pointer-events-none fixed z-[60] animate-pulse border-2 border-[#8B5CF6] shadow-[0_0_24px_rgba(139,92,246,0.5)]"
        />
      )}

      {/* Lazy-loaded Welcome, Tour & Help UI */}
      <Suspense fallback={null}>
        {welcomeOpen && (
          <LazyWelcomeModal
            isOpen={welcomeOpen}
            role={state.role}
            displayName={displayName}
            onStartTour={replayTour}
            onSkip={handleDismissWelcome}
          />
        )}

        {tourOpen && (
          <LazySpotlightTour
            isOpen={tourOpen}
            steps={ROLE_TOUR_STEPS[state.role]}
            onSkip={handleSkipTour}
            onFinish={handleFinishTour}
          />
        )}

        {helpOpen && (
          <LazyHelpCentreDrawer
            isOpen={helpOpen}
            onClose={() => setHelpOpen(false)}
            onReplayTour={replayTour}
            onOpenShortcuts={onOpenShortcuts}
          />
        )}
      </Suspense>
    </OnboardingContext.Provider>
  );
};

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return ctx;
}

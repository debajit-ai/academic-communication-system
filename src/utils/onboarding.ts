import { RoleView } from '../types/acs';

export type OnboardingTaskId =
  | 'student_ask_doubt'
  | 'student_check_faq'
  | 'student_book_slot'
  | 'student_try_cmdk'
  | 'faculty_set_availability'
  | 'faculty_convert_faq'
  | 'faculty_add_slot'
  | 'faculty_open_impact'
  | 'cr_preview_digest'
  | 'cr_publish_digest'
  | 'cr_bundle_relay';

export interface OnboardingRoleState {
  welcomeDismissed: boolean;
  tourCompleted: boolean;
  checklistHidden: boolean;
  tasks: Partial<Record<OnboardingTaskId, boolean>>;
  tips: Record<string, boolean>;
}

export interface TourStep {
  id: string;
  target: string; // matches [data-tour="<target>"]
  title: string; // max 4 words
  description: string; // one short sentence explaining WHAT + WHERE
  route?: string;
  fallbackTarget?: string;
}

export interface ChecklistTaskDef {
  id: OnboardingTaskId;
  label: string;
  route: string;
  target: string;
}

const ONBOARDING_ACTION_EVENT = 'acs:onboarding-action';

function getStorageKey(role: RoleView): string {
  return `acs.onboarding.${role}`;
}

export function createDefaultRoleState(): OnboardingRoleState {
  return {
    welcomeDismissed: false,
    tourCompleted: false,
    checklistHidden: false,
    tasks: {},
    tips: {},
  };
}

export function readOnboardingState(role: RoleView): OnboardingRoleState {
  const fallback = createDefaultRoleState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(getStorageKey(role));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OnboardingRoleState>;
    return {
      welcomeDismissed: Boolean(parsed.welcomeDismissed),
      tourCompleted: Boolean(parsed.tourCompleted),
      checklistHidden: Boolean(parsed.checklistHidden),
      tasks: parsed.tasks && typeof parsed.tasks === 'object' ? parsed.tasks : {},
      tips: parsed.tips && typeof parsed.tips === 'object' ? parsed.tips : {},
    };
  } catch {
    return fallback;
  }
}

export function writeOnboardingState(role: RoleView, next: OnboardingRoleState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getStorageKey(role), JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode access errors safely
  }
}

export function emitOnboardingAction(taskId: OnboardingTaskId): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent<OnboardingTaskId>(ONBOARDING_ACTION_EVENT, { detail: taskId })
    );
  } catch {
    // No-op in constrained environments
  }
}

export function subscribeOnboardingActions(
  handler: (taskId: OnboardingTaskId) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (e: Event) => {
    const custom = e as CustomEvent<OnboardingTaskId>;
    if (custom.detail) handler(custom.detail);
  };
  window.addEventListener(ONBOARDING_ACTION_EVENT, listener);
  return () => window.removeEventListener(ONBOARDING_ACTION_EVENT, listener);
}

export const ROLE_WELCOME_CONTENT: Record<
  RoleView,
  {
    subtitle: string;
    bullets: [string, string, string];
  }
> = {
  student: {
    subtitle: 'Find verified answers faster and book structured faculty cabin hours without email chains.',
    bullets: [
      'Ask once. Get verified answers.',
      'Book a 15-minute cabin slot.',
      'Track every doubt.',
    ],
  },
  faculty: {
    subtitle: 'Protect your teaching time with calm triage, reusable FAQs, and pre-read cabin agendas.',
    bullets: [
      'Triage doubts in one board.',
      'Turn answers into FAQs.',
      'Protect your cabin hours.',
    ],
  },
  cr: {
    subtitle: 'Keep your batch aligned through weekly digests, escalated relays, and timely notices.',
    bullets: [
      'Collect class doubts.',
      'Publish the weekly digest.',
      'Relay to faculty in one message.',
    ],
  },
};

export const ROLE_TOUR_STEPS: Record<RoleView, TourStep[]> = {
  student: [
    {
      id: 'st-sidebar',
      target: 'sidebar-nav',
      title: 'Everything lives here',
      description: 'Switch between Home, Doubts & FAQs, Cabin Booking, and your Calendar from this sidebar.',
      route: '/app',
    },
    {
      id: 'st-ask',
      target: 'student-ask-btn',
      title: 'Start here',
      description: 'Click Ask a Doubt whenever you need help—your question routes directly to the right course.',
      route: '/app',
    },
    {
      id: 'st-smart-ask',
      target: 'student-smart-ask',
      title: 'Answers may already exist',
      description: 'Type keywords in Smart Ask to see instant faculty-verified FAQs before submitting a new ticket.',
      route: '/app',
    },
    {
      id: 'st-live',
      target: 'student-faculty-live',
      title: 'See who is available',
      description: 'Status dots show which faculty member is In Cabin or Online—click any card to book.',
      route: '/app',
    },
    {
      id: 'st-book',
      target: 'book-week-strip',
      title: 'Reserve a 15-min slot',
      description: 'Pick an available 15-minute slot on Book and add a short agenda to prepare your instructor.',
      route: '/app/book',
    },
    {
      id: 'st-cmdk',
      target: 'command-palette-trigger',
      title: 'Jump anywhere fast',
      description: 'Press Ctrl/Cmd+K or / from anywhere in ACS to search FAQs, book slots, or switch views.',
    },
  ],
  faculty: [
    {
      id: 'fac-avail',
      target: 'faculty-availability',
      title: 'Set your status once',
      description: 'Toggle In Cabin, Online, Away, or Focus mode to pause non-urgent items while you teach.',
      route: '/app',
    },
    {
      id: 'fac-triage',
      target: 'faculty-triage-board',
      title: 'Doubts sorted for you',
      description: 'Review student questions organized calmly across Urgent, FAQ candidates, and Cabin hours.',
      route: '/app',
    },
    {
      id: 'fac-faq',
      target: 'faculty-convert-faq',
      fallbackTarget: 'faculty-triage-board',
      title: 'Answer once for everyone',
      description: 'Convert to FAQ pins a verified answer once and resolves matching student threads automatically.',
      route: '/app',
    },
    {
      id: 'fac-cabin',
      target: 'faculty-cabin-manager',
      title: 'Control your slots',
      description: 'Set bookings per slot, add weekly hours, and pre-read student agendas before anyone arrives.',
      route: '/app',
    },
    {
      id: 'fac-impact',
      target: 'impact-summary',
      title: 'See time saved',
      description: 'Visit Impact anytime to review deflected repeat questions and hours returned to your week.',
      route: '/app/impact',
    },
    {
      id: 'fac-notif',
      target: 'notifications-trigger',
      title: 'Quiet updates here',
      description: 'Open Notifications whenever convenient to see top upvotes, CR relays, and student thank-you notes.',
    },
  ],
  cr: [
    {
      id: 'cr-pulse',
      target: 'cr-class-pulse',
      title: 'Hear top class doubts',
      description: 'Class pulse ranks unresolved questions by student upvotes so nothing important slips past.',
      route: '/app',
    },
    {
      id: 'cr-digest',
      target: 'cr-digest-builder',
      title: 'Curate the weekly digest',
      description: 'Weekly digest gathers each course’s top answers so you can review and publish in one click.',
      route: '/app',
    },
    {
      id: 'cr-relay',
      target: 'cr-relay-queue',
      title: 'Relay in one bundle',
      description: 'Relay queue combines escalated student issues into a single structured message to faculty.',
      route: '/app',
    },
    {
      id: 'cr-announce',
      target: 'cr-announce-btn',
      title: 'Share class notices',
      description: 'Use Announcements for exam updates, room shifts, or extra doubt sessions using ready templates.',
      route: '/app',
    },
    {
      id: 'cr-cmdk',
      target: 'command-palette-trigger',
      title: 'Jump anywhere fast',
      description: 'Press Ctrl/Cmd+K or / anytime to jump straight to digests, course FAQs, or shortcuts.',
    },
  ],
};

export const ROLE_CHECKLIST_TASKS: Record<RoleView, ChecklistTaskDef[]> = {
  student: [
    {
      id: 'student_ask_doubt',
      label: 'Ask a doubt',
      route: '/app',
      target: 'student-ask-btn',
    },
    {
      id: 'student_check_faq',
      label: 'Check an FAQ',
      route: '/app',
      target: 'student-smart-ask',
    },
    {
      id: 'student_book_slot',
      label: 'Book a slot',
      route: '/app/book',
      target: 'book-week-strip',
    },
    {
      id: 'student_try_cmdk',
      label: 'Try Ctrl+K',
      route: '/app',
      target: 'command-palette-trigger',
    },
  ],
  faculty: [
    {
      id: 'faculty_set_availability',
      label: 'Set availability',
      route: '/app',
      target: 'faculty-availability',
    },
    {
      id: 'faculty_convert_faq',
      label: 'Convert a doubt to FAQ',
      route: '/app',
      target: 'faculty-triage-board',
    },
    {
      id: 'faculty_add_slot',
      label: 'Add a cabin-hour slot',
      route: '/app',
      target: 'faculty-cabin-manager',
    },
    {
      id: 'faculty_open_impact',
      label: 'Open Impact',
      route: '/app/impact',
      target: 'impact-summary',
    },
  ],
  cr: [
    {
      id: 'cr_preview_digest',
      label: 'Preview the digest',
      route: '/app',
      target: 'cr-digest-builder',
    },
    {
      id: 'cr_publish_digest',
      label: 'Publish the digest',
      route: '/app',
      target: 'cr-publish-btn',
    },
    {
      id: 'cr_bundle_relay',
      label: 'Bundle a relay',
      route: '/app',
      target: 'cr-relay-queue',
    },
  ],
};

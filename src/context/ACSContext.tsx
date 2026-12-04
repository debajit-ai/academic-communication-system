import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { config } from '../config/acsConfig';
import {
  acknowledgeNotification as ackNotificationApi,
  buildRealtimeEventSourceUrl,
  createServerDoubt,
  CreateServerDoubtPayload,
  fetchServerDoubts,
  fetchSessionToken,
  fetchUnreadNotifications,
  getColdStartRetryDelayMs,
  markAllNotificationsRead as markAllReadApi,
  markNotificationRead as markReadApi,
  patchServerDoubt,
  resetServerDemo,
  subscribeRealtimeChannel,
} from '../services/realtimeClient';
import {
  ACSState,
  AnnouncementTemplate,
  CabinStatus,
  CRDigestItem,
  DoubtCategory,
  DoubtDeliveryStatus,
  DoubtItem,
  NotificationPriority,
  NotificationRecord,
  RealtimeConnectionStatus,
  RoleView,
  TriageBucket,
  Weekday,
} from '../types/acs';
import { playGoldNotificationChime } from '../utils/chime';
import { findDeflectionMatches } from '../utils/deflection';
import { emitOnboardingAction } from '../utils/onboarding';
import { loadACSState, resetACSState, saveACSState } from '../utils/storage';
import { useAuth } from './AuthContext';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'violet' | 'emerald' | 'amber' | 'error';
}

export interface StudentSubmissionTracker {
  doubtId: string;
  ticketCode: string;
  title: string;
  courseCode: string;
  facultyName: string;
  status: DoubtDeliveryStatus;
  createdAt: string;
  queued?: boolean;
  sendError?: string;
}

interface QueuedDoubtItem {
  localDoubtId: string;
  optimisticTicketCode: string;
  idempotencyKey: string;
  payload: CreateServerDoubtPayload;
  studentRole: RoleView;
  studentId: string;
  studentName: string;
  queuedAt: string;
}

interface CreateDoubtInput {
  courseId: string;
  category: DoubtCategory;
  lectureTopic: string;
  title: string;
  description: string;
  priority?: NotificationPriority;
}

interface CreateCRDigestInput {
  courseId: string;
  title: string;
  batchLabel: string;
  items: Omit<CRDigestItem, 'id'>[];
}

const SOUND_SETTING_KEY = 'acs_gold_sound_chime_v1';
const LIVE_DEMO_SETTING_KEY = 'acs_live_demo_mode_v1';
const TAB_ROLE_KEY = 'acs_tab_role_override_v1';
const TAB_FACULTY_KEY = 'acs_tab_faculty_override_v1';
const PENDING_QUEUE_STORAGE_KEY = 'acs_pending_doubt_queue_v1';

function loadPendingDoubtQueue(): QueuedDoubtItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedDoubtItem[]) : [];
  } catch {
    return [];
  }
}

function savePendingDoubtQueue(items: QueuedDoubtItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(PENDING_QUEUE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage errors
  }
}

const STATUS_RANK: Record<DoubtDeliveryStatus, number> = {
  sent: 1,
  delivered: 2,
  seen: 3,
};

function maxDeliveryStatus(
  a?: DoubtDeliveryStatus,
  b?: DoubtDeliveryStatus
): DoubtDeliveryStatus {
  const rankA = a ? STATUS_RANK[a] : 0;
  const rankB = b ? STATUS_RANK[b] : 0;
  if (rankB > rankA && b) return b;
  return a ?? b ?? 'sent';
}

function readBooleanPref(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function loadInitialStateWithTabRole(): ACSState {
  const base = loadACSState();
  if (typeof window === 'undefined') return base;
  try {
    const tabRole = window.sessionStorage.getItem(TAB_ROLE_KEY) as RoleView | null;
    const tabFac = window.sessionStorage.getItem(TAB_FACULTY_KEY);
    return {
      ...base,
      role: tabRole === 'student' || tabRole === 'faculty' || tabRole === 'cr' ? tabRole : base.role,
      activeFacultyId: tabFac || base.activeFacultyId,
    };
  } catch {
    return base;
  }
}

interface ACSContextValue {
  state: ACSState;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  setRole: (role: RoleView) => void;
  setActiveFacultyId: (facultyId: string) => void;
  toggleUpvote: (doubtId: string) => void;
  recordDeflection: (ticketCode?: string) => void;
  createDoubt: (input: CreateDoubtInput) => string;
  answerAndPinDoubt: (doubtId: string, answer: string) => void;
  moveDoubtBucket: (doubtId: string, bucket: TriageBucket) => void;
  convertDoubtToCabin: (doubtId: string, cabinNote?: string, suggestedSlotId?: string) => void;
  resolveDoubt: (doubtId: string, resolutionNote?: string) => void;
  addPeerReply: (doubtId: string, text: string) => void;
  bookCabinSlot: (slotId: string, agenda: string, linkedDoubtId?: string) => boolean;
  rescheduleCabinSlot: (oldSlotId: string, newSlotId: string, agenda: string, linkedDoubtId?: string) => boolean;
  cancelCabinBooking: (slotId: string) => void;
  updateFacultyStatus: (facultyId: string, status: CabinStatus) => void;
  toggleFacultyFocusMode: (facultyId: string) => void;
  updateFacultyDailyCap: (facultyId: string, dailyCap: number) => void;
  updateFacultySlotCap: (facultyId: string, maxBookingsPerSlot: number) => void;
  toggleSlotAvailability: (slotId: string) => void;
  addCabinSlot: (
    facultyId: string,
    day: Weekday,
    startTime: string,
    endTime: string,
    maxBookings?: number
  ) => boolean;
  completeBookedSlot: (slotId: string) => void;
  toggleEscalateDoubt: (doubtId: string) => void;
  publishWeeklyDigest: (input: {
    courseId: string;
    title: string;
    summaryNote: string;
    includedDoubtIds: string[];
  }) => void;
  publishAnnouncement: (input: {
    courseId: string;
    template: AnnouncementTemplate;
    title: string;
    message: string;
  }) => void;
  sendRelayBundle: (courseId: string, doubtIds: string[], customNote?: string) => string | null;
  createCRDigest: (input: CreateCRDigestInput) => string;
  replyToCRDigest: (digestId: string, reply: string) => void;
  sendFacultyThanks: (facultyId: string, slotLabel: string, message?: string) => void;
  resetDemo: () => void;

  // Part 3: Realtime Gold Notification state & actions
  realtimeStatus: RealtimeConnectionStatus;
  retryRealtime: () => void;
  queuedDoubtCount: number;
  retryQueuedDoubts: () => Promise<void>;
  notifications: NotificationRecord[];
  unreadNotificationCount: number;
  activeGoldToast: NotificationRecord | null;
  dismissGoldToast: () => void;
  bellRingTrigger: number;
  latestArrivedDoubtId: string | null;
  clearLatestArrivedDoubtId: () => void;
  soundChimeEnabled: boolean;
  setSoundChimeEnabled: (enabled: boolean) => void;
  liveDemoMode: boolean;
  setLiveDemoMode: (enabled: boolean) => void;
  lastSubmittedTracker: StudentSubmissionTracker | null;
  clearLastSubmittedTracker: () => void;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  acknowledgeNotification: (notificationId: string) => Promise<void>;
  acknowledgeDoubtNotifications: (doubtId: string) => Promise<void>;
}

const ACSContext = createContext<ACSContextValue | null>(null);

export const ACSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { auth } = useAuth();

  const [state, setState] = useState<ACSState>(() => loadInitialStateWithTabRole());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Part 3 Realtime state
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>(
    config.notify.realtimeSSE ? 'connecting' : 'disabled'
  );
  const [retryNonce, setRetryNonce] = useState(0);
  const [queuedDoubts, setQueuedDoubts] = useState<QueuedDoubtItem[]>(() =>
    loadPendingDoubtQueue()
  );
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [activeGoldToast, setActiveGoldToast] = useState<NotificationRecord | null>(null);
  const [bellRingTrigger, setBellRingTrigger] = useState(0);
  const [latestArrivedDoubtId, setLatestArrivedDoubtId] = useState<string | null>(null);
  const [lastSubmittedTracker, setLastSubmittedTracker] =
    useState<StudentSubmissionTracker | null>(null);

  const [soundChimeEnabled, setSoundChimeEnabledState] = useState<boolean>(() =>
    readBooleanPref(SOUND_SETTING_KEY, config.notify.soundChimeDefault)
  );
  const [liveDemoMode, setLiveDemoModeState] = useState<boolean>(() =>
    readBooleanPref(LIVE_DEMO_SETTING_KEY, config.notify.liveDemoModeDefault)
  );

  const tokenRef = useRef<string | null>(null);
  const soundEnabledRef = useRef(soundChimeEnabled);
  const liveDemoModeRef = useRef(liveDemoMode);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notificationsRef = useRef<NotificationRecord[]>([]);
  const pendingStatusMapRef = useRef<Map<string, DoubtDeliveryStatus>>(new Map());
  const queuedDoubtsRef = useRef<QueuedDoubtItem[]>(queuedDoubts);
  const flushingQueueRef = useRef(false);

  useEffect(() => {
    queuedDoubtsRef.current = queuedDoubts;
    savePendingDoubtQueue(queuedDoubts);
  }, [queuedDoubts]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    soundEnabledRef.current = soundChimeEnabled;
    try {
      window.localStorage.setItem(SOUND_SETTING_KEY, String(soundChimeEnabled));
    } catch {
      // ignore
    }
  }, [soundChimeEnabled]);

  useEffect(() => {
    liveDemoModeRef.current = liveDemoMode;
    try {
      window.localStorage.setItem(LIVE_DEMO_SETTING_KEY, String(liveDemoMode));
    } catch {
      // ignore
    }
  }, [liveDemoMode]);

  useEffect(() => {
    saveACSState(state);
    try {
      window.sessionStorage.setItem(TAB_ROLE_KEY, state.role);
      window.sessionStorage.setItem(TAB_FACULTY_KEY, state.activeFacultyId);
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auto-dismiss gold toast after a comfortable window (longer in Live Demo Mode)
  useEffect(() => {
    if (!activeGoldToast) return;
    const duration = liveDemoMode ? 14_000 : 8_000;
    const timer = window.setTimeout(() => setActiveGoldToast(null), duration);
    return () => window.clearTimeout(timer);
  }, [activeGoldToast, liveDemoMode]);

  const mergeServerDoubts = useCallback((incoming: DoubtItem[]) => {
    if (incoming.length === 0) return;
    setState((prev) => {
      const byId = new Map<string, DoubtItem>();
      const orderedIds: string[] = [];

      // Keep server-synced items on top if newly arrived, updating existing matches
      for (const item of incoming) {
        const existing = prev.doubts.find(
          (d) => d.id === item.id || d.ticketCode === item.ticketCode
        );
        const merged: DoubtItem = existing
          ? {
              ...existing,
              ...item,
              delivery_status: maxDeliveryStatus(
                existing.delivery_status,
                item.delivery_status
              ),
            }
          : item;
        if (!byId.has(merged.id)) {
          byId.set(merged.id, merged);
          orderedIds.push(merged.id);
        }
      }

      for (const existing of prev.doubts) {
        const alreadyMerged = incoming.some(
          (inc) => inc.id === existing.id || inc.ticketCode === existing.ticketCode
        );
        if (!alreadyMerged && !byId.has(existing.id)) {
          byId.set(existing.id, existing);
          orderedIds.push(existing.id);
        }
      }

      return {
        ...prev,
        doubts: orderedIds.map((id) => byId.get(id)!),
      };
    });
  }, []);

  const upsertNotifications = useCallback(
    (incomingList: NotificationRecord[], options?: { isRealtimePush?: boolean }) => {
      if (incomingList.length === 0) return;
      setNotifications((prev) => {
        const map = new Map<string, NotificationRecord>();
        for (const n of incomingList) map.set(n.id, n);
        for (const n of prev) {
          if (!map.has(n.id)) map.set(n.id, n);
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });

      const freshUnread = incomingList.filter(
        (n) => n.read_at === null && !seenNotifIdsRef.current.has(n.id)
      );
      if (freshUnread.length > 0) {
        for (const n of freshUnread) seenNotifIdsRef.current.add(n.id);
        const top = freshUnread[0];

        if (config.notify.goldToast) {
          setActiveGoldToast(top);
        }
        setBellRingTrigger((c) => c + 1);
        setLatestArrivedDoubtId(top.doubt_id);

        if (options?.isRealtimePush && soundEnabledRef.current) {
          playGoldNotificationChime(top.priority);
        }
      }
    },
    []
  );

  // Scoped SSE Realtime connection, Cold-start Retries & Offline catch-up
  useEffect(() => {
    if (!config.notify.realtimeSSE || !auth.isAuthenticated || !auth.user) {
      setRealtimeStatus(config.notify.realtimeSSE ? 'offline' : 'disabled');
      tokenRef.current = null;
      return;
    }

    let cancelled = false;
    let unsubscribeSSE: (() => void) | null = null;
    let sessionRetryTimer: number | null = null;
    let sessionAttempt = 0;

    const activeFac =
      state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];
    const isFaculty = state.role === 'faculty';

    const sessionPayload = isFaculty
      ? {
          userId: activeFac.id,
          name: activeFac.name,
          role: 'faculty' as const,
          facultyId: activeFac.id,
        }
      : {
          userId: auth.user.id || 'stu-aarav',
          name: state.role === 'cr' ? state.crName : state.studentName,
          role: state.role,
        };

    const clearSessionRetry = () => {
      if (sessionRetryTimer !== null) {
        window.clearTimeout(sessionRetryTimer);
        sessionRetryTimer = null;
      }
    };

    const syncCatchUp = async (token: string) => {
      try {
        const serverDoubts = await fetchServerDoubts(token);
        if (cancelled) return;
        mergeServerDoubts(serverDoubts);

        if (isFaculty) {
          const unreadRes = await fetchUnreadNotifications(token);
          if (cancelled) return;
          const scopedUnread = unreadRes.notifications.filter(
            (n) => n.recipient_faculty_id === activeFac.id
          );
          setNotifications((prev) => {
            const map = new Map<string, NotificationRecord>();
            for (const n of scopedUnread) map.set(n.id, n);
            for (const existing of prev) {
              if (
                existing.recipient_faculty_id === activeFac.id &&
                !map.has(existing.id)
              ) {
                map.set(existing.id, existing);
              }
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
          });

          // Surface missed unread notification from offline window
          const unseenMissed = scopedUnread.filter(
            (n) => n.read_at === null && !seenNotifIdsRef.current.has(n.id)
          );
          if (unseenMissed.length > 0) {
            for (const n of unseenMissed) seenNotifIdsRef.current.add(n.id);
            const newest = unseenMissed[0];
            if (config.notify.goldToast) setActiveGoldToast(newest);
            setBellRingTrigger((c) => c + 1);
            setLatestArrivedDoubtId(newest.doubt_id);
          }
        }
      } catch {
        // Server unreachable; keep local state functional
      }
    };

    const init = async () => {
      if (cancelled) return;
      clearSessionRetry();

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setRealtimeStatus('offline');
        return;
      }

      if (sessionAttempt === 0) {
        setRealtimeStatus('connecting');
      }

      try {
        const token = await fetchSessionToken(sessionPayload);
        if (cancelled) return;
        sessionAttempt = 0;
        tokenRef.current = token;

        // Clear notifications from another faculty persona when switching
        if (isFaculty) {
          setNotifications((prev) =>
            prev.filter((n) => n.recipient_faculty_id === activeFac.id)
          );
        } else {
          setNotifications([]);
          setActiveGoldToast(null);
        }

        const sseUrl = buildRealtimeEventSourceUrl(
          isFaculty ? 'faculty' : 'student',
          token
        );

        unsubscribeSSE = subscribeRealtimeChannel(sseUrl, {
          onStatusChange: (status) => {
            if (!cancelled) setRealtimeStatus(status);
          },
          onConnected: () => {
            if (!cancelled) void syncCatchUp(token);
          },
          onNotificationNew: ({ notification, doubt }) => {
            if (cancelled) return;
            if (notification.recipient_faculty_id !== activeFac.id) return;
            if (doubt) mergeServerDoubts([doubt]);
            upsertNotifications([notification], { isRealtimePush: true });
          },
          onNotificationUpdated: ({ notification }) => {
            if (cancelled) return;
            if (notification.recipient_faculty_id !== activeFac.id) return;
            setNotifications((prev) =>
              prev.map((n) => (n.id === notification.id ? notification : n))
            );
            setActiveGoldToast((prev) =>
              prev && prev.id === notification.id && !notification.is_highlighted
                ? null
                : prev
            );
          },
          onDoubtNew: ({ doubt }) => {
            if (cancelled) return;
            mergeServerDoubts([doubt]);
          },
          onDoubtStatus: ({ doubtId, ticketCode, status, doubt }) => {
            if (cancelled) return;
            const prevBuffered = pendingStatusMapRef.current.get(doubtId);
            pendingStatusMapRef.current.set(
              doubtId,
              maxDeliveryStatus(prevBuffered, status)
            );
            if (doubt) {
              mergeServerDoubts([doubt]);
            } else {
              setState((prev) => ({
                ...prev,
                doubts: prev.doubts.map((d) =>
                  d.id === doubtId || d.ticketCode === ticketCode
                    ? { ...d, delivery_status: maxDeliveryStatus(d.delivery_status, status) }
                    : d
                ),
              }));
            }

            setLastSubmittedTracker((prev) => {
              if (!prev) return prev;
              if (prev.doubtId !== doubtId && prev.ticketCode !== ticketCode) return prev;
              return {
                ...prev,
                doubtId,
                ticketCode,
                queued: false,
                sendError: undefined,
                status: maxDeliveryStatus(prev.status, status),
              };
            });
          },
        });
      } catch {
        if (cancelled) return;
        sessionAttempt += 1;
        setRealtimeStatus(sessionAttempt <= 3 ? 'connecting' : 'offline');
        const delay = getColdStartRetryDelayMs(sessionAttempt);
        clearSessionRetry();
        sessionRetryTimer = window.setTimeout(() => {
          void init();
        }, delay);
      }
    };

    const handleSessionOnline = () => {
      if (cancelled || unsubscribeSSE) return;
      sessionAttempt = 0;
      setRealtimeStatus('connecting');
      void init();
    };
    const handleSessionOffline = () => {
      if (cancelled || unsubscribeSSE) return;
      clearSessionRetry();
      setRealtimeStatus('offline');
    };

    window.addEventListener('online', handleSessionOnline);
    window.addEventListener('offline', handleSessionOffline);

    void init();

    return () => {
      cancelled = true;
      clearSessionRetry();
      window.removeEventListener('online', handleSessionOnline);
      window.removeEventListener('offline', handleSessionOffline);
      unsubscribeSSE?.();
    };
  }, [
    auth.isAuthenticated,
    auth.user,
    state.role,
    state.activeFacultyId,
    state.studentName,
    state.crName,
    state.faculty,
    retryNonce,
    mergeServerDoubts,
    upsertNotifications,
  ]);

  const showToast = (
    title: string,
    description?: string,
    variant: ToastMessage['variant'] = 'violet'
  ) => {
    setToast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      variant,
    });
  };

  const dismissToast = () => setToast(null);
  const dismissGoldToast = () => setActiveGoldToast(null);
  const clearLatestArrivedDoubtId = () => setLatestArrivedDoubtId(null);
  const clearLastSubmittedTracker = () => setLastSubmittedTracker(null);
  const retryRealtime = useCallback(() => {
    setRealtimeStatus('connecting');
    setRetryNonce((c) => c + 1);
  }, []);

  const setRole = (role: RoleView) => {
    setState((prev) => ({ ...prev, role }));
  };

  const setActiveFacultyId = (facultyId: string) => {
    setState((prev) => ({ ...prev, activeFacultyId: facultyId }));
  };

  const toggleUpvote = (doubtId: string) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) => {
        if (d.id !== doubtId) return d;
        const nextActive = !d.upvotedByCurrentStudent;
        return {
          ...d,
          upvotedByCurrentStudent: nextActive,
          upvotes: Math.max(0, d.upvotes + (nextActive ? 1 : -1)),
        };
      }),
    }));
  };

  const recordDeflection = (ticketCode?: string) => {
    setState((prev) => ({ ...prev, deflectedCount: prev.deflectedCount + 1 }));
    emitOnboardingAction('student_check_faq');
    showToast(
      'Question resolved via Smart FAQ Deflection',
      ticketCode
        ? `Matched ${ticketCode} — no duplicate faculty ticket created.`
        : 'Saved faculty triage bandwidth.',
      'emerald'
    );
  };

  const markNotificationRead = useCallback(async (notificationId: string) => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId && !n.read_at ? { ...n, read_at: nowIso } : n
      )
    );
    const token = tokenRef.current;
    if (token && config.notify.realtimeSSE) {
      try {
        await markReadApi(token, notificationId);
      } catch {
        // optimistic update kept
      }
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: nowIso }))
    );
    const token = tokenRef.current;
    if (token && config.notify.realtimeSSE) {
      try {
        await markAllReadApi(token);
      } catch {
        // optimistic update kept
      }
    }
  }, []);

  const acknowledgeNotification = useCallback(async (notificationId: string) => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId
          ? {
              ...n,
              read_at: n.read_at ?? nowIso,
              acknowledged_at: nowIso,
              is_highlighted: false,
            }
          : n
      )
    );
    setActiveGoldToast((prev) => (prev?.id === notificationId ? null : prev));

    const token = tokenRef.current;
    if (token && config.notify.realtimeSSE) {
      try {
        await ackNotificationApi(token, notificationId);
      } catch {
        // optimistic update kept
      }
    }
  }, []);

  const acknowledgeDoubtNotifications = useCallback(async (doubtId: string) => {
    const matching = notificationsRef.current.filter(
      (n) => n.doubt_id === doubtId && (n.is_highlighted || n.read_at === null)
    );
    if (matching.length === 0) return;

    const nowIso = new Date().toISOString();
    const matchIds = new Set(matching.map((m) => m.id));
    setNotifications((prev) =>
      prev.map((n) =>
        matchIds.has(n.id)
          ? {
              ...n,
              read_at: n.read_at ?? nowIso,
              acknowledged_at: nowIso,
              is_highlighted: false,
            }
          : n
      )
    );
    setActiveGoldToast((prev) => (prev && matchIds.has(prev.id) ? null : prev));

    const token = tokenRef.current;
    if (token && config.notify.realtimeSSE) {
      for (const m of matching) {
        void ackNotificationApi(token, m.id).catch(() => {});
      }
    }
  }, []);

  const deliverDoubtItem = useCallback(async (item: QueuedDoubtItem) => {
    let token = tokenRef.current;
    if (!token) {
      token = await fetchSessionToken({
        userId: item.studentId,
        name: item.studentName,
        role: item.studentRole,
      });
      tokenRef.current = token;
    }

    const res = await createServerDoubt(token, item.payload, item.idempotencyKey);
    const resolvedStatus = maxDeliveryStatus(
      res.deliveryStatus,
      pendingStatusMapRef.current.get(res.doubt.id)
    );

    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === item.localDoubtId
          ? {
              ...d,
              ...res.doubt,
              delivery_status: maxDeliveryStatus(d.delivery_status, resolvedStatus),
            }
          : d
      ),
    }));

    setLastSubmittedTracker((prev) => {
      if (
        !prev ||
        (prev.doubtId !== item.localDoubtId &&
          prev.ticketCode !== item.optimisticTicketCode)
      ) {
        return prev;
      }
      return {
        ...prev,
        doubtId: res.doubt.id,
        ticketCode: res.doubt.ticketCode,
        queued: false,
        sendError: undefined,
        status: maxDeliveryStatus(prev.status, resolvedStatus),
      };
    });
  }, []);

  const flushPendingQueue = useCallback(
    async (opts?: { notifyOnSuccess?: boolean; notifyOnError?: boolean }) => {
      if (!config.notify.realtimeSSE || flushingQueueRef.current) return;
      const items = [...queuedDoubtsRef.current];
      if (items.length === 0) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      flushingQueueRef.current = true;
      let flushedCount = 0;
      try {
        for (const item of items) {
          try {
            await deliverDoubtItem(item);
            flushedCount += 1;
            setQueuedDoubts((prev) =>
              prev.filter((q) => q.localDoubtId !== item.localDoubtId)
            );
          } catch (err) {
            if (opts?.notifyOnError) {
              const message =
                err instanceof Error && err.message
                  ? err.message
                  : 'Server still unreachable';
              showToast('Retry failed', `${message}. Will keep retrying automatically.`, 'error');
            }
            break;
          }
        }
        if (flushedCount > 0 && opts?.notifyOnSuccess) {
          showToast(
            'Queued doubt delivered',
            flushedCount === 1
              ? 'Sent to faculty and queued notification dispatched.'
              : `${flushedCount} queued doubts sent to faculty.`,
            'emerald'
          );
        }
      } finally {
        flushingQueueRef.current = false;
      }
    },
    [deliverDoubtItem]
  );

  const retryQueuedDoubts = useCallback(async () => {
    await flushPendingQueue({ notifyOnSuccess: true, notifyOnError: true });
  }, [flushPendingQueue]);

  useEffect(() => {
    if (!config.notify.realtimeSSE || queuedDoubts.length === 0) return;

    if (realtimeStatus === 'connected') {
      void flushPendingQueue({ notifyOnSuccess: true });
    }

    const onOnline = () => {
      void flushPendingQueue({ notifyOnSuccess: true });
    };
    window.addEventListener('online', onOnline);
    const timer = window.setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void flushPendingQueue({ notifyOnSuccess: true });
      }
    }, 5_000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.clearInterval(timer);
    };
  }, [queuedDoubts.length, realtimeStatus, flushPendingQueue]);

  const createDoubt = (input: CreateDoubtInput): string => {
    const nextNum =
      state.doubts.reduce((max, item) => {
        const num = Number(item.ticketCode.replace('ACS-', ''));
        return Number.isNaN(num) ? max : Math.max(max, num);
      }, 112) + 1;
    const optimisticTicketCode = `ACS-${nextNum}`;
    const optimisticId = `dbt-${Date.now()}`;
    const idempotencyKey = `idk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const course = state.courses.find((c) => c.id === input.courseId);
    const fac = state.faculty.find((f) => f.courseId === input.courseId);
    const priority: NotificationPriority =
      input.priority === 'urgent' || input.category === 'Grading' ? 'urgent' : 'normal';
    const autoBucket: TriageBucket =
      priority === 'urgent' || input.category === 'Grading'
        ? 'urgent'
        : input.category === 'Project'
        ? 'cabin'
        : 'faq_candidate';

    const faqMatch = fac?.focusMode
      ? findDeflectionMatches(`${input.title} ${input.description}`, state.doubts, input.courseId).find(
          (m) => m.doubt.isPinnedFaq && Boolean(m.doubt.answer)
        )
      : undefined;

    const createdAt = new Date().toISOString();
    const cleanTitle = input.title.trim();
    const cleanDesc = input.description.trim() || cleanTitle;
    const cleanTopic = input.lectureTopic.trim() || 'General Course Topic';

    setState((prev) => ({
      ...prev,
      deflectedCount: faqMatch ? prev.deflectedCount + 1 : prev.deflectedCount,
      doubts: [
        {
          id: optimisticId,
          ticketCode: optimisticTicketCode,
          courseId: input.courseId,
          category: input.category,
          lectureTopic: cleanTopic,
          title: cleanTitle,
          description: cleanDesc,
          authorName: prev.studentName,
          studentId: auth.user?.id || 'stu-aarav',
          createdAt,
          upvotes: 1,
          upvotedByCurrentStudent: true,
          status: faqMatch ? 'resolved' : 'open',
          isPinnedFaq: false,
          triageBucket: autoBucket,
          priority,
          delivery_status: 'sent',
          ...(faqMatch
            ? {
                answer: `Auto-reply (Focus mode): ${faqMatch.doubt.answer}`,
                answeredBy: `${fac?.name ?? 'Faculty'} · Auto-FAQ`,
                answeredAt: createdAt,
                resolutionNote: `Auto-replied via ${faqMatch.doubt.ticketCode} during Focus mode.`,
                autoResolvedByFaqId: faqMatch.doubt.id,
              }
            : {}),
        },
        ...prev.doubts,
      ],
    }));

    if (config.notify.studentDeliveryStatus) {
      setLastSubmittedTracker({
        doubtId: optimisticId,
        ticketCode: optimisticTicketCode,
        title: cleanTitle,
        courseCode: course?.code ?? 'Course',
        facultyName: fac?.name ?? 'Faculty',
        status: 'sent',
        createdAt,
      });
    }

    if (faqMatch) {
      showToast(
        `${optimisticTicketCode} auto-replied via FAQ`,
        `Faculty Focus mode active — matched ${faqMatch.doubt.ticketCode}.`,
        'emerald'
      );
    } else {
      showToast(
        `Ticket ${optimisticTicketCode} submitted`,
        'Sent. Faculty notified in real time.',
        'violet'
      );
    }
    emitOnboardingAction('student_ask_doubt');

    // Sync to backend SSE server so faculty receives real-time gold notification,
    // queuing for automatic retry on network / cold-start failure.
    if (config.notify.realtimeSSE) {
      const queuedItem: QueuedDoubtItem = {
        localDoubtId: optimisticId,
        optimisticTicketCode,
        idempotencyKey,
        payload: {
          courseId: input.courseId,
          category: input.category,
          lectureTopic: cleanTopic,
          title: cleanTitle,
          description: cleanDesc,
          studentName: state.studentName,
          priority,
          ...(faqMatch
            ? {
                autoResolved: true,
                autoReplyAnswer: `Auto-reply (Focus mode): ${faqMatch.doubt.answer}`,
                resolutionNote: `Auto-replied via ${faqMatch.doubt.ticketCode} during Focus mode.`,
              }
            : {}),
        },
        studentRole: state.role,
        studentId: auth.user?.id || 'stu-aarav',
        studentName: state.studentName,
        queuedAt: createdAt,
      };

      const sendToServer = async () => {
        try {
          await deliverDoubtItem(queuedItem);
          setQueuedDoubts((prev) => prev.filter((q) => q.localDoubtId !== optimisticId));
        } catch (err) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Faculty notification server is unreachable';
          setQueuedDoubts((prev) =>
            prev.some((q) => q.localDoubtId === optimisticId) ? prev : [...prev, queuedItem]
          );
          setLastSubmittedTracker((prev) => {
            if (!prev || prev.doubtId !== optimisticId) return prev;
            return {
              ...prev,
              queued: true,
              sendError: message,
            };
          });
          showToast(
            'Could not reach faculty server',
            'Your doubt is saved in a retry queue and will be sent automatically when reachable.',
            'error'
          );
        }
      };

      void sendToServer();
    }

    return optimisticTicketCode;
  };

  const syncDoubtPatchToServer = (doubtId: string, patch: Partial<DoubtItem>) => {
    const token = tokenRef.current;
    if (!token || !config.notify.realtimeSSE || state.role !== 'faculty') return;
    if (!doubtId.startsWith('dbt-live-')) return;
    void patchServerDoubt(token, doubtId, patch).catch(() => {});
  };

  const answerAndPinDoubt = (doubtId: string, answer: string) => {
    const trimmed = answer.trim();
    if (!trimmed) return;

    const targetDoubt = state.doubts.find((d) => d.id === doubtId);
    if (!targetDoubt) return;

    const similarMatches = findDeflectionMatches(
      `${targetDoubt.title} ${targetDoubt.lectureTopic}`,
      state.doubts.filter((d) => d.id !== doubtId && d.status === 'open' && d.courseId === targetDoubt.courseId),
      targetDoubt.courseId
    );
    const similarIds = new Set(similarMatches.map((m) => m.doubt.id));
    const totalAutoResolved =
      similarIds.size + Math.max(0, (targetDoubt.clusterCount ?? 1) - 1);

    const fac = state.faculty.find((f) => f.courseId === targetDoubt.courseId) ?? state.faculty[0];
    const nowIso = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      deflectedCount: prev.deflectedCount + Math.max(1, totalAutoResolved),
      doubts: prev.doubts.map((d) => {
        if (d.id === doubtId) {
          return {
            ...d,
            status: 'pinned_faq',
            isPinnedFaq: true,
            answer: trimmed,
            answeredBy: fac.name,
            answeredAt: nowIso,
          };
        }
        if (similarIds.has(d.id)) {
          return {
            ...d,
            status: 'resolved',
            answer: trimmed,
            answeredBy: `${fac.name} · Auto-FAQ`,
            answeredAt: nowIso,
            autoResolvedByFaqId: doubtId,
            resolutionNote: `Auto-resolved & notified via ${targetDoubt.ticketCode} FAQ.`,
          };
        }
        return d;
      }),
    }));

    void acknowledgeDoubtNotifications(doubtId);
    syncDoubtPatchToServer(doubtId, {
      status: 'pinned_faq',
      isPinnedFaq: true,
      answer: trimmed,
      answeredBy: fac.name,
      answeredAt: nowIso,
    });

    emitOnboardingAction('faculty_convert_faq');
    showToast(
      'Thank you — pinned to Course FAQ',
      totalAutoResolved > 0
        ? `${totalAutoResolved} similar ${totalAutoResolved === 1 ? 'doubt' : 'doubts'} auto-resolved & notified.`
        : 'Now live for Smart Deflection.',
      'emerald'
    );
  };

  const moveDoubtBucket = (doubtId: string, bucket: TriageBucket) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) => (d.id === doubtId ? { ...d, triageBucket: bucket } : d)),
    }));
    syncDoubtPatchToServer(doubtId, { triageBucket: bucket });
  };

  const convertDoubtToCabin = (doubtId: string, cabinNote?: string, suggestedSlotId?: string) => {
    const note =
      cabinNote?.trim() ||
      'Best walked through in person — please book a 15-minute cabin slot with this ticket code.';
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              status: 'cabin_invited',
              cabinNote: note,
              suggestedSlotId,
            }
          : d
      ),
    }));
    void acknowledgeDoubtNotifications(doubtId);
    syncDoubtPatchToServer(doubtId, {
      status: 'cabin_invited',
      cabinNote: note,
    });
    showToast('Converted to Cabin-Hour invitation', 'Student notified to claim a 15-min cabin slot.', 'amber');
  };

  const resolveDoubt = (doubtId: string, resolutionNote?: string) => {
    const note = resolutionNote?.trim() || 'Marked resolved by course instructor.';
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              status: 'resolved',
              resolutionNote: note,
            }
          : d
      ),
    }));
    void acknowledgeDoubtNotifications(doubtId);
    syncDoubtPatchToServer(doubtId, {
      status: 'resolved',
      resolutionNote: note,
    });
    showToast('Doubt marked resolved', 'All caught up in active triage.', 'emerald');
  };

  const addPeerReply = (doubtId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              peerReplies: [
                ...(d.peerReplies ?? []),
                {
                  id: `pr-${Date.now()}`,
                  authorName: prev.studentName,
                  text: trimmed,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : d
      ),
    }));
    showToast('Peer reply added', undefined, 'violet');
  };

  const bookCabinSlot = (slotId: string, agenda: string, linkedDoubtId?: string): boolean => {
    const trimmedAgenda = agenda.trim();
    if (trimmedAgenda.length < 6) return false;

    const targetSlot = state.slots.find((s) => s.id === slotId);
    if (!targetSlot || targetSlot.status !== 'available') return false;

    const fac = state.faculty.find((f) => f.id === targetSlot.facultyId);
    if (!fac) return false;

    const dayBookedCount = state.slots.filter(
      (s) =>
        s.facultyId === fac.id &&
        s.day === targetSlot.day &&
        (s.status === 'booked' || s.status === 'completed')
    ).length;

    if (dayBookedCount >= fac.dailyCap) {
      showToast(
        'Daily booking cap reached',
        `${fac.name} has reached ${fac.dailyCap} bookings on ${targetSlot.day}. Try another day.`,
        'amber'
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? {
              ...s,
              status: 'booked',
              bookedBy: prev.studentName,
              agenda: trimmedAgenda,
              linkedDoubtId,
              bookedAt: new Date().toISOString(),
            }
          : s
      ),
    }));

    emitOnboardingAction('student_book_slot');
    showToast(
      `Cabin slot confirmed with ${fac.name}`,
      `${targetSlot.day} · ${targetSlot.startTime}–${targetSlot.endTime} · Cabin ${fac.cabinNumber}`,
      'emerald'
    );
    return true;
  };

  const rescheduleCabinSlot = (
    oldSlotId: string,
    newSlotId: string,
    agenda: string,
    linkedDoubtId?: string
  ): boolean => {
    const trimmedAgenda = agenda.trim();
    if (trimmedAgenda.length < 6) return false;

    const targetSlot = state.slots.find((s) => s.id === newSlotId);
    if (!targetSlot || targetSlot.status !== 'available') return false;

    const fac = state.faculty.find((f) => f.id === targetSlot.facultyId);
    if (!fac) return false;

    const dayBookedCount = state.slots.filter(
      (s) =>
        s.id !== oldSlotId &&
        s.facultyId === fac.id &&
        s.day === targetSlot.day &&
        (s.status === 'booked' || s.status === 'completed')
    ).length;

    if (dayBookedCount >= fac.dailyCap) {
      showToast(
        'Daily booking cap reached',
        `${fac.name} has reached ${fac.dailyCap} bookings on ${targetSlot.day}.`,
        'amber'
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => {
        if (s.id === oldSlotId) {
          return {
            ...s,
            status: 'available',
            bookedBy: undefined,
            agenda: undefined,
            linkedDoubtId: undefined,
            bookedAt: undefined,
          };
        }
        if (s.id === newSlotId) {
          return {
            ...s,
            status: 'booked',
            bookedBy: prev.studentName,
            agenda: trimmedAgenda,
            linkedDoubtId,
            bookedAt: new Date().toISOString(),
          };
        }
        return s;
      }),
    }));

    showToast(
      `Rescheduled with ${fac.name}`,
      `${targetSlot.day} · ${targetSlot.startTime}–${targetSlot.endTime}`,
      'emerald'
    );
    return true;
  };

  const cancelCabinBooking = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? {
              ...s,
              status: 'available',
              bookedBy: undefined,
              agenda: undefined,
              linkedDoubtId: undefined,
              bookedAt: undefined,
            }
          : s
      ),
    }));
    showToast('Cabin slot released', 'The 15-minute slot is now open again.', 'violet');
  };

  const updateFacultyStatus = (facultyId: string, status: CabinStatus) => {
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) => (f.id === facultyId ? { ...f, status } : f)),
    }));
    emitOnboardingAction('faculty_set_availability');
    showToast(`Availability set to "${status}"`, 'Synced across student booking.', 'violet');
  };

  const toggleFacultyFocusMode = (facultyId: string) => {
    const target = state.faculty.find((f) => f.id === facultyId);
    const nextVal = !(target?.focusMode ?? false);
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) =>
        f.id === facultyId ? { ...f, focusMode: nextVal } : f
      ),
    }));
    showToast(
      nextVal ? 'Focus mode enabled' : 'Focus mode paused',
      nextVal
        ? 'Non-urgent triage paused · FAQ auto-replies active.'
        : 'All triage columns resumed.',
      nextVal ? 'emerald' : 'violet'
    );
  };

  const updateFacultyDailyCap = (facultyId: string, dailyCap: number) => {
    const safeCap = Math.max(1, Math.min(12, dailyCap));
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) => (f.id === facultyId ? { ...f, dailyCap: safeCap } : f)),
    }));
    showToast(`Daily cap set to ${safeCap} slots/day`, undefined, 'violet');
  };

  const updateFacultySlotCap = (facultyId: string, maxBookingsPerSlot: number) => {
    const safeCap = Math.max(1, Math.min(6, maxBookingsPerSlot));
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) =>
        f.id === facultyId ? { ...f, maxBookingsPerSlot: safeCap } : f
      ),
    }));
    showToast(`Max bookings per slot set to ${safeCap}`, undefined, 'violet');
  };

  const toggleSlotAvailability = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => {
        if (s.id !== slotId) return s;
        if (s.status === 'available') return { ...s, status: 'blocked' };
        if (s.status === 'blocked') return { ...s, status: 'available' };
        return s;
      }),
    }));
  };

  const addCabinSlot = (
    facultyId: string,
    day: Weekday,
    startTime: string,
    endTime: string,
    maxBookings?: number
  ): boolean => {
    const exists = state.slots.some(
      (s) => s.facultyId === facultyId && s.day === day && s.startTime === startTime
    );
    if (exists) {
      showToast('Slot already exists', `${day} at ${startTime} is already configured.`, 'amber');
      return false;
    }

    const fac = state.faculty.find((f) => f.id === facultyId);
    setState((prev) => ({
      ...prev,
      slots: [
        ...prev.slots,
        {
          id: `slt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          facultyId,
          day,
          startTime,
          endTime,
          status: 'available',
          maxBookings: maxBookings ?? fac?.maxBookingsPerSlot ?? 1,
        },
      ],
    }));
    emitOnboardingAction('faculty_add_slot');
    showToast('Added 15-minute office slot', `${day} · ${startTime}–${endTime}`, 'emerald');
    return true;
  };

  const completeBookedSlot = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => (s.id === slotId ? { ...s, status: 'completed' } : s)),
    }));
    showToast('Session marked complete. Thank you.', undefined, 'emerald');
  };

  const createCRDigest = (input: CreateCRDigestInput): string => {
    const course = state.courses.find((c) => c.id === input.courseId);
    const facultyId = course?.facultyId ?? state.faculty[0].id;
    const nextNum = state.digests.length + 1;
    const digestCode = `CRD-${String(nextNum).padStart(2, '0')}`;

    setState((prev) => ({
      ...prev,
      digests: [
        {
          id: `dig-${Date.now()}`,
          digestCode,
          courseId: input.courseId,
          facultyId,
          crName: prev.crName,
          title: input.title.trim(),
          batchLabel: input.batchLabel.trim() || 'B.Tech CSE Sem V · Section A & B',
          createdAt: new Date().toISOString(),
          status: 'pending',
          items: input.items.map((item, idx) => ({
            ...item,
            id: `di-${Date.now()}-${idx}`,
          })),
        },
        ...prev.digests,
      ],
    }));

    const facName = state.faculty.find((f) => f.id === facultyId)?.name ?? 'Faculty';
    showToast(
      `${digestCode} submitted to ${facName}`,
      `Consolidated ${input.items.length} batch-wide items into a single digest.`,
      'violet'
    );
    return digestCode;
  };

  const replyToCRDigest = (digestId: string, reply: string) => {
    const trimmed = reply.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      digests: prev.digests.map((d) =>
        d.id === digestId
          ? {
              ...d,
              status: 'replied',
              facultyReply: trimmed,
              repliedAt: new Date().toISOString(),
            }
          : d
      ),
    }));
    showToast('Consolidated reply sent to CR', 'CR View updated with your response.', 'emerald');
  };

  const toggleEscalateDoubt = (doubtId: string) => {
    const target = state.doubts.find((d) => d.id === doubtId);
    const nextVal = !(target?.escalatedToCR ?? false);
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId ? { ...d, escalatedToCR: nextVal } : d
      ),
    }));
    showToast(
      nextVal ? 'Added to CR Relay queue' : 'Removed from Relay queue',
      undefined,
      'violet'
    );
  };

  const publishWeeklyDigest = (input: {
    courseId: string;
    title: string;
    summaryNote: string;
    includedDoubtIds: string[];
  }) => {
    const course = state.courses.find((c) => c.id === input.courseId);
    setState((prev) => ({
      ...prev,
      weeklyDigests: [
        {
          id: `wd-${Date.now()}`,
          courseId: input.courseId,
          title: input.title.trim(),
          summaryNote: input.summaryNote.trim(),
          includedDoubtIds: input.includedDoubtIds,
          publishedAt: new Date().toISOString(),
          publishedBy: prev.crName,
        },
        ...prev.weeklyDigests,
      ],
    }));
    emitOnboardingAction('cr_publish_digest');
    showToast(
      `Published ${course?.code ?? ''} Weekly Digest`,
      `Shared ${input.includedDoubtIds.length} top doubts & answers with the class.`,
      'emerald'
    );
  };

  const publishAnnouncement = (input: {
    courseId: string;
    template: AnnouncementTemplate;
    title: string;
    message: string;
  }) => {
    const course = state.courses.find((c) => c.id === input.courseId);
    setState((prev) => ({
      ...prev,
      announcements: [
        {
          id: `ann-${Date.now()}`,
          courseId: input.courseId,
          template: input.template,
          title: input.title.trim(),
          message: input.message.trim(),
          publishedAt: new Date().toISOString(),
          publishedBy: prev.crName,
        },
        ...prev.announcements,
      ],
    }));
    showToast(
      `${input.template} published`,
      `${course?.code ?? ''} · Sent to enrolled students.`,
      'emerald'
    );
  };

  const sendRelayBundle = (
    courseId: string,
    doubtIds: string[],
    customNote?: string
  ): string | null => {
    const bundled = state.doubts.filter((d) => doubtIds.includes(d.id));
    if (bundled.length === 0) return null;

    const course = state.courses.find((c) => c.id === courseId);
    const facultyId = course?.facultyId ?? state.faculty[0].id;
    const fac = state.faculty.find((f) => f.id === facultyId);
    const nextNum = state.digests.length + 1;
    const digestCode = `CRD-${String(nextNum).padStart(2, '0')}`;

    const items: CRDigestItem[] = bundled.map((d, idx) => ({
      id: `relay-${Date.now()}-${idx}`,
      topicType:
        d.category === 'Grading'
          ? 'Grading / Exam'
          : d.category === 'Project'
          ? 'Lab Schedules'
          : 'Logistics',
      summary: `${d.title} (${d.ticketCode})`,
      affectedCount: Math.max(8, d.upvotes),
    }));

    if (customNote && customNote.trim()) {
      items.push({
        id: `relay-note-${Date.now()}`,
        topicType: 'Logistics',
        summary: customNote.trim(),
        affectedCount: 45,
      });
    }

    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        doubtIds.includes(d.id) ? { ...d, escalatedToCR: false } : d
      ),
      digests: [
        {
          id: `dig-${Date.now()}`,
          digestCode,
          courseId,
          facultyId,
          crName: prev.crName,
          title: `${course?.code ?? ''} Escalated Relay · ${bundled.length} items`,
          batchLabel: 'B.Tech CSE · Escalated via CR Relay Queue',
          createdAt: new Date().toISOString(),
          status: 'pending',
          items,
        },
        ...prev.digests,
      ],
    }));

    emitOnboardingAction('cr_bundle_relay');
    showToast(
      `Relay ${digestCode} sent to ${fac?.name ?? 'Faculty'}`,
      `Bundled ${bundled.length} escalated doubts into one structured packet.`,
      'emerald'
    );
    return digestCode;
  };

  const sendFacultyThanks = (facultyId: string, slotLabel: string, message?: string) => {
    const fac = state.faculty.find((f) => f.id === facultyId);
    const noteText =
      message?.trim() ||
      `Thank you for your time during the ${slotLabel} cabin session.`;

    setState((prev) => ({
      ...prev,
      thankYouNotes: [
        {
          id: `thk-${Date.now()}`,
          facultyId,
          fromName: prev.studentName,
          slotLabel,
          message: noteText,
          createdAt: new Date().toISOString(),
        },
        ...prev.thankYouNotes,
      ],
    }));

    showToast(
      `Thank-you sent to ${fac?.name ?? 'Faculty'}`,
      'Your appreciation note has been delivered.',
      'emerald'
    );
  };

  const resetDemo = () => {
    const fresh = resetACSState();
    setState((prev) => ({ ...fresh, role: prev.role, activeFacultyId: prev.activeFacultyId }));
    setNotifications([]);
    setActiveGoldToast(null);
    setLastSubmittedTracker(null);
    setQueuedDoubts([]);
    savePendingDoubtQueue([]);
    seenNotifIdsRef.current.clear();
    if (config.notify.realtimeSSE) {
      void resetServerDemo().catch(() => {});
    }
    showToast('Demo state restored', 'All courses, doubts, cabin slots, and CR digests reset.', 'violet');
  };

  const unreadNotificationCount = useMemo(
    () =>
      notifications.filter(
        (n) => n.recipient_faculty_id === state.activeFacultyId && n.read_at === null
      ).length,
    [notifications, state.activeFacultyId]
  );

  const value = useMemo<ACSContextValue>(
    () => ({
      state,
      toast,
      dismissToast,
      showToast,
      setRole,
      setActiveFacultyId,
      toggleUpvote,
      recordDeflection,
      createDoubt,
      answerAndPinDoubt,
      moveDoubtBucket,
      convertDoubtToCabin,
      resolveDoubt,
      addPeerReply,
      bookCabinSlot,
      rescheduleCabinSlot,
      cancelCabinBooking,
      updateFacultyStatus,
      toggleFacultyFocusMode,
      updateFacultyDailyCap,
      updateFacultySlotCap,
      toggleSlotAvailability,
      addCabinSlot,
      completeBookedSlot,
      toggleEscalateDoubt,
      publishWeeklyDigest,
      publishAnnouncement,
      sendRelayBundle,
      createCRDigest,
      replyToCRDigest,
      sendFacultyThanks,
      resetDemo,

      realtimeStatus,
      retryRealtime,
      queuedDoubtCount: queuedDoubts.length,
      retryQueuedDoubts,
      notifications,
      unreadNotificationCount,
      activeGoldToast,
      dismissGoldToast,
      bellRingTrigger,
      latestArrivedDoubtId,
      clearLatestArrivedDoubtId,
      soundChimeEnabled,
      setSoundChimeEnabled: setSoundChimeEnabledState,
      liveDemoMode,
      setLiveDemoMode: setLiveDemoModeState,
      lastSubmittedTracker,
      clearLastSubmittedTracker,
      markNotificationRead,
      markAllNotificationsRead,
      acknowledgeNotification,
      acknowledgeDoubtNotifications,
    }),
    [
      state,
      toast,
      realtimeStatus,
      retryRealtime,
      queuedDoubts.length,
      retryQueuedDoubts,
      notifications,
      unreadNotificationCount,
      activeGoldToast,
      bellRingTrigger,
      latestArrivedDoubtId,
      soundChimeEnabled,
      liveDemoMode,
      lastSubmittedTracker,
    ]
  );

  return <ACSContext.Provider value={value}>{children}</ACSContext.Provider>;
};

export function useACS(): ACSContextValue {
  const ctx = useContext(ACSContext);
  if (!ctx) throw new Error('useACS must be used inside ACSProvider');
  return ctx;
}

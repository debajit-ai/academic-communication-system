import {
  DoubtDeliveryStatus,
  DoubtItem,
  NotificationRecord,
  RealtimeConnectionStatus,
  RoleView,
} from '../types/acs';

export interface SessionRequest {
  userId: string;
  name: string;
  role: RoleView;
  facultyId?: string;
}

export interface CreateServerDoubtPayload {
  courseId: string;
  category: DoubtItem['category'];
  lectureTopic: string;
  title: string;
  description: string;
  studentName?: string;
  priority?: 'normal' | 'urgent';
  autoResolved?: boolean;
  autoReplyAnswer?: string;
  resolutionNote?: string;
}

export interface CreateServerDoubtResponse {
  doubt: DoubtItem;
  notification: NotificationRecord;
  deliveryStatus: DoubtDeliveryStatus;
  deduplicated?: boolean;
}

export interface UnreadNotificationsResponse {
  notifications: NotificationRecord[];
  unreadCount: number;
}

async function apiJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function fetchSessionToken(req: SessionRequest): Promise<string> {
  const res = await apiJson<{ token: string }>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify(req),
  });
  return res.token;
}

export async function fetchServerDoubts(token: string): Promise<DoubtItem[]> {
  const res = await apiJson<{ doubts: DoubtItem[] }>('/api/doubts', { method: 'GET' }, token);
  return Array.isArray(res.doubts) ? res.doubts : [];
}

export async function createServerDoubt(
  token: string,
  payload: CreateServerDoubtPayload,
  idempotencyKey: string
): Promise<CreateServerDoubtResponse> {
  return apiJson<CreateServerDoubtResponse>(
    '/api/doubts',
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function patchServerDoubt(
  token: string,
  doubtId: string,
  patch: Partial<DoubtItem>
): Promise<DoubtItem> {
  const res = await apiJson<{ doubt: DoubtItem }>(
    `/api/doubts/${encodeURIComponent(doubtId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    token
  );
  return res.doubt;
}

export async function fetchUnreadNotifications(
  token: string
): Promise<UnreadNotificationsResponse> {
  return apiJson<UnreadNotificationsResponse>(
    '/api/notifications/unread',
    { method: 'GET' },
    token
  );
}

export async function markNotificationRead(
  token: string,
  notificationId: string
): Promise<NotificationRecord> {
  const res = await apiJson<{ notification: NotificationRecord }>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'POST' },
    token
  );
  return res.notification;
}

export async function markAllNotificationsRead(token: string): Promise<number> {
  const res = await apiJson<{ updatedCount: number }>(
    '/api/notifications/read-all',
    { method: 'POST' },
    token
  );
  return res.updatedCount;
}

export async function acknowledgeNotification(
  token: string,
  notificationId: string
): Promise<NotificationRecord> {
  const res = await apiJson<{ notification: NotificationRecord }>(
    `/api/notifications/${encodeURIComponent(notificationId)}/acknowledge`,
    { method: 'POST' },
    token
  );
  return res.notification;
}

export async function resetServerDemo(): Promise<void> {
  await apiJson<{ ok: boolean }>('/api/demo/reset', { method: 'POST' });
}

export interface SSEConnectionHandlers {
  onStatusChange: (status: RealtimeConnectionStatus) => void;
  onConnected?: () => void;
  onNotificationNew?: (payload: { notification: NotificationRecord; doubt?: DoubtItem }) => void;
  onNotificationUpdated?: (payload: { notification: NotificationRecord }) => void;
  onDoubtNew?: (payload: { doubt: DoubtItem }) => void;
  onDoubtStatus?: (payload: {
    doubtId: string;
    ticketCode: string;
    status: DoubtDeliveryStatus;
    doubt?: DoubtItem;
  }) => void;
}

export function subscribeRealtimeChannel(
  endpointUrl: string,
  handlers: SSEConnectionHandlers
): () => void {
  let closed = false;
  let es: EventSource | null = null;
  let retryTimer: number | null = null;
  let attempt = 0;
  let lastEventId = '';

  const clearRetry = () => {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const connect = () => {
    if (closed) return;
    clearRetry();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      handlers.onStatusChange('offline');
      return;
    }

    const sep = endpointUrl.includes('?') ? '&' : '?';
    const targetUrl = lastEventId
      ? `${endpointUrl}${sep}lastEventId=${encodeURIComponent(lastEventId)}`
      : endpointUrl;

    try {
      es = new EventSource(targetUrl);
    } catch {
      scheduleReconnect();
      return;
    }

    es.addEventListener('connected', () => {
      if (closed) return;
      attempt = 0;
      handlers.onStatusChange('connected');
      handlers.onConnected?.();
    });

    es.addEventListener('notification:new', (ev) => {
      if (closed) return;
      const msg = ev as MessageEvent<string>;
      if (msg.lastEventId) lastEventId = msg.lastEventId;
      try {
        const parsed = JSON.parse(msg.data) as {
          notification: NotificationRecord;
          doubt?: DoubtItem;
        };
        handlers.onNotificationNew?.(parsed);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('notification:updated', (ev) => {
      if (closed) return;
      const msg = ev as MessageEvent<string>;
      if (msg.lastEventId) lastEventId = msg.lastEventId;
      try {
        const parsed = JSON.parse(msg.data) as { notification: NotificationRecord };
        handlers.onNotificationUpdated?.(parsed);
      } catch {
        // ignore
      }
    });

    es.addEventListener('doubt:new', (ev) => {
      if (closed) return;
      const msg = ev as MessageEvent<string>;
      if (msg.lastEventId) lastEventId = msg.lastEventId;
      try {
        const parsed = JSON.parse(msg.data) as { doubt: DoubtItem };
        handlers.onDoubtNew?.(parsed);
      } catch {
        // ignore
      }
    });

    es.addEventListener('doubt:status', (ev) => {
      if (closed) return;
      const msg = ev as MessageEvent<string>;
      if (msg.lastEventId) lastEventId = msg.lastEventId;
      try {
        const parsed = JSON.parse(msg.data) as {
          doubtId: string;
          ticketCode: string;
          status: DoubtDeliveryStatus;
          doubt?: DoubtItem;
        };
        handlers.onDoubtStatus?.(parsed);
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      if (closed) return;
      es?.close();
      es = null;
      scheduleReconnect();
    };
  };

  const scheduleReconnect = () => {
    if (closed) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      handlers.onStatusChange('offline');
      return;
    }
    handlers.onStatusChange('reconnecting');
    const delay = Math.min(10_000, Math.round(900 * Math.pow(1.6, attempt) + Math.random() * 350));
    attempt += 1;
    clearRetry();
    retryTimer = window.setTimeout(connect, delay);
  };

  const handleOnline = () => {
    if (closed) return;
    attempt = 0;
    es?.close();
    es = null;
    handlers.onStatusChange('reconnecting');
    connect();
  };

  const handleOffline = () => {
    if (closed) return;
    es?.close();
    es = null;
    clearRetry();
    handlers.onStatusChange('offline');
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  handlers.onStatusChange('reconnecting');
  connect();

  return () => {
    closed = true;
    clearRetry();
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    es?.close();
    es = null;
  };
}

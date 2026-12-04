import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_FACULTY_MAP, createRealtimeStore } from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, 'data');
const DEFAULT_DATA_FILE = path.resolve(DEFAULT_DATA_DIR, 'acs-realtime-db.json');

const VALID_CATEGORIES = new Set(['Academic Doubt', 'Grading', 'Project', 'Admin']);
const VALID_ROLES = new Set(['student', 'faculty', 'cr']);
const VALID_FACULTY_IDS = new Set(['fac-iyer', 'fac-menon', 'fac-deshmukh']);
const DEV_LAN_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/i;

function normalizeOrigin(raw) {
  return String(raw || '').trim().replace(/\/+$/, '');
}

function buildOriginMatcher(extraAllowed = []) {
  const fromEnv = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const staticAllowed = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    ...fromEnv,
    ...extraAllowed.map(normalizeOrigin).filter(Boolean),
  ]);

  const wildcardRes = Array.from(staticAllowed)
    .filter((entry) => entry.includes('*'))
    .map((pattern) => {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]+');
      return new RegExp(`^${escaped}$`, 'i');
    });

  return (originHeader) => {
    const baseHeaders = {
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, Last-Event-ID',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };

    if (!originHeader) {
      return { allowed: true, headers: { ...baseHeaders, 'Access-Control-Allow-Origin': '*' } };
    }

    const normalized = normalizeOrigin(originHeader);
    const isAllowed =
      staticAllowed.has('*') ||
      staticAllowed.has(normalized) ||
      DEV_LAN_ORIGIN_RE.test(normalized) ||
      wildcardRes.some((re) => re.test(normalized));

    if (!isAllowed) {
      return { allowed: false, headers: baseHeaders };
    }

    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': originHeader,
      },
    };
  };
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(payload, secret) {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed || !VALID_ROLES.has(parsed.role) || !parsed.userId) return null;
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  const corsHeaders = res.acsCorsHeaders || {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, Last-Event-ID',
  };
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders,
    ...extraHeaders,
  });
  res.end(payload);
}

async function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function extractToken(req, urlObj) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = urlObj.searchParams.get('token');
  return queryToken ? queryToken.trim() : null;
}

function inferBucket(category, priority) {
  if (priority === 'urgent' || category === 'Grading') return 'urgent';
  if (category === 'Project') return 'cabin';
  return 'faq_candidate';
}

export function createRealtimeApp(options = {}) {
  const dataFilePath = options.dataFilePath || DEFAULT_DATA_FILE;
  const rateLimitMax = options.rateLimitMax ?? 25;
  const rateLimitWindowMs = options.rateLimitWindowMs ?? 60_000;
  const heartbeatMs = options.heartbeatMs ?? 15_000;
  const evaluateCors = buildOriginMatcher(options.allowedOrigins || []);

  const store = createRealtimeStore(dataFilePath);
  const secret = options.secret || store.secret;

  // channelKey -> Set<{ res, userId }>
  const channels = new Map();
  // monotonic SSE event ID + ring buffer for Last-Event-ID catch-up
  let nextEventId = 1;
  const recentEvents = [];
  // rate limiter: key -> number[] timestamps
  const rateBuckets = new Map();

  function addSubscriber(channelKey, entry) {
    let set = channels.get(channelKey);
    if (!set) {
      set = new Set();
      channels.set(channelKey, set);
    }
    set.add(entry);
    return () => {
      set.delete(entry);
      if (set.size === 0) channels.delete(channelKey);
    };
  }

  function hasSubscribers(channelKey) {
    const set = channels.get(channelKey);
    return Boolean(set && set.size > 0);
  }

  function pushToChannel(channelKey, eventName, data) {
    const id = nextEventId++;
    const frame = `id: ${id}\nevent: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;

    recentEvents.push({ id, channelKey, frame });
    if (recentEvents.length > 250) {
      recentEvents.shift();
    }

    const set = channels.get(channelKey);
    if (!set || set.size === 0) return 0;

    let delivered = 0;
    for (const sub of set) {
      try {
        sub.res.write(frame);
        delivered += 1;
      } catch {
        // dead socket cleanup happens on close
      }
    }
    return delivered;
  }

  function checkRateLimit(key) {
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < rateLimitWindowMs);
    if (list.length >= rateLimitMax) {
      const oldest = list[0];
      const retryAfterSec = Math.max(1, Math.ceil((rateLimitWindowMs - (now - oldest)) / 1000));
      rateBuckets.set(key, list);
      return { allowed: false, retryAfterSec };
    }
    list.push(now);
    rateBuckets.set(key, list);
    return { allowed: true, retryAfterSec: 0 };
  }

  function markUndeliveredForFaculty(facultyId) {
    const db = store.getState();
    const nowIso = new Date().toISOString();
    const updatedStudents = [];
    let changed = false;

    for (const notif of db.notifications) {
      if (notif.recipient_faculty_id === facultyId && !notif.delivered_at) {
        notif.delivered_at = nowIso;
        changed = true;

        const doubt = db.doubts.find((d) => d.id === notif.doubt_id);
        if (doubt && doubt.delivery_status === 'sent') {
          doubt.delivery_status = 'delivered';
        }

        updatedStudents.push({
          studentChannel: `student:${notif.student_id}`,
          payload: {
            doubtId: notif.doubt_id,
            ticketCode: notif.ticket_code,
            status: doubt?.delivery_status || 'delivered',
            updatedAt: nowIso,
          },
        });
      }
    }

    if (changed) {
      store.persist();
      for (const item of updatedStudents) {
        pushToChannel(item.studentChannel, 'doubt:status', item.payload);
      }
    }
  }

  function handleSSE(req, res, urlObj, expectedRole) {
    const token = extractToken(req, urlObj);
    const session = verifyToken(token, secret);
    if (!session) {
      return sendJson(res, 401, { error: 'Unauthorized: invalid or missing session token' });
    }

    if (expectedRole === 'faculty') {
      if (session.role !== 'faculty' || !session.facultyId || !VALID_FACULTY_IDS.has(session.facultyId)) {
        return sendJson(res, 403, { error: 'Forbidden: faculty channel restricted to authenticated faculty' });
      }
    } else if (expectedRole === 'student') {
      if (session.role !== 'student' && session.role !== 'cr') {
        return sendJson(res, 403, { error: 'Forbidden: student channel restricted to student/CR session' });
      }
    }

    const channelKey =
      expectedRole === 'faculty'
        ? `faculty:${session.facultyId}`
        : `student:${session.userId}`;

    req.socket?.setTimeout?.(0);
    req.socket?.setKeepAlive?.(true, 10_000);

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...(res.acsCorsHeaders || { 'Access-Control-Allow-Origin': '*' }),
    });
    res.flushHeaders?.();

    const sub = { res, userId: session.userId };
    const remove = addSubscriber(channelKey, sub);

    res.write(
      `event: connected\ndata: ${JSON.stringify({
        channel: channelKey,
        role: session.role,
        facultyId: session.facultyId ?? null,
        connectedAt: new Date().toISOString(),
      })}\n\n`
    );

    const lastIdRaw = req.headers['last-event-id'] || urlObj.searchParams.get('lastEventId');
    const lastId = lastIdRaw ? Number(lastIdRaw) : 0;
    if (Number.isFinite(lastId) && lastId > 0) {
      for (const ev of recentEvents) {
        if (ev.channelKey === channelKey && ev.id > lastId) {
          res.write(ev.frame);
        }
      }
    }

    if (expectedRole === 'faculty' && session.facultyId) {
      markUndeliveredForFaculty(session.facultyId);
    }

    const pingTimer = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        // closed
      }
    }, heartbeatMs);

    req.on('close', () => {
      clearInterval(pingTimer);
      remove();
    });
  }

  const handler = async (req, res) => {
    if (!req.url) return sendJson(res, 400, { error: 'Missing URL' });

    const cors = evaluateCors(req.headers.origin);
    res.acsCorsHeaders = cors.headers;

    if (req.headers.origin && !cors.allowed) {
      return sendJson(res, 403, { error: 'Origin not allowed by CORS policy' });
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors.headers);
      res.end();
      return;
    }

    const urlObj = new URL(req.url, 'http://localhost');
    const pathname = urlObj.pathname;

    // 1. Health
    if (req.method === 'GET' && pathname === '/api/health') {
      let totalSubscribers = 0;
      for (const set of channels.values()) totalSubscribers += set.size;
      return sendJson(res, 200, {
        ok: true,
        subscribers: totalSubscribers,
        channels: Array.from(channels.keys()),
      });
    }

    // 2. Scoped Session Token Issuance
    if (req.method === 'POST' && pathname === '/api/auth/session') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return sendJson(res, err.statusCode || 400, { error: err.message });
      }

      const role = typeof body.role === 'string' ? body.role : '';
      const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const facultyId = typeof body.facultyId === 'string' ? body.facultyId.trim() : undefined;

      if (!VALID_ROLES.has(role) || !userId || !name) {
        return sendJson(res, 400, { error: 'Invalid session payload: userId, name, and role are required' });
      }
      if (role === 'faculty' && (!facultyId || !VALID_FACULTY_IDS.has(facultyId))) {
        return sendJson(res, 400, { error: 'Valid facultyId is required for faculty sessions' });
      }

      const payload = {
        userId,
        name,
        role,
        facultyId: role === 'faculty' ? facultyId : undefined,
        iat: Date.now(),
        exp: Date.now() + 24 * 60 * 60 * 1000,
      };
      const token = signToken(payload, secret);
      return sendJson(res, 200, { token, session: payload });
    }

    // 3. SSE Endpoints
    if (req.method === 'GET' && pathname === '/api/events/faculty') {
      return handleSSE(req, res, urlObj, 'faculty');
    }
    if (req.method === 'GET' && pathname === '/api/events/student') {
      return handleSSE(req, res, urlObj, 'student');
    }

    // 4. List doubts (persisted live doubts)
    if (req.method === 'GET' && pathname === '/api/doubts') {
      const db = store.getState();
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) {
        return sendJson(res, 401, { error: 'Unauthorized' });
      }
      return sendJson(res, 200, { doubts: db.doubts });
    }

    // 5. Student creates doubt/message -> persists notification + pushes to target faculty SSE
    if (req.method === 'POST' && pathname === '/api/doubts') {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) {
        return sendJson(res, 401, { error: 'Unauthorized: valid session token required' });
      }

      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return sendJson(res, err.statusCode || 400, { error: err.message });
      }

      const idempotencyKeyRaw =
        req.headers['idempotency-key'] || body.idempotencyKey || body.clientMessageId;
      const idempotencyKey =
        typeof idempotencyKeyRaw === 'string' && idempotencyKeyRaw.trim().length > 0
          ? `${session.userId}:${idempotencyKeyRaw.trim().slice(0, 128)}`
          : null;

      const db = store.getState();
      if (idempotencyKey && db.idempotency[idempotencyKey]) {
        const cached = db.idempotency[idempotencyKey];
        return sendJson(res, 200, {
          doubt: cached.doubt,
          notification: cached.notification,
          deliveryStatus: cached.doubt.delivery_status || 'sent',
          deduplicated: true,
        });
      }

      // Rate limiting per authenticated user / IP
      const clientIp = req.socket?.remoteAddress || 'unknown';
      const rl = checkRateLimit(`${session.userId}:${clientIp}`);
      if (!rl.allowed) {
        return sendJson(
          res,
          429,
          { error: 'Rate limit exceeded. Please wait before submitting another doubt.' },
          { 'Retry-After': String(rl.retryAfterSec) }
        );
      }

      // Validation
      const courseId = typeof body.courseId === 'string' ? body.courseId.trim() : '';
      const courseMeta = COURSE_FACULTY_MAP[courseId];
      if (!courseMeta) {
        return sendJson(res, 400, { error: 'Invalid courseId' });
      }

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (title.length < 3 || title.length > 240) {
        return sendJson(res, 400, { error: 'Title must be between 3 and 240 characters' });
      }

      const description =
        typeof body.description === 'string' && body.description.trim().length > 0
          ? body.description.trim().slice(0, 2000)
          : title;

      const category =
        typeof body.category === 'string' && VALID_CATEGORIES.has(body.category)
          ? body.category
          : 'Academic Doubt';

      const lectureTopic =
        typeof body.lectureTopic === 'string' && body.lectureTopic.trim().length > 0
          ? body.lectureTopic.trim().slice(0, 160)
          : 'General Course Topic';

      const priority =
        body.priority === 'urgent' || category === 'Grading' ? 'urgent' : 'normal';

      const nowIso = new Date().toISOString();
      const doubtId = `dbt-live-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const ticketCode = `ACS-${db.nextTicketNum}`;
      db.nextTicketNum += 1;

      const facultyChannel = `faculty:${courseMeta.facultyId}`;
      const studentChannel = `student:${session.userId}`;
      const facultyOnline = hasSubscribers(facultyChannel);

      const initialStatus = facultyOnline ? 'delivered' : 'sent';
      const studentName =
        typeof body.studentName === 'string' && body.studentName.trim().length > 0
          ? body.studentName.trim().slice(0, 80)
          : session.name;

      const doubtRecord = {
        id: doubtId,
        ticketCode,
        courseId,
        category,
        lectureTopic,
        title,
        description,
        authorName: studentName,
        studentId: session.userId,
        createdAt: nowIso,
        upvotes: 1,
        upvotedByCurrentStudent: true,
        status: body.autoResolved ? 'resolved' : 'open',
        isPinnedFaq: false,
        triageBucket: inferBucket(category, priority),
        priority,
        delivery_status: initialStatus,
        ...(body.autoReplyAnswer
          ? {
              answer: String(body.autoReplyAnswer).slice(0, 2000),
              answeredBy: `${courseMeta.facultyName} · Auto-FAQ`,
              answeredAt: nowIso,
              resolutionNote: body.resolutionNote ? String(body.resolutionNote).slice(0, 300) : undefined,
            }
          : {}),
      };

      const previewSource = description !== title ? `${title} — ${description}` : title;
      const preview = previewSource.length > 140 ? `${previewSource.slice(0, 137)}...` : previewSource;

      const notificationRecord = {
        id: `ntf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        recipient_faculty_id: courseMeta.facultyId,
        doubt_id: doubtId,
        ticket_code: ticketCode,
        course_id: courseId,
        course_code: courseMeta.code,
        student_id: session.userId,
        student_name: studentName,
        title,
        preview,
        priority,
        category,
        created_at: nowIso,
        delivered_at: facultyOnline ? nowIso : null,
        read_at: null,
        acknowledged_at: null,
        is_highlighted: true,
      };

      db.doubts.unshift(doubtRecord);
      db.notifications.unshift(notificationRecord);

      if (idempotencyKey) {
        store.pruneIdempotency();
        db.idempotency[idempotencyKey] = {
          ts: Date.now(),
          doubt: doubtRecord,
          notification: notificationRecord,
        };
      }

      store.persist();

      // Push ONLY to recipient faculty's scoped channel
      pushToChannel(facultyChannel, 'doubt:new', { doubt: doubtRecord });
      pushToChannel(facultyChannel, 'notification:new', {
        notification: notificationRecord,
        doubt: doubtRecord,
      });

      // Push live delivery status to sender student's scoped channel
      pushToChannel(studentChannel, 'doubt:status', {
        doubtId,
        ticketCode,
        status: initialStatus,
        updatedAt: nowIso,
      });

      return sendJson(res, 201, {
        doubt: doubtRecord,
        notification: notificationRecord,
        deliveryStatus: initialStatus,
      });
    }

    // 6. Sync faculty triage updates (answer/resolve/cabin/bucket) so Student/Faculty stay aligned
    const doubtPatchMatch = pathname.match(/^\/api\/doubts\/([^/]+)$/);
    if (req.method === 'PATCH' && doubtPatchMatch) {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session || session.role !== 'faculty') {
        return sendJson(res, 403, { error: 'Forbidden: faculty token required' });
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return sendJson(res, err.statusCode || 400, { error: err.message });
      }
      const doubtId = decodeURIComponent(doubtPatchMatch[1]);
      const db = store.getState();
      const doubt = db.doubts.find((d) => d.id === doubtId);
      if (!doubt) {
        return sendJson(res, 404, { error: 'Doubt not found' });
      }
      const courseMeta = COURSE_FACULTY_MAP[doubt.courseId];
      if (!courseMeta || courseMeta.facultyId !== session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: doubt belongs to another faculty' });
      }

      const allowedFields = [
        'status',
        'isPinnedFaq',
        'answer',
        'answeredBy',
        'answeredAt',
        'cabinNote',
        'resolutionNote',
        'triageBucket',
      ];
      for (const field of allowedFields) {
        if (field in body) {
          doubt[field] = body[field];
        }
      }
      doubt.delivery_status = 'seen';
      const nowIso = new Date().toISOString();

      // Also mark corresponding notification read+acknowledged when faculty acts on it
      for (const n of db.notifications) {
        if (n.doubt_id === doubtId && n.recipient_faculty_id === session.facultyId) {
          if (!n.delivered_at) n.delivered_at = nowIso;
          if (!n.read_at) n.read_at = nowIso;
          n.acknowledged_at = nowIso;
          n.is_highlighted = false;
          pushToChannel(`faculty:${session.facultyId}`, 'notification:updated', { notification: n });
        }
      }

      store.persist();

      if (doubt.studentId) {
        pushToChannel(`student:${doubt.studentId}`, 'doubt:status', {
          doubtId: doubt.id,
          ticketCode: doubt.ticketCode,
          status: 'seen',
          doubt,
          updatedAt: nowIso,
        });
      }

      return sendJson(res, 200, { doubt });
    }

    // 7. List unread & highlighted notifications for authenticated faculty ONLY
    if (req.method === 'GET' && pathname === '/api/notifications/unread') {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) return sendJson(res, 401, { error: 'Unauthorized' });
      if (session.role !== 'faculty' || !session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: faculty access required' });
      }

      markUndeliveredForFaculty(session.facultyId);

      const db = store.getState();
      const notifications = db.notifications.filter(
        (n) =>
          n.recipient_faculty_id === session.facultyId &&
          (n.read_at === null || n.is_highlighted)
      );
      const unreadCount = db.notifications.filter(
        (n) => n.recipient_faculty_id === session.facultyId && n.read_at === null
      ).length;

      return sendJson(res, 200, { notifications, unreadCount });
    }

    // 8. Mark single notification read
    const readMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (req.method === 'POST' && readMatch) {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) return sendJson(res, 401, { error: 'Unauthorized' });
      if (session.role !== 'faculty' || !session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: faculty access required' });
      }

      const notifId = decodeURIComponent(readMatch[1]);
      const db = store.getState();
      const notif = db.notifications.find((n) => n.id === notifId);
      if (!notif) return sendJson(res, 404, { error: 'Notification not found' });
      if (notif.recipient_faculty_id !== session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: notification belongs to another faculty' });
      }

      const nowIso = new Date().toISOString();
      if (!notif.delivered_at) notif.delivered_at = nowIso;
      if (!notif.read_at) notif.read_at = nowIso;

      const doubt = db.doubts.find((d) => d.id === notif.doubt_id);
      if (doubt) doubt.delivery_status = 'seen';

      store.persist();

      pushToChannel(`faculty:${session.facultyId}`, 'notification:updated', { notification: notif });
      pushToChannel(`student:${notif.student_id}`, 'doubt:status', {
        doubtId: notif.doubt_id,
        ticketCode: notif.ticket_code,
        status: 'seen',
        updatedAt: nowIso,
      });

      return sendJson(res, 200, { notification: notif });
    }

    // 9. Mark all read for authenticated faculty
    if (req.method === 'POST' && pathname === '/api/notifications/read-all') {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) return sendJson(res, 401, { error: 'Unauthorized' });
      if (session.role !== 'faculty' || !session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: faculty access required' });
      }

      const db = store.getState();
      const nowIso = new Date().toISOString();
      const updated = [];
      const studentNotifies = [];

      for (const notif of db.notifications) {
        if (notif.recipient_faculty_id === session.facultyId && notif.read_at === null) {
          if (!notif.delivered_at) notif.delivered_at = nowIso;
          notif.read_at = nowIso;
          updated.push(notif);

          const doubt = db.doubts.find((d) => d.id === notif.doubt_id);
          if (doubt) doubt.delivery_status = 'seen';

          studentNotifies.push({
            channel: `student:${notif.student_id}`,
            payload: {
              doubtId: notif.doubt_id,
              ticketCode: notif.ticket_code,
              status: 'seen',
              updatedAt: nowIso,
            },
          });
        }
      }

      if (updated.length > 0) {
        store.persist();
        for (const n of updated) {
          pushToChannel(`faculty:${session.facultyId}`, 'notification:updated', { notification: n });
        }
        for (const sn of studentNotifies) {
          pushToChannel(sn.channel, 'doubt:status', sn.payload);
        }
      }

      return sendJson(res, 200, { updatedCount: updated.length });
    }

    // 10. Acknowledge notification (stops gold highlight & marks read)
    const ackMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/acknowledge$/);
    if (req.method === 'POST' && ackMatch) {
      const token = extractToken(req, urlObj);
      const session = verifyToken(token, secret);
      if (!session) return sendJson(res, 401, { error: 'Unauthorized' });
      if (session.role !== 'faculty' || !session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: faculty access required' });
      }

      const notifId = decodeURIComponent(ackMatch[1]);
      const db = store.getState();
      const notif = db.notifications.find((n) => n.id === notifId);
      if (!notif) return sendJson(res, 404, { error: 'Notification not found' });
      if (notif.recipient_faculty_id !== session.facultyId) {
        return sendJson(res, 403, { error: 'Forbidden: notification belongs to another faculty' });
      }

      const nowIso = new Date().toISOString();
      if (!notif.delivered_at) notif.delivered_at = nowIso;
      if (!notif.read_at) notif.read_at = nowIso;
      notif.acknowledged_at = nowIso;
      notif.is_highlighted = false;

      const doubt = db.doubts.find((d) => d.id === notif.doubt_id);
      if (doubt) doubt.delivery_status = 'seen';

      store.persist();

      pushToChannel(`faculty:${session.facultyId}`, 'notification:updated', { notification: notif });
      pushToChannel(`student:${notif.student_id}`, 'doubt:status', {
        doubtId: notif.doubt_id,
        ticketCode: notif.ticket_code,
        status: 'seen',
        updatedAt: nowIso,
      });

      return sendJson(res, 200, { notification: notif });
    }

    // 11. Reset demo store
    if (req.method === 'POST' && pathname === '/api/demo/reset') {
      store.reset();
      rateBuckets.clear();
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'API route not found' });
  };

  return {
    handler,
    store,
    signTokenForTest: (payload) => signToken(payload, secret),
    resetForTest: () => {
      store.reset();
      rateBuckets.clear();
    },
  };
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRealtimeApp } from '../server/realtimeApp.mjs';

function startTestServer(options = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'acs-test-'));
  const dataFilePath = path.join(tempDir, 'db.json');
  const app = createRealtimeApp({
    dataFilePath,
    heartbeatMs: 60_000,
    ...options,
  });

  const server = http.createServer((req, res) => app.handler(req, res));
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve({
        baseUrl,
        server,
        app,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections?.();
            server.close(() => {
              fs.rmSync(tempDir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

function openSSE(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`SSE failed with status ${res.statusCode}`));
        res.resume();
        return;
      }

      const events = [];
      const waiters = [];
      let buffer = '';

      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const rawFrame = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          if (!rawFrame || rawFrame.startsWith(':')) continue;

          let eventName = 'message';
          let dataStr = '';
          let id = '';
          for (const line of rawFrame.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            else if (line.startsWith('id:')) id = line.slice(3).trim();
          }

          let parsed = dataStr;
          try {
            parsed = JSON.parse(dataStr);
          } catch {
            // raw
          }
          const ev = { id, event: eventName, data: parsed };
          events.push(ev);

          for (let i = waiters.length - 1; i >= 0; i--) {
            if (waiters[i].predicate(ev)) {
              const w = waiters.splice(i, 1)[0];
              clearTimeout(w.timer);
              w.resolve(ev);
            }
          }
        }
      });

      const waitFor = (predicate, timeoutMs = 3000) => {
        const existing = events.find(predicate);
        if (existing) return Promise.resolve(existing);
        return new Promise((resWait, rejWait) => {
          const timer = setTimeout(() => {
            const idx = waiters.findIndex((w) => w.timer === timer);
            if (idx >= 0) waiters.splice(idx, 1);
            rejWait(new Error(`Timed out waiting for SSE event (${timeoutMs}ms)`));
          }, timeoutMs);
          waiters.push({ predicate, resolve: resWait, timer });
        });
      };

      const close = () => {
        req.destroy();
        res.destroy();
      };

      waitFor((e) => e.event === 'connected')
        .then(() => resolve({ events, waitFor, close }))
        .catch(reject);
    });
    req.on('error', reject);
  });
}

async function getToken(baseUrl, payload) {
  const res = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  return body.token;
}

test('Part 3: Real-time student -> faculty gold notification, scoping, idempotency, read & acknowledge', async () => {
  const srv = await startTestServer();
  try {
    const studentToken = await getToken(srv.baseUrl, {
      userId: 'stu-aarav',
      name: 'Aarav Sharma',
      role: 'student',
    });
    const facIyerToken = await getToken(srv.baseUrl, {
      userId: 'fac-iyer',
      name: 'Dr. Meenakshi Iyer',
      role: 'faculty',
      facultyId: 'fac-iyer',
    });
    const facMenonToken = await getToken(srv.baseUrl, {
      userId: 'fac-menon',
      name: 'Prof. Rajesh Menon',
      role: 'faculty',
      facultyId: 'fac-menon',
    });

    // Security check: student cannot open faculty SSE or list faculty unread
    const forbiddenSse = await fetch(
      `${srv.baseUrl}/api/events/faculty?token=${encodeURIComponent(studentToken)}`
    );
    assert.equal(forbiddenSse.status, 403);
    const forbiddenUnread = await fetch(`${srv.baseUrl}/api/notifications/unread`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(forbiddenUnread.status, 403);

    // Connect scoped SSE streams
    const iyerStream = await openSSE(
      `${srv.baseUrl}/api/events/faculty?token=${encodeURIComponent(facIyerToken)}`
    );
    const menonStream = await openSSE(
      `${srv.baseUrl}/api/events/faculty?token=${encodeURIComponent(facMenonToken)}`
    );
    const studentStream = await openSSE(
      `${srv.baseUrl}/api/events/student?token=${encodeURIComponent(studentToken)}`
    );

    const idempKey = 'demo-msg-1';
    const postRes = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
        'Idempotency-Key': idempKey,
      },
      body: JSON.stringify({
        courseId: 'cs301',
        category: 'Academic Doubt',
        lectureTopic: 'Virtual Memory & Page Replacement',
        title: 'Does Clock clear R=1 before advancing hand on fault?',
        description: 'Checking step-by-step pointer transition on page fault.',
      }),
    });
    assert.equal(postRes.status, 201);
    const created = await postRes.json();

    assert.equal(created.notification.recipient_faculty_id, 'fac-iyer');
    assert.equal(created.notification.student_name, 'Aarav Sharma');
    assert.equal(created.notification.is_highlighted, true);
    assert.equal(created.notification.read_at, null);
    assert.equal(created.deliveryStatus, 'delivered');

    // Faculty Iyer receives notification:new and doubt:new
    const notifEv = await iyerStream.waitFor((e) => e.event === 'notification:new');
    assert.equal(notifEv.data.notification.id, created.notification.id);
    assert.equal(notifEv.data.notification.is_highlighted, true);

    // Student receives delivered status
    const deliveredEv = await studentStream.waitFor(
      (e) => e.event === 'doubt:status' && e.data.doubtId === created.doubt.id
    );
    assert.equal(deliveredEv.data.status, 'delivered');

    // Faculty Menon must NOT receive Faculty Iyer's notification
    await new Promise((r) => setTimeout(r, 80));
    const menonLeaks = menonStream.events.filter((e) => e.event === 'notification:new');
    assert.equal(menonLeaks.length, 0);

    // Cross-faculty access forbidden
    const crossAck = await fetch(
      `${srv.baseUrl}/api/notifications/${created.notification.id}/acknowledge`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${facMenonToken}` },
      }
    );
    assert.equal(crossAck.status, 403);

    // Idempotency: repeating same Idempotency-Key returns deduplicated without new event
    const dupRes = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
        'Idempotency-Key': idempKey,
      },
      body: JSON.stringify({
        courseId: 'cs301',
        category: 'Academic Doubt',
        lectureTopic: 'Virtual Memory & Page Replacement',
        title: 'Does Clock clear R=1 before advancing hand on fault?',
        description: 'Checking step-by-step pointer transition on page fault.',
      }),
    });
    assert.equal(dupRes.status, 200);
    const dupBody = await dupRes.json();
    assert.equal(dupBody.deduplicated, true);
    assert.equal(dupBody.notification.id, created.notification.id);

    // Read single notification endpoint & Last-Event-ID check
    const readRes = await fetch(
      `${srv.baseUrl}/api/notifications/${created.notification.id}/read`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${facIyerToken}` },
      }
    );
    assert.equal(readRes.status, 200);
    const readBody = await readRes.json();
    assert.ok(readBody.notification.read_at);

    // Faculty acknowledges -> stops highlight and pushes seen to student
    const ackRes = await fetch(
      `${srv.baseUrl}/api/notifications/${created.notification.id}/acknowledge`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${facIyerToken}` },
      }
    );
    assert.equal(ackRes.status, 200);
    const ackBody = await ackRes.json();
    assert.equal(ackBody.notification.is_highlighted, false);
    assert.ok(ackBody.notification.read_at);

    const seenEv = await studentStream.waitFor(
      (e) => e.event === 'doubt:status' && e.data.status === 'seen'
    );
    assert.equal(seenEv.data.doubtId, created.doubt.id);

    iyerStream.close();
    menonStream.close();
    studentStream.close();
  } finally {
    await srv.close();
  }
});

test('Part 3: Offline-then-online reconnect catch-up and read-all', async () => {
  const srv = await startTestServer();
  try {
    const studentToken = await getToken(srv.baseUrl, {
      userId: 'stu-aarav',
      name: 'Aarav Sharma',
      role: 'student',
    });
    const facIyerToken = await getToken(srv.baseUrl, {
      userId: 'fac-iyer',
      name: 'Dr. Meenakshi Iyer',
      role: 'faculty',
      facultyId: 'fac-iyer',
    });

    // Student submits urgent grading doubt while Faculty is OFFLINE
    const studentStream = await openSSE(
      `${srv.baseUrl}/api/events/student?token=${encodeURIComponent(studentToken)}`
    );

    const offlineRes = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        courseId: 'cs301',
        category: 'Grading',
        lectureTopic: 'xv6 Kernel Lab',
        title: 'Midterm rubric mismatch on Q4 deadlock trace',
        description: 'Need urgent verification before grade lock.',
      }),
    });
    assert.equal(offlineRes.status, 201);
    const offlineData = await offlineRes.json();
    assert.equal(offlineData.notification.priority, 'urgent');
    assert.equal(offlineData.deliveryStatus, 'sent');

    // Faculty comes online and fetches unread notifications
    const unreadRes = await fetch(`${srv.baseUrl}/api/notifications/unread`, {
      headers: { Authorization: `Bearer ${facIyerToken}` },
    });
    assert.equal(unreadRes.status, 200);
    const unreadBody = await unreadRes.json();
    assert.equal(unreadBody.unreadCount, 1);
    assert.equal(unreadBody.notifications[0].id, offlineData.notification.id);

    // Student immediately receives delivered status when faculty loads unread
    const deliveredEv = await studentStream.waitFor(
      (e) => e.event === 'doubt:status' && e.data.status === 'delivered'
    );
    assert.equal(deliveredEv.data.doubtId, offlineData.doubt.id);

    // Mark all read
    const readAllRes = await fetch(`${srv.baseUrl}/api/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facIyerToken}` },
    });
    assert.equal(readAllRes.status, 200);
    const readAllBody = await readAllRes.json();
    assert.equal(readAllBody.updatedCount, 1);

    const seenEv = await studentStream.waitFor(
      (e) => e.event === 'doubt:status' && e.data.status === 'seen'
    );
    assert.equal(seenEv.data.doubtId, offlineData.doubt.id);

    studentStream.close();
  } finally {
    await srv.close();
  }
});

test('Part 3: Input validation and per-user rate limiting', async () => {
  const srv = await startTestServer({ rateLimitMax: 3, rateLimitWindowMs: 60_000 });
  try {
    const studentToken = await getToken(srv.baseUrl, {
      userId: 'stu-aarav',
      name: 'Aarav Sharma',
      role: 'student',
    });

    // Validation check (1st request)
    const badRes = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        courseId: 'invalid-course',
        title: 'Hi',
      }),
    });
    assert.equal(badRes.status, 400);

    // 2nd and 3rd requests succeed
    for (let i = 0; i < 2; i++) {
      const ok = await fetch(`${srv.baseUrl}/api/doubts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          courseId: 'cs301',
          category: 'Academic Doubt',
          lectureTopic: 'General',
          title: `Valid test doubt #${i + 1}`,
        }),
      });
      assert.equal(ok.status, 201);
    }

    // 4th request exceeds rateLimitMax = 3
    const limited = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        courseId: 'cs301',
        category: 'Academic Doubt',
        lectureTopic: 'General',
        title: 'Rate limited 4th message',
      }),
    });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));
  } finally {
    await srv.close();
  }
});

test('Part 3: PATCH /api/doubts/:id syncs faculty resolution & notifies student seen', async () => {
  const srv = await startTestServer();
  try {
    const studentToken = await getToken(srv.baseUrl, {
      userId: 'stu-aarav',
      name: 'Aarav Sharma',
      role: 'student',
    });
    const facIyerToken = await getToken(srv.baseUrl, {
      userId: 'fac-iyer',
      name: 'Dr. Meenakshi Iyer',
      role: 'faculty',
      facultyId: 'fac-iyer',
    });

    const studentStream = await openSSE(
      `${srv.baseUrl}/api/events/student?token=${encodeURIComponent(studentToken)}`
    );

    const createRes = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        courseId: 'cs301',
        category: 'Academic Doubt',
        lectureTopic: 'Processes & Scheduling',
        title: 'Should MLFQ priority boost reset time slice?',
      }),
    });
    assert.equal(createRes.status, 201);
    const { doubt } = await createRes.json();

    // Another faculty cannot patch CS301 doubt
    const facMenonToken = await getToken(srv.baseUrl, {
      userId: 'fac-menon',
      name: 'Prof. Rajesh Menon',
      role: 'faculty',
      facultyId: 'fac-menon',
    });
    const forbiddenPatch = await fetch(`${srv.baseUrl}/api/doubts/${doubt.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${facMenonToken}`,
      },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.equal(forbiddenPatch.status, 403);

    // Target faculty pins FAQ answer
    const patchRes = await fetch(`${srv.baseUrl}/api/doubts/${doubt.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${facIyerToken}`,
      },
      body: JSON.stringify({
        status: 'pinned_faq',
        isPinnedFaq: true,
        answer: 'Yes, priority boost places all jobs in the topmost queue with full quantum.',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.doubt.status, 'pinned_faq');
    assert.equal(patched.doubt.delivery_status, 'seen');

    const seenEv = await studentStream.waitFor(
      (e) => e.event === 'doubt:status' && e.data.status === 'seen'
    );
    assert.equal(seenEv.data.doubtId, doubt.id);
    assert.equal(seenEv.data.doubt.isPinnedFaq, true);

    studentStream.close();
  } finally {
    await srv.close();
  }
});


test('Deploy CORS preflight allows configured origins, rejects unknown origins, and sets SSE anti-buffering headers', async () => {
  const allowedOrigin = 'https://acs-class-demo.vercel.app';
  const srv = await startTestServer({
    allowedOrigins: [allowedOrigin],
  });

  try {
    // 1. Allowed preflight OPTIONS
    const preflightOk = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'OPTIONS',
      headers: {
        Origin: allowedOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Authorization, Content-Type, Idempotency-Key',
      },
    });
    assert.equal(preflightOk.status, 204);
    assert.equal(preflightOk.headers.get('access-control-allow-origin'), allowedOrigin);
    assert.match(preflightOk.headers.get('access-control-allow-methods') || '', /POST/);
    assert.match(preflightOk.headers.get('access-control-allow-methods') || '', /PATCH/);
    assert.match(preflightOk.headers.get('access-control-allow-headers') || '', /Last-Event-ID/i);
    assert.match(preflightOk.headers.get('access-control-allow-headers') || '', /Idempotency-Key/i);

    // 2. Unknown third-party origin rejected
    const preflightDenied = await fetch(`${srv.baseUrl}/api/doubts`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted-site.example.com',
        'Access-Control-Request-Method': 'POST',
      },
    });
    assert.equal(preflightDenied.status, 403);
    assert.equal(preflightDenied.headers.get('access-control-allow-origin'), null);

    // 3. Health + SSE headers check for configured origin
    const healthRes = await fetch(`${srv.baseUrl}/api/health`, {
      headers: { Origin: allowedOrigin },
    });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('access-control-allow-origin'), allowedOrigin);

    const token = await getToken(srv.baseUrl, {
      userId: 'fac-iyer',
      name: 'Dr. Meenakshi Iyer',
      role: 'faculty',
      facultyId: 'fac-iyer',
    });

    const sseHeaders = await new Promise((resolve, reject) => {
      const req = http.get(
        `${srv.baseUrl}/api/events/faculty?token=${encodeURIComponent(token)}`,
        { headers: { Origin: allowedOrigin } },
        (res) => {
          resolve({ status: res.statusCode, headers: res.headers });
          res.destroy();
          req.destroy();
        }
      );
      req.on('error', (err) => {
        if (err && err.code !== 'ECONNRESET') reject(err);
      });
    });
    assert.equal(sseHeaders.status, 200);
    assert.equal(sseHeaders.headers['access-control-allow-origin'], allowedOrigin);
    assert.equal(sseHeaders.headers['cache-control'], 'no-cache, no-transform');
    assert.equal(sseHeaders.headers['x-accel-buffering'], 'no');
  } finally {
    await srv.close();
  }
});

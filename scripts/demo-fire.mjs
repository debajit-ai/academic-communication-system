#!/usr/bin/env node
/**
 * ACS Live Classroom Rehearsal Trigger
 * Waits 5 seconds (with countdown) and submits a live urgent student doubt
 * targeting Faculty (Prof. M. Iyer / CS301 by default) so you can rehearse
 * the gold notification toast, bell chime, Triage Board highlight, and Live Demo Mode.
 *
 * Usage:
 *   npm run demo:fire
 *   node scripts/demo-fire.mjs --delay 3 --course cs301 --url http://localhost:5173
 */

const CANDIDATE_URLS = [
  process.env.ACS_API_BASE_URL,
  process.env.VITE_API_BASE_URL,
  process.env.ACS_URL,
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:8787',
]
  .filter(Boolean)
  .map((u) => String(u).trim().replace(/\/+$/, ''));

const SAMPLE_DOUBTS = [
  {
    courseId: 'cs301',
    category: 'Grading',
    lectureTopic: 'Virtual Memory & Page Replacement',
    title: 'Clock algorithm: clear R=1 before or after advancing the hand on Quiz 4?',
    description:
      'Half of row 3 is stuck on whether a hit keeps R=1 while a page fault clears R=1 as the hand advances. Can you clarify before the quiz opens?',
    priority: 'urgent',
  },
  {
    courseId: 'cs301',
    category: 'Academic Doubt',
    lectureTopic: 'POSIX Semaphores & Deadlocks',
    title: 'Why does sem_post from another thread work when mutex unlock fails with EPERM?',
    description:
      'Testing Lab 3 Producer-Consumer under strict error-checking mutexes and hitting EPERM when signalling across worker threads.',
    priority: 'urgent',
  },
];

function parseArgs(argv) {
  const args = { delaySec: 5, course: 'cs301', student: 'Aarav Sharma', url: null };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--delay' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed >= 0) args.delaySec = parsed;
      i += 1;
    } else if (flag === '--course' && argv[i + 1]) {
      args.course = argv[i + 1];
      i += 1;
    } else if (flag === '--student' && argv[i + 1]) {
      args.student = argv[i + 1];
      i += 1;
    } else if (flag === '--url' && argv[i + 1]) {
      args.url = argv[i + 1].replace(/\/+$/, '');
      i += 1;
    } else if (!flag.startsWith('--') && /^https?:\/\//i.test(flag) && !args.url) {
      args.url = flag.replace(/\/+$/, '');
    }
  }
  return args;
}

async function resolveServerUrl(explicitUrl) {
  if (explicitUrl) {
    return explicitUrl;
  }
  for (const base of CANDIDATE_URLS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const res = await fetch(`${base}/api/health`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) return base;
      }
    } catch {
      // Try next port
    }
  }
  return null;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const baseUrl = await resolveServerUrl(opts.url);

  if (!baseUrl) {
    console.error('\n  [ACS demo:fire] Could not reach a running ACS server on ports 5173, 4173, or 8787.');
    console.error('  Start ACS first in another terminal with: npm run dev\n');
    process.exit(1);
  }

  console.log(`\n  [ACS demo:fire] Connected to ${baseUrl}`);
  console.log(`  [ACS demo:fire] Target course: ${opts.course.toUpperCase()} (Student: ${opts.student})`);

  if (opts.delaySec > 0) {
    console.log(`  [ACS demo:fire] Switch to the Faculty window now — firing in ${opts.delaySec}s...`);
    for (let s = opts.delaySec; s >= 1; s -= 1) {
      process.stdout.write(`    ${s}...\n`);
      await sleep(1000);
    }
  }

  const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: 'stu-aarav',
      name: opts.student,
      role: 'student',
    }),
  });

  if (!sessionRes.ok) {
    const errText = await sessionRes.text();
    throw new Error(`Session request failed (${sessionRes.status}): ${errText}`);
  }

  const { token } = await sessionRes.json();
  const template = SAMPLE_DOUBTS[Math.floor(Date.now() / 1000) % SAMPLE_DOUBTS.length];
  const idempotencyKey = `demo-fire-${Date.now()}`;

  const doubtRes = await fetch(`${baseUrl}/api/doubts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      ...template,
      courseId: opts.course,
    }),
  });

  const payload = await doubtRes.json();
  if (!doubtRes.ok) {
    throw new Error(`Doubt creation failed (${doubtRes.status}): ${JSON.stringify(payload)}`);
  }

  console.log('  [ACS demo:fire] Sent live urgent doubt!');
  console.log(`    Ticket:       ${payload.doubt?.ticketCode || payload.doubt?.id}`);
  console.log(`    Faculty ID:   ${payload.notification?.recipient_faculty_id}`);
  console.log(`    Notification: ${payload.notification?.id}`);
  console.log(`    Delivery:     ${payload.deliveryStatus || 'delivered'}\n`);
}

main().catch((err) => {
  console.error(`\n  [ACS demo:fire] Error: ${err.message}\n`);
  process.exit(1);
});

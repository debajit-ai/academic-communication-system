import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const COURSE_FACULTY_MAP = {
  cs301: { code: 'CS301', name: 'Operating Systems', facultyId: 'fac-iyer', facultyName: 'Dr. Meenakshi Iyer' },
  cs304: { code: 'CS304', name: 'Computer Networks', facultyId: 'fac-menon', facultyName: 'Prof. Rajesh Menon' },
  cs402: { code: 'CS402', name: 'Distributed Systems', facultyId: 'fac-deshmukh', facultyName: 'Dr. Anita Deshmukh' },
};

const EMPTY_DB = {
  version: 1,
  nextTicketNum: 113,
  doubts: [],
  notifications: [],
  idempotency: {},
};

export function createRealtimeStore(dataFilePath) {
  const dir = path.dirname(dataFilePath);
  fs.mkdirSync(dir, { recursive: true });

  const secretPath = path.join(dir, 'acs-session.secret');
  const isProduction = process.env.NODE_ENV === 'production';
  let secret = (process.env.ACS_SESSION_SECRET || process.env.ACS_AUTH_SECRET || '').trim();
  if (!secret) {
    if (isProduction) {
      console.warn(
        '[ACS Server] WARNING: ACS_SESSION_SECRET is not set in production; using an ephemeral random secret.'
      );
      secret = crypto.randomBytes(32).toString('hex');
    } else {
      try {
        if (fs.existsSync(secretPath)) {
          secret = fs.readFileSync(secretPath, 'utf8').trim();
        }
      } catch {
        // ignore
      }
      if (!secret) {
        secret = crypto.randomBytes(32).toString('hex');
        try {
          fs.writeFileSync(secretPath, secret, 'utf8');
        } catch {
          // ignore if read-only
        }
      }
    }
  }

  let db = structuredClone(EMPTY_DB);

  function load() {
    try {
      if (fs.existsSync(dataFilePath)) {
        const raw = fs.readFileSync(dataFilePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) {
          db = {
            version: 1,
            nextTicketNum: Number.isFinite(parsed.nextTicketNum) ? parsed.nextTicketNum : 113,
            doubts: Array.isArray(parsed.doubts) ? parsed.doubts : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            idempotency: parsed.idempotency && typeof parsed.idempotency === 'object' ? parsed.idempotency : {},
          };
        }
      }
    } catch {
      db = structuredClone(EMPTY_DB);
    }
  }

  function persist() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${dataFilePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
      fs.renameSync(tmp, dataFilePath);
    } catch {
      try {
        fs.writeFileSync(dataFilePath, JSON.stringify(db, null, 2), 'utf8');
      } catch {
        // best-effort persistence
      }
    }
  }

  load();

  function reset() {
    db = structuredClone(EMPTY_DB);
    persist();
  }

  function pruneIdempotency() {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [k, v] of Object.entries(db.idempotency)) {
      if (!v || (v.ts && v.ts < cutoff)) {
        delete db.idempotency[k];
      }
    }
  }

  return {
    secret,
    getState: () => db,
    persist,
    reset,
    pruneIdempotency,
  };
}

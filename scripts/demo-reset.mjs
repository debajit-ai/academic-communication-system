#!/usr/bin/env node
/**
 * ACS Demo State Reset
 * Clears live doubts, notifications, and rate-limit buckets on any running
 * local ACS server AND cleans server/data/acs-realtime-db.json on disk.
 *
 * Usage:
 *   npm run demo:reset
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.resolve(__dirname, '..', 'server', 'data', 'acs-realtime-db.json');

const envBaseUrl = (
  process.env.ACS_API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.ACS_URL ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

function parseTargetUrl(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--url' && argv[i + 1]) {
      return argv[i + 1].trim().replace(/\/+$/, '');
    }
    if (!argv[i].startsWith('--') && /^https?:\/\//i.test(argv[i])) {
      return argv[i].trim().replace(/\/+$/, '');
    }
  }
  return envBaseUrl || null;
}

const explicitUrl = parseTargetUrl(process.argv.slice(2));
const CANDIDATE_URLS = explicitUrl
  ? [explicitUrl]
  : [
      'http://127.0.0.1:5173',
      'http://127.0.0.1:4173',
      'http://127.0.0.1:8787',
    ];

async function resetServerAt(baseUrl) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 900);
    const res = await fetch(`${baseUrl}/api/demo/reset`, {
      method: 'POST',
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      return true;
    }
  } catch {
    // Server not listening on this URL
  }
  return false;
}

async function main() {
  let resetLiveServers = 0;

  for (const baseUrl of CANDIDATE_URLS) {
    const ok = await resetServerAt(baseUrl);
    if (ok) {
      resetLiveServers += 1;
      console.log(`  [ACS demo:reset] Cleared running server state at ${baseUrl}`);
    }
  }

  let removedFile = false;
  if (fs.existsSync(DB_FILE)) {
    fs.unlinkSync(DB_FILE);
    removedFile = true;
    console.log(`  [ACS demo:reset] Removed persisted store ${path.relative(process.cwd(), DB_FILE)}`);
  }

  if (resetLiveServers === 0 && !removedFile) {
    console.log('  [ACS demo:reset] Store is already clean (no active server or saved notifications).');
  } else {
    console.log('  [ACS demo:reset] Ready for your next rehearsal.\n');
  }
}

main().catch((err) => {
  console.error(`\n  [ACS demo:reset] Error: ${err.message}\n`);
  process.exit(1);
});

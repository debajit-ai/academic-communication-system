import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLanUrls } from './network.mjs';
import { createRealtimeApp } from './realtimeApp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const { handler } = createRealtimeApp();

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/api' || urlPath.startsWith('/api/')) {
    await handler(req, res);
    return;
  }

  // Optional static SPA hosting if dist/ exists
  if (fs.existsSync(DIST_DIR)) {
    const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify({ service: 'ACS Realtime Server', ok: true, health: '/api/health' }));
});

server.listen(PORT, HOST, () => {
  const lanUrls = getLanUrls(PORT);
  const dataDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.resolve(__dirname, 'data');
  const origins = process.env.ALLOWED_ORIGINS || '(localhost + LAN defaults only)';
  console.log('');
  console.log(`  [ACS Server] Listening on ${HOST}:${PORT}`);
  console.log(`  [ACS Server] Data dir:        ${dataDir}`);
  console.log(`  [ACS Server] Allowed origins: ${origins}`);
  console.log(`  [ACS Server] Local:           http://localhost:${PORT}`);
  for (const entry of lanUrls) {
    console.log(`  [ACS Server] Wi-Fi:           ${entry.url} (${entry.adapter})`);
  }
  console.log('');
});

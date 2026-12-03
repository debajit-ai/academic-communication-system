import http from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { getLanUrls } from './server/network.mjs';
import { createRealtimeApp } from './server/realtimeApp.mjs';

function acsRealtimeVitePlugin(): Plugin {
  let apiHandler: ((req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>) | null =
    null;

  const ensureHandler = () => {
    if (!apiHandler) {
      apiHandler = createRealtimeApp().handler;
    }
    return apiHandler;
  };

  const attachMiddleware = (middlewares: { use: (fn: (req: http.IncomingMessage, res: http.ServerResponse, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const url = req.url || '';
      if (url === '/api' || url.startsWith('/api/')) {
        void ensureHandler()(req, res);
        return;
      }
      next();
    });
  };

  const printBanner = (server: http.Server | null, defaultPort: number) => {
    if (!server) return;
    server.once('listening', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : defaultPort;
      const lanUrls = getLanUrls(port);
      console.log('');
      console.log(`  [ACS Live Demo] Bound to 0.0.0.0:${port}`);
      console.log(`  [ACS Live Demo] Local:   http://localhost:${port}`);
      if (lanUrls.length > 0) {
        for (const entry of lanUrls) {
          console.log(
            `  [ACS Live Demo] Wi-Fi:   ${entry.url}  (${entry.adapter} — open on Student / Faculty devices)`
          );
        }
      } else {
        console.log('  [ACS Live Demo] Wi-Fi:   No non-internal IPv4 LAN interface detected');
      }
      console.log('');
    });
  };

  return {
    name: 'acs-realtime-sse',
    configureServer(server) {
      attachMiddleware(server.middlewares);
      printBanner(server.httpServer as http.Server | null, 5173);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
      printBanner(server.httpServer as http.Server | null, 4173);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), acsRealtimeVitePlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    watch: {
      ignored: ['**/server/data/**', '**/tests/**'],
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/three') ||
            id.includes('@react-three') ||
            id.includes('node_modules/postprocessing')
          ) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) {
            return 'vendor-scroll';
          }
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/react/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});

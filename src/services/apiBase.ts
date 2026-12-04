/**
 * Resolves backend API URLs for both local Vite dev (same-origin `/api/*`)
 * and split production deployments (Vercel frontend + Render backend via VITE_API_BASE_URL).
 */

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return RAW_API_BASE_URL;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE_URL ? `${RAW_API_BASE_URL}${normalized}` : normalized;
}

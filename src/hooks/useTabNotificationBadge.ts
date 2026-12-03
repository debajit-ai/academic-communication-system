import { useEffect, useRef } from 'react';
import { config } from '../config/acsConfig';

const BASE_TITLE = 'ACS — Academic Communication System';

function buildFaviconSvg(unreadCount: number): string {
  const badge =
    unreadCount > 0
      ? `<circle cx="24" cy="8" r="6.5" fill="#FFD54A" stroke="#050505" stroke-width="2"/><circle cx="24" cy="8" r="2.6" fill="#181204"/>`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#050505"/><rect x="2" y="2" width="28" height="28" rx="7" fill="none" stroke="${
    unreadCount > 0 ? '#FFD54A' : '#8B5CF6'
  }" stroke-opacity="0.7" stroke-width="2"/><path d="M16 7L24 11.5L16 16L8 11.5L16 7ZM8 16L16 20.5L24 16M8 20.5L16 25L24 20.5" fill="none" stroke="#A78BFA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${badge}</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function useTabNotificationBadge(unreadCount: number, active: boolean): void {
  const originalHrefRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link && originalHrefRef.current === null) {
      originalHrefRef.current = link.href;
    }

    if (!config.notify.tabBadge || !active || unreadCount <= 0) {
      document.title = BASE_TITLE;
      if (link && originalHrefRef.current) {
        link.href = originalHrefRef.current;
      }
      return;
    }

    document.title = `(${unreadCount}) ACS`;
    if (link) {
      link.href = buildFaviconSvg(unreadCount);
    }

    return () => {
      document.title = BASE_TITLE;
      if (link && originalHrefRef.current) {
        link.href = originalHrefRef.current;
      }
    };
  }, [unreadCount, active]);
}

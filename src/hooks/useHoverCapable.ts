import { useEffect, useState } from 'react';

const HOVER_QUERY = '(hover: hover) and (pointer: fine)';

/**
 * Returns true only when the primary pointer supports true hover + fine pointing.
 * Prevents hover tilt / magnetic effects from getting stuck or firing on touchscreens.
 */
export function useHoverCapable(): boolean {
  const [capable, setCapable] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia(HOVER_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(HOVER_QUERY);
    setCapable(mq.matches);

    const onChange = (event: MediaQueryListEvent) => setCapable(event.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return capable;
}

import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { config } from '../../config/acsConfig';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface BellIcon3DProps {
  hasUnread: boolean;
  ringTrigger: number;
  goldMode?: boolean;
}

export const BellIcon3D: React.FC<BellIcon3DProps> = ({
  hasUnread,
  ringTrigger,
  goldMode = false,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [ringing, setRinging] = useState(false);

  useEffect(() => {
    if (!config.fx.bell3D || reducedMotion || ringTrigger <= 0) return;
    setRinging(true);
    const timer = window.setTimeout(() => setRinging(false), 900);
    return () => window.clearTimeout(timer);
  }, [ringTrigger, reducedMotion]);

  if (!config.fx.bell3D) {
    return (
      <Bell
        className={`h-3.5 w-3.5 ${
          goldMode && hasUnread ? 'text-[var(--acs-gold-bright,#FFD54A)]' : ''
        }`}
      />
    );
  }

  return (
    <span
      style={{ perspective: '220px', transformStyle: 'preserve-3d' }}
      className="relative inline-flex h-4 w-4 items-center justify-center"
    >
      {/* Expanding 3D gold shockwave ring when ringing */}
      {ringing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 animate-ping rounded-full border border-[#FFD54A]/70 bg-[#F5B700]/15"
        />
      )}

      <span
        className={`relative inline-flex items-center justify-center transition-transform duration-200 group-hover:[transform:rotateY(18deg)_rotateX(-8deg)] ${
          ringing ? 'acs-bell-ring-3d' : ''
        }`}
        style={{
          transformStyle: 'preserve-3d',
          filter:
            goldMode && hasUnread
              ? 'drop-shadow(0 0 6px rgba(255, 213, 74, 0.55))'
              : undefined,
        }}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="acs-bell-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE57F" />
              <stop offset="52%" stopColor="#F5B700" />
              <stop offset="100%" stopColor="#FFB300" />
            </linearGradient>
          </defs>
          {/* Subtle back depth layer */}
          <path
            d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
            stroke={goldMode && hasUnread ? 'url(#acs-bell-gold-grad)' : 'currentColor'}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={goldMode && hasUnread ? 'rgba(255, 213, 74, 0.16)' : 'none'}
          />
          {/* Inner 3D clapper */}
          <path
            d="M13.73 21a2 2 0 0 1-3.46 0"
            stroke={goldMode && hasUnread ? '#FFD54A' : 'currentColor'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Specular crown highlight */}
          <path
            d="M9.5 6.2a3.2 3.2 0 0 1 3-1.4"
            stroke={goldMode && hasUnread ? '#FFF8E1' : 'currentColor'}
            strokeOpacity={goldMode && hasUnread ? 0.9 : 0.45}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </span>
  );
};

import React from 'react';

interface WebGLFallbackProps {
  reducedMotion?: boolean;
}

export const WebGLFallback: React.FC<WebGLFallbackProps> = ({ reducedMotion = false }) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050508]"
    >
      {/* Subtle blue-violet aurora gradient on right side */}
      <div
        className={`absolute inset-y-0 right-[-10%] w-[75%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.16)_0%,rgba(139,92,246,0.08)_42%,transparent_72%)] blur-3xl ${
          reducedMotion ? '' : 'animate-pulse'
        }`}
      />
      {/* Hairline SVG silk flow lines (static gradient fallback) */}
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-35"
      >
        <defs>
          <linearGradient id="acs-silk-fallback" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6D28D9" stopOpacity="0" />
            <stop offset="48%" stopColor="#6366F1" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        {[-120, -60, 0, 60, 120].map((dy, idx) => (
          <path
            key={idx}
            d={`M 540 ${360 + dy} C 760 ${310 + dy * 0.7}, 980 ${410 + dy * 0.4}, 1220 360`}
            fill="none"
            stroke="url(#acs-silk-fallback)"
            strokeWidth="1"
          />
        ))}
      </svg>
    </div>
  );
};

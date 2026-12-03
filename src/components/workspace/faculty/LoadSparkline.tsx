import React from 'react';
import { tokens } from '../../../design-system/tokens';
import { TiltCard3D } from '../../primitives';

interface LoadSparklineProps {
  messagesHandled: number;
  doubtsDeflected: number;
  hoursSaved: number;
}

const WEEKLY_TREND = [18, 24, 21, 30, 35, 42, 48];

export const LoadSparkline: React.FC<LoadSparklineProps> = ({
  messagesHandled,
  doubtsDeflected,
  hoursSaved,
}) => {
  const width = 132;
  const height = 36;
  const min = Math.min(...WEEKLY_TREND);
  const max = Math.max(...WEEKLY_TREND);

  const points = WEEKLY_TREND.map((val, idx) => {
    const x = (idx / (WEEKLY_TREND.length - 1)) * (width - 8) + 4;
    const y =
      height - 6 - ((val - min) / Math.max(1, max - min)) * (height - 12);
    return { x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;

  return (
    <TiltCard3D
      maxTiltDeg={1.8}
      liftPx={1.5}
      glowAccent="violet"
      style={{ borderRadius: tokens.radii.lg }}
      className="flex flex-col justify-between gap-4 border border-[var(--ws-border)] bg-[var(--ws-surface)] p-5 sm:flex-row sm:items-center"
    >
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
            Load · 7d
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-[var(--ws-text)]">
            {messagesHandled}{' '}
            <span className="text-xs font-normal text-[var(--ws-text-muted)]">
              handled
            </span>
          </p>
        </div>

        <div className="h-8 w-px bg-[var(--ws-border)]" />

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
            Deflected
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-[#A78BFA]">
            {doubtsDeflected}
          </p>
        </div>

        <div className="h-8 w-px bg-[var(--ws-border)]" />

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
            Hours saved
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-emerald-400">
            {hoursSaved.toFixed(1)}h
          </p>
        </div>
      </div>

      {/* Minimal SVG Sparkline */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-label="Weekly communication load sparkline"
        className="shrink-0 overflow-visible"
      >
        <defs>
          <linearGradient id="acs-spark-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#acs-spark-grad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#8B5CF6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r="3"
          fill="#C4B5FD"
        />
      </svg>
    </TiltCard3D>
  );
};

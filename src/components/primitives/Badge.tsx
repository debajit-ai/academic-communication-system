import React from 'react';
import { tokens } from '../../design-system/tokens';

export type BadgeVariant = 'neutral' | 'violet' | 'glass' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  pulse?: boolean;
  mono?: boolean;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-white/[0.08] bg-white/[0.04] text-zinc-300',
  violet: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#DDD6FE]',
  glass: 'border-white/[0.1] bg-[rgba(17,17,20,0.72)] backdrop-blur-md text-zinc-200',
  success: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  warning: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  danger: 'border-red-500/35 bg-red-500/10 text-red-300',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-zinc-400',
  violet: 'bg-[#8B5CF6]',
  glass: 'bg-zinc-300',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  danger: 'bg-red-400',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  dot = false,
  pulse = false,
  mono = false,
  className = '',
  style,
  children,
  ...rest
}) => {
  return (
    <span
      style={{
        borderRadius: tokens.radii.pill,
        transition: `all ${tokens.motion.ui.css}`,
        ...style,
      }}
      className={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[11px] font-medium ${
        mono ? 'font-mono' : ''
      } ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]} ${
            pulse ? 'animate-pulse' : ''
          }`}
        />
      )}
      {children}
    </span>
  );
};

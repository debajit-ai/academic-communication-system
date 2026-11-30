import React from 'react';
import { tokens } from '../../design-system/tokens';

export interface AvatarProps {
  initials: string;
  name?: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
  status?: 'online' | 'busy' | 'offline';
  accent?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
};

const STATUS_COLORS: Record<NonNullable<AvatarProps['status']>, string> = {
  online: 'bg-emerald-400',
  busy: 'bg-amber-400',
  offline: 'bg-zinc-500',
};

export const Avatar: React.FC<AvatarProps> = ({
  initials,
  name,
  src,
  size = 'md',
  status,
  accent = false,
}) => {
  return (
    <div className="relative inline-flex shrink-0">
      <div
        title={name}
        style={{ borderRadius: tokens.radii.sm }}
        className={`flex items-center justify-center overflow-hidden border font-mono font-semibold ${
          accent
            ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-[#DDD6FE]'
            : 'border-white/[0.1] bg-white/[0.04] text-zinc-200'
        } ${SIZE_CLASSES[size]}`}
      >
        {src ? (
          <img src={src} alt={name ?? initials} className="h-full w-full object-cover" />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      {status && (
        <span
          aria-label={`Status: ${status}`}
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#050505] ${STATUS_COLORS[status]}`}
        />
      )}
    </div>
  );
};

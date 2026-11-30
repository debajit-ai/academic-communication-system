import React from 'react';
import { tokens } from '../../design-system/tokens';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <div
      style={{ borderRadius: tokens.radii.lg }}
      className="flex flex-col items-center justify-center border border-dashed border-[var(--ws-border-strong)] bg-[var(--ws-surface)] px-6 py-12 text-center"
    >
      <div
        style={{ borderRadius: tokens.radii.sm }}
        className="flex h-12 w-12 items-center justify-center border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#C4B5FD]"
      >
        {icon}
      </div>
      <h3 className="mt-4 font-display text-sm font-semibold text-[var(--ws-text)]">{title}</h3>
      <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--ws-text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
};

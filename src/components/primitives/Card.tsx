import React from 'react';
import { tokens } from '../../design-system/tokens';

export type CardVariant = 'surface' | 'glass' | 'elevated';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
}

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

const VARIANT_CLASSES: Record<CardVariant, string> = {
  surface:
    'bg-[var(--ws-surface,#111111)] border border-[var(--ws-border,rgba(255,255,255,0.08))]',
  glass:
    'bg-[rgba(17,17,20,0.72)] backdrop-blur-xl border border-white/[0.08]',
  elevated:
    'bg-[rgba(20,20,24,0.88)] backdrop-blur-xl border border-white/[0.11] shadow-2xl shadow-black/70',
};

export const Card: React.FC<CardProps> = ({
  variant = 'glass',
  padding = 'md',
  interactive = false,
  className = '',
  style,
  children,
  ...rest
}) => {
  return (
    <div
      style={{
        borderRadius: tokens.radii.lg,
        transition: interactive ? `transform ${tokens.motion.ui.css}, border-color ${tokens.motion.ui.css}, background-color ${tokens.motion.ui.css}` : undefined,
        ...style,
      }}
      className={`${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} ${
        interactive
          ? 'hover:-translate-y-0.5 hover:border-white/[0.18] hover:bg-[rgba(26,26,32,0.82)]'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

import React from 'react';
import { tokens } from '../../design-system/tokens';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'line' | 'card' | 'circle';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'line',
  width,
  height,
  className = '',
  style,
  ...rest
}) => {
  const defaultRadius =
    variant === 'circle'
      ? tokens.radii.pill
      : variant === 'card'
      ? tokens.radii.lg
      : tokens.radii.sm;

  const defaultDims =
    variant === 'circle'
      ? 'h-10 w-10'
      : variant === 'card'
      ? 'h-32 w-full'
      : 'h-4 w-full';

  return (
    <div
      aria-hidden="true"
      style={{
        borderRadius: defaultRadius,
        width,
        height,
        ...style,
      }}
      className={`animate-pulse border border-white/[0.05] bg-white/[0.04] ${defaultDims} ${className}`}
      {...rest}
    />
  );
};

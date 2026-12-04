import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { tokens } from '../../design-system/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  children?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#8B5CF6] text-white border border-[#8B5CF6]/60 hover:bg-[#7C3AED] shadow-[0_0_24px_rgba(139,92,246,0.22)]',
  secondary:
    'bg-[var(--ws-surface,rgba(17,17,20,0.72))] backdrop-blur-md text-[var(--ws-text,#f4f4f5)] border border-[var(--ws-border-strong,rgba(255,255,255,0.1))] hover:border-[#8B5CF6]/45 hover:bg-[var(--ws-hover,rgba(28,28,34,0.82))]',
  ghost:
    'bg-transparent text-[var(--ws-text-secondary,#a1a1aa)] border border-transparent hover:bg-[var(--ws-hover,rgba(255,255,255,0.05))] hover:text-[var(--ws-text,#ffffff)]',
  danger:
    'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 sm:px-3 text-xs gap-1.5',
  md: 'min-h-[44px] sm:min-h-0 sm:h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  style,
  ...rest
}) => {
  const isDisabled = Boolean(disabled || loading);

  return (
    <motion.button
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14, ease: tokens.motion.ui.ease }}
      style={{
        borderRadius: tokens.radii.sm,
        transition: `background-color ${tokens.motion.ui.css}, border-color ${tokens.motion.ui.css}, box-shadow ${tokens.motion.ui.css}, color ${tokens.motion.ui.css}`,
        ...style,
      }}
      className={`acs-focus-ring inline-flex items-center justify-center font-medium select-none disabled:cursor-not-allowed disabled:opacity-45 ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </motion.button>
  );
};

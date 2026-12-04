import React, { useRef, useState } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { useHoverCapable } from '../../hooks/useHoverCapable';

interface MagneticButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'ref'> {
  variant?: 'primary' | 'glass';
  reducedMotion?: boolean;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  variant = 'primary',
  reducedMotion = false,
  rightIcon,
  className = '',
  children,
  onClick,
  type = 'button',
  ...rest
}) => {
  const hoverCapable = useHoverCapable();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const magneticActive = !reducedMotion && hoverCapable;

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!magneticActive || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({ x: relX * 8, y: relY * 6 });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const styles =
    variant === 'primary'
      ? 'bg-gradient-to-b from-[#9D74F8] to-[#7C3AED] text-white border border-[#C4B5FD]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_32px_rgba(139,92,246,0.38)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_0_42px_rgba(139,92,246,0.55)]'
      : 'bg-white/[0.04] backdrop-blur-xl text-zinc-100 border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-white/[0.08] hover:border-white/[0.26]';

  return (
    <motion.button
      ref={btnRef}
      type={type}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={magneticActive ? { x: offset.x, y: offset.y } : undefined}
      whileTap={reducedMotion ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22, mass: 0.4 }}
      className={`acs-focus-ring group inline-flex h-12 items-center justify-center gap-2.5 rounded-[12px] px-7 text-sm font-medium tracking-[-0.01em] transition-colors duration-200 select-none ${styles} ${className}`}
      {...rest}
    >
      <span>{children}</span>
      {rightIcon && (
        <span className="inline-flex transition-transform duration-200 ease-out group-hover:translate-x-0.5">
          {rightIcon}
        </span>
      )}
    </motion.button>
  );
};

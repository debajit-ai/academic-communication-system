import React from 'react';
import { motion } from 'framer-motion';

const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

interface SplitLineProps {
  children: React.ReactNode;
  delay?: number;
  mode?: 'mount' | 'inView';
  reducedMotion?: boolean;
  className?: string;
}

export const SplitLine: React.FC<SplitLineProps> = ({
  children,
  delay = 0,
  mode = 'mount',
  reducedMotion = false,
  className = '',
}) => {
  if (reducedMotion) {
    return <span className={`block ${className}`}>{children}</span>;
  }

  const transition = {
    duration: 0.72,
    delay,
    ease: EDITORIAL_EASE,
  };

  return mode === 'mount' ? (
    <span className="block overflow-hidden pb-[0.12em] -mb-[0.12em]">
      <motion.span
        initial={{ y: '105%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={transition}
        className={`block will-change-transform ${className}`}
      >
        {children}
      </motion.span>
    </span>
  ) : (
    <motion.span
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      className="block overflow-hidden pb-[0.12em] -mb-[0.12em]"
    >
      <motion.span
        variants={{
          hidden: { y: '105%', opacity: 0 },
          visible: { y: '0%', opacity: 1 },
        }}
        transition={transition}
        className={`block will-change-transform ${className}`}
      >
        {children}
      </motion.span>
    </motion.span>
  );
};

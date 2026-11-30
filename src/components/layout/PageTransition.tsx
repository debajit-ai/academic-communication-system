import React from 'react';
import { motion } from 'framer-motion';
import { tokens } from '../../design-system/tokens';

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  className = '',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{
        duration: tokens.motion.page.duration,
        ease: tokens.motion.page.ease,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

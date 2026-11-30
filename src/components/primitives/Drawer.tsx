import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { tokens } from '../../design-system/tokens';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  description,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{
              borderTopLeftRadius: tokens.radii.lg,
              borderBottomLeftRadius: tokens.radii.lg,
            }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--ws-border-strong,rgba(255,255,255,0.1))] bg-[var(--ws-elevated,rgba(16,16,20,0.96))] text-[var(--ws-text,#ffffff)] shadow-2xl shadow-black/40 backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--ws-border,rgba(255,255,255,0.08))] px-6 py-5">
              <div>
                {title && (
                  <h2 className="font-display text-base font-semibold text-[var(--ws-text,#ffffff)]">
                    {title}
                  </h2>
                )}
                {description && (
                  <p className="mt-1 text-xs text-[var(--ws-text-secondary,#a1a1aa)]">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                style={{ borderRadius: tokens.radii.sm }}
                className="acs-focus-ring p-1.5 text-[var(--ws-text-muted,#71717a)] transition hover:bg-[var(--ws-hover,rgba(255,255,255,0.06))] hover:text-[var(--ws-text,#ffffff)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">{children}</div>

            {footer && (
              <div className="flex items-center justify-end gap-2 border-t border-[var(--ws-border,rgba(255,255,255,0.08))] px-6 py-4">
                {footer}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

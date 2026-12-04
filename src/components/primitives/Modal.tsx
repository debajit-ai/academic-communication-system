import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { tokens } from '../../design-system/tokens';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  size = 'md',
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
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            className={`relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[20px] rounded-b-none border border-[var(--ws-border-strong,rgba(255,255,255,0.1))] bg-[var(--ws-elevated,rgba(18,18,22,0.94))] pb-[env(safe-area-inset-bottom)] text-[var(--ws-text,#ffffff)] shadow-2xl shadow-black/40 backdrop-blur-xl sm:rounded-[16px] sm:pb-0 ${SIZE_CLASSES[size]}`}
          >
            {/* Mobile bottom-sheet grab handle */}
            <div className="flex justify-center pt-2.5 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[var(--ws-border-strong,rgba(255,255,255,0.2))]" />
            </div>

            {(title || description) && (
              <div className="flex items-start justify-between gap-4 border-b border-[var(--ws-border,rgba(255,255,255,0.08))] px-5 py-3.5 sm:px-6 sm:py-4">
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
                  aria-label="Close modal"
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-1.5 text-[var(--ws-text-muted,#71717a)] transition hover:bg-[var(--ws-hover,rgba(255,255,255,0.06))] hover:text-[var(--ws-text,#ffffff)] sm:min-h-0 sm:min-w-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>

            {footer && (
              <div className="flex items-center justify-end gap-2 border-t border-[var(--ws-border,rgba(255,255,255,0.08))] px-5 py-3.5 sm:px-6 sm:py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

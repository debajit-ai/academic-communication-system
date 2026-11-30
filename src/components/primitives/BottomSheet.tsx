import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { tokens } from '../../design-system/tokens';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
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
          className="fixed inset-0 z-50 flex items-end justify-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{
              borderTopLeftRadius: tokens.radii.lg,
              borderTopRightRadius: tokens.radii.lg,
              borderBottomLeftRadius: tokens.radii.lg,
              borderBottomRightRadius: tokens.radii.lg,
            }}
            className="relative z-10 w-full max-w-lg overflow-hidden border border-[var(--ws-border-strong,rgba(255,255,255,0.12))] bg-[var(--ws-elevated,rgba(18,18,22,0.96))] text-[var(--ws-text,#ffffff)] shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            {/* Drag Handle Indicator */}
            <div className="flex justify-center pt-3">
              <span className="h-1 w-10 rounded-full bg-[var(--ws-border-strong,rgba(255,255,255,0.2))]" />
            </div>

            {(title || description) && (
              <div className="flex items-start justify-between gap-4 border-b border-[var(--ws-border,rgba(255,255,255,0.08))] px-6 py-4">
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
                  aria-label="Close sheet"
                  className="acs-focus-ring rounded-xl p-1.5 text-[var(--ws-text-muted,#71717a)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="max-h-[75vh] overflow-y-auto p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

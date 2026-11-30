import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import { tokens } from '../../design-system/tokens';

export interface ToastPrimitiveProps {
  open: boolean;
  title: string;
  description?: string;
  variant?: 'violet' | 'emerald' | 'amber' | 'error';
  onDismiss: () => void;
}

export const ToastPrimitive: React.FC<ToastPrimitiveProps> = ({
  open,
  title,
  description,
  variant = 'violet',
  onDismiss,
}) => {
  const icon =
    variant === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
    ) : variant === 'emerald' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
    ) : variant === 'amber' ? (
      <Info className="h-4 w-4 shrink-0 text-amber-400" />
    ) : (
      <Sparkles className="h-4 w-4 shrink-0 text-[#8B5CF6]" />
    );

  const borderClass =
    variant === 'error'
      ? 'border-red-500/35'
      : 'border-[var(--ws-border-strong,rgba(255,255,255,0.1))]';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role={variant === 'error' ? 'alert' : 'status'}
          aria-live={variant === 'error' ? 'assertive' : 'polite'}
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
          style={{ borderRadius: tokens.radii.md }}
          className={`fixed bottom-6 right-6 z-50 flex w-[calc(100%-3rem)] max-w-sm items-start gap-3 border ${borderClass} bg-[var(--ws-elevated,rgba(20,20,24,0.94))] p-4 text-[var(--ws-text,#ffffff)] shadow-2xl shadow-black/40 backdrop-blur-xl`}
        >
          <div className="mt-0.5">{icon}</div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--ws-text,#ffffff)]">{title}</p>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--ws-text-secondary,#a1a1aa)]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="acs-focus-ring rounded-lg p-1 text-[var(--ws-text-muted,#71717a)] transition hover:bg-[var(--ws-hover,rgba(255,255,255,0.06))] hover:text-[var(--ws-text,#ffffff)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lightbulb } from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { tokens } from '../../design-system/tokens';

interface TipDotProps {
  tipId: string;
  title: string;
  description: string;
  align?: 'left' | 'right';
}

export const TipDot: React.FC<TipDotProps> = ({
  tipId,
  title,
  description,
  align = 'left',
}) => {
  const { isTipDismissed, dismissTip, welcomeOpen, tourOpen } = useOnboarding();
  const [open, setOpen] = useState(false);
  const dismissed = isTipDismissed(tipId);
  const hasAutoOpenedRef = useRef(false);

  // Open gently once when workspace is clear of modals/tours
  useEffect(() => {
    if (dismissed || welcomeOpen || tourOpen || hasAutoOpenedRef.current) return;
    const id = window.setTimeout(() => {
      hasAutoOpenedRef.current = true;
      setOpen(true);
    }, 350);
    return () => window.clearTimeout(id);
  }, [dismissed, welcomeOpen, tourOpen]);

  if (dismissed) return null;

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Tip: ${title}`}
        aria-expanded={open}
        className="acs-focus-ring group relative flex h-5 w-5 items-center justify-center rounded-full"
      >
        <span className="absolute h-3 w-3 animate-ping rounded-full bg-[#8B5CF6]/45" />
        <span className="relative h-2 w-2 rounded-full bg-[#8B5CF6] shadow-[0_0_8px_rgba(139,92,246,0.7)]" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="note"
            initial={{ opacity: 0, y: 4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{ borderRadius: tokens.radii.md }}
            className={`absolute top-full z-30 mt-2 w-64 border border-[#8B5CF6]/40 bg-[var(--ws-elevated)] p-3.5 shadow-xl shadow-black/40 backdrop-blur-xl ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="flex items-start gap-2">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--ws-text)]">{title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ws-text-secondary)]">
                  {description}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  dismissTip(tipId);
                }}
                className="acs-focus-ring rounded-md bg-[#8B5CF6]/15 px-2.5 py-1 text-[11px] font-medium text-[#C4B5FD] transition hover:bg-[#8B5CF6]/25"
              >
                Got it
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { tokens } from '../../design-system/tokens';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { TourStep } from '../../utils/onboarding';
import { Button } from '../primitives';

export interface TourProps {
  steps: TourStep[];
  isOpen: boolean;
  onSkip: () => void;
  onFinish: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(step: TourStep): { el: HTMLElement; rect: TargetRect } | null {
  const candidates = step.fallbackTarget
    ? [step.target, step.fallbackTarget]
    : [step.target];

  for (const attr of candidates) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${attr}"]`);
    if (!el) continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    return {
      el,
      rect: { top: r.top, left: r.left, width: r.width, height: r.height },
    };
  }
  return null;
}

export const Tour: React.FC<TourProps> = ({ steps, isOpen, onSkip, onFinish }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number }>({
    top: 120,
    left: 24,
  });

  const tooltipRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const skippedDirRef = useRef<1 | -1>(1);

  const currentStep = steps[stepIdx];

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset step index and save / restore focus cleanly
  useEffect(() => {
    if (isOpen) {
      prevFocusRef.current = document.activeElement as HTMLElement | null;
      setStepIdx(0);
      skippedDirRef.current = 1;
    } else if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
      prevFocusRef.current.focus();
      prevFocusRef.current = null;
    }
  }, [isOpen]);

  // Navigate to step route if needed and wait for target (gracefully skip missing targets)
  useEffect(() => {
    if (!isOpen || !currentStep) return;

    if (currentStep.route && location.pathname !== currentStep.route) {
      navigate(currentStep.route);
    }

    let cancelled = false;
    let attempts = 0;

    const locate = () => {
      if (cancelled) return;
      const found = findVisibleTarget(currentStep);
      if (found) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const offScreen =
          found.rect.top + found.rect.height < 0 ||
          found.rect.top > vh ||
          found.rect.left + found.rect.width < 0 ||
          found.rect.left > vw;

        if (isMobile && offScreen) {
          setTargetRect(null);
        } else {
          if (!isMobile || !offScreen) {
            found.el.scrollIntoView({
              behavior: reducedMotion ? 'auto' : 'smooth',
              block: 'center',
              inline: 'nearest',
            });
          }
          const updated = findVisibleTarget(currentStep);
          setTargetRect(updated?.rect ?? found.rect);
        }
        return;
      }

      attempts += 1;
      // Allow up to ~450ms for route skeleton transitions to settle before skipping a missing target
      if (attempts < 9) {
        window.setTimeout(locate, 55);
      } else {
        // Gracefully skip unavailable target (e.g., desktop sidebar on small screens)
        const dir = skippedDirRef.current;
        if (dir === 1 && stepIdx < steps.length - 1) {
          setStepIdx((prev) => prev + 1);
        } else if (dir === -1 && stepIdx > 0) {
          setStepIdx((prev) => prev - 1);
        } else {
          onSkip();
        }
      }
    };

    const startId = window.setTimeout(locate, currentStep.route ? 150 : 20);
    return () => {
      cancelled = true;
      window.clearTimeout(startId);
    };
  }, [isOpen, stepIdx, currentStep, location.pathname, navigate, isMobile, reducedMotion, steps.length, onSkip]);

  // Re-measure cutout rect on scroll or resize
  const refreshRect = useCallback(() => {
    if (!isOpen || !currentStep) return;
    const found = findVisibleTarget(currentStep);
    if (!found) {
      setTargetRect(null);
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const offScreen =
      found.rect.top + found.rect.height < 0 ||
      found.rect.top > vh ||
      found.rect.left + found.rect.width < 0 ||
      found.rect.left > vw;
    setTargetRect(isMobile && offScreen ? null : found.rect);
  }, [isOpen, currentStep, isMobile]);

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('resize', refreshRect, { passive: true });
    window.addEventListener('scroll', refreshRect, true);
    return () => {
      window.removeEventListener('resize', refreshRect);
      window.removeEventListener('scroll', refreshRect, true);
    };
  }, [isOpen, refreshRect]);

  // Auto-position desktop tooltip within viewport bounds
  useLayoutEffect(() => {
    if (!isOpen || isMobile || !tooltipRef.current) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 16;
    const gap = 14;
    const tipWidth = Math.min(340, vw - margin * 2);
    const tipHeight = tooltipRef.current.offsetHeight || 190;

    if (!targetRect) {
      setTooltipPos({
        top: Math.max(margin, (vh - tipHeight) / 2),
        left: Math.max(margin, (vw - tipWidth) / 2),
      });
      return;
    }

    const r = targetRect;
    let top = r.top + r.height + gap;
    let left = r.left + r.width / 2 - tipWidth / 2;

    const fitsBelow = r.top + r.height + gap + tipHeight + margin <= vh;
    const fitsAbove = r.top - gap - tipHeight - margin >= 0;
    const fitsRight = r.left + r.width + gap + tipWidth + margin <= vw;
    const fitsLeft = r.left - gap - tipWidth - margin >= 0;

    if (fitsBelow) {
      top = r.top + r.height + gap;
      left = r.left + r.width / 2 - tipWidth / 2;
    } else if (fitsAbove) {
      top = r.top - gap - tipHeight;
      left = r.left + r.width / 2 - tipWidth / 2;
    } else if (fitsRight) {
      top = r.top + r.height / 2 - tipHeight / 2;
      left = r.left + r.width + gap;
    } else if (fitsLeft) {
      top = r.top + r.height / 2 - tipHeight / 2;
      left = r.left - gap - tipWidth;
    } else {
      top = vh - tipHeight - margin;
      left = vw / 2 - tipWidth / 2;
    }

    const clampedLeft = Math.min(Math.max(margin, left), vw - tipWidth - margin);
    const clampedTop = Math.min(Math.max(margin, top), vh - tipHeight - margin);
    setTooltipPos({ top: clampedTop, left: clampedLeft });
  }, [isOpen, isMobile, targetRect, stepIdx]);

  // Trap focus inside tooltip and handle keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;
    const focusFirst = window.setTimeout(() => {
      tooltipRef.current?.focus();
    }, 30);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onSkip();
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        skippedDirRef.current = 1;
        if (stepIdx < steps.length - 1) setStepIdx((p) => p + 1);
        else onFinish();
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIdx > 0) {
          skippedDirRef.current = -1;
          setStepIdx((p) => p - 1);
        }
        return;
      }

      if (e.key === 'Enter') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName === 'BUTTON' && tooltipRef.current?.contains(active)) {
          return; // Let focused button handle Enter naturally
        }
        e.preventDefault();
        skippedDirRef.current = 1;
        if (stepIdx < steps.length - 1) setStepIdx((p) => p + 1);
        else onFinish();
        return;
      }

      if (e.key === 'Tab' && tooltipRef.current) {
        const focusables = Array.from(
          tooltipRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.clearTimeout(focusFirst);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [isOpen, stepIdx, steps.length, onSkip, onFinish]);

  if (!isOpen || !currentStep) return null;

  const pad = 6;
  const isLast = stepIdx === steps.length - 1;
  const animDuration = reducedMotion ? 0 : tokens.motion.ui.duration;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Workspace tour">
      {/* Live region announcement for screen readers */}
      <div aria-live="polite" className="sr-only">
        {`Step ${stepIdx + 1} of ${steps.length}: ${currentStep.title}. ${currentStep.description}`}
      </div>

      {/* Dimmed Backdrop / Spotlight Cutout */}
      {targetRect ? (
        <>
          {/* Click outside backdrop */}
          <div onClick={onSkip} className="fixed inset-0" />
          <div
            aria-hidden="true"
            style={{
              top: targetRect.top - pad,
              left: targetRect.left - pad,
              width: targetRect.width + pad * 2,
              height: targetRect.height + pad * 2,
              borderRadius: 12,
              boxShadow:
                '0 0 0 9999px rgba(4, 4, 8, 0.74), 0 0 0 2px rgba(139, 92, 246, 0.75), 0 0 28px rgba(139, 92, 246, 0.35)',
              transition: reducedMotion ? 'none' : 'all 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="pointer-events-none fixed"
          />
        </>
      ) : (
        <div
          onClick={onSkip}
          className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
        />
      )}

      {/* Glass Tooltip (Desktop Floating / Mobile Bottom Sheet) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep.id}
          ref={tooltipRef}
          tabIndex={-1}
          initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: animDuration, ease: tokens.motion.ui.ease }}
          style={
            isMobile
              ? { borderRadius: tokens.radii.lg }
              : {
                  borderRadius: tokens.radii.lg,
                  top: tooltipPos.top,
                  left: tooltipPos.left,
                  width: 340,
                }
          }
          className={
            isMobile
              ? 'fixed inset-x-3 bottom-20 z-10 border border-[#8B5CF6]/45 bg-[var(--ws-elevated)] p-5 shadow-2xl shadow-black/60 backdrop-blur-xl outline-none'
              : 'fixed z-10 border border-[#8B5CF6]/45 bg-[var(--ws-elevated)] p-5 shadow-2xl shadow-black/60 backdrop-blur-xl outline-none'
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#A78BFA]">
              {stepIdx + 1} of {steps.length}
            </span>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip tour"
              className="acs-focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-[var(--ws-text-muted)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
            >
              <span>Skip</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h3 className="mt-2.5 font-display text-base font-semibold text-[var(--ws-text)]">
            {currentStep.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
            {currentStep.description}
          </p>

          <div className="mt-5 flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={stepIdx === 0}
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => {
                skippedDirRef.current = -1;
                setStepIdx((p) => Math.max(0, p - 1));
              }}
            >
              Back
            </Button>

            {isLast ? (
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={onFinish}
              >
                Finish
              </Button>
            ) : (
              <Button
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => {
                  skippedDirRef.current = 1;
                  setStepIdx((p) => p + 1);
                }}
              >
                Next
              </Button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default Tour;

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { tokens } from '../../design-system/tokens';
import { AskDoubtPrefill } from './views/HomeView';
import { Badge, Button } from '../primitives';

interface DemoTourOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAskDoubt: (prefill?: AskDoubtPrefill) => void;
}

interface DemoStep {
  title: string;
  actor: string;
  description: string;
  actionLabel: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Student asks a doubt',
    actor: 'Student · Aarav Sharma',
    description:
      'Open the 3-step Ask modal or type in Smart Ask on Student Home to check duplicates.',
    actionLabel: 'Open 3-step Ask modal',
  },
  {
    title: 'Gets an FAQ deflection',
    actor: 'Smart FAQ Deflection',
    description:
      'Matches ACS-101 ("Clock vs LRU") before creating a ticket, incrementing deflected count.',
    actionLabel: 'Simulate deflection',
  },
  {
    title: 'Books a 15-min cabin slot',
    actor: 'Student · Cabin Hours',
    description:
      'Pick an available 15-minute slot on the week strip with a short 140-char agenda.',
    actionLabel: 'Go to Book screen',
  },
  {
    title: 'Faculty triages in 1 click',
    actor: 'Faculty · Dr. Meenakshi Iyer',
    description:
      'Use the 3-column Triage board (j/k/e/f), Focus mode, or inspect the Impact page.',
    actionLabel: 'Open Faculty Triage',
  },
  {
    title: 'CR publishes the digest',
    actor: 'CR · Rohan Aggarwal',
    description:
      'Review auto-collected weekly doubts & answers and publish to the class in one click.',
    actionLabel: 'Open CR Weekly Digest',
  },
];

export const DemoTourOverlay: React.FC<DemoTourOverlayProps> = ({
  isOpen,
  onClose,
  onOpenAskDoubt,
}) => {
  const { setRole, recordDeflection, resetDemo } = useACS();
  const navigate = useNavigate();
  const [stepIdx, setStepIdx] = useState(0);

  const current = DEMO_STEPS[stepIdx];

  const syncStageForStep = (idx: number) => {
    if (idx <= 1) {
      setRole('student');
      navigate('/app');
    } else if (idx === 2) {
      setRole('student');
      navigate('/app/book');
    } else if (idx === 3) {
      setRole('faculty');
      navigate('/app');
    } else {
      setRole('cr');
      navigate('/app');
    }
  };

  const handleStepChange = (nextIdx: number) => {
    setStepIdx(nextIdx);
    syncStageForStep(nextIdx);
  };

  const handleRunAction = () => {
    if (stepIdx === 0) {
      setRole('student');
      navigate('/app');
      onOpenAskDoubt({
        courseId: 'cs301',
        title: 'Clock vs LRU page replacement pointer',
      });
    } else if (stepIdx === 1) {
      recordDeflection('ACS-101');
    } else if (stepIdx === 2) {
      setRole('student');
      navigate('/app/book');
    } else if (stepIdx === 3) {
      setRole('faculty');
      navigate('/app');
    } else {
      setRole('cr');
      navigate('/app');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          role="region"
          aria-label="Guided demo mode"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
          style={{ borderRadius: tokens.radii.lg }}
          className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 border border-[#8B5CF6]/45 bg-[var(--ws-elevated)] p-5 shadow-2xl shadow-black/50 backdrop-blur-xl md:bottom-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Badge variant="violet" mono>
                <Sparkles className="h-3 w-3" />
                Demo {stepIdx + 1}/{DEMO_STEPS.length}
              </Badge>
              <span className="text-[11px] font-medium text-[var(--ws-text-muted)]">
                {current.actor}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetDemo}
                title="Reset demo data"
                aria-label="Reset demo data"
                className="acs-focus-ring rounded-lg p-1 text-[var(--ws-text-muted)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close demo tour"
                className="acs-focus-ring rounded-lg p-1 text-[var(--ws-text-muted)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <h3 className="mt-3 font-display text-base font-semibold text-[var(--ws-text)]">
            {current.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
            {current.description}
          </p>

          {/* Progress Dots */}
          <div className="mt-4 flex items-center gap-1.5">
            {DEMO_STEPS.map((s, i) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Jump to step ${i + 1}`}
                onClick={() => handleStepChange(i)}
                className={`h-1.5 flex-1 rounded-full transition ${
                  i === stepIdx
                    ? 'bg-[#8B5CF6]'
                    : i < stepIdx
                    ? 'bg-[#8B5CF6]/45'
                    : 'bg-[var(--ws-border-strong)]'
                }`}
              />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Play className="h-3 w-3 text-[#8B5CF6]" />}
              onClick={handleRunAction}
            >
              {current.actionLabel}
            </Button>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                disabled={stepIdx === 0}
                onClick={() => handleStepChange(stepIdx - 1)}
                aria-label="Previous step"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
              {stepIdx < DEMO_STEPS.length - 1 ? (
                <Button
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={() => handleStepChange(stepIdx + 1)}
                >
                  Next
                </Button>
              ) : (
                <Button
                  size="sm"
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={onClose}
                >
                  Finish
                </Button>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  Keyboard,
  Layers,
  MessageSquarePlus,
  Play,
} from 'lucide-react';
import { tokens } from '../../design-system/tokens';
import { Button, Drawer } from '../primitives';

interface HelpCentreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onReplayTour: () => void;
  onOpenShortcuts: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'How does 15-minute cabin booking work?',
    a: 'Select an available slot on Book, add a brief 140-character agenda so faculty can prepare, and confirm. You can reschedule, cancel, or export an .ics calendar event anytime.',
  },
  {
    q: 'How does Smart FAQ deflection save time?',
    a: 'As you type in Smart Ask or the Ask modal, ACS checks faculty-verified FAQs for matching keywords so repeated questions resolve immediately without creating extra tickets.',
  },
  {
    q: 'What do Student, Faculty, and CR roles mean?',
    a: 'Students ask structured doubts and book slots. Faculty triage grouped doubts, pin FAQs, and manage cabin hours. Class Representatives (CRs) publish weekly digests and bundle batch relays.',
  },
  {
    q: 'What does Focus mode do for Faculty?',
    a: 'Focus mode pauses non-urgent triage notifications while matching student questions continue auto-suggesting verified Course FAQs cleanly.',
  },
  {
    q: 'How is my data stored in this workspace?',
    a: 'All workspace data, bookings, and onboarding preferences stay locally in your browser localStorage cleanly and can be reset anytime from the profile menu.',
  },
];

export const HelpCentreDrawer: React.FC<HelpCentreDrawerProps> = ({
  isOpen,
  onClose,
  onReplayTour,
  onOpenShortcuts,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Help centre"
      description="Quick guide, shortcuts, and frequently asked questions."
    >
      <div className="space-y-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={() => {
              onClose();
              onReplayTour();
            }}
          >
            Replay tour
          </Button>
          <Button
            variant="secondary"
            leftIcon={<Keyboard className="h-3.5 w-3.5 text-[#A78BFA]" />}
            onClick={() => {
              onClose();
              onOpenShortcuts();
            }}
          >
            Keyboard shortcuts
          </Button>
        </div>

        {/* How ACS Works Diagram */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
            How ACS works
          </h3>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-stretch">
            <div
              style={{ borderRadius: tokens.radii.md }}
              className="flex flex-col justify-between border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#A78BFA]">
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                </span>
                <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--ws-text-muted)] sm:block" />
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold text-[var(--ws-text)]">1. Ask</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--ws-text-muted)]">
                  Smart Ask checks FAQs before sending.
                </p>
              </div>
            </div>

            <div
              style={{ borderRadius: tokens.radii.md }}
              className="flex flex-col justify-between border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#A78BFA]">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--ws-text-muted)] sm:block" />
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold text-[var(--ws-text)]">2. Triage</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--ws-text-muted)]">
                  Similar doubts group & route by priority.
                </p>
              </div>
            </div>

            <div
              style={{ borderRadius: tokens.radii.md }}
              className="flex flex-col justify-between border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold text-[var(--ws-text)]">3. Resolve / Book</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--ws-text-muted)]">
                  Pin one FAQ answer or hold a 15m slot.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Short FAQ */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
            Common questions
          </h3>

          <div
            style={{ borderRadius: tokens.radii.md }}
            className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
          >
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="acs-focus-ring flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--ws-hover)]"
                  >
                    <span className="text-xs font-medium text-[var(--ws-text)]">{item.q}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[var(--ws-text-muted)] transition duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="px-4 pb-3.5 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Drawer>
  );
};

export default HelpCentreDrawer;

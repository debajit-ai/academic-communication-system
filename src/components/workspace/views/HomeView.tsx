import React, { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Eye,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { config } from '../../../config/acsConfig';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { findDeflectionMatches } from '../../../utils/deflection';
import { emitOnboardingAction } from '../../../utils/onboarding';
import { GettingStartedChecklist } from '../../onboarding/GettingStartedChecklist';
import { TipDot } from '../../onboarding/TipDot';
import { Avatar, Button, EmptyState, TiltCard3D } from '../../primitives';
import { CourseBadge } from '../../ui/Badge';
import { CRHome } from '../cr/CRHome';
import { FacultyHome } from '../faculty/FacultyHome';

export interface AskDoubtPrefill {
  title?: string;
  courseId?: string;
}

interface HomeViewProps {
  onOpenAskDoubt: (prefill?: AskDoubtPrefill) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onOpenAskDoubt }) => {
  const {
    state,
    recordDeflection,
    lastSubmittedTracker,
    clearLastSubmittedTracker,
  } = useACS();
  const navigate = useNavigate();

  const [smartQuery, setSmartQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [boardSearch, setBoardSearch] = useState('');

  const myNextBooking = useMemo(
    () =>
      state.slots.find(
        (s) => s.status === 'booked' && s.bookedBy === state.studentName
      ),
    [state.slots, state.studentName]
  );

  const openDoubtsCount = state.doubts.filter((d) => d.status === 'open').length;
  const liveFacultyCount = state.faculty.filter(
    (f) => f.status === 'In Cabin' || f.status === 'Online'
  ).length;

  // Smart Ask live FAQ deflection matches (prioritize verified FAQs)
  const smartMatches = useMemo(() => {
    const q = smartQuery.trim();
    if (q.length < 3) return [];
    const activeCourse = courseFilter === 'all' ? undefined : courseFilter;
    return findDeflectionMatches(q, state.doubts, activeCourse).filter((m) =>
      Boolean(m.doubt.answer)
    );
  }, [smartQuery, state.doubts, courseFilter]);

  // Glanceable filtered list for Home
  const glanceableItems = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    return state.doubts
      .filter((d) => {
        if (courseFilter !== 'all' && d.courseId !== courseFilter) return false;
        if (q) {
          const hay = `${d.title} ${d.lectureTopic} ${d.ticketCode}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.upvotes - a.upvotes)
      .slice(0, 5);
  }, [state.doubts, courseFilter, boardSearch]);

  // Faculty Home renders the dedicated calm inbox-zero Faculty workspace
  if (state.role === 'faculty') {
    return <FacultyHome />;
  }

  // CR Home renders the minimal 3-section CR workspace
  if (state.role === 'cr') {
    return <CRHome />;
  }

  // STUDENT HOME (Redesigned Glanceable Interface)
  return (
    <div className="space-y-8">
      {/* Greeting + Single Primary CTA */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="acs-heading-fluid font-semibold text-[var(--ws-text)]">
            Good afternoon, {state.studentName.split(' ')[0]}
          </h1>
        </div>

        <span data-tour="student-ask-btn" className="inline-flex">
          <Button
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={() => onOpenAskDoubt()}
          >
            Ask a Doubt
          </Button>
        </span>
      </div>

      {/* Row of 3 Small Stat Chips */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/app/doubts')}
          style={{ borderRadius: tokens.radii.pill }}
          className="inline-flex items-center gap-2 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3.5 py-1.5 text-xs transition hover:border-[var(--ws-border-strong)]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
          <span className="text-[var(--ws-text-muted)]">Open doubts</span>
          <span className="font-mono font-semibold text-[var(--ws-text)]">
            {openDoubtsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/calendar')}
          style={{ borderRadius: tokens.radii.pill }}
          className="inline-flex items-center gap-2 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3.5 py-1.5 text-xs transition hover:border-[var(--ws-border-strong)]"
        >
          <CalendarClock className="h-3.5 w-3.5 text-[#8B5CF6]" />
          <span className="text-[var(--ws-text-muted)]">Next booking</span>
          <span className="font-mono font-semibold text-[var(--ws-text)]">
            {myNextBooking ? `${myNextBooking.day} ${myNextBooking.startTime}` : 'None'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/app/book')}
          style={{ borderRadius: tokens.radii.pill }}
          className="inline-flex items-center gap-2 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3.5 py-1.5 text-xs transition hover:border-[var(--ws-border-strong)]"
        >
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          <span className="text-[var(--ws-text-muted)]">Faculty live now</span>
          <span className="font-mono font-semibold text-[var(--ws-text)]">
            {liveFacultyCount}/{state.faculty.length}
          </span>
        </button>
      </div>

      {/* Getting Started Checklist (collapsible, auto-ticks actions) */}
      <GettingStartedChecklist />

      {/* Live Student Submission Status Tracker ("Sent -> Delivered -> Seen by faculty") */}
      {config.notify.studentDeliveryStatus && lastSubmittedTracker && (
        <div
          role="status"
          aria-live="polite"
          style={{ borderRadius: tokens.radii.md }}
          className="flex flex-wrap items-center justify-between gap-3 border border-emerald-500/35 bg-emerald-500/[0.07] px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-emerald-400">
                {lastSubmittedTracker.ticketCode}
              </span>
              <span className="text-xs font-semibold text-[var(--ws-text)]">
                Sent. Faculty notified
              </span>
              <span className="text-[11px] text-[var(--ws-text-muted)]">
                · {lastSubmittedTracker.facultyName}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--ws-text-secondary)]">
              {lastSubmittedTracker.title}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-400">
                <Send className="h-2.5 w-2.5" />
                Sent
              </span>
              <span className="text-[var(--ws-text-muted)]">→</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                  lastSubmittedTracker.status === 'delivered' ||
                  lastSubmittedTracker.status === 'seen'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-[var(--ws-surface)] text-[var(--ws-text-muted)]'
                }`}
              >
                <CheckCheck className="h-2.5 w-2.5" />
                Delivered
              </span>
              <span className="text-[var(--ws-text-muted)]">→</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                  lastSubmittedTracker.status === 'seen'
                    ? 'border border-[var(--acs-gold-border)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)]'
                    : 'bg-[var(--ws-surface)] text-[var(--ws-text-muted)]'
                }`}
              >
                <Eye className="h-2.5 w-2.5" />
                Seen by faculty
              </span>
            </div>

            <button
              type="button"
              onClick={clearLastSubmittedTracker}
              aria-label="Dismiss status tracker"
              className="rounded-lg p-1 text-[var(--ws-text-muted)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Faculty Live Now — Compact Avatar Row (Click -> Book) */}
      <div data-tour="student-faculty-live" className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
          Faculty Live Now
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {state.faculty.map((fac) => {
            const course = state.courses.find((c) => c.id === fac.courseId);
            const dotStatus =
              fac.status === 'Away' || fac.status === 'Busy' ? 'busy' : 'online';
            return (
              <TiltCard3D
                key={fac.id}
                maxTiltDeg={3.5}
                liftPx={2}
                glowAccent="violet"
                style={{ borderRadius: tokens.radii.md }}
              >
                <button
                  type="button"
                  onClick={() => navigate(`/app/book?faculty=${fac.id}`)}
                  style={{ borderRadius: tokens.radii.md }}
                  className="acs-focus-ring relative z-10 flex items-center gap-3 border border-[var(--ws-border)] bg-[var(--ws-surface)] py-2 pl-2 pr-4 text-left transition duration-200 hover:border-[#8B5CF6]/50 hover:bg-[var(--ws-hover)]"
                >
                  <Avatar initials={fac.initials} size="sm" status={dotStatus} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--ws-text)]">
                      {fac.name}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--ws-text-muted)]">
                      {course?.code} · {fac.cabinNumber} · {fac.status}
                    </p>
                  </div>
                </button>
              </TiltCard3D>
            );
          })}
        </div>
      </div>

      {/* Magical "Smart Ask" Deflection Box */}
      <div
        data-tour="student-smart-ask"
        style={{ borderRadius: tokens.radii.lg }}
        className={`relative border p-5 transition-all duration-200 ${
          smartMatches.length > 0
            ? 'border-[#8B5CF6]/60 bg-[#8B5CF6]/[0.06] shadow-[0_0_32px_rgba(139,92,246,0.12)]'
            : 'border-[var(--ws-border)] bg-[var(--ws-surface)]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#A78BFA]">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <input
            type="text"
            value={smartQuery}
            onChange={(e) => setSmartQuery(e.target.value)}
            placeholder="Smart Ask: type your doubt to check verified FAQs instantly..."
            aria-label="Smart Ask doubt box"
            className="w-full bg-transparent text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:outline-none"
          />
          <TipDot
            tipId="tip-smart-ask"
            title="Check verified FAQs first"
            description="Type any keyword here before asking—matching course answers appear immediately."
            align="right"
          />
          {smartQuery.trim().length >= 3 && (
            <button
              type="button"
              onClick={() =>
                onOpenAskDoubt({
                  title: smartQuery.trim(),
                  courseId: courseFilter === 'all' ? undefined : courseFilter,
                })
              }
              className="shrink-0 text-xs font-medium text-[#A78BFA] hover:underline"
            >
              Submit new →
            </button>
          )}
        </div>

        <AnimatePresence>
          {smartMatches.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-2.5 border-t border-[#8B5CF6]/25 pt-4">
                <p className="text-xs font-semibold text-[#C4B5FD]">
                  This may already be answered
                </p>

                {smartMatches.slice(0, 2).map(({ doubt }) => {
                  const course = state.courses.find((c) => c.id === doubt.courseId);
                  return (
                    <div
                      key={doubt.id}
                      style={{ borderRadius: tokens.radii.md }}
                      className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {course && <CourseBadge code={course.code} />}
                          <span className="text-xs font-semibold text-[var(--ws-text)]">
                            {doubt.title}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
                        {doubt.answer}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            emitOnboardingAction('student_check_faq');
                            navigate(`/app/doubts?id=${doubt.id}`);
                          }}
                          className="text-[11px] font-medium text-[var(--ws-text-muted)] hover:text-[var(--ws-text)]"
                        >
                          Open thread
                        </button>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                          onClick={() => {
                            recordDeflection(doubt.ticketCode);
                            setSmartQuery('');
                          }}
                        >
                          Solved my doubt
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Course Filter Pill Chips + Search Field */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCourseFilter('all')}
              style={{ borderRadius: tokens.radii.pill }}
              className={`px-3 py-1 text-xs font-medium transition ${
                courseFilter === 'all'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
              }`}
            >
              All
            </button>
            {state.courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCourseFilter(c.id)}
                style={{ borderRadius: tokens.radii.pill }}
                className={`px-3 py-1 font-mono text-xs transition ${
                  courseFilter === c.id
                    ? 'bg-[#8B5CF6] text-white'
                    : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ws-text-muted)]" />
            <input
              type="text"
              value={boardSearch}
              onChange={(e) => setBoardSearch(e.target.value)}
              placeholder="Search courses or topics..."
              aria-label="Search course doubts"
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-9 w-full border border-[var(--ws-border)] bg-[var(--ws-surface)] pl-9 pr-3 text-xs text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
            />
          </div>
        </div>

        {/* Glanceable Compact Rows */}
        {glanceableItems.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="No matching course doubts"
            description="Your home feed surfaces recent course FAQs and open doubts at a glance."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCourseFilter('all');
                  setBoardSearch('');
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div
            style={{ borderRadius: tokens.radii.lg }}
            className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
          >
            {glanceableItems.map((doubt) => {
              const course = state.courses.find((c) => c.id === doubt.courseId);
              const dotColor =
                doubt.isPinnedFaq
                  ? 'bg-[#8B5CF6]'
                  : doubt.status === 'cabin_invited'
                  ? 'bg-amber-400'
                  : doubt.status === 'resolved'
                  ? 'bg-emerald-400'
                  : 'bg-zinc-400';

              return (
                <button
                  key={doubt.id}
                  type="button"
                  onClick={() => navigate(`/app/doubts?id=${doubt.id}`)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-[var(--ws-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                    <span className="truncate text-sm font-medium text-[var(--ws-text)]">
                      {doubt.title}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    {course && <CourseBadge code={course.code} />}
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--ws-text-secondary)]">
                      <ArrowBigUp className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      {doubt.upvotes}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

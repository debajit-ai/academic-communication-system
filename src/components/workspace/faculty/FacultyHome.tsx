import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowBigUp,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  GripVertical,
  Layers,
  Minus,
  MoonStar,
  Pin,
  Plus,
  Send,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { config } from '../../../config/acsConfig';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { useHoverCapable } from '../../../hooks/useHoverCapable';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import {
  CabinStatus,
  DoubtItem,
  TriageBucket,
  Weekday,
} from '../../../types/acs';
import { addMinutesToTime } from '../../../utils/format';
import { GettingStartedChecklist } from '../../onboarding/GettingStartedChecklist';
import { TipDot } from '../../onboarding/TipDot';
import { Button, Drawer, Tabs, TabOption, TiltCard3D } from '../../primitives';
import { CategoryBadge } from '../../ui/Badge';
import { LoadSparkline } from './LoadSparkline';

const AVAILABILITY_TABS: TabOption<CabinStatus>[] = [
  { id: 'In Cabin', label: 'In Cabin' },
  { id: 'Online', label: 'Online' },
  { id: 'Away', label: 'Away' },
];

const COLUMNS: {
  id: TriageBucket;
  title: string;
  subtitle: string;
}[] = [
  { id: 'urgent', title: 'Needs me (urgent)', subtitle: 'High impact & grading' },
  { id: 'faq_candidate', title: 'Can be an FAQ', subtitle: 'Repeatable questions' },
  { id: 'cabin', title: 'Send to cabin hour', subtitle: '1-on-1 walkthroughs' },
];

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function classifyDoubt(doubt: DoubtItem): TriageBucket {
  if (doubt.triageBucket) return doubt.triageBucket;
  if (doubt.category === 'Grading' || doubt.upvotes >= 20) return 'urgent';
  if (doubt.category === 'Project') return 'cabin';
  return 'faq_candidate';
}

export const FacultyHome: React.FC = () => {
  const {
    state,
    notifications,
    latestArrivedDoubtId,
    clearLatestArrivedDoubtId,
    acknowledgeDoubtNotifications,
    updateFacultyStatus,
    toggleFacultyFocusMode,
    moveDoubtBucket,
    answerAndPinDoubt,
    convertDoubtToCabin,
    resolveDoubt,
    addCabinSlot,
    updateFacultySlotCap,
  } = useACS();
  const reducedMotion = usePrefersReducedMotion();
  const hoverCapable = useHoverCapable();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];
  const activeCourse = state.courses.find((c) => c.id === activeFaculty.courseId);

  const [focusedDoubtId, setFocusedDoubtId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TriageBucket | null>(null);
  const [answeringDoubt, setAnsweringDoubt] = useState<DoubtItem | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const cardElementRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Quick weekly slot builder state
  const [slotDay, setSlotDay] = useState<Weekday>('Wed');
  const [slotStart, setSlotStart] = useState('15:00');

  // Open doubts for active faculty's course
  const openDoubts = useMemo(
    () =>
      state.doubts
        .filter((d) => d.courseId === activeFaculty.courseId && d.status === 'open')
        .sort((a, b) => b.upvotes - a.upvotes),
    [state.doubts, activeFaculty.courseId]
  );

  // Ordered flat list for j/k keyboard navigation
  const orderedBoardDoubts = useMemo(() => {
    const byCol: Record<TriageBucket, DoubtItem[]> = {
      urgent: [],
      faq_candidate: [],
      cabin: [],
    };
    for (const d of openDoubts) {
      byCol[classifyDoubt(d)].push(d);
    }
    return {
      byCol,
      flat: [...byCol.urgent, ...byCol.faq_candidate, ...byCol.cabin],
    };
  }, [openDoubts]);

  // Highlighted notifications map by doubt_id
  const highlightedByDoubtId = useMemo(() => {
    const map = new Map<string, (typeof notifications)[number]>();
    if (!config.notify.goldHighlight || !config.notify.triageGoldCard) return map;
    for (const n of notifications) {
      if (n.recipient_faculty_id === activeFaculty.id && n.is_highlighted) {
        map.set(n.doubt_id, n);
      }
    }
    return map;
  }, [notifications, activeFaculty.id]);

  // Auto-scroll newly arrived doubt card into view
  useEffect(() => {
    if (!latestArrivedDoubtId) return;
    const targetEl = cardElementRefs.current[latestArrivedDoubtId];
    if (targetEl) {
      targetEl.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
      setFocusedDoubtId(latestArrivedDoubtId);
      clearLatestArrivedDoubtId();
    }
  }, [latestArrivedDoubtId, orderedBoardDoubts.flat, reducedMotion, clearLatestArrivedDoubtId]);

  // Open Reply Drawer directly when routed via Gold Toast "Reply" button
  useEffect(() => {
    const replyId = searchParams.get('replyDoubtId');
    if (!replyId) return;
    const target = state.doubts.find((d) => d.id === replyId);
    if (target) {
      setAnsweringDoubt(target);
      setAnswerDraft(target.suggestedAnswer ?? '');
      setFocusedDoubtId(target.id);
      void acknowledgeDoubtNotifications(target.id);
      const next = new URLSearchParams(searchParams);
      next.delete('replyDoubtId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, state.doubts, setSearchParams, acknowledgeDoubtNotifications]);

  // Keep focused card valid
  useEffect(() => {
    if (orderedBoardDoubts.flat.length === 0) {
      setFocusedDoubtId(null);
      return;
    }
    if (!focusedDoubtId || !orderedBoardDoubts.flat.some((d) => d.id === focusedDoubtId)) {
      setFocusedDoubtId(orderedBoardDoubts.flat[0].id);
    }
  }, [orderedBoardDoubts.flat, focusedDoubtId]);

  const handleOpenAnswerDrawer = (doubt: DoubtItem) => {
    void acknowledgeDoubtNotifications(doubt.id);
    setAnsweringDoubt(doubt);
    setAnswerDraft(doubt.suggestedAnswer ?? '');
  };

  const handleOneClickConvertFaq = (doubt: DoubtItem) => {
    const quickAnswer =
      doubt.suggestedAnswer?.trim() ||
      `Verified guidance for ${doubt.lectureTopic}: please follow the course board specification under ${doubt.ticketCode}.`;
    answerAndPinDoubt(doubt.id, quickAnswer);
  };

  // Keyboard navigation: j/k to navigate, e to answer, f to make FAQ
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'SELECT' ||
          target?.isContentEditable);

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || answeringDoubt) return;
      if (orderedBoardDoubts.flat.length === 0) return;

      const key = e.key.toLowerCase();
      const idx = orderedBoardDoubts.flat.findIndex((d) => d.id === focusedDoubtId);

      if (key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = idx < 0 ? 0 : (idx + 1) % orderedBoardDoubts.flat.length;
        setFocusedDoubtId(orderedBoardDoubts.flat[nextIdx].id);
      } else if (key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIdx =
          idx < 0
            ? 0
            : (idx - 1 + orderedBoardDoubts.flat.length) % orderedBoardDoubts.flat.length;
        setFocusedDoubtId(orderedBoardDoubts.flat[prevIdx].id);
      } else if (key === 'e' && idx >= 0) {
        e.preventDefault();
        handleOpenAnswerDrawer(orderedBoardDoubts.flat[idx]);
      } else if (key === 'f' && idx >= 0) {
        e.preventDefault();
        handleOneClickConvertFaq(orderedBoardDoubts.flat[idx]);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [orderedBoardDoubts.flat, focusedDoubtId, answeringDoubt]);

  // Tomorrow's booked agenda (Tue)
  const tomorrowAgenda = useMemo(
    () =>
      state.slots
        .filter(
          (s) =>
            s.facultyId === activeFaculty.id &&
            s.day === 'Tue' &&
            s.status === 'booked'
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [state.slots, activeFaculty.id]
  );

  // Empathy Load metrics
  const resolvedCount = state.doubts.filter(
    (d) => d.status === 'resolved' || d.isPinnedFaq
  ).length;
  const messagesHandled = 34 + resolvedCount;
  const hoursSaved = (state.deflectedCount * 6.5) / 60;

  const isFocusMode = Boolean(activeFaculty.focusMode);
  const slotCap = activeFaculty.maxBookingsPerSlot ?? 1;

  const handleSubmitCustomFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answeringDoubt || answerDraft.trim().length < 8) return;
    answerAndPinDoubt(answeringDoubt.id, answerDraft);
    setAnsweringDoubt(null);
    setAnswerDraft('');
  };

  const handleAddWeeklySlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotStart) return;
    addCabinSlot(
      activeFaculty.id,
      slotDay,
      slotStart,
      addMinutesToTime(slotStart, 15),
      slotCap
    );
  };

  const normalizedStatus: CabinStatus =
    activeFaculty.status === 'Busy' ? 'Away' : activeFaculty.status;

  return (
    <div className="space-y-8">
      {/* Top Availability Control & Focus Mode */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="acs-heading-fluid font-semibold text-[var(--ws-text)]">
            {getTimeOfDayGreeting()}, {activeFaculty.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            Your time is protected. · {activeCourse?.code} · Cabin {activeFaculty.cabinNumber} ·{' '}
            {openDoubts.length === 0 ? 'All caught up' : `${openDoubts.length} awaiting triage`}
          </p>
        </div>

        <div data-tour="faculty-availability" className="flex flex-wrap items-center gap-3">
          <Tabs
            items={AVAILABILITY_TABS}
            value={normalizedStatus}
            onChange={(status) => updateFacultyStatus(activeFaculty.id, status)}
            layoutId="faculty-availability-tabs"
            ariaLabel="Faculty availability"
          />

          <button
            type="button"
            onClick={() => toggleFacultyFocusMode(activeFaculty.id)}
            aria-pressed={isFocusMode}
            style={{ borderRadius: tokens.radii.md }}
            className={`acs-focus-ring inline-flex min-h-[40px] items-center gap-2 border px-4 text-xs font-semibold transition duration-200 ${
              isFocusMode
                ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white shadow-[0_0_24px_rgba(139,92,246,0.28)]'
                : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]'
            }`}
          >
            <MoonStar className="h-3.5 w-3.5" />
            <span>Focus mode</span>
            <span className="font-mono text-[10px] opacity-85">
              {isFocusMode ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Focus Mode Active Calm Notice */}
      {isFocusMode && (
        <div
          style={{ borderRadius: tokens.radii.md }}
          className="flex flex-wrap items-center justify-between gap-3 border border-[#8B5CF6]/40 bg-[#8B5CF6]/[0.08] px-5 py-3.5 text-xs"
        >
          <div className="flex items-center gap-2.5 text-[#C4B5FD]">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
            <span>
              Focus mode active — non-urgent triage paused. Incoming matches auto-reply with Course FAQ.
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleFacultyFocusMode(activeFaculty.id)}
            className="font-medium text-[var(--ws-text)] hover:underline"
          >
            Resume all
          </button>
        </div>
      )}

      {/* Getting Started Checklist (collapsible, auto-ticks actions) */}
      <GettingStartedChecklist />

      {/* Empathy "Load" Sparkline */}
      <LoadSparkline
        messagesHandled={messagesHandled}
        doubtsDeflected={state.deflectedCount}
        hoursSaved={hoursSaved}
      />

      {/* 3-Column Triage Board */}
      <div data-tour="faculty-triage-board" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              Triage board
            </h2>
            <TipDot
              tipId="tip-triage-board"
              title="Keyboard triage ready"
              description="Press j / k to move across cards, e to reply, or f to convert a doubt to FAQ."
            />
          </div>
          <span className="font-mono text-[11px] text-[var(--ws-text-muted)] lg:hidden">
            Swipe columns · tap cards to triage
          </span>
          <span className="hidden font-mono text-[11px] text-[var(--ws-text-muted)] lg:inline">
            j/k navigate · e answer · f convert to FAQ
          </span>
        </div>

        <div className="-mx-3.5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-3.5 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
          {COLUMNS.map((col) => {
            const colItems = orderedBoardDoubts.byCol[col.id];
            const pausedByFocus = isFocusMode && col.id !== 'urgent';
            const isDropTarget = dragOverCol === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const droppedId = e.dataTransfer.getData('text/plain');
                  if (droppedId) moveDoubtBucket(droppedId, col.id);
                }}
                style={{ borderRadius: tokens.radii.lg }}
                className={`flex min-h-[260px] w-[84vw] max-w-[340px] shrink-0 snap-start flex-col border p-4 transition duration-200 lg:w-auto lg:max-w-none ${
                  isDropTarget
                    ? 'border-[#8B5CF6] bg-[#8B5CF6]/[0.08]'
                    : 'border-[var(--ws-border)] bg-[var(--ws-surface)]'
                } ${pausedByFocus ? 'opacity-55' : ''}`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ws-text)]">
                      {col.title}
                    </h3>
                    <p className="text-[11px] text-[var(--ws-text-muted)]">
                      {pausedByFocus ? 'Paused in Focus mode' : col.subtitle}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--ws-badge-neutral)] px-2 py-0.5 font-mono text-xs text-[var(--ws-text-secondary)]">
                    {colItems.length}
                  </span>
                </div>

                {/* Column Cards */}
                {colItems.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--ws-border)] py-8 text-center">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400/80" />
                    <p className="mt-2 px-3 text-xs font-medium text-[var(--ws-text-secondary)]">
                      All caught up. Thank you for your time.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colItems.map((doubt) => {
                      const isFocused = focusedDoubtId === doubt.id;
                      const isCluster = (doubt.clusterCount ?? 1) > 1;
                      const goldNotif = highlightedByDoubtId.get(doubt.id);
                      const isGoldHighlighted = Boolean(goldNotif);
                      const isGoldUrgent =
                        isGoldHighlighted &&
                        (goldNotif?.priority === 'urgent' ||
                          doubt.priority === 'urgent' ||
                          doubt.category === 'Grading');

                      return (
                        <TiltCard3D
                          key={doubt.id}
                          cardRef={(el) => {
                            cardElementRefs.current[doubt.id] = el;
                          }}
                          maxTiltDeg={2.8}
                          liftPx={2}
                          glowAccent={isGoldHighlighted ? 'gold' : 'violet'}
                          draggable={hoverCapable}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', doubt.id);
                          }}
                          onClick={() => {
                            setFocusedDoubtId(doubt.id);
                            if (isGoldHighlighted) {
                              void acknowledgeDoubtNotifications(doubt.id);
                            }
                          }}
                          style={{ borderRadius: tokens.radii.md }}
                          className={`relative cursor-pointer border p-4 transition duration-200 ${
                            isGoldHighlighted
                              ? isGoldUrgent
                                ? 'acs-gold-urgent-pulse border-[#FFD54A] bg-[var(--acs-gold-surface-strong)]'
                                : 'acs-gold-card-pulse border-[#FFD54A]/85 bg-[var(--acs-gold-surface)]'
                              : isFocused
                              ? 'border-[#8B5CF6] bg-[#8B5CF6]/[0.08] shadow-[0_0_0_1px_rgba(139,92,246,0.35)]'
                              : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] hover:border-[var(--ws-border-strong)]'
                          }`}
                        >
                          {isGoldHighlighted && (
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FFD54A] via-[#F5B700] to-[#FFB300] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#171204] shadow-[0_0_14px_rgba(255,213,74,0.55)]">
                                {isGoldUrgent ? (
                                  <Zap className="h-2.5 w-2.5" />
                                ) : (
                                  <Sparkles className="h-2.5 w-2.5" />
                                )}
                                NEW{isGoldUrgent ? ' · URGENT' : ''}
                              </span>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void acknowledgeDoubtNotifications(doubt.id);
                                }}
                                title="Acknowledge and stop gold highlight"
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--acs-gold-border)] bg-[var(--ws-surface)]/80 px-2 py-0.5 text-[10px] font-semibold text-[var(--acs-gold-text)] transition hover:bg-[#FFD54A] hover:text-[#171204]"
                              >
                                <Check className="h-2.5 w-2.5" />
                                Acknowledge
                              </button>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <GripVertical className="h-3.5 w-3.5 text-[var(--ws-text-muted)]" />
                              <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                                {doubt.ticketCode}
                              </span>
                              <CategoryBadge category={doubt.category} />
                            </div>
                            <span className="inline-flex items-center gap-1 font-mono text-xs text-[#A78BFA]">
                              <ArrowBigUp className="h-3.5 w-3.5" />
                              {doubt.upvotes}
                            </span>
                          </div>

                          {isCluster && (
                            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#C4B5FD]">
                              <Layers className="h-3 w-3" />
                              {doubt.clusterCount} similar questions
                            </div>
                          )}

                          <p className="mt-2 text-sm font-medium leading-snug text-[var(--ws-text)]">
                            {doubt.title}
                          </p>
                          {isGoldHighlighted && (
                            <p className="mt-1 text-[11px] font-medium text-[var(--acs-gold-text)]">
                              From {doubt.authorName}
                            </p>
                          )}

                          {/* Big Touch-Target One-Click Actions */}
                          <div className="mt-4 flex flex-wrap gap-2">
                            <span
                              data-tour={
                                doubt.id === orderedBoardDoubts.flat[0]?.id
                                  ? 'faculty-convert-faq'
                                  : undefined
                              }
                              className="flex flex-1"
                            >
                              <Button
                                size="sm"
                                leftIcon={<Pin className="h-3.5 w-3.5" />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOneClickConvertFaq(doubt);
                                }}
                                className="min-h-[44px] w-full sm:min-h-[36px]"
                              >
                                Convert to FAQ
                              </Button>
                            </span>

                            {col.id === 'cabin' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  convertDoubtToCabin(
                                    doubt.id,
                                    `Invited by ${activeFaculty.name} to Cabin ${activeFaculty.cabinNumber}.`
                                  );
                                }}
                                className="min-h-[44px] sm:min-h-[36px]"
                              >
                                Invite
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenAnswerDrawer(doubt);
                                }}
                                className="min-h-[44px] sm:min-h-[36px]"
                              >
                                Reply
                              </Button>
                            )}
                          </div>
                        </TiltCard3D>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Cabin-Hour Manager & Tomorrow's Pre-Read Agenda */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tomorrow's Student Agendas Pre-Read */}
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-[var(--ws-border)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ws-text)]">
                Tomorrow’s agenda (Tue)
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
                Student agendas pre-read before cabin hours.
              </p>
            </div>
            <span className="rounded-full bg-[#8B5CF6]/15 px-2.5 py-0.5 font-mono text-xs text-[#C4B5FD]">
              {tomorrowAgenda.length} booked
            </span>
          </div>

          {tomorrowAgenda.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--ws-text-muted)]">
              No sessions booked for tomorrow yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {tomorrowAgenda.map((slot) => (
                <div
                  key={slot.id}
                  style={{ borderRadius: tokens.radii.md }}
                  className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--ws-text)]">
                      {slot.bookedBy}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[#A78BFA]">
                      <Clock className="h-3 w-3" />
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
                    {slot.agenda}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weekly Slot & Per-Slot Cap Manager */}
        <form
          data-tour="faculty-cabin-manager"
          onSubmit={handleAddWeeklySlot}
          style={{ borderRadius: tokens.radii.lg }}
          className="flex flex-col justify-between gap-5 border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6 lg:col-span-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-[var(--ws-text)]">
              Cabin-hour manager
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Define weekly 15-min slots and max bookings per slot.
            </p>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--ws-text-secondary)]">
                  Max bookings per slot
                </span>
                <div className="flex items-center gap-2 rounded-[12px] border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-1">
                  <button
                    type="button"
                    aria-label="Decrease slot cap"
                    onClick={() => updateFacultySlotCap(activeFaculty.id, slotCap - 1)}
                    className="rounded-lg p-1.5 text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-sm font-semibold text-[var(--ws-text)]">
                    {slotCap}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase slot cap"
                    onClick={() => updateFacultySlotCap(activeFaculty.id, slotCap + 1)}
                    className="rounded-lg p-1.5 text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs text-[var(--ws-text-muted)]">
                    Weekday
                  </label>
                  <select
                    value={slotDay}
                    onChange={(e) => setSlotDay(e.target.value as Weekday)}
                    style={{ borderRadius: tokens.radii.sm }}
                    className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-xs text-[var(--ws-text)]"
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[var(--ws-text-muted)]">
                    Start time
                  </label>
                  <input
                    type="time"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    style={{ borderRadius: tokens.radii.sm }}
                    className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 font-mono text-xs text-[var(--ws-text)]"
                  />
                </div>
              </div>
            </div>
          </div>

          <Button type="submit" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
            Add weekly slot
          </Button>
        </form>
      </div>

      {/* Custom Answer & Pin FAQ Drawer (opened by `e` or Reply) */}
      <Drawer
        isOpen={Boolean(answeringDoubt)}
        onClose={() => setAnsweringDoubt(null)}
        title={answeringDoubt ? `${answeringDoubt.ticketCode} · ${activeCourse?.code}` : ''}
        description={answeringDoubt?.lectureTopic}
      >
        {answeringDoubt && (
          <form onSubmit={handleSubmitCustomFaq} className="space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--ws-text)]">
                {answeringDoubt.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ws-text-secondary)]">
                {answeringDoubt.description}
              </p>
            </div>

            {(answeringDoubt.clusterCount ?? 1) > 1 && (
              <div
                style={{ borderRadius: tokens.radii.sm }}
                className="border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3.5 py-2.5 text-xs text-[#C4B5FD]"
              >
                One reply pins this FAQ and auto-resolves {answeringDoubt.clusterCount}{' '}
                similar student doubts.
              </div>
            )}

            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--ws-text-secondary)]">
                FAQ Answer
              </label>
              <textarea
                rows={4}
                autoFocus
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Write a single clear answer..."
                style={{ borderRadius: tokens.radii.sm }}
                className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)] focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-2.5">
              <Button
                type="submit"
                fullWidth
                disabled={answerDraft.trim().length < 8}
                leftIcon={<Send className="h-4 w-4" />}
              >
                Pin answer & auto-resolve
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    convertDoubtToCabin(
                      answeringDoubt.id,
                      `Invited to Cabin ${activeFaculty.cabinNumber}.`
                    );
                    setAnsweringDoubt(null);
                  }}
                >
                  Cabin invite
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    resolveDoubt(answeringDoubt.id);
                    setAnsweringDoubt(null);
                  }}
                >
                  Mark resolved
                </Button>
              </div>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
};

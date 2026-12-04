import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarPlus,
  CalendarSync,
  Check,
  Clock,
  Heart,
  MapPin,
  Trash2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { CabinSlot, Weekday } from '../../../types/acs';
import { downloadCabinICS } from '../../../utils/calendar';
import { TipDot } from '../../onboarding/TipDot';
import { Avatar, BottomSheet, Button } from '../../primitives';
import { CabinStatusBadge, CourseBadge } from '../../ui/Badge';

const WEEK_DAYS: { id: Weekday; dateLabel: string }[] = [
  { id: 'Mon', dateLabel: 'Nov 30' },
  { id: 'Tue', dateLabel: 'Dec 1' },
  { id: 'Wed', dateLabel: 'Dec 2' },
  { id: 'Thu', dateLabel: 'Dec 3' },
  { id: 'Fri', dateLabel: 'Dec 4' },
];

type DerivedSlotState = 'available' | 'booked' | 'booked_mine' | 'full' | 'faculty_away';

export const BookView: React.FC = () => {
  const {
    state,
    bookCabinSlot,
    rescheduleCabinSlot,
    cancelCabinBooking,
    sendFacultyThanks,
    showToast,
  } = useACS();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedDay, setSelectedDay] = useState<Weekday>('Mon');
  const [facultyFilter, setFacultyFilter] = useState<string>(
    searchParams.get('faculty') ?? 'all'
  );

  // Bottom sheet state
  const [activeSlot, setActiveSlot] = useState<CabinSlot | null>(null);
  const [sheetMode, setSheetMode] = useState<'compose' | 'confirmed' | 'manage'>('compose');
  const [agenda, setAgenda] = useState('');
  const [agendaError, setAgendaError] = useState('');
  const [reschedulingFrom, setReschedulingFrom] = useState<CabinSlot | null>(null);
  const [thankedSlotIds, setThankedSlotIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const paramFac = searchParams.get('faculty');
    if (paramFac) setFacultyFilter(paramFac);
  }, [searchParams]);

  const visibleFaculty = useMemo(() => {
    if (facultyFilter === 'all') return state.faculty;
    const matched = state.faculty.filter((f) => f.id === facultyFilter);
    return matched.length > 0 ? matched : state.faculty;
  }, [state.faculty, facultyFilter]);

  const activeFaculty = useMemo(() => {
    if (!activeSlot) return state.faculty[0];
    return state.faculty.find((f) => f.id === activeSlot.facultyId) ?? state.faculty[0];
  }, [activeSlot, state.faculty]);

  const activeCourse = state.courses.find((c) => c.id === activeFaculty.courseId);

  const handleOpenAvailable = (slot: CabinSlot) => {
    setActiveSlot(slot);
    setSheetMode('compose');
    if (reschedulingFrom?.agenda) {
      setAgenda(reschedulingFrom.agenda.slice(0, 140));
    } else {
      setAgenda('');
    }
    setAgendaError('');
  };

  const handleOpenMine = (slot: CabinSlot) => {
    setActiveSlot(slot);
    setSheetMode('manage');
    setAgenda(slot.agenda ?? '');
    setAgendaError('');
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = agenda.trim();
    if (trimmed.length < 6) {
      setAgendaError('Add at least 6 characters for your agenda.');
      return;
    }
    if (trimmed.length > 140) {
      setAgendaError('Keep your agenda under 140 characters.');
      return;
    }
    if (!activeSlot) return;

    const ok = reschedulingFrom
      ? rescheduleCabinSlot(reschedulingFrom.id, activeSlot.id, trimmed)
      : bookCabinSlot(activeSlot.id, trimmed);

    if (ok) {
      setReschedulingFrom(null);
      setActiveSlot({ ...activeSlot, status: 'booked', agenda: trimmed, bookedBy: state.studentName });
      setSheetMode('confirmed');
    }
  };

  const handleAddToCalendar = () => {
    if (!activeSlot) return;
    downloadCabinICS(activeSlot, activeFaculty, activeCourse);
    showToast('Added to calendar', 'Downloaded .ics invite for your 15-min slot.', 'emerald');
  };

  const handleCancelBooking = () => {
    if (!activeSlot) return;
    cancelCabinBooking(activeSlot.id);
    setActiveSlot(null);
    setReschedulingFrom(null);
  };

  const handleStartReschedule = () => {
    if (!activeSlot) return;
    setReschedulingFrom(activeSlot);
    setActiveSlot(null);
    showToast('Pick a new 15-min slot', 'Select any available window to reschedule.', 'violet');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="acs-heading-fluid font-semibold text-[var(--ws-text)]">
              Book cabin hours
            </h1>
            <TipDot
              tipId="tip-cabin-booking"
              title="15-minute prepared slots"
              description="Choose an open slot and add a short 140-character agenda so faculty arrive prepared."
            />
          </div>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            {reschedulingFrom
              ? `Rescheduling ${reschedulingFrom.day} ${reschedulingFrom.startTime} — select a new slot.`
              : 'Select a day and claim a 15-minute slot with a short agenda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {reschedulingFrom && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setReschedulingFrom(null)}
            >
              Cancel reschedule
            </Button>
          )}
          <button
            type="button"
            onClick={() => {
              setFacultyFilter('all');
              if (searchParams.has('faculty')) setSearchParams({}, { replace: true });
            }}
            style={{ borderRadius: tokens.radii.pill }}
            className={`px-3 py-1 text-xs font-medium transition ${
              facultyFilter === 'all'
                ? 'bg-[#8B5CF6] text-white'
                : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
            }`}
          >
            All faculty
          </button>
          {state.faculty.map((f) => {
            const c = state.courses.find((course) => course.id === f.courseId);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFacultyFilter(f.id)}
                style={{ borderRadius: tokens.radii.pill }}
                className={`px-3 py-1 font-mono text-xs transition ${
                  facultyFilter === f.id
                    ? 'bg-[#8B5CF6] text-white'
                    : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
                }`}
              >
                {c?.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Week Strip (horizontally scrollable snap on tight phones, 5-up grid >= sm) */}
      <div data-tour="book-week-strip" className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {WEEK_DAYS.map((day) => {
          const active = selectedDay === day.id;
          const openCount = state.slots.filter(
            (s) =>
              s.day === day.id &&
              s.status === 'available' &&
              (facultyFilter === 'all' || s.facultyId === facultyFilter)
          ).length;

          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDay(day.id)}
              style={{ borderRadius: tokens.radii.md }}
              className={`acs-focus-ring flex min-h-[56px] flex-col items-center justify-center border px-1 py-2.5 transition duration-200 sm:py-3 ${
                active
                  ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-[var(--ws-text)]'
                  : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:border-[var(--ws-border-strong)]'
              }`}
            >
              <span className="text-xs font-semibold">{day.id}</span>
              <span className="mt-0.5 font-mono text-[10px] text-[var(--ws-text-muted)]">
                {day.dateLabel}
              </span>
              <span className="mt-1.5 font-mono text-[10px] text-[#A78BFA]">
                {openCount} open
              </span>
            </button>
          );
        })}
      </div>

      {/* 15-Minute Slot Grids per Faculty */}
      <div className="space-y-6">
        {visibleFaculty.map((fac) => {
          const course = state.courses.find((c) => c.id === fac.courseId);
          const daySlots = state.slots
            .filter((s) => s.facultyId === fac.id && s.day === selectedDay)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));

          const bookedToday = daySlots.filter(
            (s) => s.status === 'booked' || s.status === 'completed'
          ).length;
          const capReached = bookedToday >= fac.dailyCap;

          return (
            <section
              key={fac.id}
              style={{ borderRadius: tokens.radii.lg }}
              className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ws-border)] pb-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    initials={fac.initials}
                    status={fac.status === 'Away' || fac.status === 'Busy' ? 'busy' : 'online'}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[var(--ws-text)]">
                        {fac.name}
                      </h2>
                      {course && <CourseBadge code={course.code} />}
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-[var(--ws-text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {fac.cabinNumber}
                      </span>
                      <span>·</span>
                      <span className="font-mono">
                        {bookedToday}/{fac.dailyCap} booked
                      </span>
                    </p>
                  </div>
                </div>

                <CabinStatusBadge status={fac.status} />
              </div>

              {daySlots.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--ws-text-muted)]">
                  No office hours on {selectedDay} · Schedule: {fac.officeHoursText}
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                  {daySlots.map((slot) => {
                    let derivedState: DerivedSlotState = 'available';
                    if (slot.status === 'blocked') derivedState = 'faculty_away';
                    else if (slot.status === 'booked' && slot.bookedBy === state.studentName)
                      derivedState = 'booked_mine';
                    else if (slot.status === 'booked' || slot.status === 'completed')
                      derivedState = 'booked';
                    else if (capReached) derivedState = 'full';

                    const clickable =
                      derivedState === 'available' || derivedState === 'booked_mine';

                    const labelMap: Record<DerivedSlotState, string> = {
                      available: 'Available',
                      booked_mine: 'Your slot',
                      booked: 'Booked',
                      full: 'Full',
                      faculty_away: 'Faculty away',
                    };

                    const stateClasses: Record<DerivedSlotState, string> = {
                      available:
                        'border-[var(--ws-border)] bg-[var(--ws-subtle)] hover:border-[#8B5CF6]/65 hover:bg-[#8B5CF6]/[0.08]',
                      booked_mine:
                        'border-[#8B5CF6]/60 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/20',
                      booked:
                        'border-[var(--ws-border)] bg-[var(--ws-subtle)] opacity-55 cursor-not-allowed',
                      full: 'border-amber-500/25 bg-amber-500/[0.04] opacity-70 cursor-not-allowed',
                      faculty_away:
                        'border-[var(--ws-border)] bg-[var(--ws-subtle)] opacity-45 cursor-not-allowed',
                    };

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          if (derivedState === 'available') handleOpenAvailable(slot);
                          else if (derivedState === 'booked_mine') handleOpenMine(slot);
                        }}
                        style={{ borderRadius: tokens.radii.md }}
                        className={`acs-focus-ring flex flex-col items-start border p-3 text-left transition duration-200 ${stateClasses[derivedState]}`}
                      >
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--ws-text)]">
                          <Clock className="h-3 w-3 text-[#8B5CF6]" />
                          {slot.startTime}
                        </span>
                        <span
                          className={`mt-1.5 text-[11px] font-medium ${
                            derivedState === 'booked_mine'
                              ? 'text-[#C4B5FD]'
                              : derivedState === 'full'
                              ? 'text-amber-400'
                              : derivedState === 'available'
                              ? 'text-emerald-400'
                              : 'text-[var(--ws-text-muted)]'
                          }`}
                        >
                          {labelMap[derivedState]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Bottom Sheet: Agenda Entry -> Animated Confirmation -> Add to Calendar / Cancel / Reschedule */}
      <BottomSheet
        isOpen={Boolean(activeSlot)}
        onClose={() => setActiveSlot(null)}
        title={
          sheetMode === 'confirmed'
            ? 'Slot confirmed'
            : sheetMode === 'manage'
            ? 'Your cabin booking'
            : reschedulingFrom
            ? 'Reschedule 15-min slot'
            : 'Add short agenda'
        }
        description={
          activeSlot
            ? `${activeFaculty.name} · Cabin ${activeFaculty.cabinNumber} · ${activeSlot.day} ${activeSlot.startTime}–${activeSlot.endTime}`
            : ''
        }
      >
        <AnimatePresence mode="wait">
          {sheetMode === 'compose' && (
            <motion.form
              key="compose"
              onSubmit={handleConfirm}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: tokens.motion.ui.duration }}
              className="space-y-5"
            >
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="sheet-agenda"
                    className="text-xs font-medium text-[var(--ws-text-secondary)]"
                  >
                    Agenda (max 140 chars) *
                  </label>
                  <span
                    className={`font-mono text-[11px] ${
                      agenda.length > 130
                        ? 'text-amber-400'
                        : 'text-[var(--ws-text-muted)]'
                    }`}
                  >
                    {agenda.length}/140
                  </span>
                </div>
                <textarea
                  id="sheet-agenda"
                  rows={3}
                  maxLength={140}
                  autoFocus
                  value={agenda}
                  onChange={(e) => {
                    setAgenda(e.target.value);
                    if (agendaError) setAgendaError('');
                  }}
                  placeholder="e.g., Debug xv6 page fault trap handler in Lab 2..."
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
                />
                {agendaError && (
                  <p className="mt-1.5 text-xs text-red-400">{agendaError}</p>
                )}
              </div>

              <div
                style={{ borderRadius: tokens.radii.sm }}
                className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3.5 py-2.5 text-xs text-[var(--ws-text-secondary)]"
              >
                Please arrive on time and come prepared. Faculty time is valuable.
              </div>

              <Button type="submit" fullWidth>
                {reschedulingFrom ? 'Confirm reschedule' : 'Confirm booking'}
              </Button>
            </motion.form>
          )}

          {(sheetMode === 'confirmed' || sheetMode === 'manage') && activeSlot && (
            <motion.div
              key="confirmed"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: tokens.motion.ui.duration }}
              className="space-y-6"
            >
              {sheetMode === 'confirmed' && (
                <div className="flex flex-col items-center py-2 text-center">
                  <motion.div
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                    className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-[0_0_28px_rgba(16,185,129,0.22)]"
                  >
                    <Check className="h-7 w-7" />
                  </motion.div>
                  <p className="mt-3 font-display text-base font-semibold text-[var(--ws-text)]">
                    Reserved {activeSlot.day} at {activeSlot.startTime}
                  </p>
                </div>
              )}

              <div
                style={{ borderRadius: tokens.radii.md }}
                className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-4"
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
                  Agenda
                </p>
                <p className="mt-1.5 text-sm text-[var(--ws-text)]">
                  {activeSlot.agenda || agenda}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    leftIcon={<CalendarPlus className="h-4 w-4" />}
                    onClick={handleAddToCalendar}
                  >
                    Add to calendar
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={Boolean(thankedSlotIds[activeSlot.id])}
                    leftIcon={<Heart className="h-3.5 w-3.5 text-[#A78BFA]" />}
                    onClick={() => {
                      sendFacultyThanks(
                        activeFaculty.id,
                        `${activeSlot.day} · ${activeSlot.startTime}–${activeSlot.endTime}`
                      );
                      setThankedSlotIds((prev) => ({ ...prev, [activeSlot.id]: true }));
                    }}
                  >
                    {thankedSlotIds[activeSlot.id] ? 'Thanks sent' : 'Send thanks'}
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="secondary"
                    leftIcon={<CalendarSync className="h-3.5 w-3.5" />}
                    onClick={handleStartReschedule}
                  >
                    Reschedule
                  </Button>
                  <Button
                    variant="danger"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={handleCancelBooking}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </BottomSheet>
    </div>
  );
};

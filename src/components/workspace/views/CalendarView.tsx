import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Heart,
  Lock,
  Minus,
  Plus,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { CabinSlot, CabinStatus, Weekday } from '../../../types/acs';
import { addMinutesToTime } from '../../../utils/format';
import { Button, Drawer, EmptyState, Modal, Tabs, TabOption } from '../../primitives';
import { CourseBadge } from '../../ui/Badge';

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const STATUS_TABS: TabOption<CabinStatus>[] = [
  { id: 'In Cabin', label: 'In Cabin' },
  { id: 'Online', label: 'Online' },
  { id: 'Away', label: 'Away' },
];

export const CalendarView: React.FC = () => {
  const {
    state,
    cancelCabinBooking,
    updateFacultyStatus,
    updateFacultyDailyCap,
    toggleSlotAvailability,
    addCabinSlot,
    completeBookedSlot,
    sendFacultyThanks,
  } = useACS();
  const navigate = useNavigate();

  const [selectedDay, setSelectedDay] = useState<Weekday>('Mon');
  const [selectedBooking, setSelectedBooking] = useState<CabinSlot | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newStartTime, setNewStartTime] = useState('15:30');
  const [thankedSlotIds, setThankedSlotIds] = useState<Record<string, boolean>>({});

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];

  const myBookings = useMemo(
    () =>
      state.slots.filter(
        (s) =>
          (s.status === 'booked' || s.status === 'completed') &&
          s.bookedBy === state.studentName
      ),
    [state.slots, state.studentName]
  );

  const facultyDaySlots = useMemo(
    () =>
      state.slots
        .filter((s) => s.facultyId === activeFaculty.id && s.day === selectedDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [state.slots, activeFaculty.id, selectedDay]
  );

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStartTime) return;
    const ok = addCabinSlot(
      activeFaculty.id,
      selectedDay,
      newStartTime,
      addMinutesToTime(newStartTime, 15)
    );
    if (ok) setAddModalOpen(false);
  };

  // Student / CR Calendar: My Bookings
  if (state.role !== 'faculty') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
              Confirmed 15-minute cabin sessions.
            </p>
          </div>
          <Button
            leftIcon={<CalendarPlus className="h-4 w-4" />}
            onClick={() => navigate('/app/book')}
          >
            Book slot
          </Button>
        </div>

        {myBookings.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" />}
            title="No upcoming sessions"
            description="Calendar tracks your confirmed 15-minute cabin sessions and prepared agendas."
            action={
              <Button size="sm" onClick={() => navigate('/app/book')}>
                Book slot
              </Button>
            }
          />
        ) : (
          <div
            style={{ borderRadius: tokens.radii.lg }}
            className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
          >
            {myBookings.map((slot) => {
              const fac = state.faculty.find((f) => f.id === slot.facultyId);
              const course = state.courses.find((c) => c.id === fac?.courseId);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedBooking(slot)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[var(--ws-hover)]"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                      {slot.day} · {slot.startTime}
                    </span>
                    {course && <CourseBadge code={course.code} />}
                    <span className="text-sm font-medium text-[var(--ws-text)]">
                      {fac?.name}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[var(--ws-text-muted)]">
                    {fac?.cabinNumber}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <Drawer
          isOpen={Boolean(selectedBooking)}
          onClose={() => setSelectedBooking(null)}
          title={
            selectedBooking
              ? `${selectedBooking.day} · ${selectedBooking.startTime}–${selectedBooking.endTime}`
              : ''
          }
          description={
            selectedBooking
              ? state.faculty.find((f) => f.id === selectedBooking.facultyId)?.name
              : ''
          }
        >
          {selectedBooking && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-medium text-[var(--ws-text-muted)]">Agenda</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ws-text)]">
                  {selectedBooking.agenda}
                </p>
              </div>
              <div className="space-y-2.5">
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={Boolean(thankedSlotIds[selectedBooking.id])}
                  leftIcon={<Heart className="h-4 w-4 text-[#A78BFA]" />}
                  onClick={() => {
                    sendFacultyThanks(
                      selectedBooking.facultyId,
                      `${selectedBooking.day} · ${selectedBooking.startTime}–${selectedBooking.endTime}`
                    );
                    setThankedSlotIds((prev) => ({
                      ...prev,
                      [selectedBooking.id]: true,
                    }));
                  }}
                >
                  {thankedSlotIds[selectedBooking.id] ? 'Thanks sent' : 'Send thanks'}
                </Button>
                {selectedBooking.status === 'booked' && (
                  <Button
                    variant="danger"
                    fullWidth
                    onClick={() => {
                      cancelCabinBooking(selectedBooking.id);
                      setSelectedBooking(null);
                    }}
                  >
                    Cancel booking
                  </Button>
                )}
              </div>
            </div>
          )}
        </Drawer>
      </div>
    );
  }

  // Faculty Calendar: Office Hours Manager
  const dayTabs: TabOption<Weekday>[] = WEEKDAYS.map((d) => ({ id: d, label: d }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
            Office hours
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            {activeFaculty.cabinNumber} · {activeFaculty.officeHoursText}
          </p>
        </div>

        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAddModalOpen(true)}>
          Add slot
        </Button>
      </div>

      {/* Live Status & Daily Cap */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ws-border)] bg-[var(--ws-surface)] p-5"
        >
          <span className="text-sm font-medium text-[var(--ws-text)]">Live presence</span>
          <Tabs
            items={STATUS_TABS}
            value={activeFaculty.status === 'Busy' ? 'Away' : activeFaculty.status}
            onChange={(status) => updateFacultyStatus(activeFaculty.id, status)}
            layoutId="faculty-live-status"
          />
        </div>

        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="flex items-center justify-between gap-3 border border-[var(--ws-border)] bg-[var(--ws-surface)] p-5"
        >
          <span className="text-sm font-medium text-[var(--ws-text)]">Daily cap</span>
          <div className="flex items-center gap-2 rounded-[12px] border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-1">
            <button
              type="button"
              aria-label="Decrease daily cap"
              onClick={() => updateFacultyDailyCap(activeFaculty.id, activeFaculty.dailyCap - 1)}
              className="rounded-lg p-1.5 text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-8 text-center font-mono text-sm font-semibold text-[var(--ws-text)]">
              {activeFaculty.dailyCap}
            </span>
            <button
              type="button"
              aria-label="Increase daily cap"
              onClick={() => updateFacultyDailyCap(activeFaculty.id, activeFaculty.dailyCap + 1)}
              className="rounded-lg p-1.5 text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Day Slots */}
      <Tabs
        items={dayTabs}
        value={selectedDay}
        onChange={setSelectedDay}
        layoutId="faculty-day-tabs"
      />

      {facultyDaySlots.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title={`No slots on ${selectedDay}`}
          description="Use Office hours to schedule weekly 15-minute cabin windows and daily caps."
          action={
            <Button size="sm" onClick={() => setAddModalOpen(true)}>
              Add slot
            </Button>
          }
        />
      ) : (
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
        >
          {facultyDaySlots.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <button
                type="button"
                disabled={slot.status !== 'booked'}
                onClick={() => slot.status === 'booked' && setSelectedBooking(slot)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
              >
                <span className="font-mono text-sm font-semibold text-[var(--ws-text)]">
                  {slot.startTime}–{slot.endTime}
                </span>
                <span className="truncate text-xs text-[var(--ws-text-secondary)]">
                  {slot.status === 'available'
                    ? 'Open'
                    : slot.status === 'booked'
                    ? `Booked · ${slot.bookedBy}`
                    : slot.status === 'completed'
                    ? `Completed · ${slot.bookedBy}`
                    : 'Blocked'}
                </span>
              </button>

              {(slot.status === 'available' || slot.status === 'blocked') && (
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={
                    slot.status === 'available' ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={() => toggleSlotAvailability(slot.id)}
                >
                  {slot.status === 'available' ? 'Block' : 'Reopen'}
                </Button>
              )}
              {slot.status === 'booked' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelectedBooking(slot)}
                >
                  Agenda
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Booked Slot Agenda Drawer */}
      <Drawer
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={selectedBooking?.bookedBy ?? 'Booked session'}
        description={
          selectedBooking
            ? `${selectedBooking.day} · ${selectedBooking.startTime}–${selectedBooking.endTime}`
            : ''
        }
      >
        {selectedBooking && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium text-[var(--ws-text-muted)]">Student agenda</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ws-text)]">
                {selectedBooking.agenda}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => {
                  completeBookedSlot(selectedBooking.id);
                  setSelectedBooking(null);
                }}
              >
                Complete
              </Button>
              <Button
                variant="secondary"
                leftIcon={<XCircle className="h-4 w-4" />}
                onClick={() => {
                  cancelCabinBooking(selectedBooking.id);
                  setSelectedBooking(null);
                }}
              >
                Release
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add 15m Slot Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={`Add slot on ${selectedDay}`}
        size="sm"
      >
        <form onSubmit={handleAddSlot} className="space-y-5">
          <div>
            <label
              htmlFor="new-slot-time"
              className="mb-2 block text-xs font-medium text-[var(--ws-text-secondary)]"
            >
              Start time (15-min duration)
            </label>
            <input
              id="new-slot-time"
              type="time"
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 font-mono text-sm text-[var(--ws-text)]"
            />
          </div>
          <Button type="submit" fullWidth>
            Add 15-min slot
          </Button>
        </form>
      </Modal>
    </div>
  );
};

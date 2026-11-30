import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ACSState,
  AnnouncementTemplate,
  CabinStatus,
  CRDigestItem,
  DoubtCategory,
  RoleView,
  TriageBucket,
  Weekday,
} from '../types/acs';
import { findDeflectionMatches } from '../utils/deflection';
import { emitOnboardingAction } from '../utils/onboarding';
import { loadACSState, resetACSState, saveACSState } from '../utils/storage';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'violet' | 'emerald' | 'amber' | 'error';
}

interface CreateDoubtInput {
  courseId: string;
  category: DoubtCategory;
  lectureTopic: string;
  title: string;
  description: string;
}

interface CreateCRDigestInput {
  courseId: string;
  title: string;
  batchLabel: string;
  items: Omit<CRDigestItem, 'id'>[];
}

interface ACSContextValue {
  state: ACSState;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  setRole: (role: RoleView) => void;
  setActiveFacultyId: (facultyId: string) => void;
  toggleUpvote: (doubtId: string) => void;
  recordDeflection: (ticketCode?: string) => void;
  createDoubt: (input: CreateDoubtInput) => string;
  answerAndPinDoubt: (doubtId: string, answer: string) => void;
  moveDoubtBucket: (doubtId: string, bucket: TriageBucket) => void;
  convertDoubtToCabin: (doubtId: string, cabinNote?: string, suggestedSlotId?: string) => void;
  resolveDoubt: (doubtId: string, resolutionNote?: string) => void;
  addPeerReply: (doubtId: string, text: string) => void;
  bookCabinSlot: (slotId: string, agenda: string, linkedDoubtId?: string) => boolean;
  rescheduleCabinSlot: (oldSlotId: string, newSlotId: string, agenda: string, linkedDoubtId?: string) => boolean;
  cancelCabinBooking: (slotId: string) => void;
  updateFacultyStatus: (facultyId: string, status: CabinStatus) => void;
  toggleFacultyFocusMode: (facultyId: string) => void;
  updateFacultyDailyCap: (facultyId: string, dailyCap: number) => void;
  updateFacultySlotCap: (facultyId: string, maxBookingsPerSlot: number) => void;
  toggleSlotAvailability: (slotId: string) => void;
  addCabinSlot: (
    facultyId: string,
    day: Weekday,
    startTime: string,
    endTime: string,
    maxBookings?: number
  ) => boolean;
  completeBookedSlot: (slotId: string) => void;
  toggleEscalateDoubt: (doubtId: string) => void;
  publishWeeklyDigest: (input: {
    courseId: string;
    title: string;
    summaryNote: string;
    includedDoubtIds: string[];
  }) => void;
  publishAnnouncement: (input: {
    courseId: string;
    template: AnnouncementTemplate;
    title: string;
    message: string;
  }) => void;
  sendRelayBundle: (courseId: string, doubtIds: string[], customNote?: string) => string | null;
  createCRDigest: (input: CreateCRDigestInput) => string;
  replyToCRDigest: (digestId: string, reply: string) => void;
  sendFacultyThanks: (facultyId: string, slotLabel: string, message?: string) => void;
  resetDemo: () => void;
}

const ACSContext = createContext<ACSContextValue | null>(null);

export const ACSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ACSState>(() => loadACSState());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    saveACSState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (
    title: string,
    description?: string,
    variant: ToastMessage['variant'] = 'violet'
  ) => {
    setToast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      variant,
    });
  };

  const dismissToast = () => setToast(null);

  const setRole = (role: RoleView) => {
    setState((prev) => ({ ...prev, role }));
  };

  const setActiveFacultyId = (facultyId: string) => {
    setState((prev) => ({ ...prev, activeFacultyId: facultyId }));
  };

  const toggleUpvote = (doubtId: string) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) => {
        if (d.id !== doubtId) return d;
        const nextActive = !d.upvotedByCurrentStudent;
        return {
          ...d,
          upvotedByCurrentStudent: nextActive,
          upvotes: Math.max(0, d.upvotes + (nextActive ? 1 : -1)),
        };
      }),
    }));
  };

  const recordDeflection = (ticketCode?: string) => {
    setState((prev) => ({ ...prev, deflectedCount: prev.deflectedCount + 1 }));
    emitOnboardingAction('student_check_faq');
    showToast(
      'Question resolved via Smart FAQ Deflection',
      ticketCode
        ? `Matched ${ticketCode} — no duplicate faculty ticket created.`
        : 'Saved faculty triage bandwidth.',
      'emerald'
    );
  };

  const createDoubt = (input: CreateDoubtInput): string => {
    const nextNum =
      state.doubts.reduce((max, item) => {
        const num = Number(item.ticketCode.replace('ACS-', ''));
        return Number.isNaN(num) ? max : Math.max(max, num);
      }, 112) + 1;
    const ticketCode = `ACS-${nextNum}`;
    const id = `dbt-${Date.now()}`;

    const fac = state.faculty.find((f) => f.courseId === input.courseId);
    const autoBucket: TriageBucket =
      input.category === 'Grading'
        ? 'urgent'
        : input.category === 'Project'
        ? 'cabin'
        : 'faq_candidate';

    // Focus Mode: auto-reply with matching FAQ if faculty has Focus Mode active
    const faqMatch = fac?.focusMode
      ? findDeflectionMatches(`${input.title} ${input.description}`, state.doubts, input.courseId).find(
          (m) => m.doubt.isPinnedFaq && Boolean(m.doubt.answer)
        )
      : undefined;

    setState((prev) => ({
      ...prev,
      deflectedCount: faqMatch ? prev.deflectedCount + 1 : prev.deflectedCount,
      doubts: [
        {
          id,
          ticketCode,
          courseId: input.courseId,
          category: input.category,
          lectureTopic: input.lectureTopic.trim() || 'General Course Topic',
          title: input.title.trim(),
          description: input.description.trim(),
          authorName: prev.studentName,
          createdAt: new Date().toISOString(),
          upvotes: 1,
          upvotedByCurrentStudent: true,
          status: faqMatch ? 'resolved' : 'open',
          isPinnedFaq: false,
          triageBucket: autoBucket,
          ...(faqMatch
            ? {
                answer: `Auto-reply (Focus mode): ${faqMatch.doubt.answer}`,
                answeredBy: `${fac?.name ?? 'Faculty'} · Auto-FAQ`,
                answeredAt: new Date().toISOString(),
                resolutionNote: `Auto-replied via ${faqMatch.doubt.ticketCode} during Focus mode.`,
                autoResolvedByFaqId: faqMatch.doubt.id,
              }
            : {}),
        },
        ...prev.doubts,
      ],
    }));

    if (faqMatch) {
      showToast(
        `${ticketCode} auto-replied via FAQ`,
        `Faculty Focus mode active — matched ${faqMatch.doubt.ticketCode}.`,
        'emerald'
      );
    } else {
      showToast(
        `Ticket ${ticketCode} submitted`,
        'Auto-triaged to course board and faculty queue.',
        'violet'
      );
    }
    emitOnboardingAction('student_ask_doubt');
    return ticketCode;
  };

  const answerAndPinDoubt = (doubtId: string, answer: string) => {
    const trimmed = answer.trim();
    if (!trimmed) return;

    const targetDoubt = state.doubts.find((d) => d.id === doubtId);
    if (!targetDoubt) return;

    // Identify similar open doubts in the same course so they auto-resolve & notify
    const similarMatches = findDeflectionMatches(
      `${targetDoubt.title} ${targetDoubt.lectureTopic}`,
      state.doubts.filter((d) => d.id !== doubtId && d.status === 'open' && d.courseId === targetDoubt.courseId),
      targetDoubt.courseId
    );
    const similarIds = new Set(similarMatches.map((m) => m.doubt.id));
    const totalAutoResolved =
      similarIds.size + Math.max(0, (targetDoubt.clusterCount ?? 1) - 1);

    setState((prev) => {
      const fac = prev.faculty.find((f) => f.courseId === targetDoubt.courseId) ?? prev.faculty[0];
      return {
        ...prev,
        deflectedCount: prev.deflectedCount + Math.max(1, totalAutoResolved),
        doubts: prev.doubts.map((d) => {
          if (d.id === doubtId) {
            return {
              ...d,
              status: 'pinned_faq',
              isPinnedFaq: true,
              answer: trimmed,
              answeredBy: fac.name,
              answeredAt: new Date().toISOString(),
            };
          }
          if (similarIds.has(d.id)) {
            return {
              ...d,
              status: 'resolved',
              answer: trimmed,
              answeredBy: `${fac.name} · Auto-FAQ`,
              answeredAt: new Date().toISOString(),
              autoResolvedByFaqId: doubtId,
              resolutionNote: `Auto-resolved & notified via ${targetDoubt.ticketCode} FAQ.`,
            };
          }
          return d;
        }),
      };
    });

    emitOnboardingAction('faculty_convert_faq');
    showToast(
      'Thank you — pinned to Course FAQ',
      totalAutoResolved > 0
        ? `${totalAutoResolved} similar ${totalAutoResolved === 1 ? 'doubt' : 'doubts'} auto-resolved & notified.`
        : 'Now live for Smart Deflection.',
      'emerald'
    );
  };

  const moveDoubtBucket = (doubtId: string, bucket: TriageBucket) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) => (d.id === doubtId ? { ...d, triageBucket: bucket } : d)),
    }));
  };

  const convertDoubtToCabin = (doubtId: string, cabinNote?: string, suggestedSlotId?: string) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              status: 'cabin_invited',
              cabinNote:
                cabinNote?.trim() ||
                'Best walked through in person — please book a 15-minute cabin slot with this ticket code.',
              suggestedSlotId,
            }
          : d
      ),
    }));
    showToast('Converted to Cabin-Hour invitation', 'Student notified to claim a 15-min cabin slot.', 'amber');
  };

  const resolveDoubt = (doubtId: string, resolutionNote?: string) => {
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              status: 'resolved',
              resolutionNote: resolutionNote?.trim() || 'Marked resolved by course instructor.',
            }
          : d
      ),
    }));
    showToast('Doubt marked resolved', 'All caught up in active triage.', 'emerald');
  };

  const addPeerReply = (doubtId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              peerReplies: [
                ...(d.peerReplies ?? []),
                {
                  id: `pr-${Date.now()}`,
                  authorName: prev.studentName,
                  text: trimmed,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : d
      ),
    }));
    showToast('Peer reply added', undefined, 'violet');
  };

  const bookCabinSlot = (slotId: string, agenda: string, linkedDoubtId?: string): boolean => {
    const trimmedAgenda = agenda.trim();
    if (trimmedAgenda.length < 6) return false;

    const targetSlot = state.slots.find((s) => s.id === slotId);
    if (!targetSlot || targetSlot.status !== 'available') return false;

    const fac = state.faculty.find((f) => f.id === targetSlot.facultyId);
    if (!fac) return false;

    const dayBookedCount = state.slots.filter(
      (s) =>
        s.facultyId === fac.id &&
        s.day === targetSlot.day &&
        (s.status === 'booked' || s.status === 'completed')
    ).length;

    if (dayBookedCount >= fac.dailyCap) {
      showToast(
        'Daily booking cap reached',
        `${fac.name} has reached ${fac.dailyCap} bookings on ${targetSlot.day}. Try another day.`,
        'amber'
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? {
              ...s,
              status: 'booked',
              bookedBy: prev.studentName,
              agenda: trimmedAgenda,
              linkedDoubtId,
              bookedAt: new Date().toISOString(),
            }
          : s
      ),
    }));

    emitOnboardingAction('student_book_slot');
    showToast(
      `Cabin slot confirmed with ${fac.name}`,
      `${targetSlot.day} · ${targetSlot.startTime}–${targetSlot.endTime} · Cabin ${fac.cabinNumber}`,
      'emerald'
    );
    return true;
  };

  const rescheduleCabinSlot = (
    oldSlotId: string,
    newSlotId: string,
    agenda: string,
    linkedDoubtId?: string
  ): boolean => {
    const trimmedAgenda = agenda.trim();
    if (trimmedAgenda.length < 6) return false;

    const targetSlot = state.slots.find((s) => s.id === newSlotId);
    if (!targetSlot || targetSlot.status !== 'available') return false;

    const fac = state.faculty.find((f) => f.id === targetSlot.facultyId);
    if (!fac) return false;

    const dayBookedCount = state.slots.filter(
      (s) =>
        s.id !== oldSlotId &&
        s.facultyId === fac.id &&
        s.day === targetSlot.day &&
        (s.status === 'booked' || s.status === 'completed')
    ).length;

    if (dayBookedCount >= fac.dailyCap) {
      showToast(
        'Daily booking cap reached',
        `${fac.name} has reached ${fac.dailyCap} bookings on ${targetSlot.day}.`,
        'amber'
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => {
        if (s.id === oldSlotId) {
          return {
            ...s,
            status: 'available',
            bookedBy: undefined,
            agenda: undefined,
            linkedDoubtId: undefined,
            bookedAt: undefined,
          };
        }
        if (s.id === newSlotId) {
          return {
            ...s,
            status: 'booked',
            bookedBy: prev.studentName,
            agenda: trimmedAgenda,
            linkedDoubtId,
            bookedAt: new Date().toISOString(),
          };
        }
        return s;
      }),
    }));

    showToast(
      `Rescheduled with ${fac.name}`,
      `${targetSlot.day} · ${targetSlot.startTime}–${targetSlot.endTime}`,
      'emerald'
    );
    return true;
  };

  const cancelCabinBooking = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? {
              ...s,
              status: 'available',
              bookedBy: undefined,
              agenda: undefined,
              linkedDoubtId: undefined,
              bookedAt: undefined,
            }
          : s
      ),
    }));
    showToast('Cabin slot released', 'The 15-minute slot is now open again.', 'violet');
  };

  const updateFacultyStatus = (facultyId: string, status: CabinStatus) => {
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) => (f.id === facultyId ? { ...f, status } : f)),
    }));
    emitOnboardingAction('faculty_set_availability');
    showToast(`Availability set to "${status}"`, 'Synced across student booking.', 'violet');
  };

  const toggleFacultyFocusMode = (facultyId: string) => {
    const target = state.faculty.find((f) => f.id === facultyId);
    const nextVal = !(target?.focusMode ?? false);
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) =>
        f.id === facultyId ? { ...f, focusMode: nextVal } : f
      ),
    }));
    showToast(
      nextVal ? 'Focus mode enabled' : 'Focus mode paused',
      nextVal
        ? 'Non-urgent triage paused · FAQ auto-replies active.'
        : 'All triage columns resumed.',
      nextVal ? 'emerald' : 'violet'
    );
  };

  const updateFacultyDailyCap = (facultyId: string, dailyCap: number) => {
    const safeCap = Math.max(1, Math.min(12, dailyCap));
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) => (f.id === facultyId ? { ...f, dailyCap: safeCap } : f)),
    }));
    showToast(`Daily cap set to ${safeCap} slots/day`, undefined, 'violet');
  };

  const updateFacultySlotCap = (facultyId: string, maxBookingsPerSlot: number) => {
    const safeCap = Math.max(1, Math.min(6, maxBookingsPerSlot));
    setState((prev) => ({
      ...prev,
      faculty: prev.faculty.map((f) =>
        f.id === facultyId ? { ...f, maxBookingsPerSlot: safeCap } : f
      ),
    }));
    showToast(`Max bookings per slot set to ${safeCap}`, undefined, 'violet');
  };

  const toggleSlotAvailability = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => {
        if (s.id !== slotId) return s;
        if (s.status === 'available') return { ...s, status: 'blocked' };
        if (s.status === 'blocked') return { ...s, status: 'available' };
        return s;
      }),
    }));
  };

  const addCabinSlot = (
    facultyId: string,
    day: Weekday,
    startTime: string,
    endTime: string,
    maxBookings?: number
  ): boolean => {
    const exists = state.slots.some(
      (s) => s.facultyId === facultyId && s.day === day && s.startTime === startTime
    );
    if (exists) {
      showToast('Slot already exists', `${day} at ${startTime} is already configured.`, 'amber');
      return false;
    }

    const fac = state.faculty.find((f) => f.id === facultyId);
    setState((prev) => ({
      ...prev,
      slots: [
        ...prev.slots,
        {
          id: `slt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          facultyId,
          day,
          startTime,
          endTime,
          status: 'available',
          maxBookings: maxBookings ?? fac?.maxBookingsPerSlot ?? 1,
        },
      ],
    }));
    emitOnboardingAction('faculty_add_slot');
    showToast('Added 15-minute office slot', `${day} · ${startTime}–${endTime}`, 'emerald');
    return true;
  };

  const completeBookedSlot = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => (s.id === slotId ? { ...s, status: 'completed' } : s)),
    }));
    showToast('Session marked complete. Thank you.', undefined, 'emerald');
  };

  const createCRDigest = (input: CreateCRDigestInput): string => {
    const course = state.courses.find((c) => c.id === input.courseId);
    const facultyId = course?.facultyId ?? state.faculty[0].id;
    const nextNum = state.digests.length + 1;
    const digestCode = `CRD-${String(nextNum).padStart(2, '0')}`;

    setState((prev) => ({
      ...prev,
      digests: [
        {
          id: `dig-${Date.now()}`,
          digestCode,
          courseId: input.courseId,
          facultyId,
          crName: prev.crName,
          title: input.title.trim(),
          batchLabel: input.batchLabel.trim() || 'B.Tech CSE Sem V · Section A & B',
          createdAt: new Date().toISOString(),
          status: 'pending',
          items: input.items.map((item, idx) => ({
            ...item,
            id: `di-${Date.now()}-${idx}`,
          })),
        },
        ...prev.digests,
      ],
    }));

    const facName = state.faculty.find((f) => f.id === facultyId)?.name ?? 'Faculty';
    showToast(
      `${digestCode} submitted to ${facName}`,
      `Consolidated ${input.items.length} batch-wide items into a single digest.`,
      'violet'
    );
    return digestCode;
  };

  const replyToCRDigest = (digestId: string, reply: string) => {
    const trimmed = reply.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      digests: prev.digests.map((d) =>
        d.id === digestId
          ? {
              ...d,
              status: 'replied',
              facultyReply: trimmed,
              repliedAt: new Date().toISOString(),
            }
          : d
      ),
    }));
    showToast('Consolidated reply sent to CR', 'CR View updated with your response.', 'emerald');
  };

  const toggleEscalateDoubt = (doubtId: string) => {
    const target = state.doubts.find((d) => d.id === doubtId);
    const nextVal = !(target?.escalatedToCR ?? false);
    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        d.id === doubtId ? { ...d, escalatedToCR: nextVal } : d
      ),
    }));
    showToast(
      nextVal ? 'Added to CR Relay queue' : 'Removed from Relay queue',
      undefined,
      'violet'
    );
  };

  const publishWeeklyDigest = (input: {
    courseId: string;
    title: string;
    summaryNote: string;
    includedDoubtIds: string[];
  }) => {
    const course = state.courses.find((c) => c.id === input.courseId);
    setState((prev) => ({
      ...prev,
      weeklyDigests: [
        {
          id: `wd-${Date.now()}`,
          courseId: input.courseId,
          title: input.title.trim(),
          summaryNote: input.summaryNote.trim(),
          includedDoubtIds: input.includedDoubtIds,
          publishedAt: new Date().toISOString(),
          publishedBy: prev.crName,
        },
        ...prev.weeklyDigests,
      ],
    }));
    emitOnboardingAction('cr_publish_digest');
    showToast(
      `Published ${course?.code ?? ''} Weekly Digest`,
      `Shared ${input.includedDoubtIds.length} top doubts & answers with the class.`,
      'emerald'
    );
  };

  const publishAnnouncement = (input: {
    courseId: string;
    template: AnnouncementTemplate;
    title: string;
    message: string;
  }) => {
    const course = state.courses.find((c) => c.id === input.courseId);
    setState((prev) => ({
      ...prev,
      announcements: [
        {
          id: `ann-${Date.now()}`,
          courseId: input.courseId,
          template: input.template,
          title: input.title.trim(),
          message: input.message.trim(),
          publishedAt: new Date().toISOString(),
          publishedBy: prev.crName,
        },
        ...prev.announcements,
      ],
    }));
    showToast(
      `${input.template} published`,
      `${course?.code ?? ''} · Sent to enrolled students.`,
      'emerald'
    );
  };

  const sendRelayBundle = (
    courseId: string,
    doubtIds: string[],
    customNote?: string
  ): string | null => {
    const bundled = state.doubts.filter((d) => doubtIds.includes(d.id));
    if (bundled.length === 0) return null;

    const course = state.courses.find((c) => c.id === courseId);
    const facultyId = course?.facultyId ?? state.faculty[0].id;
    const fac = state.faculty.find((f) => f.id === facultyId);
    const nextNum = state.digests.length + 1;
    const digestCode = `CRD-${String(nextNum).padStart(2, '0')}`;

    const items: CRDigestItem[] = bundled.map((d, idx) => ({
      id: `relay-${Date.now()}-${idx}`,
      topicType:
        d.category === 'Grading'
          ? 'Grading / Exam'
          : d.category === 'Project'
          ? 'Lab Schedules'
          : 'Logistics',
      summary: `${d.title} (${d.ticketCode})`,
      affectedCount: Math.max(8, d.upvotes),
    }));

    if (customNote && customNote.trim()) {
      items.push({
        id: `relay-note-${Date.now()}`,
        topicType: 'Logistics',
        summary: customNote.trim(),
        affectedCount: 45,
      });
    }

    setState((prev) => ({
      ...prev,
      doubts: prev.doubts.map((d) =>
        doubtIds.includes(d.id) ? { ...d, escalatedToCR: false } : d
      ),
      digests: [
        {
          id: `dig-${Date.now()}`,
          digestCode,
          courseId,
          facultyId,
          crName: prev.crName,
          title: `${course?.code ?? ''} Escalated Relay · ${bundled.length} items`,
          batchLabel: 'B.Tech CSE · Escalated via CR Relay Queue',
          createdAt: new Date().toISOString(),
          status: 'pending',
          items,
        },
        ...prev.digests,
      ],
    }));

    emitOnboardingAction('cr_bundle_relay');
    showToast(
      `Relay ${digestCode} sent to ${fac?.name ?? 'Faculty'}`,
      `Bundled ${bundled.length} escalated doubts into one structured packet.`,
      'emerald'
    );
    return digestCode;
  };

  const sendFacultyThanks = (facultyId: string, slotLabel: string, message?: string) => {
    const fac = state.faculty.find((f) => f.id === facultyId);
    const noteText =
      message?.trim() ||
      `Thank you for your time during the ${slotLabel} cabin session.`;

    setState((prev) => ({
      ...prev,
      thankYouNotes: [
        {
          id: `thk-${Date.now()}`,
          facultyId,
          fromName: prev.studentName,
          slotLabel,
          message: noteText,
          createdAt: new Date().toISOString(),
        },
        ...prev.thankYouNotes,
      ],
    }));

    showToast(
      `Thank-you sent to ${fac?.name ?? 'Faculty'}`,
      'Your appreciation note has been delivered.',
      'emerald'
    );
  };

  const resetDemo = () => {
    const fresh = resetACSState();
    setState(fresh);
    showToast('Demo state restored', 'All courses, doubts, cabin slots, and CR digests reset.', 'violet');
  };

  const value = useMemo<ACSContextValue>(
    () => ({
      state,
      toast,
      dismissToast,
      showToast,
      setRole,
      setActiveFacultyId,
      toggleUpvote,
      recordDeflection,
      createDoubt,
      answerAndPinDoubt,
      moveDoubtBucket,
      convertDoubtToCabin,
      resolveDoubt,
      addPeerReply,
      bookCabinSlot,
      rescheduleCabinSlot,
      cancelCabinBooking,
      updateFacultyStatus,
      toggleFacultyFocusMode,
      updateFacultyDailyCap,
      updateFacultySlotCap,
      toggleSlotAvailability,
      addCabinSlot,
      completeBookedSlot,
      toggleEscalateDoubt,
      publishWeeklyDigest,
      publishAnnouncement,
      sendRelayBundle,
      createCRDigest,
      replyToCRDigest,
      sendFacultyThanks,
      resetDemo,
    }),
    [state, toast]
  );

  return <ACSContext.Provider value={value}>{children}</ACSContext.Provider>;
};

export function useACS(): ACSContextValue {
  const ctx = useContext(ACSContext);
  if (!ctx) throw new Error('useACS must be used inside ACSProvider');
  return ctx;
}

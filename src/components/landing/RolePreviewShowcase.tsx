import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowBigUp,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Layers,
  Pin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  MOCK_COURSES,
  MOCK_DIGESTS,
  MOCK_DOUBTS,
  MOCK_FACULTY,
  MOCK_FAQS,
  MOCK_SLOTS,
} from '../../data/mockData';
import { tokens } from '../../design-system/tokens';
import { RoleView } from '../../types/acs';
import { Badge, Tabs, TabOption } from '../primitives';

const ROLE_TABS: TabOption<RoleView>[] = [
  { id: 'student', label: 'Student', icon: <GraduationCap className="h-3.5 w-3.5" /> },
  { id: 'faculty', label: 'Faculty', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: 'cr', label: 'CR', icon: <Users className="h-3.5 w-3.5" /> },
];

export const RolePreviewShowcase: React.FC = () => {
  const [role, setRole] = useState<RoleView>('student');

  const topFaq = MOCK_FAQS[0];
  const topDoubt = MOCK_DOUBTS[0];
  const leadFaculty = MOCK_FACULTY[0];
  const openSlot = MOCK_SLOTS.find(
    (s) => s.facultyId === leadFaculty.id && s.status === 'available'
  );
  const pendingDigest = MOCK_DIGESTS[0];
  const courseCode =
    MOCK_COURSES.find((c) => c.id === topDoubt.courseId)?.code ?? 'CS301';

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <div className="flex justify-center">
        <Tabs
          items={ROLE_TABS}
          value={role}
          onChange={setRole}
          layoutId="landing-role-preview"
        />
      </div>

      <div
        style={{ borderRadius: tokens.radii.lg }}
        className="relative min-h-[260px] overflow-hidden border border-white/[0.09] bg-[rgba(14,14,20,0.68)] p-8 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_64px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at top right, rgba(139, 92, 246, 0.1), transparent 60%)',
          }}
        />

        <AnimatePresence mode="wait">
          {role === 'student' && (
            <motion.div
              key="student"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="relative z-10 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="violet" mono>
                    {courseCode}
                  </Badge>
                  <Badge variant="glass" dot pulse>
                    Smart FAQ Deflection
                  </Badge>
                </div>
                <span className="font-mono text-xs text-zinc-400">
                  {leadFaculty.cabinNumber} · {leadFaculty.status}
                </span>
              </div>

              <div className="rounded-[12px] border border-[#8B5CF6]/30 bg-[#8B5CF6]/[0.08] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[#DDD6FE]">
                  <Pin className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  <span>Instant Answer Found · {topFaq.ticketCode}</span>
                </div>
                <p className="mt-2 font-hero text-sm font-medium text-white">
                  {topFaq.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <CalendarClock className="h-4 w-4 text-[#A78BFA]" />
                  <span>
                    Next slot: {openSlot?.day} {openSlot?.startTime}–{openSlot?.endTime}
                  </span>
                </div>
                <Badge variant="violet" mono>
                  <ArrowBigUp className="h-3.5 w-3.5" />
                  {topFaq.upvotes} peers
                </Badge>
              </div>
            </motion.div>
          )}

          {role === 'faculty' && (
            <motion.div
              key="faculty"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="relative z-10 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="success" dot pulse>
                    {leadFaculty.status}
                  </Badge>
                  <span className="text-xs text-zinc-400">
                    Cap {leadFaculty.dailyCap} slots/day
                  </span>
                </div>
                <Badge variant="violet" mono>
                  Sorted by Upvotes
                </Badge>
              </div>

              <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#C4B5FD]">
                    {topDoubt.ticketCode} · {topDoubt.upvotes} upvotes
                  </span>
                  <Badge variant="neutral">{topDoubt.category}</Badge>
                </div>
                <p className="mt-2 font-hero text-sm font-medium text-white">
                  {topDoubt.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="violet">Convert to FAQ</Badge>
                <Badge variant="warning">Invite to Cabin</Badge>
                <Badge variant="success">Auto-resolve cluster</Badge>
              </div>
            </motion.div>
          )}

          {role === 'cr' && (
            <motion.div
              key="cr"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="relative z-10 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="violet" mono>
                    {pendingDigest.digestCode}
                  </Badge>
                  <Badge variant="warning">Weekly Digest</Badge>
                </div>
                <span className="font-mono text-xs text-zinc-400">
                  {pendingDigest.items.length} bundled topics
                </span>
              </div>

              <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-4">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Layers className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>{pendingDigest.batchLabel}</span>
                </div>
                <p className="mt-2 font-hero text-sm font-medium text-white">
                  {pendingDigest.title}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Replaces ~120 separate emails
                </span>
                <span className="font-mono text-zinc-300">1-click publish</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

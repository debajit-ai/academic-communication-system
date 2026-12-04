import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowBigUp,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  Eye,
  Pin,
  Send,
  Sparkles,
  Zap,
} from 'lucide-react';
import { config } from '../../config/acsConfig';
import { useACS } from '../../context/ACSContext';
import { tokens } from '../../design-system/tokens';
import { DoubtCategory, DoubtDeliveryStatus } from '../../types/acs';
import { findDeflectionMatches } from '../../utils/deflection';
import { Badge, Button, Modal } from '../primitives';
import { CourseBadge } from '../ui/Badge';
import { AskDoubtPrefill } from '../workspace/views/HomeView';

interface AskDoubtModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefill?: AskDoubtPrefill;
}

const CATEGORIES: { id: DoubtCategory; hint: string }[] = [
  { id: 'Academic Doubt', hint: 'Concepts & lectures' },
  { id: 'Grading', hint: 'Rubrics & scores' },
  { id: 'Project', hint: 'Labs & codebases' },
  { id: 'Admin', hint: 'Deadlines & pairings' },
];

const STEPS = [
  { num: 1, label: 'Course' },
  { num: 2, label: 'Question' },
  { num: 3, label: 'Category' },
] as const;

export const AskDoubtModal: React.FC<AskDoubtModalProps> = ({
  isOpen,
  onClose,
  prefill,
}) => {
  const {
    state,
    createDoubt,
    recordDeflection,
    toggleUpvote,
    lastSubmittedTracker,
    retryQueuedDoubts,
  } = useACS();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [courseId, setCourseId] = useState<string>(state.courses[0]?.id ?? 'cs301');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DoubtCategory>('Academic Doubt');
  const [lectureTopic, setLectureTopic] = useState('');
  const [urgentPriority, setUrgentPriority] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSubmittedTicket(null);
    if (prefill?.courseId) setCourseId(prefill.courseId);
    if (prefill?.title) {
      setTitle(prefill.title);
      setStep(2);
    } else {
      setStep(1);
    }
  }, [isOpen, prefill]);

  const selectedCourse = useMemo(
    () => state.courses.find((c) => c.id === courseId) ?? state.courses[0],
    [state.courses, courseId]
  );

  // Live AI-style duplicate & FAQ deflection suggestions
  const suggestions = useMemo(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length < 3) return [];
    return findDeflectionMatches(combined, state.doubts, courseId);
  }, [title, description, state.doubts, courseId]);

  const resetAndClose = () => {
    setStep(1);
    setTitle('');
    setDescription('');
    setLectureTopic('');
    setCategory('Academic Doubt');
    setUrgentPriority(false);
    setSubmittedTicket(null);
    onClose();
  };

  const handleDeflect = (ticketCode: string) => {
    recordDeflection(ticketCode);
    resetAndClose();
  };

  const handleUpvoteExisting = (
    doubtId: string,
    ticketCode: string,
    alreadyUpvoted: boolean
  ) => {
    if (!alreadyUpvoted) toggleUpvote(doubtId);
    recordDeflection(ticketCode);
    resetAndClose();
  };

  const canProceedQuestion = title.trim().length >= 8;
  const canSubmitFinal =
    canProceedQuestion &&
    (lectureTopic.trim().length >= 2 || selectedCourse.topics.length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitFinal) return;
    const ticket = createDoubt({
      courseId,
      category,
      lectureTopic: lectureTopic.trim() || selectedCourse.topics[0],
      title,
      description: description.trim() || title.trim(),
      priority: urgentPriority || category === 'Grading' ? 'urgent' : 'normal',
    });
    if (config.notify.studentDeliveryStatus) {
      setSubmittedTicket(ticket);
    } else {
      resetAndClose();
    }
  };

  const deliveryStatus: DoubtDeliveryStatus = lastSubmittedTracker?.status ?? 'sent';
  const deliveryIndex =
    deliveryStatus === 'seen' ? 2 : deliveryStatus === 'delivered' ? 1 : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title={
        submittedTicket
          ? lastSubmittedTracker?.queued
            ? 'Saved in retry queue'
            : 'Sent. Faculty notified'
          : 'Ask a Doubt'
      }
      description={
        submittedTicket
          ? lastSubmittedTracker?.queued
            ? 'Faculty server is currently unreachable. Will send automatically once reachable.'
            : 'Live delivery tracking directly from the faculty channel.'
          : '3 quick steps with instant FAQ deflection.'
      }
      size="lg"
    >
      {submittedTicket ? (
        <div className="space-y-6">
          <div
            style={{ borderRadius: tokens.radii.md }}
            className="border border-emerald-500/35 bg-emerald-500/[0.08] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span className="font-display text-base font-semibold text-[var(--ws-text)]">
                  Sent. Faculty notified
                </span>
              </div>
              <Badge variant="violet" mono>
                {lastSubmittedTracker?.ticketCode ?? submittedTicket}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-[var(--ws-text-secondary)]">
              Routed to{' '}
              <span className="font-semibold text-[var(--ws-text)]">
                {lastSubmittedTracker?.facultyName ?? 'Course Faculty'}
              </span>{' '}
              ({lastSubmittedTracker?.courseCode ?? selectedCourse.code})
            </p>

            {/* Live 3-step Delivery Stepper: Sent -> Delivered -> Seen by faculty */}
            {lastSubmittedTracker?.queued && (
              <div
                style={{ borderRadius: tokens.radii.sm }}
                className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
              >
                <span>
                  Send failed ({lastSubmittedTracker.sendError || 'Server unreachable'}). Queued for auto-retry.
                </span>
                <button
                  type="button"
                  onClick={() => void retryQueuedDoubts()}
                  className="rounded border border-amber-400/45 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/25"
                >
                  Retry now
                </button>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { key: 'sent', label: 'Sent', icon: Send },
                { key: 'delivered', label: 'Delivered', icon: CheckCheck },
                { key: 'seen', label: 'Seen by faculty', icon: Eye },
              ].map((item, idx) => {
                const reached = deliveryIndex >= idx;
                const isSeenStep = idx === 2 && reached;
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    style={{ borderRadius: tokens.radii.sm }}
                    className={`flex flex-col items-center gap-1.5 border px-2 py-3 text-center transition-all duration-300 ${
                      isSeenStep
                        ? 'border-[var(--acs-gold-border)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)] shadow-[0_0_18px_var(--acs-gold-glow)]'
                        : reached
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400'
                        : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-muted)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-[11px] font-semibold">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={resetAndClose}>Done</Button>
          </div>
        </div>
      ) : (
      <div className="space-y-6">
        {/* 3-Step Indicator */}
        <div className="flex items-center gap-2">
          {STEPS.map((s, idx) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <React.Fragment key={s.num}>
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold transition ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : active
                        ? 'bg-[#8B5CF6] text-white'
                        : 'border border-[var(--ws-border)] text-[var(--ws-text-muted)]'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : s.num}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      active
                        ? 'text-[var(--ws-text)]'
                        : 'text-[var(--ws-text-muted)]'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className="h-px flex-1 bg-[var(--ws-border)]" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {/* STEP 1: COURSE */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="space-y-5"
            >
              <div className="grid gap-3">
                {state.courses.map((course) => {
                  const fac = state.faculty.find((f) => f.id === course.facultyId);
                  const selected = course.id === courseId;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => {
                        setCourseId(course.id);
                        setLectureTopic('');
                      }}
                      style={{ borderRadius: tokens.radii.md }}
                      className={`acs-focus-ring flex items-center justify-between border p-4 text-left transition ${
                        selected
                          ? 'border-[#8B5CF6]/60 bg-[#8B5CF6]/[0.1]'
                          : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] hover:border-[var(--ws-border-strong)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <CourseBadge code={course.code} />
                          <span className="text-sm font-semibold text-[var(--ws-text)]">
                            {course.name}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--ws-text-muted)]">
                          {fac?.name} · {course.semester}
                        </p>
                      </div>
                      {selected && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end border-t border-[var(--ws-border)] pt-4">
                <Button
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() => setStep(2)}
                >
                  Next
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: QUESTION + AI DUPLICATE SUGGESTIONS */}
          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="step-question-title"
                  className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]"
                >
                  What’s your doubt?
                </label>
                <input
                  id="step-question-title"
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Clock vs LRU page replacement pointer..."
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring h-11 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3.5 text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
                />
              </div>

              {/* AI-Style Duplicate / Deflection Suggestions */}
              <AnimatePresence>
                {suggestions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: tokens.motion.ui.duration }}
                    style={{ borderRadius: tokens.radii.md }}
                    className="border border-[#8B5CF6]/45 bg-[#8B5CF6]/[0.08] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD]">
                        <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                        AI Suggestion · Possible match found
                      </span>
                      <Badge variant="violet" mono>
                        {Math.min(98, Math.round(suggestions[0].score * 14 + 45))}% match
                      </Badge>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {suggestions.slice(0, 2).map(({ doubt }) => (
                        <div
                          key={doubt.id}
                          style={{ borderRadius: tokens.radii.sm }}
                          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-3.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                              {doubt.ticketCode}
                            </span>
                            {doubt.isPinnedFaq && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8B5CF6]">
                                <Pin className="h-3 w-3" />
                                Verified FAQ
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-medium text-[var(--ws-text)]">
                            {doubt.title}
                          </p>
                          {doubt.answer ? (
                            <>
                              <p className="mt-2 rounded border border-[#8B5CF6]/20 bg-[#8B5CF6]/[0.05] p-2.5 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
                                {doubt.answer}
                              </p>
                              <div className="mt-2.5 flex justify-end">
                                <Button
                                  type="button"
                                  size="sm"
                                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                  onClick={() => handleDeflect(doubt.ticketCode)}
                                >
                                  This answered it
                                </Button>
                              </div>
                            </>
                          ) : (
                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="text-xs text-[var(--ws-text-muted)]">
                                Already open ({doubt.upvotes} upvotes)
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                leftIcon={<ArrowBigUp className="h-3.5 w-3.5" />}
                                onClick={() =>
                                  handleUpvoteExisting(
                                    doubt.id,
                                    doubt.ticketCode,
                                    doubt.upvotedByCurrentStudent
                                  )
                                }
                              >
                                {doubt.upvotedByCurrentStudent ? 'Upvoted' : 'Upvote duplicate'}
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="step-question-desc"
                    className="text-xs font-medium text-[var(--ws-text-secondary)]"
                  >
                    Context (optional)
                  </label>
                  <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                    {description.length}/240
                  </span>
                </div>
                <textarea
                  id="step-question-desc"
                  rows={2}
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Slide number, lab error, or specific sub-question..."
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[var(--ws-border)] pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  disabled={!canProceedQuestion}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() => setStep(3)}
                >
                  Next
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: CATEGORY + SUBMIT */}
          {step === 3 && (
            <motion.form
              key="step-3"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
              className="space-y-5"
            >
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--ws-text-secondary)]">
                  Category
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {CATEGORIES.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        style={{ borderRadius: tokens.radii.md }}
                        className={`acs-focus-ring border p-3.5 text-left transition ${
                          selected
                            ? 'border-[#8B5CF6]/60 bg-[#8B5CF6]/15'
                            : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] hover:border-[var(--ws-border-strong)]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--ws-text)]">
                          {cat.id}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ws-text-muted)]">
                          {cat.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
                  Lecture topic
                </label>
                <input
                  type="text"
                  value={lectureTopic}
                  onChange={(e) => setLectureTopic(e.target.value)}
                  placeholder={selectedCourse.topics[0]}
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3.5 text-sm text-[var(--ws-text)]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedCourse.topics.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLectureTopic(t)}
                      style={{ borderRadius: tokens.radii.pill }}
                      className={`border px-2.5 py-1 text-[11px] transition ${
                        lectureTopic === t
                          ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/15 text-[#C4B5FD]'
                          : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-muted)] hover:text-[var(--ws-text)]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{ borderRadius: tokens.radii.sm }}
                className="flex flex-wrap items-center justify-between gap-2 border border-[#8B5CF6]/25 bg-[#8B5CF6]/[0.06] px-3.5 py-2.5 text-xs text-[var(--ws-text-secondary)]"
              >
                <span>Check if this is already answered. It saves your faculty time.</span>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="font-medium text-[#A78BFA] hover:underline"
                >
                  {suggestions.length > 0
                    ? `View ${suggestions.length} matching ${
                        suggestions.length === 1 ? 'FAQ' : 'FAQs'
                      }`
                    : 'Review FAQ matches'}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--ws-border)] pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ws-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={urgentPriority || category === 'Grading'}
                    disabled={category === 'Grading'}
                    onChange={(e) => setUrgentPriority(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#F5B700]"
                  />
                  <Zap className="h-3.5 w-3.5 text-[#F5B700]" />
                  <span>Mark as urgent for faculty</span>
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--ws-border)] pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                  onClick={() => setStep(2)}
                >
                  Back
                </Button>
                <Button type="submit" leftIcon={<Send className="h-3.5 w-3.5" />}>
                  Submit doubt
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
      )}
    </Modal>
  );
};

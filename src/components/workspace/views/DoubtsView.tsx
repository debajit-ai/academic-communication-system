import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowBigUp,
  CalendarClock,
  CheckCircle2,
  MessageSquarePlus,
  Pin,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { config } from '../../../config/acsConfig';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { DoubtItem } from '../../../types/acs';
import { formatRelativeTime } from '../../../utils/format';
import { Avatar, Button, Drawer, EmptyState, Tabs, TabOption } from '../../primitives';
import { CategoryBadge, CourseBadge, DoubtStatusBadge } from '../../ui/Badge';

interface DoubtsViewProps {
  onOpenAskDoubt: () => void;
}

type DoubtTab = 'all' | 'faq' | 'open';

export const DoubtsView: React.FC<DoubtsViewProps> = ({ onOpenAskDoubt }) => {
  const {
    state,
    toggleUpvote,
    addPeerReply,
    toggleEscalateDoubt,
    answerAndPinDoubt,
    convertDoubtToCabin,
    resolveDoubt,
    acknowledgeDoubtNotifications,
  } = useACS();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'faq' ? 'faq' : 'all';
  const [tab, setTab] = useState<DoubtTab>(
    state.role === 'faculty' && initialTab === 'all' ? 'open' : initialTab
  );
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoubtId, setSelectedDoubtId] = useState<string | null>(
    searchParams.get('id')
  );
  const [answerDraft, setAnswerDraft] = useState('');
  const [peerReplyDraft, setPeerReplyDraft] = useState('');

  useEffect(() => {
    const paramId = searchParams.get('id');
    const paramTab = searchParams.get('tab');
    if (paramId) {
      setSelectedDoubtId(paramId);
      if (state.role === 'faculty') {
        void acknowledgeDoubtNotifications(paramId);
      }
    }
    if (paramTab === 'faq') setTab('faq');
  }, [searchParams, state.role, acknowledgeDoubtNotifications]);

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];

  const tabOptions: TabOption<DoubtTab>[] =
    state.role === 'faculty'
      ? [
          { id: 'open', label: 'Queue' },
          { id: 'faq', label: 'FAQs' },
          { id: 'all', label: 'All' },
        ]
      : [
          { id: 'all', label: 'All' },
          { id: 'faq', label: 'FAQs' },
          { id: 'open', label: 'Open' },
        ];

  const filteredDoubts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.doubts
      .filter((d) => {
        if (state.role === 'faculty' && courseFilter === 'all') {
          if (d.courseId !== activeFaculty.courseId) return false;
        } else if (courseFilter !== 'all' && d.courseId !== courseFilter) {
          return false;
        }
        if (tab === 'faq' && !d.isPinnedFaq) return false;
        if (tab === 'open' && d.status !== 'open') return false;
        if (q) {
          const hay = `${d.ticketCode} ${d.title} ${d.lectureTopic}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.upvotes - a.upvotes);
  }, [state.doubts, state.role, activeFaculty.courseId, courseFilter, tab, searchQuery]);

  const selectedDoubt: DoubtItem | null = useMemo(
    () => state.doubts.find((d) => d.id === selectedDoubtId) ?? null,
    [state.doubts, selectedDoubtId]
  );

  const selectedCourse = selectedDoubt
    ? state.courses.find((c) => c.id === selectedDoubt.courseId)
    : undefined;

  const openDrawer = (id: string) => {
    setSelectedDoubtId(id);
    setAnswerDraft('');
    setPeerReplyDraft('');
    if (state.role === 'faculty') {
      void acknowledgeDoubtNotifications(id);
    }
  };

  const closeDrawer = () => {
    setSelectedDoubtId(null);
    setAnswerDraft('');
    setPeerReplyDraft('');
    if (searchParams.has('id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('id');
      setSearchParams(next, { replace: true });
    }
  };

  const handlePinFaq = () => {
    if (!selectedDoubt || answerDraft.trim().length < 8) return;
    answerAndPinDoubt(selectedDoubt.id, answerDraft);
    setAnswerDraft('');
  };

  const handleAddPeerReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoubt || peerReplyDraft.trim().length < 2) return;
    addPeerReply(selectedDoubt.id, peerReplyDraft);
    setPeerReplyDraft('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Max 1 Primary Action */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
            {state.role === 'faculty' ? 'Triage queue' : 'Doubts & FAQs'}
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            {state.role === 'faculty'
              ? 'Open a thread to publish an FAQ, invite to cabin, or resolve.'
              : 'Click any row to view official answers and peer replies.'}
          </p>
        </div>

        {state.role !== 'faculty' && (
          <Button
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={onOpenAskDoubt}
          >
            Ask a Doubt
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            items={tabOptions}
            value={tab}
            onChange={setTab}
            layoutId="doubts-view-tabs"
          />

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setCourseFilter('all')}
              style={{ borderRadius: tokens.radii.pill }}
              className={`min-h-[44px] px-3 py-1 text-xs font-medium transition sm:min-h-0 ${
                courseFilter === 'all'
                  ? 'bg-[var(--ws-hover)] text-[var(--ws-text)]'
                  : 'text-[var(--ws-text-muted)] hover:text-[var(--ws-text)]'
              }`}
            >
              {state.role === 'faculty' ? 'My course' : 'All'}
            </button>
            {state.courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCourseFilter(c.id)}
                style={{ borderRadius: tokens.radii.pill }}
                className={`min-h-[44px] px-3 py-1 font-mono text-xs transition sm:min-h-0 ${
                  courseFilter === c.id
                    ? 'bg-[#8B5CF6]/15 text-[#C4B5FD]'
                    : 'text-[var(--ws-text-muted)] hover:text-[var(--ws-text)]'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ws-text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doubts..."
            aria-label="Search doubts"
            style={{ borderRadius: tokens.radii.sm }}
            className="acs-focus-ring h-11 w-full border border-[var(--ws-border)] bg-[var(--ws-surface)] pl-9 pr-3 text-base text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6] sm:h-9 sm:text-xs"
          />
        </div>
      </div>

      {/* Compact List Rows: (status dot, title, course tag, animated upvote) */}
      {filteredDoubts.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No matching doubts"
          description="Doubts & FAQs holds verified course answers alongside open student threads."
          action={
            searchQuery || courseFilter !== 'all' || tab !== 'all' ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setCourseFilter('all');
                  setTab('all');
                }}
              >
                Clear filters
              </Button>
            ) : state.role !== 'faculty' ? (
              <Button size="sm" onClick={onOpenAskDoubt}>
                Ask a Doubt
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setTab('all')}>
                View all threads
              </Button>
            )
          }
        />
      ) : (
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
        >
          {filteredDoubts.map((doubt) => {
            const course = state.courses.find((c) => c.id === doubt.courseId);
            const dotColor = doubt.isPinnedFaq
              ? 'bg-[#8B5CF6]'
              : doubt.status === 'cabin_invited'
              ? 'bg-amber-400'
              : doubt.status === 'resolved'
              ? 'bg-emerald-400'
              : 'bg-zinc-400';

            return (
              <div
                key={doubt.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-[var(--ws-hover)]"
              >
                <button
                  type="button"
                  onClick={() => openDrawer(doubt.id)}
                  className="acs-focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
                >
                  <span
                    aria-label={doubt.status}
                    className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`}
                  />
                  <span className="truncate text-sm font-medium text-[var(--ws-text)]">
                    {doubt.title}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-3">
                  {config.notify.studentDeliveryStatus &&
                    state.role !== 'faculty' &&
                    doubt.delivery_status && (
                      <span
                        className={`hidden rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold sm:inline-flex ${
                          doubt.delivery_status === 'seen'
                            ? 'border border-[var(--acs-gold-border)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)]'
                            : doubt.delivery_status === 'delivered'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-[var(--ws-badge-neutral)] text-[var(--ws-text-muted)]'
                        }`}
                      >
                        {doubt.delivery_status === 'seen'
                          ? 'Seen by faculty'
                          : doubt.delivery_status === 'delivered'
                          ? 'Delivered'
                          : 'Sent'}
                      </span>
                    )}
                  {course && <CourseBadge code={course.code} />}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => toggleUpvote(doubt.id)}
                    aria-pressed={doubt.upvotedByCurrentStudent}
                    title="Upvote (I have this doubt too)"
                    style={{ borderRadius: tokens.radii.sm }}
                    className={`acs-focus-ring inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-xs transition ${
                      doubt.upvotedByCurrentStudent
                        ? 'border-[#8B5CF6]/55 bg-[#8B5CF6]/15 text-[#C4B5FD]'
                        : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-secondary)] hover:border-[#8B5CF6]/40'
                    }`}
                  >
                    <motion.span
                      key={`${doubt.id}-${doubt.upvotedByCurrentStudent}`}
                      initial={{ y: doubt.upvotedByCurrentStudent ? 3 : -2, scale: 0.85 }}
                      animate={{ y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                      className="inline-flex"
                    >
                      <ArrowBigUp
                        className={`h-3.5 w-3.5 ${
                          doubt.upvotedByCurrentStudent
                            ? 'fill-[#8B5CF6] text-[#A78BFA]'
                            : ''
                        }`}
                      />
                    </motion.span>
                    <span>{doubt.upvotes}</span>
                  </motion.button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Right-Side Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedDoubt)}
        onClose={closeDrawer}
        title={selectedDoubt ? `${selectedDoubt.ticketCode} · ${selectedCourse?.code ?? ''}` : ''}
        description={
          selectedDoubt
            ? `${selectedDoubt.lectureTopic} · ${formatRelativeTime(selectedDoubt.createdAt)}`
            : ''
        }
      >
        {selectedDoubt && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CategoryBadge category={selectedDoubt.category} />
                <DoubtStatusBadge status={selectedDoubt.status} />
                {config.notify.studentDeliveryStatus &&
                  state.role !== 'faculty' &&
                  selectedDoubt.delivery_status && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        selectedDoubt.delivery_status === 'seen'
                          ? 'border border-[var(--acs-gold-border)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)]'
                          : selectedDoubt.delivery_status === 'delivered'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-[var(--ws-badge-neutral)] text-[var(--ws-text-muted)]'
                      }`}
                    >
                      {selectedDoubt.delivery_status === 'seen'
                        ? 'Seen by faculty'
                        : selectedDoubt.delivery_status === 'delivered'
                        ? 'Delivered'
                        : 'Sent'}
                    </span>
                  )}
              </div>

              <div className="flex items-center gap-2">
                {state.role !== 'faculty' && selectedDoubt.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => toggleEscalateDoubt(selectedDoubt.id)}
                    style={{ borderRadius: tokens.radii.sm }}
                    className={`acs-focus-ring border px-2.5 py-1 text-[11px] font-medium transition ${
                      selectedDoubt.escalatedToCR
                        ? 'border-amber-500/45 bg-amber-500/15 text-amber-400'
                        : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
                    }`}
                  >
                    {selectedDoubt.escalatedToCR ? 'In CR Relay' : 'Escalate to CR'}
                  </button>
                )}

                <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => toggleUpvote(selectedDoubt.id)}
                style={{ borderRadius: tokens.radii.sm }}
                className={`acs-focus-ring inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-xs transition ${
                  selectedDoubt.upvotedByCurrentStudent
                    ? 'border-[#8B5CF6]/55 bg-[#8B5CF6]/15 text-[#C4B5FD]'
                    : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-secondary)]'
                }`}
              >
                <ArrowBigUp
                  className={`h-3.5 w-3.5 ${
                    selectedDoubt.upvotedByCurrentStudent
                      ? 'fill-[#8B5CF6] text-[#A78BFA]'
                      : ''
                  }`}
                />
                {selectedDoubt.upvotes}
                </motion.button>
              </div>
            </div>

            {/* Full Question */}
            <div>
              <h3 className="font-display text-lg font-semibold text-[var(--ws-text)]">
                {selectedDoubt.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--ws-text-secondary)]">
                {selectedDoubt.description}
              </p>
              <p className="mt-3 text-xs text-[var(--ws-text-muted)]">
                Asked by {selectedDoubt.authorName}
              </p>
            </div>

            {/* Official Faculty Answer (Highlighted) */}
            {selectedDoubt.answer && (
              <div
                style={{ borderRadius: tokens.radii.md }}
                className="border border-[#8B5CF6]/45 bg-[#8B5CF6]/[0.1] p-4 shadow-[0_0_24px_rgba(139,92,246,0.1)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD]">
                    <Pin className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    Official Faculty Answer
                  </span>
                  <span className="text-[11px] text-[var(--ws-text-muted)]">
                    {selectedDoubt.answeredBy}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--ws-text)]">
                  {selectedDoubt.answer}
                </p>
              </div>
            )}

            {/* Cabin Invite Banner */}
            {selectedDoubt.status === 'cabin_invited' && (
              <div
                style={{ borderRadius: tokens.radii.md }}
                className="space-y-3 border border-amber-500/35 bg-amber-500/[0.08] p-4"
              >
                <p className="text-xs font-semibold text-amber-400">
                  Cabin walkthrough suggested
                </p>
                <p className="text-xs text-[var(--ws-text-secondary)]">
                  {selectedDoubt.cabinNote}
                </p>
                {state.role !== 'faculty' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      closeDrawer();
                      navigate('/app/book');
                    }}
                  >
                    Book cabin slot
                  </Button>
                )}
              </div>
            )}

            {/* Peer Replies Section */}
            <div className="space-y-3 border-t border-[var(--ws-border)] pt-5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
                  Peer replies ({selectedDoubt.peerReplies?.length ?? 0})
                </h4>
              </div>

              {(selectedDoubt.peerReplies?.length ?? 0) === 0 ? (
                <p className="text-xs text-[var(--ws-text-muted)]">
                  No peer notes yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedDoubt.peerReplies?.map((reply) => (
                    <div
                      key={reply.id}
                      style={{ borderRadius: tokens.radii.sm }}
                      className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Avatar
                            initials={reply.authorName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)}
                            size="sm"
                          />
                          <span className="text-xs font-medium text-[var(--ws-text)]">
                            {reply.authorName}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--ws-text-muted)]">
                          {formatRelativeTime(reply.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ws-text-secondary)]">
                        {reply.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {state.role !== 'faculty' && (
                <form onSubmit={handleAddPeerReply} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={peerReplyDraft}
                    onChange={(e) => setPeerReplyDraft(e.target.value)}
                    placeholder="Add a helpful peer reply..."
                    style={{ borderRadius: tokens.radii.sm }}
                    className="acs-focus-ring h-9 flex-1 border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-xs text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    disabled={peerReplyDraft.trim().length < 2}
                    leftIcon={<Send className="h-3 w-3" />}
                  >
                    Reply
                  </Button>
                </form>
              )}
            </div>

            {/* Faculty Triage Actions */}
            {state.role === 'faculty' && selectedDoubt.status === 'open' && (
              <div className="space-y-4 border-t border-[var(--ws-border)] pt-5">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[var(--ws-text-secondary)]">
                    Official FAQ answer
                  </label>
                  <textarea
                    rows={3}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    placeholder="Write a concise, reusable answer..."
                    style={{ borderRadius: tokens.radii.sm }}
                    className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:border-[#8B5CF6]"
                  />
                  <Button
                    fullWidth
                    disabled={answerDraft.trim().length < 8}
                    leftIcon={<Pin className="h-4 w-4" />}
                    onClick={handlePinFaq}
                  >
                    Answer & Pin FAQ
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                    onClick={() =>
                      convertDoubtToCabin(
                        selectedDoubt.id,
                        `Invited for 15-min discussion in Cabin ${activeFaculty.cabinNumber}.`
                      )
                    }
                  >
                    Convert to Cabin
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => resolveDoubt(selectedDoubt.id)}
                  >
                    Mark Resolved
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};

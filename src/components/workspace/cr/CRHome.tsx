import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowBigUp,
  Check,
  Edit3,
  Megaphone,
  Send,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { AnnouncementTemplate, DoubtItem } from '../../../types/acs';
import { formatRelativeTime } from '../../../utils/format';
import { emitOnboardingAction } from '../../../utils/onboarding';
import { GettingStartedChecklist } from '../../onboarding/GettingStartedChecklist';
import { TipDot } from '../../onboarding/TipDot';
import { Badge, Button, Drawer, EmptyState } from '../../primitives';
import { CategoryBadge, CourseBadge, DoubtStatusBadge } from '../../ui/Badge';

const ANNOUNCEMENT_TEMPLATES: {
  id: AnnouncementTemplate;
  defaultTitle: string;
  defaultBody: string;
}[] = [
  {
    id: 'Exam notice',
    defaultTitle: 'Quiz-2 syllabus & seating update',
    defaultBody: 'Quiz-2 covers Modules 1–3 only. Bring ID cards; seating chart is pinned on ERP.',
  },
  {
    id: 'Class cancelled',
    defaultTitle: 'Tomorrow’s 10:00 lecture cancelled',
    defaultBody: 'Instructor is away at an academic committee; makeup slot will be announced Friday.',
  },
  {
    id: 'Doubt session',
    defaultTitle: 'Extra pre-submission doubt session',
    defaultBody: 'Open TA + CR lab walkthrough today 17:30–18:30 in LH-102 before submission closes.',
  },
];

export const CRHome: React.FC = () => {
  const navigate = useNavigate();
  const {
    state,
    toggleEscalateDoubt,
    publishWeeklyDigest,
    publishAnnouncement,
    sendRelayBundle,
  } = useACS();

  // Section 1: Weekly Digest course & edit state
  const [digestCourseId, setDigestCourseId] = useState(state.courses[0]?.id ?? 'cs301');
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [digestTitle, setDigestTitle] = useState('');
  const [digestSummary, setDigestSummary] = useState('');
  const [selectedDoubtIds, setSelectedDoubtIds] = useState<string[]>([]);

  // Section 2 & 3 detail drawers
  const [detailDoubtId, setDetailDoubtId] = useState<string | null>(null);
  const [relayDrawerOpen, setRelayDrawerOpen] = useState(false);
  const [relayCourseId, setRelayCourseId] = useState(state.courses[0]?.id ?? 'cs301');
  const [relayNote, setRelayNote] = useState('');

  // Announcements Composer Drawer
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [annTemplate, setAnnTemplate] = useState<AnnouncementTemplate>('Exam notice');
  const [annCourseId, setAnnCourseId] = useState(state.courses[0]?.id ?? 'cs301');
  const [annTitle, setAnnTitle] = useState(ANNOUNCEMENT_TEMPLATES[0].defaultTitle);
  const [annMessage, setAnnMessage] = useState(ANNOUNCEMENT_TEMPLATES[0].defaultBody);

  const selectedCourse =
    state.courses.find((c) => c.id === digestCourseId) ?? state.courses[0];

  // Auto-collected top doubts + faculty answers for the chosen course
  const autoCollected = useMemo(() => {
    return state.doubts
      .filter((d) => d.courseId === digestCourseId && (d.isPinnedFaq || d.upvotes >= 10))
      .sort((a, b) => {
        if (Boolean(a.answer) !== Boolean(b.answer)) return a.answer ? -1 : 1;
        return b.upvotes - a.upvotes;
      })
      .slice(0, 4);
  }, [state.doubts, digestCourseId]);

  useEffect(() => {
    const code = selectedCourse?.code ?? 'Course';
    setDigestTitle(`${code} Weekly Digest · Week 12`);
    setDigestSummary(
      `Top ${autoCollected.length} resolved FAQs and active questions curated for ${code}.`
    );
    setSelectedDoubtIds(autoCollected.map((d) => d.id));
  }, [digestCourseId, selectedCourse?.code, autoCollected]);

  const includedDoubts = useMemo(
    () => state.doubts.filter((d) => selectedDoubtIds.includes(d.id)),
    [state.doubts, selectedDoubtIds]
  );

  // Section 2: Class Pulse (Top upvoted unresolved doubts)
  const classPulse = useMemo(
    () =>
      state.doubts
        .filter((d) => d.status === 'open')
        .sort((a, b) => b.upvotes - a.upvotes)
        .slice(0, 4),
    [state.doubts]
  );

  // Section 3: Relay Queue (Doubts students want escalated to faculty)
  const relayQueue = useMemo(
    () =>
      state.doubts
        .filter((d) => d.status === 'open' && d.escalatedToCR)
        .sort((a, b) => b.upvotes - a.upvotes),
    [state.doubts]
  );

  const relayForSelectedCourse = useMemo(
    () => relayQueue.filter((d) => d.courseId === relayCourseId),
    [relayQueue, relayCourseId]
  );

  const detailDoubt: DoubtItem | null = useMemo(
    () => state.doubts.find((d) => d.id === detailDoubtId) ?? null,
    [state.doubts, detailDoubtId]
  );

  const handlePublishWeekly = () => {
    if (!digestTitle.trim() || includedDoubts.length === 0) return;
    publishWeeklyDigest({
      courseId: digestCourseId,
      title: digestTitle,
      summaryNote: digestSummary,
      includedDoubtIds: includedDoubts.map((d) => d.id),
    });
  };

  const handleOpenRelayDrawer = () => {
    const firstCourse = relayQueue[0]?.courseId ?? state.courses[0].id;
    setRelayCourseId(firstCourse);
    setRelayNote('');
    setRelayDrawerOpen(true);
  };

  const handleSubmitRelay = (e: React.FormEvent) => {
    e.preventDefault();
    if (relayForSelectedCourse.length === 0) return;
    sendRelayBundle(
      relayCourseId,
      relayForSelectedCourse.map((d) => d.id),
      relayNote
    );
    setRelayDrawerOpen(false);
    setRelayNote('');
  };

  const handleSelectAnnTemplate = (tpl: (typeof ANNOUNCEMENT_TEMPLATES)[number]) => {
    setAnnTemplate(tpl.id);
    setAnnTitle(tpl.defaultTitle);
    setAnnMessage(tpl.defaultBody);
  };

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    publishAnnouncement({
      courseId: annCourseId,
      template: annTemplate,
      title: annTitle,
      message: annMessage,
    });
    setAnnounceOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Minimal Header + Single Secondary Trigger for Announcements Drawer */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
            {state.crName.split(' ')[0]} · Class Rep
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            Curate weekly clarity and relay batch escalations.
          </p>
        </div>

        <span data-tour="cr-announce-btn" className="inline-flex">
          <Button
            variant="secondary"
            leftIcon={<Megaphone className="h-4 w-4 text-[#A78BFA]" />}
            onClick={() => setAnnounceOpen(true)}
          >
            New announcement
          </Button>
        </span>
      </div>

      {/* Getting Started Checklist (collapsible, auto-ticks actions) */}
      <GettingStartedChecklist />

      {/* SECTION 1: Weekly Digest Builder (Preview Card + One-Click Publish) */}
      <section data-tour="cr-digest-builder" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              1 · Weekly digest
            </h2>
            <TipDot
              tipId="tip-digest-builder"
              title="Auto-curated batch digest"
              description="Preview this week’s top doubts and answers, refine the note with Edit, and publish in one click."
            />
          </div>
          <div className="flex items-center gap-1.5">
            {state.courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setDigestCourseId(c.id)}
                style={{ borderRadius: tokens.radii.pill }}
                className={`px-3 py-1 font-mono text-xs transition ${
                  digestCourseId === c.id
                    ? 'bg-[#8B5CF6] text-white'
                    : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="violet">
                  <Sparkles className="h-3 w-3" />
                  Auto-collected
                </Badge>
                <span className="font-mono text-xs text-[var(--ws-text-muted)]">
                  {includedDoubts.length} items
                </span>
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-[var(--ws-text)]">
                {digestTitle}
              </h3>
              <p className="mt-1 text-xs text-[var(--ws-text-secondary)]">
                {digestSummary}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => {
                  emitOnboardingAction('cr_preview_digest');
                  setEditDrawerOpen(true);
                }}
              >
                Edit
              </Button>
              <span data-tour="cr-publish-btn" className="inline-flex">
                <Button
                  size="sm"
                  disabled={includedDoubts.length === 0}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={handlePublishWeekly}
                >
                  Publish
                </Button>
              </span>
            </div>
          </div>

          <div className="mt-5 divide-y divide-[var(--ws-border)] rounded-[12px] border border-[var(--ws-border)] bg-[var(--ws-subtle)]">
            {includedDoubts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDetailDoubtId(item.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--ws-hover)]"
              >
                <span className="truncate text-xs font-medium text-[var(--ws-text)]">
                  {item.title}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#A78BFA]">
                  {item.answer ? 'Answered' : `${item.upvotes} upvotes`}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2 & SECTION 3 side-by-side on desktop (3 total sections on screen!) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* SECTION 2: Class Pulse */}
        <section data-tour="cr-class-pulse" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
            2 · Class pulse
          </h2>

          {classPulse.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="All doubts resolved"
              description="Class pulse surfaces top-upvoted unresolved doubts so you can spot patterns early."
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/doubts')}>
                  Browse course FAQs
                </Button>
              }
            />
          ) : (
            <div
              style={{ borderRadius: tokens.radii.lg }}
              className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
            >
              {classPulse.map((doubt, idx) => {
                const course = state.courses.find((c) => c.id === doubt.courseId);
                return (
                  <button
                    key={doubt.id}
                    type="button"
                    onClick={() => setDetailDoubtId(doubt.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[var(--ws-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-[var(--ws-text-muted)]">
                        #{idx + 1}
                      </span>
                      {course && <CourseBadge code={course.code} />}
                      <span className="truncate text-sm font-medium text-[var(--ws-text)]">
                        {doubt.title}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[#A78BFA]">
                      <ArrowBigUp className="h-3.5 w-3.5" />
                      {doubt.upvotes}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 3: Relay Queue */}
        <section data-tour="cr-relay-queue" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              3 · Relay queue
            </h2>
            {relayQueue.length > 0 && (
              <Button size="sm" variant="secondary" onClick={handleOpenRelayDrawer}>
                Bundle & send ({relayQueue.length})
              </Button>
            )}
          </div>

          {relayQueue.length === 0 ? (
            <EmptyState
              icon={<Send className="h-5 w-5" />}
              title="Relay queue clear"
              description="Relay queue bundles student-escalated doubts into a single packet for faculty."
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/doubts')}>
                  Review open doubts
                </Button>
              }
            />
          ) : (
            <div
              style={{ borderRadius: tokens.radii.lg }}
              className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
            >
              {relayQueue.map((doubt) => {
                const course = state.courses.find((c) => c.id === doubt.courseId);
                return (
                  <button
                    key={doubt.id}
                    type="button"
                    onClick={() => setDetailDoubtId(doubt.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[var(--ws-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {course && <CourseBadge code={course.code} />}
                      <span className="truncate text-sm font-medium text-[var(--ws-text)]">
                        {doubt.title}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[var(--ws-text-muted)]">
                      {doubt.ticketCode}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* DRAWER 1: Edit Weekly Digest */}
      <Drawer
        isOpen={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        title="Edit weekly digest"
        description={`${selectedCourse?.code} · Customize before publishing`}
      >
        <div className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Digest title
            </label>
            <input
              type="text"
              value={digestTitle}
              onChange={(e) => setDigestTitle(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Summary note
            </label>
            <textarea
              rows={3}
              value={digestSummary}
              onChange={(e) => setDigestSummary(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--ws-text-secondary)]">
              Included {selectedCourse?.code} items
            </p>
            {state.doubts
              .filter((d) => d.courseId === digestCourseId)
              .map((d) => {
                const checked = selectedDoubtIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setSelectedDoubtIds((prev) =>
                        checked ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                      )
                    }
                    style={{ borderRadius: tokens.radii.sm }}
                    className={`flex w-full items-center justify-between gap-3 border p-3 text-left text-xs transition ${
                      checked
                        ? 'border-[#8B5CF6]/55 bg-[#8B5CF6]/12 text-[var(--ws-text)]'
                        : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-secondary)]'
                    }`}
                  >
                    <span className="truncate">{d.title}</span>
                    {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />}
                  </button>
                );
              })}
          </div>

          <Button
            fullWidth
            disabled={includedDoubts.length === 0}
            onClick={() => {
              handlePublishWeekly();
              setEditDrawerOpen(false);
            }}
          >
            Publish to class
          </Button>
        </div>
      </Drawer>

      {/* DRAWER 2: Doubt Detail & Escalation Toggle */}
      <Drawer
        isOpen={Boolean(detailDoubt)}
        onClose={() => setDetailDoubtId(null)}
        title={detailDoubt ? detailDoubt.ticketCode : ''}
        description={
          detailDoubt
            ? `${detailDoubt.lectureTopic} · ${formatRelativeTime(detailDoubt.createdAt)}`
            : ''
        }
      >
        {detailDoubt && (
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <CategoryBadge category={detailDoubt.category} />
              <DoubtStatusBadge status={detailDoubt.status} />
            </div>

            <div>
              <h3 className="font-display text-lg font-semibold text-[var(--ws-text)]">
                {detailDoubt.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--ws-text-secondary)]">
                {detailDoubt.description}
              </p>
            </div>

            {detailDoubt.answer && (
              <div
                style={{ borderRadius: tokens.radii.md }}
                className="border border-[#8B5CF6]/40 bg-[#8B5CF6]/[0.08] p-4"
              >
                <p className="text-xs font-semibold text-[#C4B5FD]">Faculty answer</p>
                <p className="mt-1.5 text-sm text-[var(--ws-text)]">{detailDoubt.answer}</p>
              </div>
            )}

            {detailDoubt.status === 'open' && (
              <Button
                fullWidth
                variant={detailDoubt.escalatedToCR ? 'secondary' : 'primary'}
                onClick={() => toggleEscalateDoubt(detailDoubt.id)}
              >
                {detailDoubt.escalatedToCR
                  ? 'Remove from relay queue'
                  : 'Add to relay queue'}
              </Button>
            )}
          </div>
        )}
      </Drawer>

      {/* DRAWER 3: Bundle & Send Relay Queue to Faculty */}
      <Drawer
        isOpen={relayDrawerOpen}
        onClose={() => setRelayDrawerOpen(false)}
        title="Bundle relay to faculty"
        description="Send one structured packet instead of multiple threads."
      >
        <form onSubmit={handleSubmitRelay} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Course & Instructor
            </label>
            <select
              value={relayCourseId}
              onChange={(e) => setRelayCourseId(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-sm text-[var(--ws-text)]"
            >
              {state.courses.map((c) => {
                const fac = state.faculty.find((f) => f.id === c.facultyId);
                const count = relayQueue.filter((d) => d.courseId === c.id).length;
                return (
                  <option key={c.id} value={c.id}>
                    {c.code} · {fac?.name} ({count} queued)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--ws-text-secondary)]">
              Escalated doubts ({relayForSelectedCourse.length})
            </p>
            {relayForSelectedCourse.length === 0 ? (
              <p className="text-xs text-[var(--ws-text-muted)]">
                No queued doubts for this course.
              </p>
            ) : (
              relayForSelectedCourse.map((d) => (
                <div
                  key={d.id}
                  style={{ borderRadius: tokens.radii.sm }}
                  className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-xs"
                >
                  <span className="font-mono text-[#A78BFA]">{d.ticketCode}</span>
                  <p className="mt-1 text-[var(--ws-text)]">{d.title}</p>
                </div>
              ))
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Additional CR note (optional)
            </label>
            <textarea
              rows={3}
              value={relayNote}
              onChange={(e) => setRelayNote(e.target.value)}
              placeholder="Summarize batch context or preferred resolution window..."
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={relayForSelectedCourse.length === 0}
            leftIcon={<Send className="h-4 w-4" />}
          >
            Send structured relay
          </Button>
        </form>
      </Drawer>

      {/* DRAWER 4: Templated Announcements Composer */}
      <Drawer
        isOpen={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        title="New announcement"
        description="Short, templated class-wide updates."
      >
        <form onSubmit={handlePublishAnnouncement} className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-[var(--ws-text-secondary)]">
              Template
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ANNOUNCEMENT_TEMPLATES.map((tpl) => {
                const active = annTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectAnnTemplate(tpl)}
                    style={{ borderRadius: tokens.radii.pill }}
                    className={`border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                        : 'border-[var(--ws-border)] bg-[var(--ws-subtle)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
                    }`}
                  >
                    {tpl.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Course
            </label>
            <select
              value={annCourseId}
              onChange={(e) => setAnnCourseId(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-sm text-[var(--ws-text)]"
            >
              {state.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Headline
            </label>
            <input
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Message
            </label>
            <textarea
              rows={3}
              maxLength={200}
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={!annTitle.trim() || !annMessage.trim()}
            leftIcon={<Megaphone className="h-4 w-4" />}
          >
            Publish announcement
          </Button>
        </form>
      </Drawer>
    </div>
  );
};

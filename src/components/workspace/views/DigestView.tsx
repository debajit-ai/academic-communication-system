import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers, Megaphone, Plus, Send, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { CRDigest, DigestTopicType } from '../../../types/acs';
import { formatRelativeTime } from '../../../utils/format';
import { Badge, Button, Drawer, EmptyState } from '../../primitives';
import { CourseBadge } from '../../ui/Badge';

const TOPIC_TYPES: DigestTopicType[] = [
  'Syllabus',
  'Deadlines',
  'Lab Schedules',
  'Grading / Exam',
  'Logistics',
];

const QUICK_REPLIES = [
  'Approved — updated syllabus & deadlines posted.',
  'Acknowledged — will cover in next lecture.',
];

export const DigestView: React.FC = () => {
  const navigate = useNavigate();
  const { state, createCRDigest, replyToCRDigest } = useACS();

  const [selectedDigestId, setSelectedDigestId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');

  const [courseId, setCourseId] = useState(state.courses[0]?.id ?? 'cs301');
  const [title, setTitle] = useState('Daily Batch Digest — Nov 30');
  const [itemType, setItemType] = useState<DigestTopicType>('Deadlines');
  const [itemSummary, setItemSummary] = useState('');
  const [itemAffected, setItemAffected] = useState(35);
  const [draftItems, setDraftItems] = useState<
    { id: string; topicType: DigestTopicType; summary: string; affectedCount: number }[]
  >([
    {
      id: 'init-1',
      topicType: 'Deadlines',
      summary: 'Confirm 24h buffer for Assignment 4 before lab exams.',
      affectedCount: 44,
    },
  ]);

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];

  const digests = useMemo(() => {
    return state.digests
      .filter((d) => (state.role === 'faculty' ? d.facultyId === activeFaculty.id : true))
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [state.digests, state.role, activeFaculty.id]);

  const selectedDigest: CRDigest | null = useMemo(
    () => state.digests.find((d) => d.id === selectedDigestId) ?? null,
    [state.digests, selectedDigestId]
  );

  const openAdminDoubts = useMemo(
    () =>
      state.doubts.filter(
        (d) =>
          d.courseId === courseId &&
          d.status === 'open' &&
          (d.category === 'Admin' || d.category === 'Grading')
      ),
    [state.doubts, courseId]
  );

  const handleAddItem = () => {
    if (itemSummary.trim().length < 6) return;
    setDraftItems((prev) => [
      ...prev,
      {
        id: `di-${Date.now()}`,
        topicType: itemType,
        summary: itemSummary.trim(),
        affectedCount: Math.max(1, itemAffected),
      },
    ]);
    setItemSummary('');
  };

  const handlePullDoubts = () => {
    if (openAdminDoubts.length === 0) return;
    setDraftItems((prev) => [
      ...prev,
      ...openAdminDoubts.map((d) => ({
        id: `pull-${d.id}-${Date.now()}`,
        topicType: (d.category === 'Grading'
          ? 'Grading / Exam'
          : 'Logistics') as DigestTopicType,
        summary: `${d.title} (${d.ticketCode})`,
        affectedCount: Math.max(10, d.upvotes),
      })),
    ]);
  };

  const handleSubmitDigest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || draftItems.length === 0) return;
    createCRDigest({
      courseId,
      title,
      batchLabel: 'B.Tech CSE Sem V · Section A & B',
      items: draftItems.map(({ topicType, summary, affectedCount }) => ({
        topicType,
        summary,
        affectedCount,
      })),
    });
    setDraftItems([]);
    setComposerOpen(false);
  };

  const handleSendReply = () => {
    if (!selectedDigest || !replyDraft.trim()) return;
    replyToCRDigest(selectedDigest.id, replyDraft);
    setReplyDraft('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
            Digest & Relays
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            {state.role === 'faculty'
              ? 'Consolidated class-wide packets submitted by CRs.'
              : 'Faculty relays, published weekly digests, and notices.'}
          </p>
        </div>

        {state.role !== 'faculty' && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setComposerOpen(true)}>
            New relay
          </Button>
        )}
      </div>

      {/* SECTION 1: Faculty Relays */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
          Faculty relays
        </h2>
        {digests.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No relays yet"
            description="Digests & relays collect batch-wide announcements and logistics into one faculty packet."
            action={
              state.role !== 'faculty' ? (
                <Button size="sm" onClick={() => setComposerOpen(true)}>
                  New relay
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => navigate('/app')}>
                  Back to Home
                </Button>
              )
            }
          />
        ) : (
          <div
            style={{ borderRadius: tokens.radii.lg }}
            className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
          >
            {digests.map((digest) => {
              const course = state.courses.find((c) => c.id === digest.courseId);
              return (
                <button
                  key={digest.id}
                  type="button"
                  onClick={() => {
                    setSelectedDigestId(digest.id);
                    setReplyDraft('');
                  }}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[var(--ws-hover)]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                        {digest.digestCode}
                      </span>
                      {course && <CourseBadge code={course.code} />}
                      <Badge variant={digest.status === 'pending' ? 'warning' : 'success'}>
                        {digest.status === 'pending' ? 'Pending' : 'Replied'}
                      </Badge>
                    </div>
                    <p className="truncate text-sm font-medium text-[var(--ws-text)]">
                      {digest.title}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[var(--ws-text-muted)]">
                    {digest.items.length} items
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2 & 3 (CR Only): Published Weekly Digests & Announcements */}
      {state.role !== 'faculty' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              Published weekly digests
            </h2>
            <div
              style={{ borderRadius: tokens.radii.lg }}
              className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
            >
              {state.weeklyDigests.map((wd) => {
                const course = state.courses.find((c) => c.id === wd.courseId);
                return (
                  <div key={wd.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {course && <CourseBadge code={course.code} />}
                        <span className="text-sm font-medium text-[var(--ws-text)]">
                          {wd.title}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                        {wd.includedDoubtIds.length} items
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ws-text-secondary)]">
                      {wd.summaryNote}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ws-text-muted)]">
              Class announcements
            </h2>
            <div
              style={{ borderRadius: tokens.radii.lg }}
              className="divide-y divide-[var(--ws-border)] overflow-hidden border border-[var(--ws-border)] bg-[var(--ws-surface)]"
            >
              {state.announcements.map((ann) => {
                const course = state.courses.find((c) => c.id === ann.courseId);
                return (
                  <div key={ann.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {course && <CourseBadge code={course.code} />}
                        <Badge variant="violet">
                          <Megaphone className="h-3 w-3" />
                          {ann.template}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-[var(--ws-text-muted)]">
                        {formatRelativeTime(ann.publishedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[var(--ws-text)]">{ann.title}</p>
                    <p className="text-xs text-[var(--ws-text-secondary)]">{ann.message}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Detail & Reply Drawer */}
      <Drawer
        isOpen={Boolean(selectedDigest)}
        onClose={() => setSelectedDigestId(null)}
        title={selectedDigest ? `${selectedDigest.digestCode} · ${selectedDigest.title}` : ''}
        description={
          selectedDigest
            ? `CR: ${selectedDigest.crName} · ${formatRelativeTime(selectedDigest.createdAt)}`
            : ''
        }
      >
        {selectedDigest && (
          <div className="space-y-6">
            <div className="space-y-3">
              {selectedDigest.items.map((item) => (
                <div
                  key={item.id}
                  style={{ borderRadius: tokens.radii.sm }}
                  className="border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="violet">{item.topicType}</Badge>
                    <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                      ~{item.affectedCount} students
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--ws-text)]">{item.summary}</p>
                </div>
              ))}
            </div>

            {selectedDigest.facultyReply ? (
              <div
                style={{ borderRadius: tokens.radii.md }}
                className="border border-emerald-500/35 bg-emerald-500/[0.08] p-4"
              >
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Faculty reply
                </p>
                <p className="mt-2 text-sm text-[var(--ws-text)]">
                  {selectedDigest.facultyReply}
                </p>
              </div>
            ) : state.role === 'faculty' ? (
              <div className="space-y-3 border-t border-[var(--ws-border)] pt-5">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => replyToCRDigest(selectedDigest.id, preset)}
                      style={{ borderRadius: tokens.radii.sm }}
                      className="border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2.5 py-1 text-[11px] font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/20"
                    >
                      ⚡ {preset.split('—')[0].trim()}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Write consolidated reply..."
                  style={{ borderRadius: tokens.radii.sm }}
                  className="acs-focus-ring w-full resize-none border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3 text-sm text-[var(--ws-text)]"
                />
                <Button
                  fullWidth
                  disabled={!replyDraft.trim()}
                  leftIcon={<Send className="h-4 w-4" />}
                  onClick={handleSendReply}
                >
                  Send reply
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </Drawer>

      {/* New Faculty Relay Drawer */}
      <Drawer
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="New faculty relay"
        description="Bundle batch questions into one packet."
      >
        <form onSubmit={handleSubmitDigest} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ws-text-secondary)]">
              Course
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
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
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-10 w-full border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-sm text-[var(--ws-text)]"
            />
          </div>

          <div
            style={{ borderRadius: tokens.radii.md }}
            className="space-y-3 border border-[var(--ws-border)] bg-[var(--ws-subtle)] p-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ws-text)]">Add item</span>
              {openAdminDoubts.length > 0 && (
                <button
                  type="button"
                  onClick={handlePullDoubts}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Pull {openAdminDoubts.length} open
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as DigestTopicType)}
                style={{ borderRadius: tokens.radii.sm }}
                className="col-span-2 h-9 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-2 text-xs text-[var(--ws-text)]"
              >
                {TOPIC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={300}
                value={itemAffected}
                onChange={(e) => setItemAffected(Number(e.target.value))}
                style={{ borderRadius: tokens.radii.sm }}
                className="h-9 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-2 font-mono text-xs text-[var(--ws-text)]"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={itemSummary}
                onChange={(e) => setItemSummary(e.target.value)}
                placeholder="Topic summary..."
                style={{ borderRadius: tokens.radii.sm }}
                className="h-9 flex-1 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3 text-xs text-[var(--ws-text)]"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={itemSummary.trim().length < 6}
                onClick={handleAddItem}
              >
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {draftItems.map((item) => (
              <div
                key={item.id}
                style={{ borderRadius: tokens.radii.sm }}
                className="flex items-start justify-between gap-2 border border-[var(--ws-border)] p-3"
              >
                <div className="text-xs">
                  <Badge variant="violet">{item.topicType}</Badge>
                  <p className="mt-1.5 text-[var(--ws-text)]">{item.summary}</p>
                </div>
              </div>
            ))}
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={!title.trim() || draftItems.length === 0}
            leftIcon={<Send className="h-4 w-4" />}
          >
            Submit relay
          </Button>
        </form>
      </Drawer>
    </div>
  );
};

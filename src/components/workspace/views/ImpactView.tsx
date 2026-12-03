import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Inbox, Sparkles, TrendingDown } from 'lucide-react';
import { useACS } from '../../../context/ACSContext';
import { tokens } from '../../../design-system/tokens';
import { emitOnboardingAction } from '../../../utils/onboarding';
import { TiltCard3D } from '../../primitives';

const ADOPTION_TREND = [
  { week: 'W1', before: 142, after: 118 },
  { week: 'W2', before: 138, after: 86 },
  { week: 'W3', before: 145, after: 64 },
  { week: 'W4', before: 140, after: 49 },
  { week: 'W5', before: 144, after: 39 },
  { week: 'W6', before: 142, after: 34 },
];

const BREAKDOWN_ROWS = [
  { label: 'Repeat conceptual questions', before: 68, after: 12, saved: '-82%' },
  { label: 'Syllabus & deadline emails', before: 46, after: 6, saved: '-87%' },
  { label: 'Unscheduled cabin interruptions', before: 28, after: 16, saved: '-43%' },
];

export const ImpactView: React.FC = () => {
  const { state } = useACS();
  const [courseFilter, setCourseFilter] = useState<string>('all');

  useEffect(() => {
    emitOnboardingAction('faculty_open_impact');
  }, []);

  const stats = useMemo(() => {
    const scopedDoubts = state.doubts.filter((d) =>
      courseFilter === 'all' ? true : d.courseId === courseFilter
    );
    const faqCount = scopedDoubts.filter((d) => d.isPinnedFaq).length;
    const openCount = scopedDoubts.filter((d) => d.status === 'open').length;
    const deflected =
      courseFilter === 'all'
        ? state.deflectedCount
        : Math.max(4, Math.round(state.deflectedCount * (faqCount / 6)));

    const totalQueries = deflected + openCount + faqCount;
    const deflectionRate =
      totalQueries > 0 ? Math.round((deflected / totalQueries) * 100) : 64;

    const avgBeforeHrs = courseFilter === 'cs304' ? 34.0 : courseFilter === 'cs402' ? 31.5 : 38.4;
    const avgAfterHrs = courseFilter === 'cs304' ? 4.2 : courseFilter === 'cs402' ? 3.8 : 3.6;

    const weeklyBefore = courseFilter === 'all' ? 142 : 48;
    const weeklyAfter = courseFilter === 'all' ? 34 : 11;
    const reductionPct = Math.round(((weeklyBefore - weeklyAfter) / weeklyBefore) * 100);

    return {
      deflected,
      deflectionRate,
      avgBeforeHrs,
      avgAfterHrs,
      weeklyBefore,
      weeklyAfter,
      reductionPct,
    };
  }, [state.doubts, state.deflectedCount, courseFilter]);

  return (
    <div data-tour="impact-summary" className="space-y-8">
      {/* Header & Course Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--ws-text)]">
            Impact
          </h1>
          <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
            Measured faculty load relief and student response predictability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCourseFilter('all')}
            style={{ borderRadius: tokens.radii.pill }}
            className={`acs-focus-ring px-3 py-1 text-xs font-medium transition ${
              courseFilter === 'all'
                ? 'bg-[#8B5CF6] text-white'
                : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
            }`}
          >
            All courses
          </button>
          {state.courses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCourseFilter(c.id)}
              style={{ borderRadius: tokens.radii.pill }}
              className={`acs-focus-ring px-3 py-1 font-mono text-xs transition ${
                courseFilter === c.id
                  ? 'bg-[#8B5CF6] text-white'
                  : 'border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:text-[var(--ws-text)]'
              }`}
            >
              {c.code}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Primary Evidence KPIs */}
      <div className="grid gap-4 md:grid-cols-3">
        <TiltCard3D
          maxTiltDeg={3}
          liftPx={2}
          glowAccent="violet"
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex items-center justify-between text-xs text-[var(--ws-text-muted)]">
            <span>Doubts deflected</span>
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-[var(--ws-text)]">
            {stats.deflected}
          </p>
          <p className="mt-1 text-xs text-[var(--ws-accent-text)]">
            {stats.deflectionRate}% resolved prior to ticketing
          </p>
        </TiltCard3D>

        <TiltCard3D
          maxTiltDeg={3}
          liftPx={2}
          glowAccent="violet"
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex items-center justify-between text-xs text-[var(--ws-text-muted)]">
            <span>Avg response time</span>
            <Clock className="h-4 w-4 text-[#8B5CF6]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-semibold text-[var(--ws-text)]">
              {stats.avgAfterHrs}h
            </span>
            <span className="font-mono text-xs text-[var(--ws-text-muted)] line-through">
              {stats.avgBeforeHrs}h
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--ws-success-text)]">
            -{Math.round(((stats.avgBeforeHrs - stats.avgAfterHrs) / stats.avgBeforeHrs) * 100)}% faster turnaround
          </p>
        </TiltCard3D>

        <TiltCard3D
          maxTiltDeg={3}
          liftPx={2}
          glowAccent="violet"
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex items-center justify-between text-xs text-[var(--ws-text-muted)]">
            <span>Inbox volume reduction</span>
            <Inbox className="h-4 w-4 text-[#8B5CF6]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-semibold text-[var(--ws-text)]">
              -{stats.reductionPct}%
            </span>
            <span className="font-mono text-xs text-[var(--ws-text-muted)]">
              {stats.weeklyBefore} → {stats.weeklyAfter}/wk
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--ws-success-text)]">
            Unstructured emails & DMs eliminated
          </p>
        </TiltCard3D>
      </div>

      {/* Before vs After Breakdown & Trend */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Reduction Bars */}
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ws-text)]">
              Weekly inbound breakdown
            </h2>
            <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
              Before vs After
            </span>
          </div>

          <div className="mt-6 space-y-5">
            {BREAKDOWN_ROWS.map((row) => {
              const beforePct = Math.round((row.before / 75) * 100);
              const afterPct = Math.round((row.after / 75) * 100);

              return (
                <div key={row.label} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--ws-text)]">{row.label}</span>
                    <span className="font-mono text-[var(--ws-success-text)]">
                      {row.saved}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-11 font-mono text-[10px] text-[var(--ws-text-muted)]">
                        Before
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ws-subtle)]">
                        <div
                          className="h-full rounded-full bg-zinc-500/45"
                          style={{ width: `${beforePct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right font-mono text-[10px] text-[var(--ws-text-muted)]">
                        {row.before}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-11 font-mono text-[10px] text-[var(--ws-accent-text)]">
                        ACS
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ws-subtle)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${afterPct}%` }}
                          transition={{ duration: 0.28, ease: tokens.motion.ui.ease }}
                          className="h-full rounded-full bg-[#8B5CF6]"
                        />
                      </div>
                      <span className="w-7 text-right font-mono text-[10px] font-semibold text-[var(--ws-text)]">
                        {row.after}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6-Week Inbox Volume Reduction Curve */}
        <div
          style={{ borderRadius: tokens.radii.lg }}
          className="flex flex-col justify-between border border-[var(--ws-border)] bg-[var(--ws-surface)] p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ws-text)]">
                6-week inbox volume trend
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
                Weekly faculty interruptions decline as course FAQs compound.
              </p>
            </div>
            <TrendingDown className="h-4 w-4 text-[var(--ws-success-text)]" />
          </div>

          <div className="mt-6 flex items-end gap-3 pt-4">
            {ADOPTION_TREND.map((pt) => {
              const afterHeight = Math.max(16, Math.round((pt.after / 150) * 120));
              const beforeHeight = Math.max(16, Math.round((pt.before / 150) * 120));

              return (
                <div key={pt.week} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-32 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Before: ${pt.before}`}
                      className="w-2.5 rounded-t bg-zinc-500/35"
                      style={{ height: `${beforeHeight}px` }}
                    />
                    <motion.div
                      title={`With ACS: ${pt.after}`}
                      initial={{ height: 0 }}
                      animate={{ height: `${afterHeight}px` }}
                      transition={{ duration: 0.28, ease: tokens.motion.ui.ease }}
                      className="w-2.5 rounded-t bg-[#8B5CF6]"
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[var(--ws-text-muted)]">
                    {pt.week}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[var(--ws-border)] pt-4 text-xs text-[var(--ws-text-muted)]">
            <span className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-zinc-500/45" />
              Legacy email/DM
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-[#8B5CF6]" />
              ACS triaged items
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { tokens } from '../../design-system/tokens';

export const GettingStartedChecklist: React.FC = () => {
  const {
    checklistTasks,
    completedCount,
    roleState,
    dismissChecklist,
    showMeElement,
  } = useOnboarding();

  const [collapsed, setCollapsed] = useState(false);

  if (roleState.checklistHidden || checklistTasks.length === 0) return null;

  const total = checklistTasks.length;
  const allDone = completedCount >= total;
  const radius = 11;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? completedCount / total : 0;
  const dashOffset = circumference * (1 - pct);

  return (
    <section
      aria-label="Getting started checklist"
      style={{ borderRadius: tokens.radii.lg }}
      className="border border-[var(--ws-border)] bg-[var(--ws-surface)] transition duration-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          className="acs-focus-ring flex items-center gap-3 rounded-lg text-left"
        >
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
            <circle
              cx="14"
              cy="14"
              r={radius}
              fill="none"
              stroke="var(--ws-border-strong)"
              strokeWidth="2.5"
            />
            <circle
              cx="14"
              cy="14"
              r={radius}
              fill="none"
              stroke={allDone ? '#10B981' : '#8B5CF6'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 14 14)"
              style={{ transition: `stroke-dashoffset ${tokens.motion.ui.css}` }}
            />
          </svg>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--ws-text)]">
                Getting started
              </span>
              <span className="font-mono text-[11px] font-medium text-[#A78BFA]">
                {completedCount}/{total}
              </span>
            </div>
            {allDone && (
              <p className="mt-0.5 text-[11px] text-emerald-400">
                You&apos;re all set
              </p>
            )}
          </div>

          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--ws-text-muted)] transition duration-200 ${
              collapsed ? '-rotate-90' : ''
            }`}
          />
        </button>

        <button
          type="button"
          onClick={dismissChecklist}
          className="acs-focus-ring rounded-md px-2 py-1 text-[11px] font-medium text-[var(--ws-text-muted)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
        >
          Hide
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-[var(--ws-border)] px-5 py-3">
          {allDone ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>You&apos;re all set — every key workflow is ready whenever you need it.</span>
              </div>
            </div>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {checklistTasks.map((task) => {
                const done = Boolean(roleState.tasks[task.id]);
                return (
                  <li
                    key={task.id}
                    style={{ borderRadius: tokens.radii.sm }}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs transition hover:bg-[var(--ws-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          done
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-400'
                            : 'border-[var(--ws-border-strong)] bg-transparent'
                        }`}
                      >
                        {done && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <span
                        className={`truncate ${
                          done
                            ? 'text-[var(--ws-text-muted)] line-through'
                            : 'text-[var(--ws-text)]'
                        }`}
                      >
                        {task.label}
                      </span>
                    </div>

                    {!done && (
                      <button
                        type="button"
                        onClick={() => showMeElement(task.route, task.target)}
                        className="acs-focus-ring inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#A78BFA] hover:underline"
                      >
                        <span>Show me</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};

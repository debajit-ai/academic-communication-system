import React from 'react';
import { CabinStatus, DoubtCategory, DoubtStatus } from '../../types/acs';

export const CourseBadge: React.FC<{ code: string }> = ({ code }) => (
  <span className="inline-flex items-center rounded-md border border-[var(--ws-border,rgba(255,255,255,0.1))] bg-[var(--ws-badge-neutral,rgba(255,255,255,0.04))] px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight text-[var(--ws-text,#e4e4e7)]">
    {code}
  </span>
);

export const CategoryBadge: React.FC<{ category: DoubtCategory }> = ({ category }) => {
  const styles: Record<DoubtCategory, string> = {
    'Academic Doubt': 'border-[#8B5CF6]/35 bg-[#8B5CF6]/12 text-[#8B5CF6]',
    Grading: 'border-amber-500/35 bg-amber-500/12 text-amber-500',
    Project: 'border-sky-500/35 bg-sky-500/12 text-sky-500',
    Admin: 'border-[var(--ws-border,rgba(255,255,255,0.1))] bg-[var(--ws-badge-neutral,rgba(255,255,255,0.05))] text-[var(--ws-text-secondary,#d4d4d8)]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles[category]}`}
    >
      {category}
    </span>
  );
};

export const DoubtStatusBadge: React.FC<{ status: DoubtStatus }> = ({ status }) => {
  if (status === 'pinned_faq') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#8B5CF6]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
        FAQ
      </span>
    );
  }
  if (status === 'cabin_invited') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-500">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Cabin
      </span>
    );
  }
  if (status === 'resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-500">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Resolved
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ws-border,rgba(255,255,255,0.12))] bg-[var(--ws-badge-neutral,rgba(255,255,255,0.04))] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ws-text-secondary,#d4d4d8)]">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
      Open
    </span>
  );
};

export const CabinStatusBadge: React.FC<{ status: CabinStatus }> = ({ status }) => {
  const styles: Record<CabinStatus, { wrap: string; dot: string }> = {
    'In Cabin': {
      wrap: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-500',
      dot: 'bg-emerald-400 animate-pulse',
    },
    Online: {
      wrap: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/12 text-[#8B5CF6]',
      dot: 'bg-[#8B5CF6] animate-pulse',
    },
    Away: {
      wrap: 'border-amber-500/35 bg-amber-500/12 text-amber-500',
      dot: 'bg-amber-400',
    },
    Busy: {
      wrap: 'border-amber-500/35 bg-amber-500/12 text-amber-500',
      dot: 'bg-amber-400',
    },
  };

  const current = styles[status] ?? styles.Away;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${current.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
      {status}
    </span>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarClock, Check, Heart, Layers, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { tokens } from '../../design-system/tokens';

export const NotificationsPopover: React.FC = () => {
  const { state } = useACS();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const notifications = useMemo(() => {
    const items: {
      id: string;
      title: string;
      meta: string;
      to: string;
      icon: React.ReactNode;
    }[] = [];

    if (state.role === 'student') {
      state.doubts
        .filter((d) => d.status === 'cabin_invited')
        .slice(0, 2)
        .forEach((d) =>
          items.push({
            id: `inv-${d.id}`,
            title: `Cabin slot suggested · ${d.ticketCode}`,
            meta: d.title,
            to: '/app/book',
            icon: <CalendarClock className="h-3.5 w-3.5 text-amber-400" />,
          })
        );
      state.slots
        .filter((s) => s.status === 'booked' && s.bookedBy === state.studentName)
        .slice(0, 2)
        .forEach((s) =>
          items.push({
            id: `slot-${s.id}`,
            title: `Confirmed · ${s.day} ${s.startTime}`,
            meta: s.agenda ?? '15-min cabin session',
            to: '/app/calendar',
            icon: <CalendarClock className="h-3.5 w-3.5 text-[#8B5CF6]" />,
          })
        );
    } else if (state.role === 'faculty') {
      state.thankYouNotes
        .filter((note) => note.facultyId === state.activeFacultyId)
        .slice(0, 3)
        .forEach((note) =>
          items.push({
            id: `thk-${note.id}`,
            title: `Thank-you · ${note.fromName}`,
            meta: `${note.message} (${note.slotLabel})`,
            to: '/app/calendar',
            icon: <Heart className="h-3.5 w-3.5 text-[#C4B5FD]" />,
          })
        );
      state.doubts
        .filter((d) => d.status === 'open')
        .sort((a, b) => b.upvotes - a.upvotes)
        .slice(0, 2)
        .forEach((d) =>
          items.push({
            id: `triage-${d.id}`,
            title: `${d.upvotes} upvotes · ${d.ticketCode}`,
            meta: d.title,
            to: `/app/doubts?id=${d.id}`,
            icon: <MessageSquare className="h-3.5 w-3.5 text-[#8B5CF6]" />,
          })
        );
      state.digests
        .filter((dig) => dig.status === 'pending')
        .slice(0, 2)
        .forEach((dig) =>
          items.push({
            id: `dig-${dig.id}`,
            title: `Digest awaiting review · ${dig.digestCode}`,
            meta: dig.title,
            to: '/app/digest',
            icon: <Layers className="h-3.5 w-3.5 text-amber-400" />,
          })
        );
    } else {
      state.digests.slice(0, 3).forEach((dig) =>
        items.push({
          id: `cr-${dig.id}`,
          title: `${dig.digestCode} · ${dig.status === 'replied' ? 'Replied' : 'Pending'}`,
          meta: dig.title,
          to: '/app/digest',
          icon: <Layers className="h-3.5 w-3.5 text-[#8B5CF6]" />,
        })
      );
    }

    return items;
  }, [state]);

  const hasUnread = !cleared && notifications.length > 0;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-tour="notifications-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        style={{ borderRadius: tokens.radii.sm }}
        className="acs-focus-ring relative flex h-8 w-8 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]"
      >
        <Bell className="h-3.5 w-3.5" />
        {hasUnread && (
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{ borderRadius: tokens.radii.md }}
            className="absolute right-0 mt-2 w-80 overflow-hidden border border-[var(--ws-border-strong)] bg-[var(--ws-elevated)] shadow-2xl shadow-black/30 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--ws-border)] px-4 py-3">
              <span className="text-xs font-semibold text-[var(--ws-text)]">
                Notifications
              </span>
              {hasUnread && (
                <button
                  type="button"
                  onClick={() => setCleared(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:underline"
                >
                  <Check className="h-3 w-3" />
                  Mark read
                </button>
              )}
            </div>

            <div className="max-h-72 divide-y divide-[var(--ws-border)] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-[var(--ws-text-muted)]">
                  All caught up.
                </p>
              ) : (
                notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(item.to);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[var(--ws-hover)]"
                  >
                    <div className="mt-0.5 shrink-0">{item.icon}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--ws-text)]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--ws-text-muted)]">
                        {item.meta}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

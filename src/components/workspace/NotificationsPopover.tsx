import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  Check,
  CheckCheck,
  Heart,
  Layers,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { config } from '../../config/acsConfig';
import { useACS } from '../../context/ACSContext';
import { tokens } from '../../design-system/tokens';
import { formatRelativeTime } from '../../utils/format';
import { BellIcon3D } from './BellIcon3D';

export const NotificationsPopover: React.FC = () => {
  const {
    state,
    notifications: liveNotifications,
    unreadNotificationCount,
    bellRingTrigger,
    markNotificationRead,
    markAllNotificationsRead,
    acknowledgeNotification,
  } = useACS();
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

  const facultyLiveNotifications = useMemo(() => {
    if (state.role !== 'faculty') return [];
    return liveNotifications.filter(
      (n) => n.recipient_faculty_id === state.activeFacultyId
    );
  }, [liveNotifications, state.role, state.activeFacultyId]);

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

  const hasGoldUnread =
    config.notify.goldHighlight && state.role === 'faculty' && unreadNotificationCount > 0;
  const hasUnread = hasGoldUnread || (!cleared && notifications.length > 0);

  const handleMarkAllRead = () => {
    setCleared(true);
    if (state.role === 'faculty') {
      void markAllNotificationsRead();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-tour="notifications-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          hasGoldUnread
            ? `Notifications (${unreadNotificationCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        style={{ borderRadius: tokens.radii.sm }}
        className={`acs-focus-ring group relative flex h-11 w-11 items-center justify-center border transition sm:h-8 sm:w-8 ${
          hasGoldUnread
            ? 'border-[var(--acs-gold-border)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)] shadow-[0_0_16px_var(--acs-gold-glow)]'
            : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]'
        }`}
      >
        <BellIcon3D
          hasUnread={hasUnread}
          ringTrigger={bellRingTrigger}
          goldMode={hasGoldUnread}
        />

        {hasGoldUnread ? (
          <span
            aria-label={`${unreadNotificationCount} unread notifications`}
            className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-br from-[#FFD54A] to-[#FFB300] px-1 font-mono text-[10px] font-bold text-[#171204] shadow-[0_0_12px_rgba(255,213,74,0.85)]"
          >
            <span className="animate-ping absolute inset-0 rounded-full bg-[#FFD54A]/60" />
            <span className="relative">{unreadNotificationCount}</span>
          </span>
        ) : (
          hasUnread && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
          )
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
            className="fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top))] z-[55] w-auto overflow-hidden border border-[var(--ws-border-strong)] bg-[var(--ws-elevated)] shadow-2xl shadow-black/30 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96"
          >
            <div className="flex items-center justify-between border-b border-[var(--ws-border)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ws-text)]">
                  Notifications
                </span>
                {hasGoldUnread && (
                  <span className="rounded-full bg-[#FFD54A] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#171204]">
                    {unreadNotificationCount} new
                  </span>
                )}
              </div>
              {hasUnread && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:underline"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 divide-y divide-[var(--ws-border)] overflow-y-auto">
              {/* Real-time Gold Faculty Notifications */}
              {facultyLiveNotifications.map((notif) => {
                const isUnread = notif.read_at === null;
                const isHighlighted = notif.is_highlighted && config.notify.goldHighlight;
                return (
                  <div
                    key={notif.id}
                    className={`px-4 py-3 transition ${
                      isHighlighted
                        ? 'bg-[var(--acs-gold-surface)]'
                        : 'hover:bg-[var(--ws-hover)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Sparkles
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          isHighlighted || isUnread
                            ? 'text-[#F5B700]'
                            : 'text-[var(--ws-text-muted)]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--ws-text)]">
                            {notif.student_name} · {notif.course_code}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[var(--ws-text-muted)]">
                            {formatRelativeTime(notif.created_at)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--ws-text-secondary)]">
                          {notif.preview}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void acknowledgeNotification(notif.id);
                              setOpen(false);
                              navigate(`/app/doubts?id=${encodeURIComponent(notif.doubt_id)}`);
                            }}
                            className="inline-flex min-h-[36px] items-center rounded-md bg-gradient-to-r from-[#FFD54A] to-[#F5B700] px-2.5 py-1 text-[11px] font-bold text-[#171204] sm:min-h-0 sm:px-2 sm:py-0.5 sm:text-[10px]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void acknowledgeNotification(notif.id);
                              setOpen(false);
                              navigate(`/app?replyDoubtId=${encodeURIComponent(notif.doubt_id)}`);
                            }}
                            className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--acs-gold-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--acs-gold-text)] sm:min-h-0 sm:px-2 sm:py-0.5 sm:text-[10px]"
                          >
                            Reply
                          </button>
                          {isUnread && (
                            <button
                              type="button"
                              onClick={() => void markNotificationRead(notif.id)}
                              className="inline-flex items-center gap-1 text-[10px] text-[var(--ws-text-muted)] hover:text-[var(--ws-text)]"
                            >
                              <Check className="h-2.5 w-2.5" />
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {notifications.length === 0 && facultyLiveNotifications.length === 0 ? (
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

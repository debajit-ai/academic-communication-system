import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, MessageSquareReply, Sparkles, X, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { config } from '../../config/acsConfig';
import { useACS } from '../../context/ACSContext';
import { useTheme } from '../../context/ThemeContext';
import { tokens } from '../../design-system/tokens';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export const GoldNotificationToast: React.FC = () => {
  const {
    state,
    activeGoldToast,
    dismissGoldToast,
    acknowledgeNotification,
    liveDemoMode,
  } = useACS();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();

  const shouldShow =
    config.notify.goldToast &&
    config.notify.goldHighlight &&
    state.role === 'faculty' &&
    Boolean(activeGoldToast);

  if (!shouldShow || !activeGoldToast) return null;

  const isUrgent = activeGoldToast.priority === 'urgent';
  const isLight = theme === 'light';

  const handleOpen = () => {
    void acknowledgeNotification(activeGoldToast.id);
    dismissGoldToast();
    navigate(`/app/doubts?id=${encodeURIComponent(activeGoldToast.doubt_id)}`);
  };

  const handleReply = () => {
    void acknowledgeNotification(activeGoldToast.id);
    dismissGoldToast();
    navigate(`/app?replyDoubtId=${encodeURIComponent(activeGoldToast.doubt_id)}`);
  };

  return (
    <AnimatePresence>
      <motion.aside
        key={activeGoldToast.id}
        role="alert"
        aria-live="assertive"
        aria-label="New student doubt notification"
        initial={reducedMotion ? false : { opacity: 0, x: 48, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0, x: 48, scale: 0.96 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top))] z-[60] sm:inset-x-auto sm:right-6 sm:top-16 ${
          liveDemoMode
            ? 'w-auto sm:w-[min(94vw,35rem)]'
            : 'w-auto sm:w-[min(92vw,25rem)]'
        }`}
      >
        {/* Outer Gold Gradient Border Frame */}
        <div
          style={{
            borderRadius: liveDemoMode ? '20px' : tokens.radii.lg,
            background: isUrgent
              ? 'linear-gradient(135deg, #FFD54A 0%, #FFB300 50%, #F5B700 100%)'
              : 'linear-gradient(135deg, #FFD54A 0%, #F5B700 60%, #FFB300 100%)',
            boxShadow: liveDemoMode
              ? '0 0 0 1px rgba(255, 213, 74, 0.7), 0 18px 60px rgba(0, 0, 0, 0.65), 0 0 56px rgba(255, 213, 74, 0.48), 0 0 28px rgba(255, 179, 0, 0.42)'
              : '0 14px 40px rgba(0, 0, 0, 0.55), 0 0 28px rgba(245, 183, 0, 0.32)',
          }}
          className="p-[1.5px]"
        >
          <div
            style={{ borderRadius: liveDemoMode ? '18.5px' : '14.5px' }}
            className={`relative overflow-hidden ${
              isLight
                ? 'bg-[#FFFDF5]/98 text-[#1A1405]'
                : 'bg-[#12100A]/96 text-white'
            } ${liveDemoMode ? 'p-5 sm:p-6' : 'p-4'} backdrop-blur-2xl`}
          >
            {/* Subtle Gold Shimmer Sweep */}
            {!reducedMotion && (
              <div
                aria-hidden="true"
                className="acs-gold-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#FFD54A]/20 to-transparent"
              />
            )}

            {/* Ambient Gold Top Radial Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: isUrgent
                  ? 'radial-gradient(ellipse at top left, rgba(255, 179, 0, 0.24), transparent 62%)'
                  : 'radial-gradient(ellipse at top left, rgba(255, 213, 74, 0.18), transparent 62%)',
              }}
            />

            <div className="relative z-10 space-y-3">
              {/* Top Row: Badges + Dismiss */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full font-mono font-bold uppercase tracking-wider ${
                      liveDemoMode ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[10px]'
                    } bg-[#FFD54A] text-[#171204] shadow-[0_0_16px_rgba(255,213,74,0.45)]`}
                  >
                    {isUrgent ? (
                      <Zap className={liveDemoMode ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                    ) : (
                      <Sparkles className={liveDemoMode ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                    )}
                    {isUrgent ? 'Urgent Doubt' : 'New Doubt'}
                  </span>

                  <span
                    className={`rounded-md border font-mono font-semibold ${
                      liveDemoMode ? 'px-2.5 py-0.5 text-xs' : 'px-2 py-0.5 text-[11px]'
                    } ${
                      isLight
                        ? 'border-[#D99B00]/50 bg-[#F5B700]/15 text-[#8A5300]'
                        : 'border-[#FFD54A]/45 bg-[#F5B700]/15 text-[#FFD54A]'
                    }`}
                  >
                    {activeGoldToast.course_code} · {activeGoldToast.ticket_code}
                  </span>

                  {liveDemoMode && (
                    <span
                      className={`font-mono text-[11px] uppercase tracking-wider ${
                        isLight ? 'text-[#8A5300]/80' : 'text-[#FFE082]/80'
                      }`}
                    >
                      Live Demo
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={dismissGoldToast}
                  aria-label="Dismiss gold notification"
                  className={`acs-focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1 transition sm:min-h-0 sm:min-w-0 ${
                    isLight
                      ? 'text-[#6E5616] hover:bg-[#F5B700]/15 hover:text-[#1A1405]'
                      : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <X className={liveDemoMode ? 'h-5 w-5' : 'h-4 w-4'} />
                </button>
              </div>

              {/* Student Name & Doubt Preview */}
              <div>
                <p
                  className={`font-display font-semibold tracking-tight ${
                    liveDemoMode ? 'text-lg sm:text-xl' : 'text-sm'
                  } ${isLight ? 'text-[#1A1405]' : 'text-white'}`}
                >
                  {activeGoldToast.student_name}
                </p>
                <p
                  className={`mt-1 leading-snug ${
                    liveDemoMode
                      ? 'line-clamp-3 text-base sm:text-lg font-medium'
                      : 'line-clamp-2 text-xs sm:text-[13px]'
                  } ${isLight ? 'text-[#3F3110]' : 'text-[#F4E7B6]'}`}
                >
                  {activeGoldToast.preview}
                </p>
              </div>

              {/* Action Buttons: Open & Reply */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleOpen}
                  style={{ borderRadius: tokens.radii.sm }}
                  className={`acs-focus-ring inline-flex items-center justify-center gap-1.5 font-semibold transition ${
                    liveDemoMode
                      ? 'min-h-[44px] px-4 py-2 text-sm'
                      : 'min-h-[44px] px-3.5 py-2 text-xs sm:min-h-[32px] sm:px-3 sm:py-1.5'
                  } bg-gradient-to-r from-[#FFD54A] via-[#F5B700] to-[#FFB300] text-[#171204] shadow-[0_4px_18px_rgba(245,183,0,0.35)] hover:brightness-105`}
                >
                  <ExternalLink className={liveDemoMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                  Open
                </button>

                <button
                  type="button"
                  onClick={handleReply}
                  style={{ borderRadius: tokens.radii.sm }}
                  className={`acs-focus-ring inline-flex items-center justify-center gap-1.5 border font-semibold transition ${
                    liveDemoMode
                      ? 'min-h-[44px] px-4 py-2 text-sm'
                      : 'min-h-[44px] px-3.5 py-2 text-xs sm:min-h-[32px] sm:px-3 sm:py-1.5'
                  } ${
                    isLight
                      ? 'border-[#D99B00]/60 bg-[#F5B700]/15 text-[#7A4900] hover:bg-[#F5B700]/25'
                      : 'border-[#FFD54A]/45 bg-[#FFD54A]/12 text-[#FFD54A] hover:bg-[#FFD54A]/22'
                  }`}
                >
                  <MessageSquareReply className={liveDemoMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                  Reply
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
};

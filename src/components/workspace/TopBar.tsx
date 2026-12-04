import React from 'react';
import { HelpCircle, Menu, Moon, Presentation, Search, Sun } from 'lucide-react';
import { config } from '../../config/acsConfig';
import { useACS } from '../../context/ACSContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { useTheme } from '../../context/ThemeContext';
import { tokens } from '../../design-system/tokens';
import { NotificationsPopover } from './NotificationsPopover';
import { ProfileMenu } from './ProfileMenu';

interface TopBarProps {
  sectionTitle: string;
  onOpenCommandPalette: () => void;
  onOpenMobileMenu?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  sectionTitle,
  onOpenCommandPalette,
  onOpenMobileMenu,
}) => {
  const { state, realtimeStatus, retryRealtime, liveDemoMode, setLiveDemoMode } = useACS();
  const { theme, toggleTheme } = useTheme();
  const { openHelp } = useOnboarding();

  const isFaculty = state.role === 'faculty';
  const statusLabel =
    realtimeStatus === 'connected'
      ? 'Live'
      : realtimeStatus === 'connecting'
      ? 'Connecting...'
      : realtimeStatus === 'reconnecting'
      ? 'Reconnecting'
      : realtimeStatus === 'offline'
      ? 'Offline'
      : null;

  const statusDotClass =
    realtimeStatus === 'connected'
      ? 'bg-emerald-400'
      : realtimeStatus === 'connecting'
      ? 'animate-pulse bg-[#A78BFA]'
      : realtimeStatus === 'reconnecting'
      ? 'animate-pulse bg-[#FFD54A]'
      : 'bg-red-400';

  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-[var(--ws-border)] bg-[var(--ws-bg)]/85 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            style={{ borderRadius: tokens.radii.sm }}
            className="acs-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}

        <span className="hidden truncate font-display text-sm font-semibold tracking-tight text-[var(--ws-text)] sm:inline">
          {sectionTitle}
        </span>

        {/* Faculty Live / Connecting / Offline Realtime Indicator */}
        {isFaculty && config.notify.realtimeSSE && statusLabel && (
          <span
            role="status"
            aria-label={`Realtime stream status: ${statusLabel}`}
            title={`Realtime notification stream: ${statusLabel}`}
            style={{ borderRadius: tokens.radii.pill }}
            className="inline-flex shrink-0 items-center gap-1.5 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ws-text-secondary)]"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
            <span>{statusLabel}</span>
            {realtimeStatus === 'offline' && (
              <button
                type="button"
                onClick={retryRealtime}
                className="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#A78BFA] transition hover:bg-[#8B5CF6]/15 hover:text-[#C4B5FD]"
              >
                Retry
              </button>
            )}
          </span>
        )}
      </div>

      {/* Global Search -> Collapses cleanly on narrow phones, full bar >= sm */}
      <div className="flex shrink-0 items-center gap-1.5 sm:min-w-0 sm:flex-1 sm:justify-center sm:gap-2">
        <button
          type="button"
          data-tour="command-palette-trigger"
          onClick={onOpenCommandPalette}
          aria-label="Search or open command palette"
          style={{ borderRadius: tokens.radii.sm }}
          className="acs-focus-ring flex h-11 w-11 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-xs text-[var(--ws-text-muted)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text-secondary)] sm:h-8 sm:w-full sm:max-w-xs sm:justify-between sm:gap-3 sm:px-3"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span className="hidden truncate sm:inline">Search or jump...</span>
          </span>
          <kbd className="hidden rounded border border-[var(--ws-border)] px-1.5 py-0.2 font-mono text-[10px] sm:inline">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Utilities */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {isFaculty && config.notify.goldToast && (
          <button
            type="button"
            onClick={() => setLiveDemoMode(!liveDemoMode)}
            aria-pressed={liveDemoMode}
            aria-label="Live Demo Mode"
            title="Live Demo Mode (classroom-size gold alerts)"
            style={{ borderRadius: tokens.radii.sm }}
            className={`acs-focus-ring inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 border px-2.5 text-[11px] font-medium transition sm:h-8 sm:min-w-0 ${
              liveDemoMode
                ? 'border-[var(--acs-gold-bright,#FFD54A)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)] shadow-[0_0_16px_var(--acs-gold-glow)]'
                : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Live Demo</span>
          </button>
        )}

        <button
          type="button"
          onClick={openHelp}
          aria-label="Open help centre"
          title="Help & tour"
          data-tour="help-trigger"
          style={{ borderRadius: tokens.radii.sm }}
          className="acs-focus-ring hidden h-11 w-11 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)] sm:flex sm:h-8 sm:w-8"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          style={{ borderRadius: tokens.radii.sm }}
          className="acs-focus-ring hidden h-11 w-11 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)] sm:flex sm:h-8 sm:w-8"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        <NotificationsPopover />
        <ProfileMenu />
      </div>
    </header>
  );
};

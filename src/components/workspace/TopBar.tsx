import React from 'react';
import { HelpCircle, Layers, Moon, Presentation, Search, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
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
}

export const TopBar: React.FC<TopBarProps> = ({
  sectionTitle,
  onOpenCommandPalette,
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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--ws-border)] bg-[var(--ws-bg)]/85 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-2.5">
        <Link
          to="/"
          aria-label="ACS Overview"
          className="acs-focus-ring flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 md:hidden"
        >
          <Layers className="h-4 w-4 text-[var(--ws-accent-strong)]" />
        </Link>

        <span className="font-display text-sm font-semibold tracking-tight text-[var(--ws-text)]">
          {sectionTitle}
        </span>

        {/* Faculty Live / Connecting / Offline Realtime Indicator */}
        {isFaculty && config.notify.realtimeSSE && statusLabel && (
          <span
            role="status"
            aria-label={`Realtime stream status: ${statusLabel}`}
            title={`Realtime notification stream: ${statusLabel}`}
            style={{ borderRadius: tokens.radii.pill }}
            className="inline-flex items-center gap-1.5 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ws-text-secondary)]"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
            <span>{statusLabel}</span>
            {realtimeStatus === 'offline' && (
              <button
                type="button"
                onClick={retryRealtime}
                className="ml-1 rounded px-1.5 py-0.2 text-[10px] font-semibold text-[#A78BFA] transition hover:bg-[#8B5CF6]/15 hover:text-[#C4B5FD]"
              >
                Retry
              </button>
            )}
          </span>
        )}
      </div>

      {/* Global Search -> Command Palette */}
      <button
        type="button"
        data-tour="command-palette-trigger"
        onClick={onOpenCommandPalette}
        aria-label="Search or open command palette"
        style={{ borderRadius: tokens.radii.sm }}
        className="acs-focus-ring flex h-8 w-full max-w-xs items-center justify-between gap-3 border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3 text-xs text-[var(--ws-text-muted)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text-secondary)]"
      >
        <span className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5" />
          <span className="truncate">Search or jump...</span>
        </span>
        <kbd className="hidden rounded border border-[var(--ws-border)] px-1.5 py-0.2 font-mono text-[10px] sm:inline">
          ⌘K
        </kbd>
      </button>

      {/* Right Utilities */}
      <div className="flex items-center gap-2">
        {isFaculty && config.notify.goldToast && (
          <button
            type="button"
            onClick={() => setLiveDemoMode(!liveDemoMode)}
            aria-pressed={liveDemoMode}
            title="Live Demo Mode (classroom-size gold alerts)"
            style={{ borderRadius: tokens.radii.sm }}
            className={`acs-focus-ring hidden h-8 items-center gap-1.5 border px-2.5 text-[11px] font-medium transition sm:inline-flex ${
              liveDemoMode
                ? 'border-[var(--acs-gold-bright,#FFD54A)] bg-[var(--acs-gold-surface)] text-[var(--acs-gold-text)] shadow-[0_0_16px_var(--acs-gold-glow)]'
                : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Live Demo</span>
          </button>
        )}

        <button
          type="button"
          onClick={openHelp}
          aria-label="Open help centre"
          title="Help & tour"
          data-tour="help-trigger"
          style={{ borderRadius: tokens.radii.sm }}
          className="acs-focus-ring flex h-8 w-8 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          style={{ borderRadius: tokens.radii.sm }}
          className="acs-focus-ring flex h-8 w-8 items-center justify-center border border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-text-secondary)] transition hover:border-[var(--ws-border-strong)] hover:text-[var(--ws-text)]"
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

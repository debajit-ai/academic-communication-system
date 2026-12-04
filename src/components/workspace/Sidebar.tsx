import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CalendarPlus,
  Home,
  Keyboard,
  Layers,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { useTheme } from '../../context/ThemeContext';
import { tokens } from '../../design-system/tokens';
import { RoleView } from '../../types/acs';

export interface SidebarNavItem {
  id: string;
  label: string;
  to: string;
  end?: boolean;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

export function getNavItemsForRole(
  role: RoleView,
  counts: { openDoubts: number; pendingDigests: number }
): SidebarNavItem[] {
  if (role === 'student') {
    return [
      { id: 'home', label: 'Home', to: '/app', end: true, icon: Home },
      { id: 'doubts', label: 'Doubts', to: '/app/doubts', icon: BookOpen },
      { id: 'book', label: 'Book', to: '/app/book', icon: CalendarPlus },
      { id: 'calendar', label: 'Calendar', to: '/app/calendar', icon: Calendar },
      { id: 'settings', label: 'Settings', to: '/app/settings', icon: Settings },
    ];
  }

  if (role === 'faculty') {
    return [
      { id: 'home', label: 'Home', to: '/app', end: true, icon: Home },
      {
        id: 'doubts',
        label: 'Doubts',
        to: '/app/doubts',
        icon: BookOpen,
        badge: counts.openDoubts,
      },
      { id: 'calendar', label: 'Calendar', to: '/app/calendar', icon: Calendar },
      {
        id: 'digest',
        label: 'Digest',
        to: '/app/digest',
        icon: ScrollText,
        badge: counts.pendingDigests,
      },
      { id: 'impact', label: 'Impact', to: '/app/impact', icon: BarChart3 },
      { id: 'settings', label: 'Settings', to: '/app/settings', icon: Settings },
    ];
  }

  return [
    { id: 'home', label: 'Home', to: '/app', end: true, icon: Home },
    { id: 'doubts', label: 'Doubts', to: '/app/doubts', icon: BookOpen },
    { id: 'book', label: 'Book', to: '/app/book', icon: CalendarPlus },
    {
      id: 'digest',
      label: 'Digest',
      to: '/app/digest',
      icon: ScrollText,
      badge: counts.pendingDigests,
    },
    { id: 'settings', label: 'Settings', to: '/app/settings', icon: Settings },
  ];
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenShortcuts: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  onOpenShortcuts,
}) => {
  const { state } = useACS();

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];
  const openDoubts = state.doubts.filter(
    (d) => d.courseId === activeFaculty.courseId && d.status === 'open'
  ).length;
  const pendingDigests = state.digests.filter((d) =>
    state.role === 'faculty'
      ? d.facultyId === activeFaculty.id && d.status === 'pending'
      : d.status === 'pending'
  ).length;

  const navItems = getNavItemsForRole(state.role, { openDoubts, pendingDigests });

  return (
    <aside
      style={{ transition: `width ${tokens.motion.ui.css}` }}
      className={`hidden shrink-0 border-r border-[var(--ws-border)] bg-[var(--ws-sidebar)] md:block ${
        collapsed ? 'w-[68px]' : 'w-56'
      }`}
    >
      <div className="sticky top-0 flex h-[100dvh] flex-col justify-between px-3 py-4">
        <div className="space-y-6">
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-1.5'
            }`}
          >
            <Link
              to="/"
              className="acs-focus-ring flex items-center gap-2.5 rounded-[12px] transition hover:opacity-85"
              title="ACS Overview"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15">
                <Layers className="h-4 w-4 text-[var(--ws-accent-strong)]" />
              </div>
              {!collapsed && (
                <span className="font-display text-sm font-semibold tracking-tight text-[var(--ws-text)]">
                  ACS
                </span>
              )}
            </Link>
          </div>

          <nav
            aria-label="Workspace navigation"
            data-tour="sidebar-nav"
            className="space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  style={{
                    borderRadius: tokens.radii.sm,
                    transition: `all ${tokens.motion.ui.css}`,
                  }}
                  className={({ isActive }) =>
                    `acs-focus-ring group flex items-center ${
                      collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2'
                    } text-[13px] font-medium ${
                      isActive
                        ? 'bg-[#8B5CF6]/15 text-[var(--ws-text)] ring-1 ring-inset ring-[#8B5CF6]/35'
                        : 'text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-[#8B5CF6]'
                              : 'text-[var(--ws-text-muted)] group-hover:text-[var(--ws-text)]'
                          }`}
                        />
                        {!collapsed && <span>{item.label}</span>}
                      </span>

                      {!collapsed && item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-full bg-[#8B5CF6]/15 px-1.5 py-0.2 font-mono text-[10px] text-[var(--ws-accent-text)]">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1 border-t border-[var(--ws-border)] pt-3">
          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            style={{ borderRadius: tokens.radii.sm }}
            className={`acs-focus-ring flex w-full items-center ${
              collapsed ? 'justify-center py-2.5' : 'justify-between px-3 py-2'
            } text-xs text-[var(--ws-text-muted)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]`}
          >
            <span className="flex items-center gap-2.5">
              <Keyboard className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Shortcuts</span>}
            </span>
            {!collapsed && (
              <kbd className="rounded border border-[var(--ws-border)] px-1.5 py-0.2 font-mono text-[10px]">
                ?
              </kbd>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{ borderRadius: tokens.radii.sm }}
            className={`acs-focus-ring flex w-full items-center ${
              collapsed ? 'justify-center py-2.5' : 'gap-2.5 px-3 py-2'
            } text-xs text-[var(--ws-text-muted)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  isOpen,
  onClose,
  onOpenShortcuts,
}) => {
  const { state } = useACS();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];
  const openDoubts = state.doubts.filter(
    (d) => d.courseId === activeFaculty.courseId && d.status === 'open'
  ).length;
  const pendingDigests = state.digests.filter((d) =>
    state.role === 'faculty'
      ? d.facultyId === activeFaculty.id && d.status === 'pending'
      : d.status === 'pending'
  ).length;

  const navItems = getNavItemsForRole(state.role, { openDoubts, pendingDigests });

  return (
    <AnimatePresence>
      {isOpen && (
        <div role="dialog" aria-modal="true" aria-label="Workspace navigation" className="fixed inset-0 z-50 flex md:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tokens.motion.ui.duration }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            className="relative z-10 flex h-[100dvh] w-[min(82vw,18.5rem)] flex-col justify-between border-r border-[var(--ws-border-strong)] bg-[var(--ws-sidebar)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] shadow-2xl"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Link
                  to="/"
                  onClick={onClose}
                  className="acs-focus-ring flex items-center gap-2.5 rounded-[12px]"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#8B5CF6]/45 bg-[#8B5CF6]/15">
                    <Layers className="h-4 w-4 text-[var(--ws-accent-strong)]" />
                  </div>
                  <span className="font-display text-sm font-semibold text-[var(--ws-text)]">
                    ACS Workspace
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation menu"
                  className="acs-focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--ws-text-muted)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      style={{ borderRadius: tokens.radii.sm }}
                      className={({ isActive }) =>
                        `acs-focus-ring flex min-h-[44px] items-center justify-between px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-[#8B5CF6]/15 text-[var(--ws-text)] ring-1 ring-inset ring-[#8B5CF6]/35'
                            : 'text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]'
                        }`
                      }
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0 text-[#8B5CF6]" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-full bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-[11px] text-[var(--ws-accent-text)]">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={toggleTheme}
                style={{ borderRadius: tokens.radii.sm }}
                className="acs-focus-ring flex min-h-[44px] w-full items-center justify-between border border-[var(--ws-border)] px-3 py-2 text-xs text-[var(--ws-text-secondary)]"
              >
                <span className="flex items-center gap-2.5">
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span>{theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShortcuts();
                }}
                style={{ borderRadius: tokens.radii.sm }}
                className="acs-focus-ring flex min-h-[44px] w-full items-center justify-between border border-[var(--ws-border)] px-3 py-2 text-xs text-[var(--ws-text-muted)]"
              >
                <span className="flex items-center gap-2.5">
                  <Keyboard className="h-4 w-4" />
                  <span>Shortcuts</span>
                </span>
                <span className="font-mono text-[10px]">?</span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

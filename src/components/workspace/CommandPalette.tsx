import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Home,
  Keyboard,
  Layers,
  MessageSquarePlus,
  Moon,
  Play,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { useTheme } from '../../context/ThemeContext';
import { tokens } from '../../design-system/tokens';
import { RoleView } from '../../types/acs';

interface CommandItem {
  id: string;
  group: 'Actions' | 'Navigate' | 'Course FAQs';
  label: string;
  hint?: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAskDoubt: () => void;
  onOpenShortcuts: () => void;
  onSwitchRole: (role: RoleView) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onOpenAskDoubt,
  onOpenShortcuts,
  onSwitchRole,
}) => {
  const navigate = useNavigate();
  const { state } = useACS();
  const { replayTour } = useOnboarding();
  const { theme, toggleTheme } = useTheme();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  const allItems = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-ask',
        group: 'Actions',
        label: 'Ask a doubt',
        hint: 'Smart FAQ triage',
        shortcut: 'N',
        icon: <MessageSquarePlus className="h-4 w-4 text-[#A78BFA]" />,
        onSelect: () => {
          onClose();
          onOpenAskDoubt();
        },
      },
      {
        id: 'act-book',
        group: 'Actions',
        label: 'Book cabin slot',
        hint: '15-min office hours',
        shortcut: 'B',
        icon: <CalendarClock className="h-4 w-4 text-[#A78BFA]" />,
        onSelect: () => {
          onClose();
          navigate(state.role === 'faculty' ? '/app/calendar' : '/app/book');
        },
      },
      {
        id: 'act-faq',
        group: 'Actions',
        label: 'Open course FAQ',
        hint: 'Verified answers',
        icon: <BookOpen className="h-4 w-4 text-[#A78BFA]" />,
        onSelect: () => {
          onClose();
          navigate('/app/doubts?tab=faq');
        },
      },
      {
        id: 'act-role-student',
        group: 'Actions',
        label: 'Switch role: Student',
        hint: state.role === 'student' ? 'Active' : undefined,
        icon: <GraduationCap className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onSwitchRole('student');
          onClose();
        },
      },
      {
        id: 'act-role-faculty',
        group: 'Actions',
        label: 'Switch role: Faculty',
        hint: state.role === 'faculty' ? 'Active' : undefined,
        icon: <ShieldCheck className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onSwitchRole('faculty');
          onClose();
        },
      },
      {
        id: 'act-role-cr',
        group: 'Actions',
        label: 'Switch role: CR',
        hint: state.role === 'cr' ? 'Active' : undefined,
        icon: <Users className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onSwitchRole('cr');
          onClose();
        },
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4 text-zinc-400" />
          ) : (
            <Moon className="h-4 w-4 text-zinc-400" />
          ),
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'act-tour',
        group: 'Actions',
        label: 'Take the tour',
        hint: '60-sec walkthrough',
        icon: <Play className="h-4 w-4 text-[#A78BFA]" />,
        onSelect: () => {
          onClose();
          replayTour();
        },
      },
      {
        id: 'act-shortcuts',
        group: 'Actions',
        label: 'Keyboard shortcuts',
        shortcut: '?',
        icon: <Keyboard className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onClose();
          onOpenShortcuts();
        },
      },
    ];

    const navItems: CommandItem[] = [
      {
        id: 'nav-home',
        group: 'Navigate',
        label: 'Home',
        icon: <Home className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onClose();
          navigate('/app');
        },
      },
      {
        id: 'nav-doubts',
        group: 'Navigate',
        label: 'Doubts',
        icon: <BookOpen className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onClose();
          navigate('/app/doubts');
        },
      },
      ...(state.role !== 'faculty'
        ? [
            {
              id: 'nav-book',
              group: 'Navigate' as const,
              label: 'Book',
              icon: <CalendarClock className="h-4 w-4 text-zinc-400" />,
              onSelect: () => {
                onClose();
                navigate('/app/book');
              },
            },
          ]
        : []),
      {
        id: 'nav-calendar',
        group: 'Navigate',
        label: 'Calendar',
        icon: <CalendarClock className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onClose();
          navigate('/app/calendar');
        },
      },
      ...(state.role !== 'student'
        ? [
            {
              id: 'nav-digest',
              group: 'Navigate' as const,
              label: 'Digest',
              icon: <Layers className="h-4 w-4 text-zinc-400" />,
              onSelect: () => {
                onClose();
                navigate('/app/digest');
              },
            },
          ]
        : []),
      ...(state.role === 'faculty'
        ? [
            {
              id: 'nav-impact',
              group: 'Navigate' as const,
              label: 'Impact',
              icon: <BarChart3 className="h-4 w-4 text-zinc-400" />,
              onSelect: () => {
                onClose();
                navigate('/app/impact');
              },
            },
          ]
        : []),
      {
        id: 'nav-settings',
        group: 'Navigate',
        label: 'Settings',
        icon: <Settings className="h-4 w-4 text-zinc-400" />,
        onSelect: () => {
          onClose();
          navigate('/app/settings');
        },
      },
    ];

    const faqItems: CommandItem[] = state.doubts
      .filter((d) => d.isPinnedFaq)
      .slice(0, 5)
      .map((d) => {
        const course = state.courses.find((c) => c.id === d.courseId);
        return {
          id: `faq-${d.id}`,
          group: 'Course FAQs',
          label: d.title,
          hint: course?.code,
          icon: <BookOpen className="h-4 w-4 text-[#8B5CF6]" />,
          onSelect: () => {
            onClose();
            navigate(`/app/doubts?id=${d.id}`);
          },
        };
      });

    return [...actions, ...navItems, ...faqItems];
  }, [state.doubts, state.courses, state.role, theme, navigate, onClose, onOpenAskDoubt, onOpenShortcuts, onSwitchRole, toggleTheme]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint ?? '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filteredItems, activeIndex, onClose]);

  const groups: CommandItem['group'][] = ['Actions', 'Navigate', 'Course FAQs'];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{ borderRadius: tokens.radii.lg }}
            className="relative z-10 w-full max-w-xl overflow-hidden border border-[var(--ws-border-strong)] bg-[var(--ws-elevated)] text-[var(--ws-text)] shadow-2xl shadow-black/40 backdrop-blur-xl"
          >
            {/* Search Bar */}
            <div className="flex items-center gap-3 border-b border-[var(--ws-border)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--ws-text-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or search FAQs..."
                className="w-full bg-transparent text-sm text-[var(--ws-text)] placeholder:text-[var(--ws-text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ws-text-muted)]">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filteredItems.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--ws-text-muted)]">
                  No matching commands or FAQs.
                </p>
              ) : (
                groups.map((groupName) => {
                  const groupItems = filteredItems.filter((i) => i.group === groupName);
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={groupName} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-[11px] font-medium text-[var(--ws-text-muted)]">
                        {groupName}
                      </p>
                      <div className="space-y-0.5">
                        {groupItems.map((item) => {
                          const globalIdx = filteredItems.indexOf(item);
                          const active = globalIdx === activeIndex;

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={item.onSelect}
                              style={{ borderRadius: tokens.radii.sm }}
                              className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition ${
                                active
                                  ? 'bg-[#8B5CF6]/15 text-[var(--ws-text)]'
                                  : 'text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {item.icon}
                                <span className="truncate font-medium">{item.label}</span>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {item.hint && (
                                  <span className="text-[11px] text-[var(--ws-text-muted)]">
                                    {item.hint}
                                  </span>
                                )}
                                {item.shortcut && (
                                  <kbd className="rounded border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ws-text-muted)]">
                                    {item.shortcut}
                                  </kbd>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

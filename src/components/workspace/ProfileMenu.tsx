import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  GraduationCap,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { useAuth } from '../../context/AuthContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { tokens } from '../../design-system/tokens';
import { RoleView } from '../../types/acs';
import { Avatar } from '../primitives';

const ROLES: { id: RoleView; label: string; icon: React.ReactNode }[] = [
  { id: 'student', label: 'Student', icon: <GraduationCap className="h-3.5 w-3.5" /> },
  { id: 'faculty', label: 'Faculty', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: 'cr', label: 'CR', icon: <Users className="h-3.5 w-3.5" /> },
];

export const ProfileMenu: React.FC = () => {
  const { state, setRole, setActiveFacultyId, resetDemo } = useACS();
  const { logout } = useAuth();
  const { replayTour } = useOnboarding();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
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

  const activeFaculty =
    state.faculty.find((f) => f.id === state.activeFacultyId) ?? state.faculty[0];

  const displayName =
    state.role === 'student'
      ? state.studentName
      : state.role === 'faculty'
      ? activeFaculty.name
      : state.crName;

  const crInitials = state.crName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const initials =
    state.role === 'student'
      ? 'AS'
      : state.role === 'faculty'
      ? activeFaculty.initials
      : crInitials || 'RA';

  const roleLabel =
    state.role === 'cr' ? 'CR' : state.role === 'faculty' ? 'Faculty' : 'Student';

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-tour="profile-menu-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Profile and role menu"
        style={{ borderRadius: tokens.radii.sm }}
        className="acs-focus-ring flex min-h-[44px] items-center gap-2 border border-[var(--ws-border)] bg-[var(--ws-surface)] py-1 pl-1.5 pr-2 transition hover:border-[var(--ws-border-strong)] sm:min-h-0 sm:pr-2.5"
      >
        <Avatar initials={initials} size="sm" accent />
        <span className="hidden text-xs font-medium text-[var(--ws-text)] sm:inline">
          {displayName.split(' ')[0]}
        </span>
        <span className="hidden rounded-md bg-[#8B5CF6]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD] min-[400px]:inline-block">
          {roleLabel}
        </span>
        <ChevronDown className="h-3 w-3 text-[var(--ws-text-muted)]" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
            style={{ borderRadius: tokens.radii.md }}
            className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden border border-[var(--ws-border-strong)] bg-[var(--ws-elevated)] p-2 shadow-2xl shadow-black/30 backdrop-blur-xl"
          >
            <div className="px-2.5 py-2">
              <p className="text-xs font-semibold text-[var(--ws-text)]">{displayName}</p>
              <p className="text-[11px] text-[var(--ws-text-muted)]">Demo role switcher</p>
            </div>

            <div className="my-1 border-t border-[var(--ws-border)] pt-1">
              {ROLES.map((r) => {
                const active = state.role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRole(r.id);
                      setOpen(false);
                    }}
                    style={{ borderRadius: tokens.radii.sm }}
                    className={`flex w-full items-center justify-between px-2.5 py-2 text-xs font-medium transition ${
                      active
                        ? 'bg-[#8B5CF6]/15 text-[var(--ws-text)]'
                        : 'text-[var(--ws-text-secondary)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {r.icon}
                      {r.label}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 text-[#8B5CF6]" />}
                  </button>
                );
              })}
            </div>

            {state.role === 'faculty' && (
              <div className="my-1 border-t border-[var(--ws-border)] pt-1.5">
                <p className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-[var(--ws-text-muted)]">
                  Faculty persona
                </p>
                {state.faculty.map((f) => {
                  const selected = f.id === activeFaculty.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setActiveFacultyId(f.id);
                        setOpen(false);
                      }}
                      style={{ borderRadius: tokens.radii.sm }}
                      className={`flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] transition ${
                        selected
                          ? 'bg-[var(--ws-hover)] font-medium text-[var(--ws-text)]'
                          : 'text-[var(--ws-text-muted)] hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]'
                      }`}
                    >
                      <span>{f.name}</span>
                      {selected && <Check className="h-3 w-3 text-[#8B5CF6]" />}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-1 space-y-0.5 border-t border-[var(--ws-border)] pt-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/app/settings');
                }}
                style={{ borderRadius: tokens.radii.sm }}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-xs text-[var(--ws-text-secondary)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  replayTour();
                }}
                style={{ borderRadius: tokens.radii.sm }}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-xs text-[var(--ws-text-secondary)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
              >
                <Play className="h-3.5 w-3.5 text-[#A78BFA]" />
                Replay tour
              </button>

              <button
                type="button"
                onClick={() => {
                  resetDemo();
                  setOpen(false);
                }}
                style={{ borderRadius: tokens.radii.sm }}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-xs text-[var(--ws-text-secondary)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset demo data
              </button>

              <button
                type="button"
                onClick={handleLogout}
                style={{ borderRadius: tokens.radii.sm }}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-xs text-red-400 transition hover:bg-red-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

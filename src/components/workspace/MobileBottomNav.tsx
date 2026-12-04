import React from 'react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { useACS } from '../../context/ACSContext';
import { tokens } from '../../design-system/tokens';
import { getNavItemsForRole } from './Sidebar';

export const MobileBottomNav: React.FC = () => {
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

  // Keep bottom bar compact (max 5 primary destinations; Settings stays in ProfileMenu for Faculty)
  const navItems = getNavItemsForRole(state.role, { openDoubts, pendingDigests }).slice(
    0,
    5
  );

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ws-border)] bg-[var(--ws-sidebar)]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div
        className="grid items-center gap-1 py-1.5"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              style={{ borderRadius: tokens.radii.sm }}
              className={({ isActive }) =>
                `acs-focus-ring relative flex min-h-[44px] flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition ${
                  isActive
                    ? 'text-[var(--ws-accent-text)]'
                    : 'text-[var(--ws-text-muted)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-bottom-nav-pill"
                      transition={{
                        duration: tokens.motion.ui.duration,
                        ease: tokens.motion.ui.ease,
                      }}
                      className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-[#8B5CF6]"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-[#8B5CF6]' : 'text-[var(--ws-text-muted)]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

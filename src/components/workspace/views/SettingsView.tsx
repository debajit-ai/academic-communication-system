import React from 'react';
import { Keyboard, Moon, Presentation, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { config } from '../../../config/acsConfig';
import { useACS } from '../../../context/ACSContext';
import { useTheme, WorkspaceTheme } from '../../../context/ThemeContext';
import { tokens } from '../../../design-system/tokens';
import { RoleView } from '../../../types/acs';
import { playGoldNotificationChime } from '../../../utils/chime';
import { Button, Tabs, TabOption } from '../../primitives';

interface SettingsViewProps {
  onOpenShortcuts: () => void;
}

const THEME_TABS: TabOption<WorkspaceTheme>[] = [
  { id: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" /> },
  { id: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" /> },
];

const ROLE_TABS: TabOption<RoleView>[] = [
  { id: 'student', label: 'Student' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'cr', label: 'CR' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({ onOpenShortcuts }) => {
  const {
    state,
    setRole,
    setActiveFacultyId,
    resetDemo,
    soundChimeEnabled,
    setSoundChimeEnabled,
    liveDemoMode,
    setLiveDemoMode,
  } = useACS();
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="acs-heading-fluid font-semibold text-[var(--ws-text)]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--ws-text-secondary)]">
          Workspace appearance, demo role, and keyboard controls.
        </p>
      </div>

      <div
        style={{ borderRadius: tokens.radii.lg }}
        className="divide-y divide-[var(--ws-border)] border border-[var(--ws-border)] bg-[var(--ws-surface)]"
      >
        {/* Appearance */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm font-medium text-[var(--ws-text)]">Appearance</p>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Switch between pitch-black dark and crisp light surfaces.
            </p>
          </div>
          <Tabs
            items={THEME_TABS}
            value={theme}
            onChange={setTheme}
            layoutId="settings-theme-tabs"
          />
        </div>

        {/* Demo Role */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm font-medium text-[var(--ws-text)]">Demo role</p>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Preview Student, Faculty, or CR sidebar and views.
            </p>
          </div>
          <Tabs
            items={ROLE_TABS}
            value={state.role}
            onChange={setRole}
            layoutId="settings-role-tabs"
          />
        </div>

        {/* Faculty Persona */}
        {state.role === 'faculty' && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="text-sm font-medium text-[var(--ws-text)]">Faculty persona</p>
              <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
                Select which instructor console to manage.
              </p>
            </div>
            <select
              value={state.activeFacultyId}
              onChange={(e) => setActiveFacultyId(e.target.value)}
              style={{ borderRadius: tokens.radii.sm }}
              className="acs-focus-ring h-11 min-h-[44px] border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-3 text-base text-[var(--ws-text)] sm:h-9 sm:min-h-0 sm:text-xs"
            >
              {state.faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Notification Sound Chime */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm font-medium text-[var(--ws-text)]">Notification chime</p>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Play a soft chime when a new student doubt arrives in real time.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => playGoldNotificationChime('normal')}
            >
              Test chime
            </Button>
            <Button
              variant={soundChimeEnabled ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={
                soundChimeEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )
              }
              onClick={() => setSoundChimeEnabled(!soundChimeEnabled)}
            >
              {soundChimeEnabled ? 'On' : 'Off'}
            </Button>
          </div>
        </div>

        {/* Live Demo Mode */}
        {config.notify.goldToast && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="text-sm font-medium text-[var(--ws-text)]">Live Demo Mode</p>
              <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
                Larger gold toast, bigger typography, and stronger glow for classroom projection.
              </p>
            </div>
            <Button
              variant={liveDemoMode ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<Presentation className="h-3.5 w-3.5" />}
              onClick={() => setLiveDemoMode(!liveDemoMode)}
            >
              {liveDemoMode ? 'Classroom On' : 'Standard'}
            </Button>
          </div>
        )}

        {/* Shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm font-medium text-[var(--ws-text)]">Keyboard shortcuts</p>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Press ? anywhere to inspect quick keys.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Keyboard className="h-3.5 w-3.5" />}
            onClick={onOpenShortcuts}
          >
            View sheet
          </Button>
        </div>

        {/* Reset Demo */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-sm font-medium text-[var(--ws-text)]">Demo state</p>
            <p className="mt-0.5 text-xs text-[var(--ws-text-muted)]">
              Restore seed courses, doubts, slots, and digests.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={resetDemo}
          >
            Reset demo
          </Button>
        </div>
      </div>
    </div>
  );
};

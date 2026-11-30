import React from 'react';
import { useACS } from '../../context/ACSContext';
import { Modal } from '../primitives';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GENERAL_SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['⌘ / Ctrl', 'K'], label: 'Open command palette' },
  { keys: ['/'], label: 'Search commands & FAQs' },
  { keys: ['N'], label: 'Ask a new doubt' },
  { keys: ['B'], label: 'Book a 15-min cabin slot' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
  { keys: ['Esc'], label: 'Close modal or drawer' },
];

const FACULTY_SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['J', 'K'], label: 'Navigate triage board cards' },
  { keys: ['E'], label: 'Reply to focused doubt' },
  { keys: ['F'], label: 'One-click convert to FAQ' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const { state } = useACS();

  const rows =
    state.role === 'faculty'
      ? [...FACULTY_SHORTCUTS, ...GENERAL_SHORTCUTS]
      : GENERAL_SHORTCUTS;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Navigate the workspace without touching the mouse."
      size="sm"
    >
      <div className="divide-y divide-[var(--ws-border)]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
          >
            <span className="text-sm text-[var(--ws-text-secondary)]">{row.label}</span>
            <div className="flex items-center gap-1">
              {row.keys.map((k) => (
                <kbd
                  key={k}
                  className="rounded-md border border-[var(--ws-border-strong)] bg-[var(--ws-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ws-text)]"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};

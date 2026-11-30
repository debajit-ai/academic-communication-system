import React from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Layers,
  MessageSquarePlus,
  Pin,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { tokens } from '../../design-system/tokens';
import { RoleView } from '../../types/acs';
import { ROLE_WELCOME_CONTENT } from '../../utils/onboarding';
import { Button, Modal } from '../primitives';

interface WelcomeModalProps {
  isOpen: boolean;
  role: RoleView;
  displayName: string;
  onStartTour: () => void;
  onSkip: () => void;
}

const ROLE_BULLET_ICONS: Record<RoleView, [React.ReactNode, React.ReactNode, React.ReactNode]> = {
  student: [
    <Sparkles key="s1" className="h-4 w-4 text-[#A78BFA]" />,
    <CalendarClock key="s2" className="h-4 w-4 text-[#A78BFA]" />,
    <CheckCircle2 key="s3" className="h-4 w-4 text-[#A78BFA]" />,
  ],
  faculty: [
    <Layers key="f1" className="h-4 w-4 text-[#A78BFA]" />,
    <Pin key="f2" className="h-4 w-4 text-[#A78BFA]" />,
    <ShieldCheck key="f3" className="h-4 w-4 text-[#A78BFA]" />,
  ],
  cr: [
    <MessageSquarePlus key="c1" className="h-4 w-4 text-[#A78BFA]" />,
    <Layers key="c2" className="h-4 w-4 text-[#A78BFA]" />,
    <Send key="c3" className="h-4 w-4 text-[#A78BFA]" />,
  ],
};

function getGreetingName(role: RoleView, displayName: string): string {
  if (role === 'faculty') return displayName;
  return displayName.split(' ')[0] || displayName;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  role,
  displayName,
  onStartTour,
  onSkip,
}) => {
  const content = ROLE_WELCOME_CONTENT[role];
  const icons = ROLE_BULLET_ICONS[role];
  const nameText = getGreetingName(role, displayName);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onSkip}
      title={`Welcome to ACS, ${nameText}`}
      size="sm"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed text-[var(--ws-text-secondary)]">
          {content.subtitle}
        </p>

        <div className="space-y-2.5">
          {content.bullets.map((line, idx) => (
            <div
              key={line}
              style={{ borderRadius: tokens.radii.md }}
              className="flex items-center gap-3 border border-[var(--ws-border)] bg-[var(--ws-subtle)] px-4 py-3"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10">
                {icons[idx]}
              </div>
              <span className="text-xs font-medium text-[var(--ws-text)]">{line}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onSkip}>
            Skip for now
          </Button>
          <Button onClick={onStartTour}>Take the 60-second tour</Button>
        </div>
      </div>
    </Modal>
  );
};
export default WelcomeModal;

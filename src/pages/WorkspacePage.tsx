import React from 'react';
import { PageTransition } from '../components/layout/PageTransition';
import { WorkspaceShell } from '../components/workspace/WorkspaceShell';

export const WorkspacePage: React.FC = () => {
  return (
    <PageTransition>
      <WorkspaceShell />
    </PageTransition>
  );
};

export default WorkspacePage;

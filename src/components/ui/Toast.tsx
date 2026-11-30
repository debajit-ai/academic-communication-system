import React from 'react';
import { useACS } from '../../context/ACSContext';
import { ToastPrimitive } from '../primitives/Toast';

export const Toast: React.FC = () => {
  const { toast, dismissToast } = useACS();

  return (
    <ToastPrimitive
      open={Boolean(toast)}
      title={toast?.title ?? ''}
      description={toast?.description}
      variant={toast?.variant}
      onDismiss={dismissToast}
    />
  );
};

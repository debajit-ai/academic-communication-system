import React from 'react';
import { Layers } from 'lucide-react';

export const BrandedLoader: React.FC = () => {
  return (
    <div
      aria-label="Loading 3D communication network"
      className="fixed inset-0 z-0 flex flex-col items-center justify-center bg-[#050505]"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-[#8B5CF6]/20" />
        <span className="absolute inset-0 animate-spin rounded-full border border-[#8B5CF6]/20 border-t-[#8B5CF6]" />
        <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#8B5CF6]/40 bg-[#8B5CF6]/15">
          <Layers className="h-4 w-4 text-[#A78BFA]" />
        </div>
      </div>
      <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
        ACS Network
      </p>
    </div>
  );
};

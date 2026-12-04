import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { tokens } from '../../design-system/tokens';
import { useHoverCapable } from '../../hooks/useHoverCapable';

interface PillarCard3DProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  reducedMotion?: boolean;
}

export const PillarCard3D: React.FC<PillarCard3DProps> = ({
  icon,
  title,
  subtitle,
  reducedMotion = false,
}) => {
  const hoverCapable = useHoverCapable();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const interactiveTilt = !reducedMotion && hoverCapable;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: -py * 10,
      rotateY: px * 10,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  return (
    <div style={{ perspective: '950px' }}>
      <motion.div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        animate={
          !interactiveTilt
            ? undefined
            : {
                rotateX: tilt.rotateX,
                rotateY: tilt.rotateY,
              }
        }
        whileHover={!interactiveTilt ? undefined : { y: -4 }}
        transition={{ duration: tokens.motion.ui.duration, ease: tokens.motion.ui.ease }}
        style={{
          borderRadius: tokens.radii.lg,
          transformStyle: 'preserve-3d',
        }}
        className="group relative flex h-full flex-col justify-between border border-white/[0.09] bg-[rgba(14,14,20,0.62)] p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl transition-colors duration-200 hover:border-[#8B5CF6]/45 hover:bg-[rgba(20,18,30,0.78)]"
      >
        {/* Soft inner top glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[16px] opacity-60 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background:
              'radial-gradient(ellipse at top left, rgba(139, 92, 246, 0.14), transparent 62%)',
          }}
        />

        <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 text-[#C4B5FD] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          {icon}
        </div>

        <div className="relative z-10 mt-12">
          <h3 className="font-hero text-2xl font-medium tracking-[-0.025em] text-white">
            {title}
          </h3>
          <p className="mt-2 text-sm text-zinc-400 [text-wrap:balance]">{subtitle}</p>
        </div>
      </motion.div>
    </div>
  );
};

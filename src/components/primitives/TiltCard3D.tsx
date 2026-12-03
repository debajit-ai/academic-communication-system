import React, { useCallback, useEffect, useRef, useState } from 'react';
import { config } from '../../config/acsConfig';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export interface TiltCard3DProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTiltDeg?: number;
  liftPx?: number;
  glowAccent?: 'violet' | 'gold' | 'none';
  disabled?: boolean;
  cardRef?: React.Ref<HTMLDivElement>;
}

/**
 * Lightweight GPU-accelerated 3D tilt & specular sheen wrapper.
 * Updates DOM transform directly via ref to avoid React re-renders on mouse move,
 * and never intercepts pointer clicks, inputs, or drag-and-drop.
 */
export const TiltCard3D: React.FC<TiltCard3DProps> = ({
  maxTiltDeg = 3.5,
  liftPx = 2,
  glowAccent = 'violet',
  disabled = false,
  cardRef,
  className = '',
  style,
  children,
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const localRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const [coarsePointer, setCoarsePointer] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    setCoarsePointer(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  const enabled = config.fx.cardTilt3D && !reducedMotion && !disabled && !coarsePointer;

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      localRef.current = node;
      if (!cardRef) return;
      if (typeof cardRef === 'function') {
        cardRef(node);
      } else {
        (cardRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
      }
    },
    [cardRef]
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseMove?.(e);
    if (!enabled || !localRef.current) return;

    const rect = localRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;

    const rx = (-py * 2 * maxTiltDeg).toFixed(2);
    const ry = (px * 2 * maxTiltDeg).toFixed(2);

    localRef.current.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(0, -${liftPx}px, 0)`;

    if (sheenRef.current && glowAccent !== 'none') {
      const gx = ((px + 0.5) * 100).toFixed(1);
      const gy = ((py + 0.5) * 100).toFixed(1);
      const rgb =
        glowAccent === 'gold' ? '255, 213, 74' : '139, 92, 246';
      const opacity = glowAccent === 'gold' ? 0.14 : 0.10;
      sheenRef.current.style.opacity = '1';
      sheenRef.current.style.background = `radial-gradient(240px circle at ${gx}% ${gy}%, rgba(${rgb}, ${opacity}), transparent 70%)`;
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseLeave?.(e);
    if (!localRef.current) return;
    localRef.current.style.transform = '';
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={setRefs}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transformStyle: enabled ? 'preserve-3d' : undefined,
        transition: enabled
          ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, box-shadow 200ms ease'
          : undefined,
        ...style,
      }}
      className={`relative ${className}`}
      {...rest}
    >
      {enabled && glowAccent !== 'none' && (
        <div
          ref={sheenRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            borderRadius: 'inherit',
            transition: 'opacity 220ms ease',
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
      )}
      {children}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, CheckCircle2, Pin } from 'lucide-react';
import { useHoverCapable } from '../../hooks/useHoverCapable';
import { ThreadSceneState } from './ThreadFieldCanvas';

interface FloatingGlassPanelsProps {
  sceneStateRef: React.MutableRefObject<ThreadSceneState>;
  reducedMotion: boolean;
  isMobile: boolean;
}

const SLOTS = ['14:00', '14:15', '14:30', '14:45'];

const PinnedAnswerContent: React.FC = () => (
  <div className="relative z-10 space-y-2.5">
    <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C4B5FD]">
        <Pin className="h-3 w-3 text-[#8B5CF6]" />
        Pinned answer
      </span>
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
        <CheckCircle2 className="h-2.5 w-2.5" />
        Verified
      </span>
    </div>
    <p className="text-xs leading-snug text-zinc-200">
      Clear R=1 on fault and advance hand; keep R=1 on hit.
    </p>
  </div>
);

const SlotCardContent: React.FC = () => (
  <div className="relative z-10 space-y-2.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="inline-flex items-center gap-1.5 font-medium text-white">
        <CalendarClock className="h-3 w-3 text-[#A78BFA]" />
        15-min slot
      </span>
      <span className="font-mono text-[10px] text-zinc-400">AB1-412</span>
    </div>
    <div className="grid grid-cols-4 gap-1.5">
      {SLOTS.map((time, idx) => (
        <span
          key={time}
          className={`rounded-[8px] border py-1.5 text-center font-mono text-[10px] ${
            idx === 2
              ? 'border-[#8B5CF6] bg-[#8B5CF6]/30 font-semibold text-white shadow-[0_0_12px_rgba(139,92,246,0.45)]'
              : 'border-white/[0.08] bg-white/[0.03] text-zinc-400'
          }`}
        >
          {time}
        </span>
      ))}
    </div>
  </div>
);

const TriageCardContent: React.FC = () => (
  <div className="relative z-10 space-y-2">
    <div className="flex items-center justify-between text-[11px]">
      <span className="inline-flex items-center gap-2 text-zinc-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Urgent
      </span>
      <span className="font-mono text-[10px] text-zinc-500">27 ↑</span>
    </div>
    <div className="flex items-center justify-between text-[11px]">
      <span className="inline-flex items-center gap-2 text-zinc-200">
        <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
        FAQ
      </span>
      <span className="font-mono text-[10px] text-[#C4B5FD]">12 clustered</span>
    </div>
    <div className="flex items-center justify-between text-[11px]">
      <span className="inline-flex items-center gap-2 text-zinc-200">
        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
        Cabin hour
      </span>
      <span className="font-mono text-[10px] text-zinc-500">14:30</span>
    </div>
  </div>
);

/**
 * In-flow responsive rendering of all 3 hero preview cards for phones and tablets (<1024px)
 * so cards never overlap hero headlines/CTAs or clip horizontally.
 */
export const HeroShowcaseCardsCompact: React.FC = () => (
  <div className="mx-auto mt-10 grid w-full max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3 lg:hidden">
    <div className="rounded-[16px] border border-white/[0.14] bg-black/60 p-4 backdrop-blur-xl">
      <PinnedAnswerContent />
    </div>
    <div className="rounded-[16px] border border-white/[0.14] bg-black/60 p-4 backdrop-blur-xl">
      <SlotCardContent />
    </div>
    <div className="rounded-[16px] border border-white/[0.14] bg-black/60 p-4 backdrop-blur-xl">
      <TriageCardContent />
    </div>
  </div>
);

export const FloatingGlassPanels: React.FC<FloatingGlassPanelsProps> = ({
  sceneStateRef,
  reducedMotion,
  isMobile,
}) => {
  const hoverCapable = useHoverCapable();
  const cardRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const activeIdxRef = useRef(0);
  const mountTimeRef = useRef<number | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const handleActivateCard = (idx: number) => {
    activeIdxRef.current = idx;
    setActiveIdx(idx);
  };

  useEffect(() => {
    if (reducedMotion || !hoverCapable) return;
    const onMove = (e: MouseEvent) => {
      mouseRef.current.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseRef.current.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [reducedMotion, hoverCapable]);

  useEffect(() => {
    let rafId = 0;
    if (mountTimeRef.current === null) {
      mountTimeRef.current = performance.now();
    }
    const startTime = mountTimeRef.current;

    // Ordered staggered column on desktop in Section 3 ("The Shift"): >= 24px gap, slight depth differences, clear of focal node
    const orderedColPoses = [
      { x: -20, y: -138, z: 18 },
      { x: 22, y: 0, z: 8 },
      { x: -16, y: 138, z: -4 },
    ];

    const mobileHeroPoses = [
      { x: -46, y: 146, z: 20, rx: 5, ry: -6, rz: -1.2, depthScale: 0.7 },
      { x: 46, y: 272, z: -10, rx: -4, ry: -6, rz: 1.2, depthScale: 0.5 },
    ];

    const tick = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const m = mouseRef.current;
      m.x += (m.targetX - m.x) * 0.06;
      m.y += (m.targetY - m.y) * 0.06;

      // Desktop hero poses placed cleanly AROUND the right-stage centerpiece (top-left, right, bottom)
      // Clamped so zero cards ever clip off the right edge at 1024px+ or overlap left headline.
      const spreadScale = Math.min(1, vw / 1660);
      const rightCardMaxOffsetX = Math.max(150, Math.round(vw * 0.5 - vw * 0.195 - 134));
      const heroPoses = [
        {
          x: -Math.round(230 * spreadScale),
          y: -Math.round(Math.min(205, vh * 0.195)),
          z: 32,
          rx: 5,
          ry: -9,
          rz: -1.5,
          depthScale: 0.9,
        },
        {
          x: Math.min(Math.round(342 * Math.max(0.75, spreadScale)), rightCardMaxOffsetX),
          y: -8,
          z: 14,
          rx: -4,
          ry: -8,
          rz: 1.5,
          depthScale: 0.75,
        },
        {
          x: -Math.round(16 * spreadScale),
          y: Math.round(Math.min(225, vh * 0.215)),
          z: -16,
          rx: 6,
          ry: -7,
          rz: -1.1,
          depthScale: 0.58,
        },
      ];

      const s = sceneStateRef.current;
      const order = s.order;
      const drift = s.drift;

      // Smoothly fade panels out after Section 3 ("The Shift") before Three Pillars cards appear
      const visibility =
        s.progress < 0.42
          ? 1
          : Math.max(0, 1 - (s.progress - 0.42) / 0.10);

      // Keep cards cleanly framed around centerpiece (~19.5% right in Hero -> ~13.5% right in Shift)
      const stageOffsetX = isMobile
        ? 0
        : vw * (0.195 * (1 - order) + 0.135 * order);

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        if (isMobile && idx === 2) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const base = isMobile ? mobileHeroPoses[idx] : heroPoses[idx];
        const ordered = orderedColPoses[idx];

        const bob = reducedMotion
          ? 0
          : Math.sin(elapsed * 1.05 + idx * 1.9) * 3.5;

        const driftX =
          (idx === 0 ? -1 : idx === 1 ? 1 : 0.2) * drift * (isMobile ? 20 : 62);
        const driftY =
          (idx === 0 ? -1 : idx === 2 ? 1 : 0.3) * drift * (isMobile ? 16 : 44);

        const targetX = isMobile
          ? base.x * (1 - order * 0.35)
          : base.x + (ordered.x - base.x) * order;
        const targetY = isMobile
          ? base.y + order * (idx === 0 ? -12 : 4)
          : base.y + (ordered.y - base.y) * order;
        const targetZ = base.z + (ordered.z - base.z) * order;

        const x = stageOffsetX + targetX + driftX;
        const y = targetY + driftY + bob;
        const z = targetZ;

        // Max 5 degrees cursor parallax weighted by depth (disabled on touch devices)
        const paraY = reducedMotion || !hoverCapable ? 0 : m.x * 5 * base.depthScale;
        const paraX = reducedMotion || !hoverCapable ? 0 : -m.y * 5 * base.depthScale;

        const rx = base.rx * (1 - order) + paraX + (idx === 0 ? 1.5 : idx === 2 ? -1.5 : 0) * order;
        const ry = base.ry * (1 - order) + paraY - 4 * order;
        const rz = base.rz * (1 - order);

        const introFade =
          reducedMotion || elapsed > 1.25
            ? 1
            : Math.min(1, Math.max(0, (elapsed - 0.25 - idx * 0.12) / 0.55));

        const isActive = activeIdxRef.current === idx;
        el.style.zIndex = String(isActive ? 40 : 30 - idx * 10);
        el.style.opacity = String(visibility * introFade);
        el.style.pointerEvents = visibility > 0.25 ? 'auto' : 'none';
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(
          1
        )}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(
          2
        )}deg)`;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [sceneStateRef, reducedMotion, isMobile, hoverCapable]);

  const cardBaseClass =
    'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[16px] border p-4 backdrop-blur-2xl transition-[border-color,box-shadow] duration-200 will-change-transform';

  const getCardSurfaceClass = (idx: number) =>
    activeIdx === idx
      ? 'border-[#8B5CF6]/50 bg-black/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_0_32px_rgba(139,92,246,0.24),0_24px_48px_rgba(0,0,0,0.78)]'
      : 'border-white/[0.16] bg-black/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_24px_rgba(139,92,246,0.12),0_24px_48px_rgba(0,0,0,0.72)]';

  return (
    <div
      aria-hidden="true"
      style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
      className="pointer-events-none fixed inset-0 z-[6] hidden lg:block"
    >
      {/* 1. FAQ Card */}
      <div
        ref={(el) => {
          cardRefs.current[0] = el;
        }}
        onMouseEnter={() => hoverCapable && handleActivateCard(0)}
        onClick={() => handleActivateCard(0)}
        className={`${cardBaseClass} ${getCardSurfaceClass(0)} w-[224px] sm:w-[232px]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[16px]"
          style={{
            background:
              'radial-gradient(ellipse at top left, rgba(139, 92, 246, 0.16), transparent 65%)',
          }}
        />
        <PinnedAnswerContent />
      </div>

      {/* 2. Booking Card */}
      <div
        ref={(el) => {
          cardRefs.current[1] = el;
        }}
        onMouseEnter={() => hoverCapable && handleActivateCard(1)}
        onClick={() => handleActivateCard(1)}
        className={`${cardBaseClass} ${getCardSurfaceClass(1)} w-[224px] sm:w-[232px]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[16px]"
          style={{
            background:
              'radial-gradient(ellipse at top right, rgba(139, 92, 246, 0.15), transparent 65%)',
          }}
        />
        <SlotCardContent />
      </div>

      {/* 3. Triage Card */}
      <div
        ref={(el) => {
          cardRefs.current[2] = el;
        }}
        onMouseEnter={() => hoverCapable && handleActivateCard(2)}
        onClick={() => handleActivateCard(2)}
        className={`${cardBaseClass} ${getCardSurfaceClass(2)} w-[224px]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[16px]"
          style={{
            background:
              'radial-gradient(ellipse at top left, rgba(99, 102, 241, 0.14), transparent 65%)',
          }}
        />
        <TriageCardContent />
      </div>
    </div>
  );
};

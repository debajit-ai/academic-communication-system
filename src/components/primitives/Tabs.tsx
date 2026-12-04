import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { tokens } from '../../design-system/tokens';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

export interface TabsProps<T extends string> {
  items: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'underline';
  layoutId?: string;
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'pill',
  layoutId = 'acs-tabs-indicator',
  fullWidth = false,
  ariaLabel = 'Tabs',
  className = '',
}: TabsProps<T>) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      onChange(items[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-2 border-b border-white/[0.08] ${className}`}
      >
        {items.map((item, idx) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              onClick={() => onChange(item.id)}
              style={{ transition: `color ${tokens.motion.ui.css}` }}
              className={`acs-focus-ring relative flex items-center gap-2 px-4 py-3 text-sm font-medium ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="rounded-full bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-[10px] text-[#C4B5FD]">
                  {item.badge}
                </span>
              )}
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={{
                    duration: tokens.motion.ui.duration,
                    ease: tokens.motion.ui.ease,
                  }}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#8B5CF6]"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={{ borderRadius: tokens.radii.md }}
      className={`${
        fullWidth ? 'grid w-full' : 'inline-flex flex-wrap max-w-full'
      } items-center gap-1 border border-white/[0.08] bg-[rgba(12,12,15,0.85)] p-1 backdrop-blur-md ${className}`}
      {...(fullWidth ? { style: { borderRadius: tokens.radii.md, gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` } } : {})}
    >
      {items.map((item, idx) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => onChange(item.id)}
            style={{
              borderRadius: tokens.radii.sm,
              transition: `color ${tokens.motion.ui.css}`,
            }}
            className={`acs-focus-ring relative flex min-h-[44px] items-center justify-center gap-2 px-3 py-2 text-xs font-medium sm:min-h-0 sm:px-3.5 ${
              active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{
                  duration: tokens.motion.ui.duration,
                  ease: tokens.motion.ui.ease,
                }}
                style={{ borderRadius: tokens.radii.sm }}
                className="absolute inset-0 bg-[#8B5CF6] shadow-sm shadow-[#8B5CF6]/30"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#8B5CF6]/15 text-[#C4B5FD]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

import React, { useId, useState } from 'react';
import { tokens } from '../../design-system/tokens';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  floatingLabel?: boolean;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  hint,
  error,
  floatingLabel = false,
  leftIcon,
  rightSlot,
  id,
  value,
  defaultValue,
  onFocus,
  onBlur,
  placeholder,
  className = '',
  style,
  ...rest
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const [focused, setFocused] = useState(false);

  const hasValue =
    (typeof value === 'string' && value.length > 0) ||
    (typeof value === 'number' && !Number.isNaN(value)) ||
    (typeof defaultValue === 'string' && defaultValue.length > 0);
  const isFloatingUp = focused || hasValue;

  if (floatingLabel && label) {
    return (
      <div className="space-y-1.5">
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500">
              {leftIcon}
            </span>
          )}

          <input
            id={inputId}
            value={value}
            defaultValue={defaultValue}
            placeholder=" "
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={{
              borderRadius: tokens.radii.sm,
              transition: `border-color ${tokens.motion.ui.css}, box-shadow ${tokens.motion.ui.css}`,
              ...style,
            }}
            className={`acs-focus-ring peer h-14 w-full border bg-[rgba(12,12,15,0.85)] pt-5 pb-1.5 text-base text-white placeholder-transparent sm:text-sm ${
              error
                ? 'border-red-500/60 focus:border-red-400'
                : 'border-white/[0.08] hover:border-white/[0.16] focus:border-[#8B5CF6]'
            } ${leftIcon ? 'pl-10' : 'pl-3.5'} ${rightSlot ? 'pr-11' : 'pr-3.5'} ${className}`}
            {...rest}
          />

          <label
            htmlFor={inputId}
            style={{ transition: `all ${tokens.motion.ui.css}` }}
            className={`pointer-events-none absolute ${
              leftIcon ? 'left-10' : 'left-3.5'
            } origin-left select-none ${
              isFloatingUp
                ? 'top-2 text-[11px] font-medium text-[#C4B5FD]'
                : 'top-1/2 -translate-y-1/2 text-base text-zinc-400 sm:text-sm'
            } ${error && isFloatingUp ? 'text-red-300' : ''}`}
          >
            {label}
          </label>

          {rightSlot && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightSlot}</div>
          )}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="text-xs text-red-400">
            {error}
          </p>
        ) : hint ? (
          <p className="text-xs text-zinc-500">{hint}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-zinc-300">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 text-zinc-500">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onFocus={onFocus}
          onBlur={onBlur}
          style={{
            borderRadius: tokens.radii.sm,
            transition: `border-color ${tokens.motion.ui.css}, box-shadow ${tokens.motion.ui.css}`,
            ...style,
          }}
          className={`acs-focus-ring h-10 w-full border bg-[rgba(12,12,15,0.85)] text-sm text-white placeholder:text-zinc-500 ${
            error
              ? 'border-red-500/60 focus:border-red-400'
              : 'border-white/[0.08] hover:border-white/[0.16] focus:border-[#8B5CF6]'
          } ${leftIcon ? 'pl-10' : 'pl-3.5'} ${rightSlot ? 'pr-10' : 'pr-3.5'} ${className}`}
          {...rest}
        />
        {rightSlot && <div className="absolute right-3">{rightSlot}</div>}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-zinc-500">{hint}</p>
      ) : null}
    </div>
  );
};

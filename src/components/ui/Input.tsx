import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { clsx } from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className, ...props }, ref) => {
    const inputId = id ?? (label ? `inp-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-semibold text-text">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={clsx(
            'min-h-[48px] w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-text placeholder:text-text-muted/70',
            error ? 'border-danger-700' : 'border-border',
            className,
          )}
          {...props}
        />
        {hint && !error && <span className="text-sm text-text-muted">{hint}</span>}
        {error && (
          <span role="alert" className="text-sm font-medium text-danger-700">
            {error}
          </span>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, id, className, children, ...props }, ref) => {
    const selectId = id ?? (label ? `sel-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-sm font-semibold text-text">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={clsx(
            'min-h-[48px] w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-text',
            error ? 'border-danger-700' : 'border-border',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && (
          <span role="alert" className="text-sm font-medium text-danger-700">
            {error}
          </span>
        )}
      </div>
    );
  },
);
Select.displayName = 'Select';


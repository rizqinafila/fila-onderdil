import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-accent-600 text-white hover:bg-accent-700 active:scale-[0.99] shadow-sm border border-transparent',
  secondary:
    'bg-primary-700 text-white hover:bg-primary-800 active:scale-[0.99] shadow-sm border border-transparent',
  outline:
    'bg-surface text-text border border-border hover:bg-primary-50 active:scale-[0.99]',
  danger:
    'bg-danger-700 text-white hover:opacity-90 active:scale-[0.99] border border-transparent',
  ghost: 'bg-transparent text-text hover:bg-primary-50 border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-[48px] px-4 py-2.5 text-base font-semibold rounded-xl',
  lg: 'min-h-[54px] px-6 py-3 text-lg font-bold rounded-xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'outline', size = 'md', fullWidth = false, className, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed select-none',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';


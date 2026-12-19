import { clsx } from 'clsx';
import type { HTMLAttributes } from 'react';

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx(
        'bg-surface border border-border rounded-xl shadow-soft p-4',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}


import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Card } from './Card';

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-20 w-full animate-pulse rounded-xl border border-border bg-surface/70"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-10 px-6 text-center">
      <div className="mb-3 rounded-full bg-primary-50 p-4 text-primary-700">
        {icon ?? <Inbox className="h-8 w-8" aria-hidden="true" />}
      </div>
      <h3 className="text-lg font-bold text-text">{title}</h3>
      <p className="mt-1 max-w-md text-base text-text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="flex flex-col items-center justify-center border-danger-700/30 bg-danger-50/40 py-8 px-6 text-center">
      <div className="mb-3 rounded-full bg-danger-50 p-3 text-danger-700">
        <AlertCircle className="h-8 w-8" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-text">Gagal Memuat Data</h3>
      <p className="mt-1 max-w-md text-base text-text-muted">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      )}
    </Card>
  );
}


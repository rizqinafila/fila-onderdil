import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MinusCircle,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { StockStatus, SyncStatus } from '../../domain/types';

export function StockStatusBadge({ status, stok }: { status: StockStatus; stok?: number }) {
  if (status === 'habis') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-danger-50 px-2.5 py-1 text-sm font-semibold text-danger-700 border border-danger-700/20">
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Habis{stok !== undefined ? ` (${stok})` : ''}</span>
      </span>
    );
  }
  if (status === 'menipis') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-warning-50 px-2.5 py-1 text-sm font-semibold text-warning-700 border border-warning-700/20">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Stok Menipis{stok !== undefined ? ` (${stok})` : ''}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-success-50 px-2.5 py-1 text-sm font-semibold text-success-700 border border-success-700/20">
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Aman{stok !== undefined ? ` (${stok})` : ''}</span>
    </span>
  );
}

export function SyncStatusBadge({ status }: { status: SyncStatus }) {
  if (status === 'menunggu') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-warning-50 px-2.5 py-1 text-sm font-semibold text-warning-700">
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Belum tersinkron</span>
      </span>
    );
  }
  if (status === 'gagal') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-danger-50 px-2.5 py-1 text-sm font-semibold text-danger-700">
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Gagal sinkron</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-success-50 px-2.5 py-1 text-sm font-semibold text-success-700">
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Tersinkron</span>
    </span>
  );
}

export function VarianceStatusBadge({
  status,
  label,
}: {
  status: 'pas' | 'lebih' | 'kurang';
  label?: string;
}) {
  const map = {
    pas: {
      cls: 'bg-success-50 text-success-700 border-success-700/20',
      icon: CheckCircle2,
      text: label ?? 'Pas',
    },
    lebih: {
      cls: 'bg-primary-50 text-primary-700 border-primary-700/20',
      icon: TrendingUp,
      text: label ?? 'Lebih',
    },
    kurang: {
      cls: 'bg-danger-50 text-danger-700 border-danger-700/20',
      icon: TrendingDown,
      text: label ?? 'Kurang',
    },
  }[status];
  const Icon = map.icon;
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-semibold',
        map.cls,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{map.text}</span>
    </span>
  );
}

export function GenericBadge({
  tone,
  text,
  icon = 'check',
}: {
  tone: 'success' | 'warning' | 'danger' | 'primary' | 'muted';
  text: string;
  icon?: 'check' | 'warn' | 'error' | 'clock' | 'minus';
}) {
  const toneCls = {
    success: 'bg-success-50 text-success-700',
    warning: 'bg-warning-50 text-warning-700',
    danger: 'bg-danger-50 text-danger-700',
    primary: 'bg-primary-50 text-primary-700',
    muted: 'bg-bg text-text-muted border border-border',
  }[tone];
  const Icon = {
    check: CheckCircle2,
    warn: AlertTriangle,
    error: XCircle,
    clock: Clock,
    minus: MinusCircle,
  }[icon];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold', toneCls)}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}


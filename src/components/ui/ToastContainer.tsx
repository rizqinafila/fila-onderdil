import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { useUiStore } from '../../stores/uiStore';

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-[60] flex max-w-sm flex-col gap-2 sm:bottom-6"
    >
      {toasts.map((t) => {
        const cfg = {
          success: {
            cls: 'bg-success-50 text-success-700 border-success-700/30',
            icon: CheckCircle2,
          },
          warning: {
            cls: 'bg-warning-50 text-warning-700 border-warning-700/30',
            icon: AlertTriangle,
          },
          error: {
            cls: 'bg-danger-50 text-danger-700 border-danger-700/30',
            icon: XCircle,
          },
          info: {
            cls: 'bg-primary-50 text-primary-700 border-primary-700/30',
            icon: Info,
          },
        }[t.type];
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={clsx(
              'flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg',
              cfg.cls,
            )}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="flex-1 text-sm font-semibold">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}


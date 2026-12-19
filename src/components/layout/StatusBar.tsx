import { clsx } from 'clsx';
import {
  AlertCircle,
  Clock,
  HelpCircle,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect } from 'react';
import { useServiceContext } from '../../lib/useServiceContext';
import { useAuthStore } from '../../stores/authStore';
import { useOfflineStore } from '../../stores/offlineStore';
import { useUiStore } from '../../stores/uiStore';
import { triggerCoachmark } from '../../lib/coachmark';
import { DevToolsDrawer } from '../dev/DevToolsDrawer';
import { Button } from '../ui/Button';

export function StatusBar({
  tourKey,
  sticky = true,
}: {
  tourKey: 'kasir' | 'admin';
  sticky?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const todaySchedule = useAuthStore((s) => s.todaySchedule);
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const simulateOffline = useUiStore((s) => s.devFlags.simulateOffline);
  const browserOnline = useOfflineStore((s) => s.browserOnline);
  const syncStatus = useOfflineStore((s) => s.syncStatus);
  const pendingCount = useOfflineStore((s) => s.pendingCount);
  const syncNow = useOfflineStore((s) => s.syncNow);
  const refreshPendingCount = useOfflineStore((s) => s.refreshPendingCount);
  const ctx = useServiceContext();

  const isEffectiveOffline = !browserOnline || simulateOffline;

  useEffect(() => {
    void refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    if (!isEffectiveOffline && pendingCount > 0) {
      void syncNow(ctx, false);
    }
  }, [isEffectiveOffline, pendingCount, ctx, syncNow]);

  const visualStatus = isEffectiveOffline ? 'offline' : syncStatus;

  return (
    <div
      className={clsx(
        sticky && 'sticky top-0 z-30',
        'border-b border-border bg-surface/95 backdrop-blur-sm',
      )}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Pita status jaringan sesuai Blueprint 9.5 */}
          {visualStatus === 'online' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-success-50 px-2.5 py-1 text-sm font-semibold text-success-700">
              <Wifi className="h-4 w-4" aria-hidden="true" />
              <span>Terhubung</span>
            </span>
          )}
          {visualStatus === 'offline' && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-50 px-3 py-1 text-sm font-semibold text-accent-600 border border-accent-600/30"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Tanpa internet — transaksi tetap tersimpan
                {pendingCount > 0 ? ` (${pendingCount} menunggu sinkron)` : ''}
              </span>
            </span>
          )}
          {visualStatus === 'sinkron' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Menyinkronkan…</span>
            </span>
          )}
          {visualStatus === 'gagal' && (
            <div className="inline-flex items-center gap-2 rounded-lg bg-danger-50 px-3 py-1 text-sm font-semibold text-danger-700">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>Gagal sinkron</span>
              <button
                type="button"
                onClick={() => void syncNow(ctx, false)}
                className="inline-flex items-center gap-1 underline font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba lagi</span>
              </button>
            </div>
          )}

          {user?.role === 'kasir' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-2.5 py-1 text-sm font-medium text-primary-700">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>
                {todaySchedule
                  ? `Shift Anda hari ini: ${todaySchedule.mulai}–${todaySchedule.selesai}`
                  : 'Tidak ada jadwal shift hari ini'}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => triggerCoachmark(tourKey)}
            className="!min-h-[40px] !px-3 !py-1.5 text-sm"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Bantuan</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={toggleTheme}
            className="!min-h-[40px] !px-3 !py-1.5 text-sm"
            aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}</span>
          </Button>
          <DevToolsDrawer />
        </div>
      </div>
    </div>
  );
}


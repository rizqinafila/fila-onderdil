import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { toLocalDateKey } from '../../domain/schedule';
import { toFriendlyError } from '../../lib/errors';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';

export function JadwalSayaPage() {
  const user = useAuthStore((s) => s.user);
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - 2);
  const end = new Date(now);
  end.setDate(now.getDate() + 10);

  const range = {
    start: toLocalDateKey(start),
    end: toLocalDateKey(end),
  };

  const {
    data: schedules = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['my-schedule', user?.id, range.start, range.end],
    queryFn: () => api.schedule.list(range, user?.id),
    enabled: Boolean(user?.id),
  });

  const todayKey = toLocalDateKey(now);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Jadwal Shift Saya</h1>
        <p className="text-base text-text-muted">
          Tampilan jadwal kerja pribadi Anda (hanya baca — hubungi admin jika ada perubahan).
        </p>
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && schedules.length === 0 && (
        <EmptyState
          title="Belum ada jadwal, hubungi admin"
          description="Admin belum menetapkan jadwal shift untuk Anda pada minggu ini."
          icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && schedules.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {schedules.map((sch) => {
            const isToday = sch.tanggal === todayKey;
            const labelDate = new Date(`${sch.tanggal}T00:00:00`).toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            return (
              <Card
                key={sch.id}
                className={isToday ? 'border-accent-600 bg-accent-50/40' : undefined}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-text">{labelDate}</span>
                  {isToday && (
                    <span className="rounded-lg bg-accent-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      Hari Ini
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2 text-lg font-extrabold text-primary-700">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                  <span>
                    Shift {sch.namaShift}: {sch.mulai} – {sch.selesai}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}


import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { toLocalDateKey } from '../../domain/schedule';
import type { JadwalShift, ShiftNama } from '../../domain/types';
import { SHIFT_PRESETS } from '../../lib/constants';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

function getWeekDates(baseDate: Date): string[] {
  const day = baseDate.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() + diffToMon);
  const res: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    res.push(toLocalDateKey(d));
  }
  return res;
}

export function JadwalShiftPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [userFilter, setUserFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JadwalShift | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JadwalShift | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<{
    userId: string;
    tanggal: string;
    namaShift: ShiftNama;
    mulai: string;
    selesai: string;
  }>({
    userId: '',
    tanggal: toLocalDateKey(new Date()),
    namaShift: 'Pagi',
    mulai: SHIFT_PRESETS.Pagi.mulai,
    selesai: SHIFT_PRESETS.Pagi.selesai,
  });

  const weekDates = getWeekDates(weekAnchor);
  const range = { start: weekDates[0], end: weekDates[6] };

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.users.listAll(ctx),
  });

  const kasirUsers = users.filter((u) => u.aktif && u.role === 'kasir');

  const {
    data: schedules = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-schedules', range.start, range.end, userFilter],
    queryFn: () => api.schedule.list(range, userFilter || undefined),
  });

  const openCreate = (tanggal?: string) => {
    setEditing(null);
    setForm({
      userId: kasirUsers[0]?.id ?? users[0]?.id ?? '',
      tanggal: tanggal ?? toLocalDateKey(new Date()),
      namaShift: 'Pagi',
      mulai: SHIFT_PRESETS.Pagi.mulai,
      selesai: SHIFT_PRESETS.Pagi.selesai,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (sch: JadwalShift) => {
    setEditing(sch);
    setForm({
      userId: sch.userId,
      tanggal: sch.tanggal,
      namaShift: sch.namaShift,
      mulai: sch.mulai,
      selesai: sch.selesai,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await api.schedule.upsert(ctx, {
        id: editing?.id,
        ...form,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-schedules'] });
      pushToast('success', 'Jadwal shift berhasil disimpan.');
      setModalOpen(false);
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.schedule.hapus(ctx, deleteTarget.id);
    await queryClient.invalidateQueries({ queryKey: ['admin-schedules'] });
    pushToast('info', 'Jadwal shift dihapus.');
    setDeleteTarget(null);
  };

  const userMap = new Map(users.map((u) => [u.id, u.nama]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Jadwal Shift Karyawan</h1>
          <p className="text-base text-text-muted">
            Kelola jadwal mingguan kasir. Sistem otomatis menolak jadwal yang jamnya bertumpuk di hari yang sama.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={() => openCreate()}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Buat Jadwal Shift</span>
        </Button>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const prev = new Date(weekAnchor);
              prev.setDate(prev.getDate() - 7);
              setWeekAnchor(prev);
            }}
            aria-label="Minggu sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Minggu Lalu</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setWeekAnchor(new Date())}
          >
            Minggu Ini
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const next = new Date(weekAnchor);
              next.setDate(next.getDate() + 7);
              setWeekAnchor(next);
            }}
            aria-label="Minggu berikutnya"
          >
            <span>Minggu Depan</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="w-full sm:w-64">
          <Select
            aria-label="Filter karyawan"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
          >
            <option value="">Semua Karyawan</option>
            {users
              .filter((u) => u.aktif)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama}
                </option>
              ))}
          </Select>
        </div>
      </Card>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDates.map((tgl) => {
            const dayItems = schedules.filter((s) => s.tanggal === tgl);
            const dateObj = new Date(`${tgl}T00:00:00`);
            const isToday = tgl === toLocalDateKey(new Date());

            return (
              <Card
                key={tgl}
                className={`flex flex-col gap-2.5 p-3 ${
                  isToday ? 'border-accent-600 bg-accent-50/30' : ''
                }`}
              >
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <div>
                    <div className="text-xs font-bold uppercase text-text-muted">
                      {dateObj.toLocaleDateString('id-ID', { weekday: 'short' })}
                    </div>
                    <div className="text-base font-extrabold text-text">
                      {dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreate(tgl)}
                    aria-label={`Tambah jadwal pada ${tgl}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-bg hover:bg-primary-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {dayItems.length === 0 ? (
                  <p className="py-4 text-center text-xs text-text-muted">Kosong</p>
                ) : (
                  <div className="space-y-2">
                    {dayItems.map((sch) => (
                      <div
                        key={sch.id}
                        className="rounded-xl border border-primary-700/20 bg-primary-50/70 p-2.5 text-xs space-y-1"
                      >
                        <div className="font-bold text-primary-700">
                          {userMap.get(sch.userId) ?? 'Karyawan'}
                        </div>
                        <div className="font-semibold text-text">
                          {sch.namaShift}: {sch.mulai}–{sch.selesai}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => openEdit(sch)}
                            className="font-semibold text-primary-700 hover:underline"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(sch)}
                            aria-label="Hapus jadwal"
                            className="text-danger-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!isLoading && !error && schedules.length === 0 && (
        <EmptyState
          title="Belum Ada Jadwal di Minggu Ini"
          description="Klik tombol Buat Jadwal Shift untuk menambahkan jadwal kasir."
          icon={<CalendarRange className="h-8 w-8" aria-hidden="true" />}
        />
      )}

      {/* Modal Buat / Ubah Jadwal */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Dialog.Title className="text-lg font-bold text-text">
                {editing ? 'Ubah Jadwal Shift' : 'Buat Jadwal Shift'}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal jadwal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-primary-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-danger-50 p-3 text-sm font-semibold text-danger-700"
                >
                  {formError}
                </div>
              )}

              <Select
                label="Karyawan *"
                value={form.userId}
                onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}
              >
                {users
                  .filter((u) => u.aktif)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nama} ({u.role})
                    </option>
                  ))}
              </Select>

              <Input
                label="Tanggal *"
                type="date"
                value={form.tanggal}
                onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
              />

              <Select
                label="Nama Shift"
                value={form.namaShift}
                onChange={(e) => {
                  const namaShift = e.target.value as ShiftNama;
                  const preset = SHIFT_PRESETS[namaShift];
                  setForm((f) => ({
                    ...f,
                    namaShift,
                    mulai: preset.mulai,
                    selesai: preset.selesai,
                  }));
                }}
              >
                <option value="Pagi">Pagi (08:00–14:00)</option>
                <option value="Siang">Siang (13:00–19:00)</option>
                <option value="Sore">Sore (15:00–21:00)</option>
                <option value="Custom">Custom</option>
              </Select>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Jam Mulai *"
                  type="time"
                  value={form.mulai}
                  onChange={(e) => setForm((f) => ({ ...f, mulai: e.target.value }))}
                />
                <Input
                  label="Jam Selesai *"
                  type="time"
                  value={form.selesai}
                  onChange={(e) => setForm((f) => ({ ...f, selesai: e.target.value }))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteTarget(null);
        }}
        title="Hapus Jadwal Shift?"
        description={`Jadwal ${deleteTarget?.namaShift ?? ''} (${deleteTarget?.mulai ?? ''}–${deleteTarget?.selesai ?? ''}) akan dihapus.`}
        confirmLabel="Ya, Hapus"
        confirmVariant="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
}


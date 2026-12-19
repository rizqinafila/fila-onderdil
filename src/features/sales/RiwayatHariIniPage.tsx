import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Printer, RotateCcw, Search, X } from 'lucide-react';
import { useState } from 'react';
import { ReceiptPreviewModal } from '../../components/feedback/ReceiptPreviewModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { GenericBadge, SyncStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { PengajuanVoidRetur, Transaksi } from '../../domain/types';
import { VOID_REASONS } from '../../lib/constants';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useShiftStore } from '../../stores/shiftStore';
import { useUiStore } from '../../stores/uiStore';

export function RiwayatHariIniPage() {
  const ctx = useServiceContext();
  const activeShift = useShiftStore((s) => s.activeShift);
  const pushToast = useUiStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [receiptTarget, setReceiptTarget] = useState<Transaksi | null>(null);
  const [voidTarget, setVoidTarget] = useState<Transaksi | null>(null);
  const [voidJenis, setVoidJenis] = useState<'void' | 'retur'>('void');
  const [voidReason, setVoidReason] = useState<string>(VOID_REASONS[0]);
  const [voidNote, setVoidNote] = useState('');
  const [submittingVoid, setSubmittingVoid] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const {
    data: transactions = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['riwayat-hari-ini', activeShift?.id],
    queryFn: () => api.sales.riwayatHariIni(ctx),
  });

  const { data: myVoidRequests = [] } = useQuery({
    queryKey: ['my-void-requests'],
    queryFn: () => api.voids.listSemua(ctx),
  });

  const voidByTrx = new Map<string, PengajuanVoidRetur>();
  for (const r of myVoidRequests) {
    if (!voidByTrx.has(r.transaksiId)) {
      voidByTrx.set(r.transaksiId, r);
    }
  }

  const filtered = transactions.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.nomor.toLowerCase().includes(q) ||
      (t.pelanggan && t.pelanggan.toLowerCase().includes(q)) ||
      t.items.some((i) => i.namaBarang.toLowerCase().includes(q))
    );
  });

  const handleSubmitVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    setSubmittingVoid(true);
    try {
      await api.voids.ajukan(ctx, {
        transaksiId: voidTarget.id,
        jenis: voidJenis,
        alasan: voidReason,
        catatan: voidNote,
      });
      await queryClient.invalidateQueries({ queryKey: ['my-void-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['void-waiting-count'] });
      pushToast(
        'success',
        `Pengajuan ${voidJenis === 'void' ? 'Batalkan Transaksi' : 'Retur'} untuk ${voidTarget.nomor} dikirim ke Admin.`,
      );
      setVoidTarget(null);
      setVoidNote('');
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setSubmittingVoid(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Riwayat Transaksi Hari Ini</h1>
          <p className="text-base text-text-muted">
            Cari transaksi, cetak ulang struk, atau ajukan Batalkan Transaksi / Retur ke Admin.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor struk atau barang..."
            aria-label="Cari riwayat transaksi"
            className="min-h-[48px] w-full rounded-xl border border-border bg-surface pl-10 pr-3 text-base"
          />
        </div>
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && filtered.length === 0 && (
        <EmptyState
          title="Belum Ada Transaksi Hari Ini"
          description="Transaksi yang berhasil dibayar pada hari ini akan tampil di sini."
          icon={<History className="h-8 w-8" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((trx) => {
            const voidReq = voidByTrx.get(trx.id);
            return (
              <Card key={trx.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-extrabold text-text">{trx.nomor}</span>
                      <span className="text-sm text-text-muted">
                        {new Date(trx.createdAt).toLocaleTimeString('id-ID')} •{' '}
                        {trx.metode.toUpperCase()}
                      </span>
                      <SyncStatusBadge status={trx.syncStatus} />
                      {trx.status === 'void' && (
                        <GenericBadge tone="danger" icon="error" text="Dibatalkan" />
                      )}
                      {trx.status === 'retur' && (
                        <GenericBadge tone="warning" icon="warn" text="Diretur" />
                      )}
                      {trx.status === 'selesai' && voidReq?.status === 'menunggu' && (
                        <GenericBadge
                          tone="warning"
                          icon="clock"
                          text="Menunggu Persetujuan Admin"
                        />
                      )}
                      {trx.status === 'selesai' && voidReq?.status === 'ditolak' && (
                        <GenericBadge tone="muted" icon="minus" text="Pengajuan Ditolak" />
                      )}
                    </div>
                    <div className="text-sm text-text-muted">
                      {trx.items.map((i) => `${i.namaBarang} (${i.varianLabel}) ×${i.qty}`).join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="mr-2 text-right">
                      <div className="text-xl font-extrabold text-primary-700 tabular-nums">
                        {formatRupiah(trx.total)}
                      </div>
                      <div className="text-xs text-text-muted">Kasir: {trx.kasirNama}</div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setReceiptTarget(trx)}
                    >
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      <span>Struk</span>
                    </Button>

                    {trx.status === 'selesai' && voidReq?.status !== 'menunggu' && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setVoidTarget(trx);
                          setVoidJenis('void');
                          setVoidReason(VOID_REASONS[0]);
                          setVoidNote('');
                        }}
                      >
                        <RotateCcw className="h-4 w-4 text-danger-700" aria-hidden="true" />
                        <span>Ajukan Batalkan / Retur</span>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {receiptTarget && settings && (
        <ReceiptPreviewModal
          open={Boolean(receiptTarget)}
          onOpenChange={(v) => {
            if (!v) setReceiptTarget(null);
          }}
          transaksi={receiptTarget}
          settings={settings}
        />
      )}

      <Dialog.Root
        open={Boolean(voidTarget)}
        onOpenChange={(v) => {
          if (!v) setVoidTarget(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-lg font-bold text-text">
                Ajukan Batalkan Transaksi / Retur
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                aria-label="Tutup modal pengajuan"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-primary-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <Dialog.Description className="mt-1 text-sm text-text-muted">
              Transaksi <strong>{voidTarget?.nomor}</strong> senilai{' '}
              <strong>{formatRupiah(voidTarget?.total ?? 0)}</strong>. Persetujuan admin diperlukan sebelum stok diubah.
            </Dialog.Description>

            <form onSubmit={(e) => void handleSubmitVoid(e)} className="mt-4 space-y-4">
              <Select
                label="Jenis Pengajuan"
                value={voidJenis}
                onChange={(e) => setVoidJenis(e.target.value as 'void' | 'retur')}
              >
                <option value="void">Batalkan Transaksi (Salah input / batal beli)</option>
                <option value="retur">Retur Barang (Barang dikembalikan pelanggan)</option>
              </Select>

              <Select
                label="Alasan (Wajib)"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
              >
                {VOID_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>

              <Input
                label="Catatan Tambahan (Opsional)"
                placeholder="Keterangan singkat untuk admin..."
                value={voidNote}
                onChange={(e) => setVoidNote(e.target.value)}
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setVoidTarget(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={submittingVoid}>
                  {submittingVoid ? 'Mengirim...' : 'Kirim Pengajuan'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}


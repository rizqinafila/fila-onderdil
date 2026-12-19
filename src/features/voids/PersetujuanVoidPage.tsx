import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckSquare, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { GenericBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { PengajuanVoidRetur } from '../../domain/types';
import type { ReturDisposition } from '../../domain/voidRetur';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

export function PersetujuanVoidPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [decisionTarget, setDecisionTarget] = useState<{
    req: PengajuanVoidRetur;
    setuju: boolean;
  } | null>(null);
  const [returDisposition, setReturDisposition] = useState<ReturDisposition>('kembalikan');
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const {
    data: requests = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-void-requests'],
    queryFn: () => api.voids.listSemua(ctx),
  });

  const handleDecision = async () => {
    if (!decisionTarget) return;
    setProcessing(true);
    try {
      await api.voids.putuskan(ctx, decisionTarget.req.id, decisionTarget.setuju, {
        returDisposition:
          decisionTarget.setuju && decisionTarget.req.jenis === 'retur'
            ? returDisposition
            : undefined,
        alasanPenolakan: !decisionTarget.setuju ? rejectReason : undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-void-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['void-waiting-count'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-catalog-stock'] });
      pushToast(
        'success',
        decisionTarget.setuju
          ? `Pengajuan ${decisionTarget.req.transaksiNomor} disetujui.`
          : `Pengajuan ${decisionTarget.req.transaksiNomor} ditolak.`,
      );
      setDecisionTarget(null);
      setRejectReason('');
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setProcessing(false);
    }
  };

  const pending = requests.filter((r) => r.status === 'menunggu');
  const history = requests.filter((r) => r.status !== 'menunggu');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-text">
          Persetujuan Batalkan Transaksi & Retur
        </h1>
        <p className="text-base text-text-muted">
          Setujui atau tolak pengajuan dari kasir. Stok dan kas seharusnya baru berubah setelah Anda menyetujui.
        </p>
      </div>

      {isLoading && <SkeletonList rows={3} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && (
        <>
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-text">
              Menunggu Persetujuan ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <EmptyState
                title="Tidak Ada Pengajuan Menunggu"
                description="Semua pengajuan pembatalan transaksi atau retur sudah diproses."
                icon={<CheckSquare className="h-8 w-8" aria-hidden="true" />}
              />
            ) : (
              pending.map((req) => (
                <Card key={req.id} className="space-y-3 border-accent-600/30 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-extrabold text-text">
                          {req.transaksiNomor}
                        </span>
                        <GenericBadge
                          tone="warning"
                          icon="clock"
                          text={req.jenis === 'void' ? 'Batalkan Transaksi' : 'Retur Barang'}
                        />
                      </div>
                      <div className="text-sm text-text-muted">
                        Diajukan oleh <strong>{req.diajukanOlehNama}</strong> pada{' '}
                        {new Date(req.diajukanAt).toLocaleString('id-ID')} • Metode:{' '}
                        {req.metodeBayar.toUpperCase()}
                      </div>
                      <div className="text-base font-medium text-text">
                        Alasan: {req.alasan}
                      </div>
                      {req.catatan && (
                        <div className="text-sm text-text-muted">Catatan: {req.catatan}</div>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-primary-700 tabular-nums">
                        {formatRupiah(req.transaksiTotal)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDecisionTarget({ req, setuju: false })}
                    >
                      <X className="h-4 w-4 text-danger-700" aria-hidden="true" />
                      <span>Tolak</span>
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => {
                        setReturDisposition('kembalikan');
                        setDecisionTarget({ req, setuju: true });
                      }}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Setujui</span>
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>

          {history.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-lg font-bold text-text">Riwayat Keputusan</h2>
              <div className="space-y-2">
                {history.map((req) => (
                  <Card key={req.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{req.transaksiNomor}</span>
                        <GenericBadge
                          tone={req.status === 'disetujui' ? 'success' : 'danger'}
                          icon={req.status === 'disetujui' ? 'check' : 'error'}
                          text={req.status === 'disetujui' ? 'Disetujui' : 'Ditolak'}
                        />
                      </div>
                      <div className="text-sm text-text-muted">
                        {req.alasan} • Oleh {req.diputuskanOlehNama ?? 'Admin'}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums">{formatRupiah(req.transaksiTotal)}</div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Dialog.Root
        open={Boolean(decisionTarget)}
        onOpenChange={(v) => {
          if (!v) setDecisionTarget(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl space-y-4">
            <Dialog.Title className="text-lg font-bold text-text">
              {decisionTarget?.setuju
                ? `Setujui ${decisionTarget.req.jenis === 'void' ? 'Pembatalan' : 'Retur'} ${decisionTarget.req.transaksiNomor}?`
                : `Tolak Pengajuan ${decisionTarget?.req.transaksiNomor ?? ''}?`}
            </Dialog.Title>
            <Dialog.Description className="text-base text-text-muted">
              {decisionTarget?.setuju
                ? `Nilai transaksi ${formatRupiah(decisionTarget.req.transaksiTotal)}. Tindakan ini akan dicatat di Log Aktivitas.`
                : 'Transaksi akan tetap berstatus selesai dan stok tidak berubah.'}
            </Dialog.Description>

            {decisionTarget?.setuju && decisionTarget.req.jenis === 'retur' && (
              <Select
                label="Perlakuan Stok Barang Retur (Q-004)"
                value={returDisposition}
                onChange={(e) => setReturDisposition(e.target.value as ReturDisposition)}
              >
                <option value="kembalikan">Kembalikan ke Stok (Masih layak jual)</option>
                <option value="rusak">Barang Rusak (Tidak ditambah ke stok jual)</option>
              </Select>
            )}

            {decisionTarget && !decisionTarget.setuju && (
              <Input
                label="Alasan Penolakan (Opsional)"
                placeholder="Contoh: Barang sudah terpasang di sepeda"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDecisionTarget(null)}
                disabled={processing}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={decisionTarget?.setuju ? 'primary' : 'danger'}
                onClick={() => void handleDecision()}
                disabled={processing}
              >
                {processing
                  ? 'Memproses...'
                  : decisionTarget?.setuju
                    ? 'Ya, Setujui'
                    : 'Ya, Tolak'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, PauseCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { calculateCartTotals } from '../../domain/cart';
import { formatRupiah } from '../../domain/money';
import type { HeldOrder } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useCartStore } from '../../stores/cartStore';
import { useUiStore } from '../../stores/uiStore';

export function PesananTertahanPage() {
  const ctx = useServiceContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const loadFromHeldOrder = useCartStore((s) => s.loadFromHeldOrder);
  const pushToast = useUiStore((s) => s.pushToast);

  const [deleteTarget, setDeleteTarget] = useState<HeldOrder | null>(null);

  const {
    data: orders = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['held-orders'],
    queryFn: () => api.sales.listTertahan(ctx),
  });

  const handleResume = async (order: HeldOrder) => {
    loadFromHeldOrder(order);
    await api.sales.hapusTertahan(ctx, order.id);
    await queryClient.invalidateQueries({ queryKey: ['held-orders'] });
    pushToast('info', `Pesanan "${order.label}" dikembalikan ke keranjang.`);
    navigate('/kasir');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.sales.hapusTertahan(ctx, deleteTarget.id);
    await queryClient.invalidateQueries({ queryKey: ['held-orders'] });
    pushToast('info', `Pesanan "${deleteTarget.label}" dihapus.`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Pesanan Tertahan</h1>
        <p className="text-base text-text-muted">
          Daftar keranjang yang disimpan sementara. Stok baru berkurang setelah pembayaran selesai.
        </p>
      </div>

      {isLoading && <SkeletonList rows={3} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && orders.length === 0 && (
        <EmptyState
          title="Tidak Ada Pesanan Tertahan"
          description="Pesanan yang Anda tahan dari keranjang akan muncul di sini."
          icon={<PauseCircle className="h-8 w-8" aria-hidden="true" />}
          action={
            <Button type="button" variant="primary" onClick={() => navigate('/kasir')}>
              Kembali ke Menu Penjualan
            </Button>
          }
        />
      )}

      {!isLoading && !error && orders.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {orders.map((order) => {
            const totals = calculateCartTotals(order.items, order.diskon);
            return (
              <Card key={order.id} className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-text">{order.label}</h2>
                      <div className="text-sm text-text-muted">
                        Disimpan pukul {new Date(order.createdAt).toLocaleTimeString('id-ID')}
                        {order.pelanggan ? ` • Pelanggan: ${order.pelanggan}` : ''}
                      </div>
                    </div>
                    <span className="text-xl font-extrabold text-primary-700 tabular-nums">
                      {formatRupiah(totals.total)}
                    </span>
                  </div>
                  <ul className="space-y-1 text-sm text-text-muted">
                    {order.items.map((it) => (
                      <li key={it.varianId}>
                        • {it.namaBarang} ({it.varianLabel}) × {it.qty}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeleteTarget(order)}
                  >
                    <Trash2 className="h-4 w-4 text-danger-700" aria-hidden="true" />
                    <span>Hapus</span>
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => void handleResume(order)}
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteTarget(null);
        }}
        title="Hapus Pesanan Tertahan?"
        description={`Pesanan "${deleteTarget?.label ?? ''}" akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        confirmVariant="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
}


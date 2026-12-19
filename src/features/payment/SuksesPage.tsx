import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, MessageCircle, PlusCircle, Printer } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ReceiptPreviewModal } from '../../components/feedback/ReceiptPreviewModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { SyncStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { Transaksi } from '../../domain/types';
import { api } from '../../services/mockAdapter';

export function SuksesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { transaksi?: Transaksi } | null;
  const transaksi = state?.transaksi;

  const [receiptOpen, setReceiptOpen] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  if (!transaksi) {
    return (
      <Card className="mx-auto max-w-md p-6 text-center space-y-4">
        <h1 className="text-xl font-bold">Data Transaksi Tidak Ditemukan</h1>
        <Button type="button" variant="primary" fullWidth onClick={() => navigate('/kasir')}>
          Kembali ke Menu Penjualan
        </Button>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 py-4">
      <Card className="space-y-5 p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-50 text-success-700">
          <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-text">Pembayaran Berhasil!</h1>
          <p className="mt-1 text-base text-text-muted">
            Nomor Struk: <strong>{transaksi.nomor}</strong>
          </p>
          <div className="mt-2 flex justify-center">
            <SyncStatusBadge status={transaksi.syncStatus} />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-bg p-4 text-left space-y-2">
          <div className="flex justify-between text-base">
            <span className="text-text-muted">Total Belanja</span>
            <span className="font-extrabold text-text tabular-nums">
              {formatRupiah(transaksi.total)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Metode Bayar</span>
            <span className="font-semibold uppercase">
              {transaksi.metode}
              {transaksi.channelTransfer ? ` (${transaksi.channelTransfer})` : ''}
            </span>
          </div>
          {transaksi.metode === 'tunai' && (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Uang Diterima</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(transaksi.dibayar ?? transaksi.total)}
                </span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-success-700">
                <span>Kembalian</span>
                <span className="tabular-nums">{formatRupiah(transaksi.kembalian ?? 0)}</span>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button type="button" variant="outline" onClick={() => setReceiptOpen(true)}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Struk (58 mm)</span>
          </Button>
          <Button type="button" variant="outline" onClick={() => setReceiptOpen(true)}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Kirim Struk WhatsApp</span>
          </Button>
        </div>

        {/* Satu tombol utama tunggal per layar */}
        <Button
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          onClick={() => navigate('/kasir', { replace: true })}
        >
          <PlusCircle className="h-5 w-5" aria-hidden="true" />
          <span>Transaksi Baru</span>
        </Button>
      </Card>

      {settings && (
        <ReceiptPreviewModal
          open={receiptOpen}
          onOpenChange={setReceiptOpen}
          transaksi={transaksi}
          settings={settings}
        />
      )}
    </div>
  );
}


import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  Loader2,
  QrCode,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useReducer, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { calculateCartTotals } from '../../domain/cart';
import {
  computeChange,
  computeQuickCashOptions,
  formatRupiah,
  parseRupiahInput,
} from '../../domain/money';
import { paymentReducer } from '../../domain/payment';
import type { PaymentMethod } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useCartStore } from '../../stores/cartStore';
import { useOfflineStore } from '../../stores/offlineStore';
import { useShiftStore } from '../../stores/shiftStore';
import { useUiStore } from '../../stores/uiStore';

const TRANSFER_CHANNELS = ['Transfer Bank BCA', 'Transfer Bank BRI', 'Transfer Mandiri', 'GoPay / OVO / DANA'];

function NonCashSimulationBox({
  methodLabel,
  devFlagName,
  flagActive,
  processing,
  onSimulate,
}: {
  methodLabel: 'QRIS' | 'Transfer';
  devFlagName: string;
  flagActive?: boolean;
  processing: boolean;
  onSimulate: (outcome: 'success' | 'fail') => void;
}) {
  return (
    <div className="mt-1 w-full rounded-xl border border-border bg-surface p-4 space-y-2.5 text-center">
      <div className="text-xs font-bold uppercase tracking-wide text-text-muted">
        Simulasi Hasil Pembayaran {methodLabel} (Mode Demo)
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant="secondary"
          disabled={processing}
          onClick={() => onSimulate('success')}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Simulasi {methodLabel} Berhasil</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={processing}
          onClick={() => onSimulate('fail')}
          className="!border-danger-700/40 !text-danger-700 hover:!bg-danger-50"
        >
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Simulasi {methodLabel} Tidak Berhasil</span>
        </Button>
      </div>
      {flagActive && (
        <p className="text-xs font-semibold text-warning-700">
          Catatan: Flag &quot;{devFlagName}&quot; di Panel Simulasi Dev sedang aktif (memengaruhi
          tombol Konfirmasi Pembayaran di bawah).
        </p>
      )}
    </div>
  );
}

export function PembayaranPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ctx = useServiceContext();
  const activeShift = useShiftStore((s) => s.activeShift);
  const items = useCartStore((s) => s.items);
  const diskon = useCartStore((s) => s.diskon);
  const catatan = useCartStore((s) => s.catatan);
  const pelanggan = useCartStore((s) => s.pelanggan);
  const clearCart = useCartStore((s) => s.clearCart);
  const refreshPendingCount = useOfflineStore((s) => s.refreshPendingCount);
  const pushToast = useUiStore((s) => s.pushToast);

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const totals = calculateCartTotals(items, diskon, {
    aktif: Boolean(settings?.pajakAktif),
    persen: settings?.pajakPersen ?? 0,
  });

  const [paymentState, dispatch] = useReducer(paymentReducer, {
    status: 'idle',
    method: 'tunai',
  });
  const [cashText, setCashText] = useState(String(totals.total));
  const [transferChannel, setTransferChannel] = useState(TRANSFER_CHANNELS[0]);

  if (items.length === 0 && paymentState.status !== 'success') {
    return (
      <Card className="mx-auto max-w-md p-6 text-center space-y-4">
        <h1 className="text-xl font-bold">Keranjang Kosong</h1>
        <p className="text-text-muted">Tambahkan barang terlebih dahulu sebelum membayar.</p>
        <Button type="button" variant="primary" fullWidth onClick={() => navigate('/kasir')}>
          Kembali ke Menu Penjualan
        </Button>
      </Card>
    );
  }

  const quickCashOptions = computeQuickCashOptions(totals.total);
  const dibayar = parseRupiahInput(cashText);
  const changeInfo = computeChange(dibayar, totals.total);
  const selectedMethod: PaymentMethod =
    paymentState.status === 'idle' || paymentState.status === 'processing' || paymentState.status === 'error'
      ? paymentState.method
      : paymentState.status === 'transfer_failed'
        ? 'transfer'
        : 'qris';

  const activeMethods = settings?.metodeAktif ?? { tunai: true, qris: true, transfer: true };

  const handlePay = async (outcomeOverride?: 'success' | 'fail') => {
    if (!activeShift) {
      pushToast('error', 'Shift belum dibuka. Buka shift terlebih dahulu.');
      navigate('/buka-shift');
      return;
    }

    if (selectedMethod === 'tunai' && !changeInfo.valid) {
      dispatch({
        type: 'PAYMENT_ERROR',
        method: 'tunai',
        message: `Nominal uang kurang ${formatRupiah(changeInfo.kurang)}.`,
      });
      return;
    }

    const effectiveCtx = !outcomeOverride
      ? ctx
      : selectedMethod === 'qris'
        ? { ...ctx, simulateQrisFail: outcomeOverride === 'fail' }
        : selectedMethod === 'transfer'
          ? { ...ctx, simulateTransferFail: outcomeOverride === 'fail' }
          : ctx;

    dispatch({ type: 'START_PROCESS', method: selectedMethod });
    try {
      // Simulasi jeda singkat pemrosesan QRIS / Transfer agar status Menunggu terlihat jelas
      if (selectedMethod === 'qris' || selectedMethod === 'transfer') {
        await new Promise((r) => setTimeout(r, 450));
      }
      const trx = await api.sales.buatTransaksi(effectiveCtx, {
        shiftId: activeShift.id,
        items,
        diskon,
        metode: selectedMethod,
        channelTransfer: selectedMethod === 'transfer' ? transferChannel : undefined,
        dibayar: selectedMethod === 'tunai' ? dibayar : totals.total,
        pelanggan,
        catatan,
      });

      dispatch({ type: 'PAYMENT_SUCCESS', transaksi: trx });
      clearCart();
      await refreshPendingCount();
      await queryClient.invalidateQueries({ queryKey: ['kasir-catalog'] });
      await queryClient.invalidateQueries({ queryKey: ['riwayat-hari-ini'] });
      navigate('/kasir/sukses', { state: { transaksi: trx }, replace: true });
    } catch (err) {
      const friendly = toFriendlyError(err);
      if (friendly.code === 'QRIS_GAGAL') {
        dispatch({ type: 'QRIS_FAILED', message: friendly.message });
      } else if (friendly.code === 'TRANSFER_GAGAL') {
        dispatch({ type: 'TRANSFER_FAILED', message: friendly.message });
      } else {
        dispatch({
          type: 'PAYMENT_ERROR',
          method: selectedMethod,
          message: friendly.message,
        });
      }
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Pembayaran</h1>
          <p className="text-base text-text-muted">Pilih metode pembayaran dan konfirmasi transaksi.</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-text-muted">Total Tagihan</div>
          <div className="text-3xl font-extrabold text-primary-700 tabular-nums">
            {formatRupiah(totals.total)}
          </div>
        </div>
      </div>

      {ctx.isOffline && (
        <Card className="flex items-center gap-3 border-accent-600/30 bg-accent-50 text-accent-600">
          <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold">
            Mode Offline aktif — transaksi tetap diproses dan masuk antrean sinkronisasi lokal.
          </span>
        </Card>
      )}

      {/* Layar khusus gagal bayar QRIS / Transfer */}
      {paymentState.status === 'qris_failed' || paymentState.status === 'transfer_failed' ? (
        <Card className="space-y-4 border-danger-700/30 bg-danger-50/40 p-6 text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-danger-700" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-danger-700">
            {paymentState.status === 'qris_failed'
              ? 'Pembayaran QRIS Belum Berhasil'
              : 'Pembayaran Transfer Belum Berhasil'}
          </h2>
          <p className="text-base text-text-muted">{paymentState.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => dispatch({ type: 'SELECT_METHOD', method: 'tunai' })}
            >
              Ganti ke Metode Tunai
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => dispatch({ type: 'RETRY' })}
            >
              {paymentState.status === 'qris_failed' ? 'Coba QRIS Lagi' : 'Coba Transfer Lagi'}
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="space-y-5 p-6">
          {/* Tab Pilihan Metode */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {activeMethods.tunai && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SELECT_METHOD', method: 'tunai' })}
                className={`flex min-h-[60px] items-center justify-center gap-2 rounded-xl border p-3 font-bold transition-all ${
                  selectedMethod === 'tunai'
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-border bg-surface text-text hover:bg-primary-50'
                }`}
              >
                <Banknote className="h-5 w-5" aria-hidden="true" />
                <span>Tunai</span>
              </button>
            )}
            {activeMethods.qris && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SELECT_METHOD', method: 'qris' })}
                className={`flex min-h-[60px] items-center justify-center gap-2 rounded-xl border p-3 font-bold transition-all ${
                  selectedMethod === 'qris'
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-border bg-surface text-text hover:bg-primary-50'
                }`}
              >
                <QrCode className="h-5 w-5" aria-hidden="true" />
                <span>QRIS (Simulasi)</span>
              </button>
            )}
            {activeMethods.transfer && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SELECT_METHOD', method: 'transfer' })}
                className={`flex min-h-[60px] items-center justify-center gap-2 rounded-xl border p-3 font-bold transition-all ${
                  selectedMethod === 'transfer'
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-border bg-surface text-text hover:bg-primary-50'
                }`}
              >
                <Building2 className="h-5 w-5" aria-hidden="true" />
                <span>Transfer / E-Wallet</span>
              </button>
            )}
          </div>

          {paymentState.status === 'error' && (
            <div
              role="alert"
              className="rounded-xl border border-danger-700/30 bg-danger-50 p-3 text-sm font-semibold text-danger-700"
            >
              {paymentState.message}
            </div>
          )}

          {selectedMethod === 'tunai' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-semibold text-text">Nominal Cepat</div>
                <div className="flex flex-wrap gap-2">
                  {quickCashOptions.map((opt) => (
                    <Button
                      key={opt}
                      type="button"
                      variant={dibayar === opt ? 'secondary' : 'outline'}
                      onClick={() => setCashText(String(opt))}
                    >
                      {opt === totals.total ? `Uang Pas (${formatRupiah(opt)})` : formatRupiah(opt)}
                    </Button>
                  ))}
                </div>
              </div>

              <Input
                label="Uang Diterima (Rupiah)"
                inputMode="numeric"
                value={cashText}
                onChange={(e) => setCashText(e.target.value.replace(/[^\d]/g, ''))}
              />

              <div
                aria-live="polite"
                className={`rounded-xl border p-4 flex items-center justify-between ${
                  changeInfo.valid
                    ? 'border-success-700/30 bg-success-50 text-success-700'
                    : 'border-danger-700/30 bg-danger-50 text-danger-700'
                }`}
              >
                <span className="text-base font-bold">
                  {changeInfo.valid ? 'Kembalian' : 'Uang Kurang'}
                </span>
                <span className="text-3xl font-extrabold tabular-nums">
                  {formatRupiah(changeInfo.valid ? changeInfo.kembalian : changeInfo.kurang)}
                </span>
              </div>
            </div>
          )}

          {selectedMethod === 'qris' && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-bg p-6 text-center">
              <div className="flex h-44 w-44 items-center justify-center rounded-xl border-2 border-dashed border-primary-700 bg-white p-3">
                <QrCode className="h-32 w-32 text-gray-900" aria-hidden="true" />
              </div>
              <div className="text-base font-bold text-text">
                QRIS {settings?.namaToko ?? 'Toko Onderdil Sepeda'} (Simulasi)
              </div>
              <div className="text-lg font-extrabold text-primary-700 tabular-nums">
                Nominal: {formatRupiah(totals.total)}
              </div>
              <p className="text-sm text-text-muted max-w-sm">
                Tunjukkan QR ini ke pelanggan. Pilih salah satu tombol simulasi hasil QRIS di bawah
                untuk menguji kondisi pembayaran berhasil atau tidak berhasil.
              </p>

              {paymentState.status === 'processing' && (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 text-primary-700 font-semibold"
                >
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>Menunggu konfirmasi QRIS...</span>
                </div>
              )}

              <div className="w-full max-w-lg">
                <NonCashSimulationBox
                  methodLabel="QRIS"
                  devFlagName="Simulasikan Gagal Bayar QRIS"
                  flagActive={ctx.simulateQrisFail}
                  processing={paymentState.status === 'processing'}
                  onSimulate={(outcome) => void handlePay(outcome)}
                />
              </div>
            </div>
          )}

          {selectedMethod === 'transfer' && (
            <div className="space-y-4 rounded-xl border border-border bg-bg p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-text">
                  Pilih Tujuan Transfer / E-Wallet
                </div>
                <div className="text-base font-extrabold text-primary-700 tabular-nums">
                  Nominal: {formatRupiah(totals.total)}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TRANSFER_CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setTransferChannel(ch)}
                    className={`min-h-[48px] rounded-xl border px-3.5 text-left font-semibold ${
                      transferChannel === ch
                        ? 'border-primary-700 bg-primary-50 text-primary-700'
                        : 'border-border bg-surface text-text'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <p className="text-sm text-text-muted">
                Pastikan bukti transfer melalui <strong>{transferChannel}</strong> sebesar{' '}
                <strong>{formatRupiah(totals.total)}</strong> sudah sesuai, atau uji skenario
                transfer berhasil / tidak berhasil dengan tombol simulasi di bawah.
              </p>

              {paymentState.status === 'processing' && (
                <div
                  role="status"
                  className="flex items-center justify-center gap-2 text-primary-700 font-semibold"
                >
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>Memeriksa konfirmasi transfer...</span>
                </div>
              )}

              <NonCashSimulationBox
                methodLabel="Transfer"
                devFlagName="Simulasikan Gagal Bayar Transfer"
                flagActive={ctx.simulateTransferFail}
                processing={paymentState.status === 'processing'}
                onSimulate={(outcome) => void handlePay(outcome)}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={paymentState.status === 'processing'}
              onClick={() => navigate('/kasir')}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Keranjang</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={
                paymentState.status === 'processing' ||
                (selectedMethod === 'tunai' && !changeInfo.valid)
              }
              onClick={() => void handlePay()}
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>
                {paymentState.status === 'processing'
                  ? 'Memproses...'
                  : selectedMethod === 'tunai'
                    ? 'Selesaikan Pembayaran'
                    : 'Konfirmasi Pembayaran'}
              </span>
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}


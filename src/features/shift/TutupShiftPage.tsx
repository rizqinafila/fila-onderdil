import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Calculator, Banknote, LogOut } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input } from '../../components/ui/Input';
import { VarianceStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah, parseRupiahInput } from '../../domain/money';
import {
  calculateCashVariance,
  calculateDenominationTotal,
  type DenominationCounts,
} from '../../domain/shift';
import { RUPIAH_DENOMINATIONS } from '../../lib/constants';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { useShiftStore } from '../../stores/shiftStore';
import { useUiStore } from '../../stores/uiStore';

export function TutupShiftPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const activeShift = useShiftStore((s) => s.activeShift);
  const clearShift = useShiftStore((s) => s.clearShift);
  const pushToast = useUiStore((s) => s.pushToast);
  const ctx = useServiceContext();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'pecahan' | 'langsung'>('pecahan');
  const [counts, setCounts] = useState<DenominationCounts>({});
  const [directText, setDirectText] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  const {
    data: summary,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['tutup-shift-summary', activeShift?.id],
    queryFn: () => api.shift.ringkasanTutupShift(ctx, activeShift!.id),
    enabled: Boolean(activeShift?.id),
  });

  if (!activeShift) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg p-4">
        <Card className="max-w-md text-center space-y-4 p-6">
          <h1 className="text-xl font-bold">Tidak Ada Shift Berjalan</h1>
          <p className="text-text-muted">Anda belum membuka shift untuk ditutup.</p>
          <Button variant="primary" fullWidth onClick={() => navigate('/kasir')}>
            Kembali ke Kasir
          </Button>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <SkeletonList rows={4} />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <ErrorState
          message={toFriendlyError(error).message}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const kasAkhirDihitung =
    mode === 'pecahan' ? calculateDenominationTotal(counts) : parseRupiahInput(directText);
  const variance = calculateCashVariance(kasAkhirDihitung, summary.kasSeharusnya);

  const handleCloseShift = async () => {
    setClosing(true);
    try {
      await api.shift.tutup(ctx, activeShift.id, kasAkhirDihitung);
      clearShift();
      logout();
      pushToast('success', `Shift ${user?.nama ?? ''} berhasil ditutup.`);
      navigate('/login');
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Tutup Shift & Hitung Kas</h1>
          <p className="text-base text-text-muted">
            Kasir: <strong>{summary.shift.userName}</strong> • Dibuka pukul{' '}
            {new Date(summary.shift.bukaAt).toLocaleTimeString('id-ID')}
          </p>
        </div>

        {(summary.heldOrdersCount > 0 || summary.unsyncedCount > 0) && (
          <Card className="border-warning-700/30 bg-warning-50 space-y-1">
            <div className="flex items-center gap-2 font-bold text-warning-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <span>Perhatian Sebelum Tutup Shift</span>
            </div>
            {summary.heldOrdersCount > 0 && (
              <p className="text-sm text-text">
                • Masih ada <strong>{summary.heldOrdersCount} Pesanan Tertahan</strong> yang belum dibayar.
              </p>
            )}
            {summary.unsyncedCount > 0 && (
              <p className="text-sm text-text">
                • Masih ada <strong>{summary.unsyncedCount} transaksi offline</strong> menunggu sinkronisasi.
              </p>
            )}
          </Card>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="space-y-2">
            <h2 className="text-base font-bold text-text">Ringkasan Penjualan Shift</h2>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Jumlah Transaksi</span>
              <span className="font-bold tabular-nums">{summary.transactions.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Tunai (Selesai)</span>
              <span className="font-bold tabular-nums">{formatRupiah(summary.perMetode.tunai)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">QRIS</span>
              <span className="font-bold tabular-nums">{formatRupiah(summary.perMetode.qris)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Transfer / E-Wallet</span>
              <span className="font-bold tabular-nums">{formatRupiah(summary.perMetode.transfer)}</span>
            </div>
          </Card>

          <Card className="space-y-2 bg-primary-50/70">
            <h2 className="text-base font-bold text-primary-700">Perhitungan Kas Seharusnya</h2>
            <div className="flex justify-between text-sm">
              <span>Kas Awal</span>
              <span className="font-semibold tabular-nums">{formatRupiah(summary.shift.kasAwal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>+ Tunai Masuk</span>
              <span className="font-semibold tabular-nums">
                {formatRupiah(summary.tunaiPenjualanKotor)}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>− Tunai Dikembalikan (Batal/Retur)</span>
              <span className="font-semibold tabular-nums">
                {formatRupiah(summary.tunaiVoidRetur)}
              </span>
            </div>
            <div className="border-t border-primary-700/20 pt-2 flex justify-between text-base font-extrabold text-primary-700">
              <span>Kas Seharusnya</span>
              <span className="tabular-nums">{formatRupiah(summary.kasSeharusnya)}</span>
            </div>
          </Card>
        </div>

        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-bold text-text">Hitung Uang Tunai di Laci</h2>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-bg p-1.5 border border-border">
            <Button
              type="button"
              variant={mode === 'pecahan' ? 'secondary' : 'ghost'}
              onClick={() => setMode('pecahan')}
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Hitung Pecahan</span>
            </Button>
            <Button
              type="button"
              variant={mode === 'langsung' ? 'secondary' : 'ghost'}
              onClick={() => setMode('langsung')}
            >
              <Banknote className="h-4 w-4" aria-hidden="true" />
              <span>Ketik Total</span>
            </Button>
          </div>

          {mode === 'pecahan' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {RUPIAH_DENOMINATIONS.map((nom) => {
                const qty = counts[nom] ?? 0;
                return (
                  <div
                    key={nom}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
                  >
                    <div>
                      <div className="font-bold tabular-nums">{formatRupiah(nom)}</div>
                      <div className="text-xs text-text-muted tabular-nums">
                        = {formatRupiah(nom * qty)}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`Jumlah pecahan akhir ${formatRupiah(nom)}`}
                      value={qty === 0 ? '' : qty}
                      placeholder="0"
                      onChange={(e) => {
                        const val = Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0);
                        setCounts((prev) => ({ ...prev, [nom]: val }));
                      }}
                      className="min-h-[48px] w-24 rounded-xl border border-border bg-surface px-3 text-right text-lg font-bold tabular-nums"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <Input
              label="Total Uang Tunai Dihitung (Rupiah)"
              inputMode="numeric"
              value={directText}
              onChange={(e) => setDirectText(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Contoh: 500000"
            />
          )}

          <div className="rounded-xl border border-border bg-bg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-text">Total Uang Dihitung</span>
              <span className="text-2xl font-extrabold tabular-nums text-text">
                {formatRupiah(kasAkhirDihitung)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-text">Selisih Kas</span>
              <div className="flex items-center gap-2">
                <VarianceStatusBadge status={variance.status} label={variance.label} />
                <span className="text-2xl font-extrabold tabular-nums">
                  {formatRupiah(variance.selisih)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate('/kasir')}>
              Kembali
            </Button>
            <Button type="button" variant="primary" size="lg" onClick={() => setConfirmOpen(true)}>
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span>Tutup Shift & Keluar</span>
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Konfirmasi Tutup Shift?"
        description={`Kas akhir dihitung ${formatRupiah(kasAkhirDihitung)} dengan selisih ${variance.label} (${formatRupiah(variance.selisih)}). Setelah ditutup Anda akan keluar dari sesi.`}
        confirmLabel="Ya, Tutup Shift"
        loading={closing}
        onConfirm={handleCloseShift}
      />
    </div>
  );
}


import { useState } from 'react';
import { ArrowRight, Banknote, Calendar, Calculator, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Input } from '../../components/ui/Input';
import { formatRupiah, parseRupiahInput } from '../../domain/money';
import { calculateDenominationTotal, type DenominationCounts } from '../../domain/shift';
import { RUPIAH_DENOMINATIONS } from '../../lib/constants';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { useShiftStore } from '../../stores/shiftStore';
import { useUiStore } from '../../stores/uiStore';

export function BukaShiftPage() {
  const user = useAuthStore((s) => s.user);
  const todaySchedule = useAuthStore((s) => s.todaySchedule);
  const logout = useAuthStore((s) => s.logout);
  const activeShift = useShiftStore((s) => s.activeShift);
  const setActiveShift = useShiftStore((s) => s.setActiveShift);
  const pushToast = useUiStore((s) => s.pushToast);
  const ctx = useServiceContext();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'pecahan' | 'langsung'>('pecahan');
  const [counts, setCounts] = useState<DenominationCounts>({});
  const [directText, setDirectText] = useState('200000');
  const [confirmZeroOpen, setConfirmZeroOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  if (activeShift) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg p-4">
        <Card className="w-full max-w-md space-y-4 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-50 text-success-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-text">Shift Sudah Terbuka</h1>
          <p className="text-base text-text-muted">
            Shift Anda dibuka pukul{' '}
            <strong>{new Date(activeShift.bukaAt).toLocaleTimeString('id-ID')}</strong> dengan Kas Awal{' '}
            <strong>{formatRupiah(activeShift.kasAwal)}</strong>.
          </p>
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate('/kasir')}
          >
            <span>Lanjutkan ke Menu Penjualan</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </Card>
      </div>
    );
  }

  const totalKasAwal =
    mode === 'pecahan' ? calculateDenominationTotal(counts) : parseRupiahInput(directText);

  const performOpenShift = async () => {
    setLoading(true);
    setError(null);
    try {
      const shift = await api.shift.buka(ctx, user.id, totalKasAwal, todaySchedule?.id);
      setActiveShift(shift);
      pushToast('success', `Shift dimulai dengan Kas Awal ${formatRupiah(shift.kasAwal)}.`);
      navigate('/kasir');
    } catch (err) {
      setError(toFriendlyError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    if (totalKasAwal === 0) {
      setConfirmZeroOpen(true);
      return;
    }
    void performOpenShift();
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-text sm:text-3xl">
            Halo, {user.nama}
          </h1>
          <p className="mt-1 text-base text-text-muted">
            Hitung dan masukkan <strong>Kas Awal</strong> di laci kasir sebelum memulai transaksi.
          </p>
        </div>

        <Card className="flex items-center gap-3 bg-primary-50 border-primary-700/20">
          <Calendar className="h-6 w-6 text-primary-700 shrink-0" aria-hidden="true" />
          <div className="text-base">
            <span className="font-semibold text-primary-700">Jadwal Shift Hari Ini: </span>
            <span className="text-text">
              {todaySchedule
                ? `${todaySchedule.namaShift} (${todaySchedule.mulai}–${todaySchedule.selesai})`
                : 'Tidak ada jadwal shift tercatat hari ini'}
            </span>
          </div>
        </Card>

        <Card className="space-y-5 p-6">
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
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg/50 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-bold text-text tabular-nums">{formatRupiah(nom)}</div>
                      <div className="text-xs text-text-muted tabular-nums">
                        = {formatRupiah(nom * qty)}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`Jumlah lembar pecahan ${formatRupiah(nom)}`}
                      value={qty === 0 ? '' : qty}
                      placeholder="0"
                      onChange={(e) => {
                        const val = Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0);
                        setCounts((prev) => ({ ...prev, [nom]: val }));
                      }}
                      className="min-h-[48px] w-24 rounded-xl border border-border bg-surface px-3 text-right text-lg font-bold tabular-nums text-text"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <Input
              label="Total Kas Awal (Rupiah)"
              inputMode="numeric"
              value={directText}
              onChange={(e) => setDirectText(e.target.value.replace(/[^\d]/g, ''))}
              hint="Contoh: ketik 200000 untuk Rp 200.000"
            />
          )}

          <div className="rounded-xl border border-primary-700/20 bg-primary-50 p-4 flex items-center justify-between">
            <span className="text-base font-bold text-primary-700">Total Kas Awal</span>
            <span
              aria-live="polite"
              className="text-3xl font-extrabold text-primary-700 tabular-nums"
            >
              {formatRupiah(totalKasAwal)}
            </span>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-danger-50 p-3 text-sm font-semibold text-danger-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              Kembali ke Login
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={loading}
              onClick={handleSubmit}
            >
              <span>{loading ? 'Membuka Shift...' : 'Mulai Shift'}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmModal
        open={confirmZeroOpen}
        onOpenChange={setConfirmZeroOpen}
        title="Mulai Shift dengan Kas Awal Rp 0?"
        description="Anda mengisi Kas Awal sebesar Rp 0. Pastikan laci kasir memang kosong sebelum memulai shift."
        confirmLabel="Ya, Mulai dengan Rp 0"
        onConfirm={async () => {
          setConfirmZeroOpen(false);
          await performOpenShift();
        }}
      />
    </div>
  );
}


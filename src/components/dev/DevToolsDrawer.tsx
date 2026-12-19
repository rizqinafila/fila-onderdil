import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  Database,
  RefreshCw,
  Upload,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { useOfflineStore } from '../../stores/offlineStore';
import { useUiStore } from '../../stores/uiStore';
import { Button } from '../ui/Button';

const SAMPLE_CSV = `kodeBarang,barcode,nama,merek,kategori,satuan,batasMinStok,lokasiRak,varianLabel,catatanKompatibilitas,hargaBeli,hargaJual,hargaGrosir,minQtyGrosir,stok
CSV-001,899100990001,Bel Sepeda Klasik Kuningan,Crane,Setang dan Handle,pcs,4,D4,Kuningan 22.2mm,Cocok sepeda kota & lipat,45000,75000,68000,3,8`;

export function DevToolsDrawer() {
  const [open, setOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvResult, setCsvResult] = useState<string | null>(null);
  const devFlags = useUiStore((s) => s.devFlags);
  const setDevFlag = useUiStore((s) => s.setDevFlag);
  const pushToast = useUiStore((s) => s.pushToast);
  const markSessionExpired = useAuthStore((s) => s.markSessionExpired);
  const user = useAuthStore((s) => s.user);
  const syncNow = useOfflineStore((s) => s.syncNow);
  const ctx = useServiceContext();

  const isDevEnabled =
    import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEV_PANEL === 'true';

  if (!isDevEnabled) return null;

  const handleToggleOffline = async (checked: boolean) => {
    setDevFlag('simulateOffline', checked);
    if (!checked) {
      await syncNow({ ...ctx, isOffline: false }, false);
    } else {
      await syncNow({ ...ctx, isOffline: true }, true);
    }
  };

  const handleResetSeed = async () => {
    await api.resetSeed();
    pushToast('success', 'Data contoh berhasil dikembalikan ke kondisi awal.');
    window.location.reload();
  };

  const handleImportCsv = async () => {
    if (!user || user.role !== 'admin') {
      setCsvResult('Masuk sebagai Admin terlebih dahulu untuk mengimpor katalog CSV.');
      return;
    }
    try {
      const res = await api.catalog.importCsv(ctx, csvText);
      setCsvResult(
        `Berhasil mengimpor ${res.imported} barang.${res.errors.length ? ` Peringatan: ${res.errors.join('; ')}` : ''}`,
      );
      pushToast('success', `${res.imported} barang berhasil diimpor dari CSV.`);
    } catch (e) {
      setCsvResult(e instanceof Error ? e.message : 'Gagal mengimpor CSV.');
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="!min-h-[40px] !px-3 !py-1.5 text-sm"
        title="Panel Simulasi Developer"
      >
        <Wrench className="h-4 w-4" aria-hidden="true" />
        <span className="hidden md:inline">Simulasi Dev</span>
      </Button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-[92vw] max-w-md overflow-y-auto border-l border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <Dialog.Title className="text-lg font-bold text-text">
                  Panel Simulasi Developer
                </Dialog.Title>
                <p className="text-sm text-text-muted">
                  Hanya untuk pengujian UI/UX (bukan backend nyata).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup panel simulasi"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl hover:bg-primary-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <WifiOff className="h-4 w-4 text-warning-700" aria-hidden="true" />
                  <span>Simulasikan Mode Offline</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent-600"
                  checked={devFlags.simulateOffline}
                  onChange={(e) => void handleToggleOffline(e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <RefreshCw className="h-4 w-4 text-primary-700" aria-hidden="true" />
                  <span>Simulasikan Latensi (150–400 ms)</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent-600"
                  checked={devFlags.simulateLatency}
                  onChange={(e) => setDevFlag('simulateLatency', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-danger-700" aria-hidden="true" />
                  <span>Simulasikan Error Layanan</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent-600"
                  checked={devFlags.simulateError}
                  onChange={(e) => setDevFlag('simulateError', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-warning-700" aria-hidden="true" />
                  <span>Simulasikan Gagal Bayar QRIS</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent-600"
                  checked={devFlags.simulateQrisFail}
                  onChange={(e) => setDevFlag('simulateQrisFail', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-border p-3 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-warning-700" aria-hidden="true" />
                  <span>Simulasikan Gagal Bayar Transfer</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent-600"
                  checked={devFlags.simulateTransferFail}
                  onChange={(e) => setDevFlag('simulateTransferFail', e.target.checked)}
                />
              </label>

              <div className="grid grid-cols-1 gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setOpen(false);
                    markSessionExpired();
                  }}
                  disabled={!user}
                >
                  <span>Uji Layar Sesi Berakhir</span>
                </Button>
                <Button type="button" variant="danger" onClick={() => void handleResetSeed()}>
                  <Database className="h-4 w-4" aria-hidden="true" />
                  <span>Reset Data Contoh (IndexedDB)</span>
                </Button>
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="text-base font-bold text-text">Impor Katalog CSV (Q-007)</h3>
                <p className="mt-1 text-sm text-text-muted">
                  Tempel data CSV daftar barang asli toko (khusus saat login Admin).
                </p>
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-border bg-bg p-3 font-mono text-xs text-text"
                />
                {csvResult && (
                  <p className="mt-2 rounded-lg bg-primary-50 p-2.5 text-sm text-primary-700">
                    {csvResult}
                  </p>
                )}
                <div className="mt-2">
                  <Button type="button" variant="secondary" onClick={() => void handleImportCsv()}>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Impor CSV</span>
                  </Button>
                </div>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}


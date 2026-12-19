import * as Dialog from '@radix-ui/react-dialog';
import { HelpCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../ui/Button';

export interface CoachmarkStep {
  title: string;
  description: string;
}

const TOUR_STEPS: Record<string, CoachmarkStep[]> = {
  kasir: [
    {
      title: '1. Cari atau Scan Cepat',
      description:
        'Ketik nama onderdil, Kode Barang, merek, atau scan barcode di kolom atas. Hasil langsung muncul.',
    },
    {
      title: '2. Pilih Ukuran/Varian yang Tepat',
      description:
        'Untuk barang bervarian (mis. ban 26/27.5/29 atau rantai 8–11 speed), cek catatan kompatibilitas sebelum menambah ke keranjang.',
    },
    {
      title: '3. Grosir & Tahan Pesanan',
      description:
        'Harga grosir otomatis aktif saat jumlah mencapai batas minimal. Gunakan "Tahan Pesanan" jika pembeli masih memilih barang lain.',
    },
    {
      title: '4. Tutup Shift di Akhir Jam Kerja',
      description:
        'Jangan lupa klik Tutup Shift di menu atas untuk menghitung uang laci dan mencatat selisih kas.',
    },
  ],
  admin: [
    {
      title: '1. Pantau Stok Menipis dalam 1 Klik',
      description:
        'Kartu Stok Menipis di Dashboard langsung membawa Anda ke daftar barang yang perlu segera ditambah stoknya.',
    },
    {
      title: '2. Setujui Pengajuan Batalkan Transaksi / Retur',
      description:
        'Setiap pembatalan atau retur dari kasir harus Anda setujui agar stok dan laporan keuangan tetap akurat.',
    },
    {
      title: '3. Barang Tidak Laku & Daftar Perlu Restok',
      description:
        'Cek tab Barang Tidak Laku (>60 hari) dan Daftar Perlu Restok untuk langsung menghubungi pemasok lewat WhatsApp.',
    },
    {
      title: '4. Laporan Harian & Bulanan Siap Ekspor',
      description:
        'Beralih antara laporan Harian dan Bulanan dalam 1 klik lalu unduh PDF atau Excel.',
    },
  ],
};

export function CoachmarkTour({
  tourKey,
  autoShow = false,
}: {
  tourKey: 'kasir' | 'admin';
  autoShow?: boolean;
}) {
  const steps = TOUR_STEPS[tourKey] ?? [];
  const [stepIdx, setStepIdx] = useState(0);
  const [seenMap, setSeenMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('kasir-sepeda-coachmark');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [open, setOpen] = useState(() => autoShow && !seenMap[tourKey]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail === tourKey) {
        setStepIdx(0);
        setOpen(true);
      }
    };
    window.addEventListener('kasir-sepeda:open-coachmark', handler);
    return () => window.removeEventListener('kasir-sepeda:open-coachmark', handler);
  }, [tourKey]);

  const closeAndRemember = () => {
    const next = { ...seenMap, [tourKey]: true };
    setSeenMap(next);
    try {
      localStorage.setItem('kasir-sepeda-coachmark', JSON.stringify(next));
    } catch {
      // ignore
    }
    setOpen(false);
  };

  if (steps.length === 0) return null;
  const current = steps[stepIdx] ?? steps[0];
  const isLast = stepIdx >= steps.length - 1;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => (!v ? closeAndRemember() : setOpen(v))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-xl">
          <div className="flex items-center gap-2 text-primary-700">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
            <span className="text-sm font-bold uppercase tracking-wide">
              Tips Singkat ({stepIdx + 1}/{steps.length})
            </span>
          </div>
          <Dialog.Title className="mt-2 text-xl font-bold text-text">
            {current.title}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-base text-text-muted">
            {current.description}
          </Dialog.Description>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={closeAndRemember}>
              Lewati
            </Button>
            {isLast ? (
              <Button type="button" variant="primary" onClick={closeAndRemember}>
                Selesai, Mengerti
              </Button>
            ) : (
              <Button type="button" variant="primary" onClick={() => setStepIdx((i) => i + 1)}>
                Lanjut
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}



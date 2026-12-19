import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, Check, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { ProductIllustration } from '../../components/feedback/ProductIllustration';
import { Button } from '../../components/ui/Button';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import { getStockStatus } from '../../domain/stock';
import type { BarangKasirView, VarianKasirView } from '../../domain/types';

export function VarianModal({
  barang,
  open,
  onOpenChange,
  onAddToCart,
  onRequestOverride,
}: {
  barang: BarangKasirView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddToCart: (barang: BarangKasirView, varian: VarianKasirView) => void;
  onRequestOverride: (barang: BarangKasirView, varian: VarianKasirView) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!barang) return null;

  const selectedVarian = barang.varians.find((v) => v.id === selectedId) ?? null;
  const selectedIsHabis = selectedVarian ? selectedVarian.stok <= 0 : false;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) setSelectedId(null);
        onOpenChange(v);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <ProductIllustration
                fotoUrl={barang.fotoUrl}
                kodeBarang={barang.kodeBarang}
                kategoriId={barang.kategoriId}
                alt={barang.nama}
                size="md"
              />
              <div>
                <div className="text-xs font-bold uppercase text-text-muted">
                  {barang.kodeBarang} • {barang.merek}
                </div>
                <Dialog.Title className="text-xl font-bold text-text">
                  {barang.nama}
                </Dialog.Title>
                <p className="text-sm text-text-muted">Pilih ukuran atau varian yang cocok</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Tutup pilihan varian"
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl hover:bg-primary-50"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {barang.varians.map((v) => {
              const status = getStockStatus(v.stok, barang.batasMinStok);
              const isSelected = selectedId === v.id;
              const isHabis = v.stok <= 0;

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? 'border-accent-600 bg-accent-50/50 ring-2 ring-accent-600/30'
                      : 'border-border bg-surface hover:border-primary-700'
                  } ${isHabis ? 'opacity-80' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isSelected && (
                        <Check className="h-5 w-5 text-accent-600 shrink-0" aria-hidden="true" />
                      )}
                      <span className="text-base font-bold text-text">{v.label}</span>
                    </div>
                    <span className="text-lg font-extrabold text-primary-700 tabular-nums">
                      {formatRupiah(v.hargaJual)}
                    </span>
                  </div>

                  {v.catatanKompatibilitas && (
                    <p className="mt-1 text-sm text-text-muted">
                      Kompatibilitas: {v.catatanKompatibilitas}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <StockStatusBadge status={status} stok={v.stok} />
                    {v.hargaGrosir && v.minQtyGrosir && (
                      <span className="rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
                        Grosir ≥ {v.minQtyGrosir} {barang.satuan}: {formatRupiah(v.hargaGrosir)}
                      </span>
                    )}
                  </div>
                  {isHabis && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-danger-700">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span>Varian habis — butuh izin Admin untuk menjual</span>
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {!selectedVarian && (
            <p className="mt-3 text-sm font-medium text-text-muted text-center">
              Pilih ukuran dulu sebelum menambahkan ke keranjang.
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>

            {selectedVarian && selectedIsHabis ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onOpenChange(false);
                  onRequestOverride(barang, selectedVarian);
                }}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Minta Izin Admin</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                disabled={!selectedVarian}
                onClick={() => {
                  if (!selectedVarian) return;
                  onAddToCart(barang, selectedVarian);
                  setSelectedId(null);
                  onOpenChange(false);
                }}
              >
                Tambah ke Keranjang
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}


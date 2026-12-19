import { ChevronDown, ChevronUp, Minus, PauseCircle, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Input } from '../../components/ui/Input';
import { calculateCartTotals, getEffectiveUnitPrice } from '../../domain/cart';
import { formatRupiah } from '../../domain/money';
import type { StoreSettings } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useCartStore } from '../../stores/cartStore';
import { useUiStore } from '../../stores/uiStore';

export function CartPanel({ settings }: { settings?: StoreSettings }) {
  const navigate = useNavigate();
  const ctx = useServiceContext();
  const pushToast = useUiStore((s) => s.pushToast);

  const items = useCartStore((s) => s.items);
  const diskon = useCartStore((s) => s.diskon);
  const catatan = useCartStore((s) => s.catatan);
  const pelanggan = useCartStore((s) => s.pelanggan);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const setDiscount = useCartStore((s) => s.setDiscount);
  const setCatatan = useCartStore((s) => s.setCatatan);
  const setPelanggan = useCartStore((s) => s.setPelanggan);
  const clearCart = useCartStore((s) => s.clearCart);

  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [holdLabel, setHoldLabel] = useState('');
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [extrasOpen, setExtrasOpen] = useState(
    () => diskon.value > 0 || Boolean(pelanggan.trim()) || Boolean(catatan.trim()),
  );

  const totals = calculateCartTotals(items, diskon, {
    aktif: Boolean(settings?.pajakAktif),
    persen: settings?.pajakPersen ?? 0,
  });

  const handleQtyChange = (varianId: string, newQty: number, allowOverride: boolean) => {
    const res = updateQty(varianId, newQty, allowOverride);
    if (!res.ok) {
      setQtyError(res.error ?? 'Jumlah tidak valid.');
    } else {
      setQtyError(null);
    }
  };

  const handleHoldOrder = async () => {
    try {
      const label =
        holdLabel.trim() ||
        pelanggan.trim() ||
        `Pembeli ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
      await api.sales.tahan(ctx, {
        label,
        items,
        diskon,
        catatan,
        pelanggan,
      });
      clearCart();
      setHoldLabel('');
      setHoldModalOpen(false);
      pushToast('success', `Pesanan "${label}" disimpan ke Pesanan Tertahan.`);
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    }
  };

  return (
    <Card className="flex flex-col gap-3 p-4 lg:sticky lg:top-[140px] lg:max-h-[calc(100vh-9.5rem)] lg:overflow-hidden">
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary-700" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-text">Keranjang</h2>
          </div>
          <span className="rounded-lg bg-primary-50 px-2.5 py-1 text-sm font-bold text-primary-700 tabular-nums">
            {totals.totalQty} barang
          </span>
        </div>

        {qtyError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-700/30 bg-danger-50 p-3 text-sm font-semibold text-danger-700"
          >
            {qtyError}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-10 text-center text-text-muted">
          <p className="font-semibold">Keranjang masih kosong</p>
          <p className="mt-1 text-sm">Pilih barang di sebelah kiri atau scan barcode.</p>
        </div>
      ) : (
        <>
          {/* Bagian tengah bisa di-scroll terpisah agar Total & Tombol Bayar selalu terlihat */}
          <div className="flex-1 min-h-0 space-y-3 overflow-y-auto pr-1">
            <div className="space-y-2.5">
              {items.map((item) => {
                const { unitPrice, isGrosir } = getEffectiveUnitPrice(
                  item.hargaJual,
                  item.qty,
                  item.hargaGrosir,
                  item.minQtyGrosir,
                );
                return (
                  <div
                    key={item.varianId}
                    className="rounded-xl border border-border bg-bg/60 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-text leading-snug">{item.namaBarang}</div>
                        <div className="text-sm text-text-muted">{item.varianLabel}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm">
                          <span className="font-semibold text-primary-700 tabular-nums">
                            {formatRupiah(unitPrice)}
                          </span>
                          {isGrosir && (
                            <span className="rounded bg-success-50 px-1.5 py-0.5 text-xs font-bold text-success-700">
                              Harga Grosir
                            </span>
                          )}
                          {item.overrideAdminId && (
                            <span className="rounded bg-warning-50 px-1.5 py-0.5 text-xs font-bold text-warning-700">
                              Izin Admin
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(item.varianId)}
                        aria-label={`Hapus ${item.namaBarang} dari keranjang`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-danger-700 hover:bg-danger-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Kurangi jumlah ${item.namaBarang}`}
                          onClick={() => {
                            if (item.qty <= 1) {
                              setItemToDelete(item.varianId);
                            } else {
                              handleQtyChange(
                                item.varianId,
                                item.qty - 1,
                                Boolean(item.overrideAdminId),
                              );
                            }
                          }}
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-border bg-surface hover:bg-primary-50"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          aria-label={`Jumlah ${item.namaBarang}`}
                          value={item.qty}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value || '1', 10);
                            handleQtyChange(
                              item.varianId,
                              Number.isNaN(val) ? 1 : val,
                              Boolean(item.overrideAdminId),
                            );
                          }}
                          className="min-h-[48px] w-16 rounded-xl border border-border bg-surface text-center text-base font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          aria-label={`Tambah jumlah ${item.namaBarang}`}
                          onClick={() =>
                            handleQtyChange(
                              item.varianId,
                              item.qty + 1,
                              Boolean(item.overrideAdminId),
                            )
                          }
                          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-border bg-surface hover:bg-primary-50"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="text-base font-extrabold text-text tabular-nums">
                        {formatRupiah(item.qty * unitPrice)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Diskon, Pelanggan, Catatan (dapat dibuka/tutup agar tombol bayar tetap muat di layar) */}
            <div className="border-t border-border pt-2.5">
              <button
                type="button"
                onClick={() => setExtrasOpen((v) => !v)}
                aria-expanded={extrasOpen}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
              >
                <span>
                  Diskon, Pelanggan &amp; Catatan
                  {diskon.value > 0 || pelanggan.trim() || catatan.trim() ? ' (Terisi)' : ''}
                </span>
                {extrasOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {extrasOpen && (
                <div className="mt-2 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      aria-label="Jenis diskon"
                      value={diskon.type}
                      onChange={(e) =>
                        setDiscount({
                          type: e.target.value as 'nominal' | 'persen',
                          value: 0,
                        })
                      }
                      className="min-h-[48px] rounded-xl border border-border bg-surface px-2.5 text-sm font-semibold"
                    >
                      <option value="nominal">Diskon Rp</option>
                      <option value="persen">Diskon %</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      aria-label="Nilai diskon"
                      placeholder={diskon.type === 'persen' ? 'Maks 100%' : 'Nominal Rp'}
                      value={diskon.value === 0 ? '' : diskon.value}
                      onChange={(e) =>
                        setDiscount({
                          ...diskon,
                          value: Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      className="col-span-2 min-h-[48px] rounded-xl border border-border bg-surface px-3 text-base font-semibold tabular-nums"
                    />
                  </div>

                  <Input
                    placeholder="Nama pelanggan (opsional)"
                    value={pelanggan}
                    onChange={(e) => setPelanggan(e.target.value)}
                    aria-label="Nama pelanggan opsional"
                  />
                  <Input
                    placeholder="Catatan transaksi (opsional)"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    aria-label="Catatan transaksi opsional"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer Tersemat: Total Bayar & Tombol Bayar selalu terlihat tanpa scroll */}
          <div className="shrink-0 space-y-2.5 border-t border-border bg-surface pt-3">
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-text-muted">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">{formatRupiah(totals.subtotal)}</span>
              </div>
              {totals.diskon > 0 && (
                <div className="flex justify-between text-sm text-success-700">
                  <span>Diskon</span>
                  <span className="font-semibold tabular-nums">-{formatRupiah(totals.diskon)}</span>
                </div>
              )}
              {totals.pajak > 0 && (
                <div className="flex justify-between text-sm text-text-muted">
                  <span>PPN ({settings?.pajakPersen}%)</span>
                  <span className="font-semibold tabular-nums">{formatRupiah(totals.pajak)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-base font-bold text-text">Total Bayar</span>
                <span
                  aria-live="polite"
                  className="text-3xl font-extrabold text-primary-700 tabular-nums"
                >
                  {formatRupiah(totals.total)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigate('/kasir/pembayaran')}
              >
                Lanjut ke Pembayaran
              </Button>
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => setHoldModalOpen(true)}
              >
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>Tahan Pesanan</span>
              </Button>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(itemToDelete)}
        onOpenChange={(v) => {
          if (!v) setItemToDelete(null);
        }}
        title="Hapus Barang dari Keranjang?"
        description="Barang ini akan dikeluarkan dari daftar belanja."
        confirmLabel="Ya, Hapus"
        confirmVariant="danger"
        onConfirm={() => {
          if (itemToDelete) removeItem(itemToDelete);
          setItemToDelete(null);
        }}
      />

      <ConfirmModal
        open={holdModalOpen}
        onOpenChange={setHoldModalOpen}
        title="Simpan ke Pesanan Tertahan?"
        description="Stok tidak dikurangi saat pesanan ditahan. Anda bisa melanjutkan pembayaran kapan saja."
        confirmLabel="Simpan Pesanan Tertahan"
        onConfirm={handleHoldOrder}
      />
    </Card>
  );
}


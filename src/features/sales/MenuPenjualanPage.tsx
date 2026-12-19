import { useQuery } from '@tanstack/react-query';
import { Barcode, Search, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProductIllustration } from '../../components/feedback/ProductIllustration';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import { calculateCartTotals } from '../../domain/cart';
import { formatRupiah } from '../../domain/money';
import type { BarangKasirView, VarianKasirView } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useCartStore } from '../../stores/cartStore';
import { useUiStore } from '../../stores/uiStore';
import { AdminPinOverrideModal } from '../login/AdminPinOverrideModal';
import { CartPanel } from './CartPanel';
import { VarianModal } from './VarianModal';

export function MenuPenjualanPage() {
  const navigate = useNavigate();
  const ctx = useServiceContext();
  const addItem = useCartStore((s) => s.addItem);
  const cartItems = useCartStore((s) => s.items);
  const cartDiskon = useCartStore((s) => s.diskon);
  const pushToast = useUiStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [variantTarget, setVariantTarget] = useState<BarangKasirView | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<{
    barang: BarangKasirView;
    varian: VarianKasirView;
  } | null>(null);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 120);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.catalog.listCategories(),
  });

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const {
    data: catalogRes,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['kasir-catalog', debouncedQuery, selectedCategory],
    queryFn: () =>
      api.catalog.searchForKasir(ctx, debouncedQuery, {
        kategoriId: selectedCategory || undefined,
      }),
  });

  const addVariantToCart = (
    barang: BarangKasirView,
    varian: VarianKasirView,
    overrideAdminId?: string,
  ) => {
    const res = addItem(
      {
        varianId: varian.id,
        barangId: barang.id,
        kodeBarang: barang.kodeBarang,
        namaBarang: barang.nama,
        varianLabel: varian.label,
        fotoUrl: barang.fotoUrl,
        satuan: barang.satuan,
        hargaJual: varian.hargaJual,
        hargaGrosir: varian.hargaGrosir,
        minQtyGrosir: varian.minQtyGrosir,
        stokTersedia: varian.stok,
        overrideAdminId,
      },
      1,
    );
    if (!res.ok) {
      pushToast('warning', res.error ?? 'Gagal menambahkan ke keranjang.');
    } else {
      pushToast('success', `${barang.nama} (${varian.label}) masuk keranjang.`);
    }
  };

  const handleProductClick = (barang: BarangKasirView) => {
    setBarcodeError(null);
    if (barang.varians.length > 1) {
      setVariantTarget(barang);
      return;
    }
    const onlyVar = barang.varians[0];
    if (!onlyVar) return;
    if (onlyVar.stok <= 0) {
      setOverrideTarget({ barang, varian: onlyVar });
      return;
    }
    addVariantToCart(barang, onlyVar);
  };

  const handleSearchKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const raw = query.trim();
    if (!raw) return;

    // Support USB barcode scanner (keyboard wedge + Enter)
    const isLikelyBarcodeOrCode = /^\d{6,}$/.test(raw) || /^[A-Z]{2,4}-\d{3}$/i.test(raw);
    if (!isLikelyBarcodeOrCode) return;

    e.preventDefault();
    const hit = await api.catalog.getByBarcode(ctx, raw);
    if (!hit) {
      setBarcodeError('Kode tidak dikenal. Coba scan ulang atau cari lewat nama.');
      return;
    }
    setBarcodeError(null);
    if (hit.varian.stok <= 0) {
      setOverrideTarget({ barang: hit.barang, varian: hit.varian });
    } else {
      addVariantToCart(hit.barang, hit.varian);
    }
    setQuery('');
    searchInputRef.current?.focus();
  };

  const products = catalogRes?.items ?? [];
  const cartTotals = calculateCartTotals(cartItems, cartDiskon, {
    aktif: Boolean(settings?.pajakAktif),
    persen: settings?.pajakPersen ?? 0,
  });

  return (
    <div
      className={`grid grid-cols-1 gap-5 lg:grid-cols-12 ${
        cartItems.length > 0 ? 'pb-24 lg:pb-0' : ''
      }`}
    >
      {/* Kolom Katalog (kiri) */}
      <div className="space-y-4 lg:col-span-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setBarcodeError(null);
              }}
              onKeyDown={(e) => void handleSearchKeyDown(e)}
              aria-label="Cari nama barang, Kode Barang, merek, atau scan barcode"
              placeholder="Cari nama barang, Kode Barang, merek, atau scan barcode..."
              className="min-h-[52px] w-full rounded-xl border border-border bg-surface pl-11 pr-10 text-base text-text shadow-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setBarcodeError(null);
                  searchInputRef.current?.focus();
                }}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-text-muted hover:bg-primary-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              // Simulasi scan cepat untuk demo UAS
              setQuery('899100100001');
              searchInputRef.current?.focus();
            }}
            title="Isi contoh barcode scanner"
          >
            <Barcode className="h-5 w-5" aria-hidden="true" />
            <span>Simulasi Scan</span>
          </Button>
        </div>

        {barcodeError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-700/30 bg-danger-50 p-3 text-sm font-semibold text-danger-700"
          >
            {barcodeError}
          </div>
        )}

        {/* Filter 9 Kategori */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kategori Barang">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
              selectedCategory === ''
                ? 'bg-primary-700 text-white'
                : 'border border-border bg-surface text-text hover:bg-primary-50'
            }`}
          >
            Semua ({catalogRes?.total ?? 0})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-primary-700 text-white'
                  : 'border border-border bg-surface text-text hover:bg-primary-50'
              }`}
            >
              {cat.nama}
            </button>
          ))}
        </div>

        {/* Grid Barang */}
        {isLoading && <SkeletonList rows={4} />}
        {error && (
          <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
        )}

        {!isLoading && !error && products.length === 0 && (
          <EmptyState
            title="Barang Tidak Ditemukan"
            description="Tidak ada onderdil yang cocok dengan kata kunci atau kategori tersebut."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('');
                }}
              >
                Tampilkan Semua Barang
              </Button>
            }
          />
        )}

        {!isLoading && !error && products.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((barang) => {
              const firstVar = barang.varians[0];
              const isMulti = barang.varians.length > 1;
              const minPrice = Math.min(...barang.varians.map((v) => v.hargaJual));
              const isHabis = barang.statusStok === 'habis';

              return (
                <Card
                  key={barang.id}
                  className={`flex flex-col justify-between gap-3 transition-all hover:border-primary-700 ${
                    isHabis ? 'border-danger-700/40 bg-danger-50/20' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <ProductIllustration
                      fotoUrl={barang.fotoUrl}
                      kodeBarang={barang.kodeBarang}
                      kategoriId={barang.kategoriId}
                      alt={`${barang.nama} ${firstVar?.label ?? ''}`.trim()}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-text-muted">
                        {barang.kodeBarang} • {barang.merek}
                      </div>
                      <h3 className="text-base font-bold text-text leading-snug line-clamp-2">
                        {barang.nama}
                      </h3>
                      <div className="mt-0.5 text-sm text-text-muted">
                        {isMulti ? `${barang.varians.length} pilihan ukuran/varian` : firstVar?.label}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-lg font-extrabold text-primary-700 tabular-nums">
                      {isMulti ? `Mulai ${formatRupiah(minPrice)}` : formatRupiah(minPrice)}
                    </div>
                    <StockStatusBadge status={barang.statusStok} stok={barang.totalStok} />
                  </div>

                  <Button
                    type="button"
                    variant={isHabis ? 'outline' : 'secondary'}
                    fullWidth
                    onClick={() => handleProductClick(barang)}
                  >
                    {isHabis ? (
                      <>
                        <ShieldCheck className="h-4 w-4 text-danger-700" aria-hidden="true" />
                        <span>Habis — Minta Izin Admin</span>
                      </>
                    ) : isMulti ? (
                      <span>Pilih Ukuran / Varian</span>
                    ) : (
                      <span>+ Tambah ke Keranjang</span>
                    )}
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Kolom Keranjang (kanan) */}
      <div id="keranjang-section" className="lg:col-span-4">
        <CartPanel settings={settings} />
      </div>

      {/* Bilah bayar melayang untuk layar kecil (< lg) agar tidak perlu scroll ke bawah */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-[62px] left-0 right-0 z-20 border-t border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-sm sm:bottom-0 lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-text-muted">
                {cartTotals.totalQty} barang di keranjang
              </div>
              <div className="text-xl font-extrabold text-primary-700 tabular-nums">
                {formatRupiah(cartTotals.total)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  document
                    .getElementById('keranjang-section')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Keranjang</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => navigate('/kasir/pembayaran')}
              >
                <span>Bayar</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <VarianModal
        barang={variantTarget}
        open={Boolean(variantTarget)}
        onOpenChange={(v) => {
          if (!v) setVariantTarget(null);
        }}
        onAddToCart={(b, v) => addVariantToCart(b, v)}
        onRequestOverride={(b, v) => setOverrideTarget({ barang: b, varian: v })}
      />

      <AdminPinOverrideModal
        open={Boolean(overrideTarget)}
        onOpenChange={(v) => {
          if (!v) setOverrideTarget(null);
        }}
        itemName={
          overrideTarget
            ? `${overrideTarget.barang.nama} (${overrideTarget.varian.label})`
            : ''
        }
        onApproved={(adminId, adminName) => {
          if (!overrideTarget) return;
          addVariantToCart(overrideTarget.barang, overrideTarget.varian, adminId);
          pushToast('info', `Izin diberikan oleh ${adminName}.`);
          setOverrideTarget(null);
        }}
      />
    </div>
  );
}


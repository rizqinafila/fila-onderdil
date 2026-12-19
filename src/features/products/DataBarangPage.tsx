import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Plus, Power, Search, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { ProductIllustration } from '../../components/feedback/ProductIllustration';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { BarangAdminView } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import type { UpsertBarangDTO } from '../../services/contracts';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

interface VarianDraft {
  id?: string;
  label: string;
  catatanKompatibilitas: string;
  hargaBeli: string;
  hargaJual: string;
  hargaGrosir: string;
  minQtyGrosir: string;
  stok: string;
  barcode: string;
}

const emptyVarian = (): VarianDraft => ({
  label: '',
  catatanKompatibilitas: '',
  hargaBeli: '0',
  hargaJual: '0',
  hargaGrosir: '',
  minQtyGrosir: '',
  stok: '0',
  barcode: '',
});

export function DataBarangPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BarangAdminView | null>(null);
  const [formState, setFormState] = useState({
    kodeBarang: '',
    barcode: '',
    nama: '',
    merek: '',
    kategoriId: 'cat-ban',
    fotoUrl: 'category:cat-ban',
    satuan: 'pcs',
    batasMinStok: '5',
    lokasiRak: '',
  });
  const [varians, setVarians] = useState<VarianDraft[]>([emptyVarian()]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingPriceConfirm, setPendingPriceConfirm] = useState<UpsertBarangDTO | null>(null);
  const [toggleTarget, setToggleTarget] = useState<BarangAdminView | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.catalog.listCategories(),
  });

  const {
    data: catalogRes,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-catalog', query, catFilter, showInactive],
    queryFn: () =>
      api.catalog.listForAdmin(ctx, query, {
        kategoriId: catFilter || undefined,
        includeInactive: showInactive,
      }),
  });

  const openCreate = () => {
    setEditing(null);
    setFormState({
      kodeBarang: '',
      barcode: '',
      nama: '',
      merek: '',
      kategoriId: categories[0]?.id ?? 'cat-ban',
      fotoUrl: `category:${categories[0]?.id ?? 'cat-ban'}`,
      satuan: 'pcs',
      batasMinStok: '5',
      lokasiRak: '',
    });
    setVarians([emptyVarian()]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: BarangAdminView) => {
    setEditing(item);
    setFormState({
      kodeBarang: item.kodeBarang,
      barcode: item.barcode ?? '',
      nama: item.nama,
      merek: item.merek,
      kategoriId: item.kategoriId,
      fotoUrl: item.fotoUrl,
      satuan: item.satuan,
      batasMinStok: String(item.batasMinStok),
      lokasiRak: item.lokasiRak ?? '',
    });
    setVarians(
      item.varians.map((v) => ({
        id: v.id,
        label: v.label,
        catatanKompatibilitas: v.catatanKompatibilitas ?? '',
        hargaBeli: String(v.hargaBeli),
        hargaJual: String(v.hargaJual),
        hargaGrosir: v.hargaGrosir ? String(v.hargaGrosir) : '',
        minQtyGrosir: v.minQtyGrosir ? String(v.minQtyGrosir) : '',
        stok: String(v.stok),
        barcode: v.barcode ?? '',
      })),
    );
    setFormError(null);
    setModalOpen(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Format foto harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setFormError('Ukuran foto maksimal 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormState((s) => ({ ...s, fotoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const executeSave = async (dto: UpsertBarangDTO) => {
    setSaving(true);
    try {
      await api.catalog.upsertBarang(ctx, dto);
      await queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      await queryClient.invalidateQueries({ queryKey: ['kasir-catalog'] });
      pushToast('success', `Barang "${dto.nama}" berhasil disimpan.`);
      setModalOpen(false);
      setPendingPriceConfirm(null);
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formState.kodeBarang.trim() || !formState.nama.trim()) {
      setFormError('Kode Barang dan Nama Barang wajib diisi.');
      return;
    }
    if (varians.some((v) => !v.label.trim() || Number(v.hargaJual) <= 0)) {
      setFormError('Setiap varian wajib memiliki label ukuran/tipe dan harga jual > 0.');
      return;
    }

    const dto: UpsertBarangDTO = {
      id: editing?.id,
      kodeBarang: formState.kodeBarang.trim(),
      barcode: formState.barcode.trim() || undefined,
      nama: formState.nama.trim(),
      merek: formState.merek.trim() || 'Umum',
      kategoriId: formState.kategoriId,
      fotoUrl: formState.fotoUrl || `category:${formState.kategoriId}`,
      satuan: formState.satuan.trim() || 'pcs',
      batasMinStok: Math.max(0, Number.parseInt(formState.batasMinStok || '5', 10) || 0),
      lokasiRak: formState.lokasiRak.trim() || undefined,
      varians: varians.map((v) => ({
        id: v.id,
        label: v.label.trim(),
        catatanKompatibilitas: v.catatanKompatibilitas.trim() || undefined,
        hargaBeli: Math.max(0, Number.parseInt(v.hargaBeli || '0', 10) || 0),
        hargaJual: Math.max(0, Number.parseInt(v.hargaJual || '0', 10) || 0),
        hargaGrosir: v.hargaGrosir ? Number.parseInt(v.hargaGrosir, 10) : undefined,
        minQtyGrosir: v.minQtyGrosir ? Number.parseInt(v.minQtyGrosir, 10) : undefined,
        stok: Math.max(0, Number.parseInt(v.stok || '0', 10) || 0),
        barcode: v.barcode.trim() || undefined,
      })),
    };

    // Konfirmasi jika ada perubahan harga jual (S-C2 & 9.5)
    if (editing) {
      const priceChanged = dto.varians.some((nv) => {
        const old = editing.varians.find((ov) => ov.id === nv.id);
        return old && old.hargaJual !== nv.hargaJual;
      });
      if (priceChanged) {
        setPendingPriceConfirm(dto);
        return;
      }
    }

    await executeSave(dto);
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    await api.catalog.nonaktifkan(ctx, toggleTarget.id, !toggleTarget.aktif);
    await queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
    pushToast(
      'info',
      `${toggleTarget.nama} ${toggleTarget.aktif ? 'dinonaktifkan' : 'diaktifkan kembali'}.`,
    );
    setToggleTarget(null);
  };

  const items = catalogRes?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Data Barang</h1>
          <p className="text-base text-text-muted">
            Kelola katalog onderdil, varian kompatibilitas, harga modal, harga jual, dan harga grosir.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={openCreate}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Tambah Barang</span>
        </Button>
      </div>

      <Card className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama barang, merek, atau varian..."
            aria-label="Cari data barang"
            className="min-h-[48px] w-full rounded-xl border border-border bg-bg pl-10 pr-3 text-base"
          />
        </div>
        <select
          aria-label="Filter kategori barang"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[48px] rounded-xl border border-border bg-bg px-3 text-base"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nama}
            </option>
          ))}
        </select>
        <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4 accent-accent-600"
          />
          <span>Tampilkan yang nonaktif</span>
        </label>
      </Card>

      {isLoading && <SkeletonList rows={5} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          title="Belum Ada Barang Cocok"
          description="Ubah kata kunci pencarian atau tambah barang baru."
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className={!item.aktif ? 'opacity-60' : undefined}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ProductIllustration
                    fotoUrl={item.fotoUrl}
                    kodeBarang={item.kodeBarang}
                    kategoriId={item.kategoriId}
                    alt={item.nama}
                    size="md"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase text-text-muted">
                        {item.kodeBarang} • {item.kategoriNama}
                      </span>
                      {item.lokasiRak && (
                        <span className="rounded bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700">
                          Rak {item.lokasiRak}
                        </span>
                      )}
                      {!item.aktif && (
                        <span className="rounded bg-danger-50 px-2 py-0.5 text-xs font-bold text-danger-700">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-text">{item.nama}</h2>
                    <div className="text-sm text-text-muted">
                      Merek: {item.merek} • Min Stok: {item.batasMinStok} {item.satuan}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StockStatusBadge status={item.statusStok} stok={item.totalStok} />
                  <Button type="button" variant="outline" onClick={() => openEdit(item)}>
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    <span>Ubah</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setToggleTarget(item)}
                  >
                    <Power className="h-4 w-4" aria-hidden="true" />
                    <span>{item.aktif ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </Button>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-text-muted">
                    <tr>
                      <th className="py-1.5 pr-3">Varian / Ukuran</th>
                      <th className="py-1.5 pr-3">Harga Modal</th>
                      <th className="py-1.5 pr-3">Harga Jual</th>
                      <th className="py-1.5 pr-3">Harga Grosir</th>
                      <th className="py-1.5">Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {item.varians.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2 pr-3 font-semibold">{v.label}</td>
                        <td className="py-2 pr-3 tabular-nums text-text-muted">
                          {formatRupiah(v.hargaBeli)}
                        </td>
                        <td className="py-2 pr-3 tabular-nums font-bold text-primary-700">
                          {formatRupiah(v.hargaJual)}
                        </td>
                        <td className="py-2 pr-3 tabular-nums">
                          {v.hargaGrosir
                            ? `${formatRupiah(v.hargaGrosir)} (≥${v.minQtyGrosir})`
                            : '—'}
                        </td>
                        <td className="py-2 font-bold tabular-nums">{v.stok}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Tambah / Ubah Barang */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[95vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Dialog.Title className="text-xl font-bold text-text">
                {editing ? `Ubah Barang: ${editing.nama}` : 'Tambah Barang Baru'}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form barang"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-primary-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleFormSubmit(e)} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-danger-50 p-3 text-sm font-semibold text-danger-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Kode Barang *"
                  value={formState.kodeBarang}
                  onChange={(e) => setFormState((s) => ({ ...s, kodeBarang: e.target.value }))}
                  placeholder="Contoh: BAN-009"
                />
                <Input
                  label="Nama Barang *"
                  value={formState.nama}
                  onChange={(e) => setFormState((s) => ({ ...s, nama: e.target.value }))}
                  placeholder="Contoh: Ban Luar Maxxis Pace"
                />
                <Input
                  label="Merek"
                  value={formState.merek}
                  onChange={(e) => setFormState((s) => ({ ...s, merek: e.target.value }))}
                />
                <Select
                  label="Kategori *"
                  value={formState.kategoriId}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      kategoriId: e.target.value,
                      fotoUrl: s.fotoUrl.startsWith('category:')
                        ? `category:${e.target.value}`
                        : s.fotoUrl,
                    }))
                  }
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Satuan"
                  value={formState.satuan}
                  onChange={(e) => setFormState((s) => ({ ...s, satuan: e.target.value }))}
                  placeholder="pcs / pasang / set"
                />
                <Input
                  label="Batas Stok Minimum"
                  type="number"
                  min={0}
                  value={formState.batasMinStok}
                  onChange={(e) => setFormState((s) => ({ ...s, batasMinStok: e.target.value }))}
                />
                <Input
                  label="Lokasi Rak (Opsional)"
                  value={formState.lokasiRak}
                  onChange={(e) => setFormState((s) => ({ ...s, lokasiRak: e.target.value }))}
                  placeholder="Contoh: A2"
                />
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-text">Foto Barang (JPG/PNG ≤ 1MB)</span>
                  <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-bg px-3 text-sm font-semibold hover:bg-primary-50">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Pilih Foto</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handlePhotoUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-text">Daftar Varian / Ukuran</h3>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setVarians((prev) => [...prev, emptyVarian()])}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Tambah Varian</span>
                  </Button>
                </div>

                {varians.map((v, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-bg/60 p-3 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-primary-700">
                        Varian #{idx + 1}
                      </span>
                      {varians.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVarians((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus varian ${idx + 1}`}
                          className="text-danger-700 hover:underline text-sm font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <Input
                        label="Label Varian *"
                        value={v.label}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)),
                          )
                        }
                        placeholder="27.5 x 2.10"
                      />
                      <Input
                        label="Barcode Varian"
                        value={v.barcode}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, barcode: e.target.value } : x)),
                          )
                        }
                      />
                      <Input
                        label="Stok Awal"
                        type="number"
                        min={0}
                        value={v.stok}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, stok: e.target.value } : x)),
                          )
                        }
                      />
                      <Input
                        label="Harga Modal (Rp)"
                        type="number"
                        min={0}
                        value={v.hargaBeli}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, hargaBeli: e.target.value } : x)),
                          )
                        }
                      />
                      <Input
                        label="Harga Jual (Rp) *"
                        type="number"
                        min={1}
                        value={v.hargaJual}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, hargaJual: e.target.value } : x)),
                          )
                        }
                      />
                      <Input
                        label="Harga Grosir (Opsional)"
                        type="number"
                        min={0}
                        value={v.hargaGrosir}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, hargaGrosir: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <Input
                        label="Min Qty Grosir"
                        type="number"
                        min={1}
                        value={v.minQtyGrosir}
                        onChange={(e) =>
                          setVarians((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, minQtyGrosir: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <div className="sm:col-span-2">
                        <Input
                          label="Catatan Kompatibilitas"
                          value={v.catatanKompatibilitas}
                          onChange={(e) =>
                            setVarians((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, catatanKompatibilitas: e.target.value }
                                  : x,
                              ),
                            )
                          }
                          placeholder="Contoh: Cocok untuk velg 27.5 MTB"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Barang'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmModal
        open={Boolean(pendingPriceConfirm)}
        onOpenChange={(v) => {
          if (!v) setPendingPriceConfirm(null);
        }}
        title="Konfirmasi Perubahan Harga Jual?"
        description="Perubahan harga jual akan dicatat pada Log Aktivitas beserta nama Anda dan langsung berlaku di kasir."
        confirmLabel="Ya, Simpan Harga Baru"
        loading={saving}
        onConfirm={async () => {
          if (pendingPriceConfirm) await executeSave(pendingPriceConfirm);
        }}
      />

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onOpenChange={(v) => {
          if (!v) setToggleTarget(null);
        }}
        title={
          toggleTarget?.aktif ? 'Nonaktifkan Barang?' : 'Aktifkan Barang Kembali?'
        }
        description={
          toggleTarget?.aktif
            ? `Barang "${toggleTarget.nama}" tidak akan tampil di kasir, tetapi riwayat transaksi tetap aman.`
            : `Barang "${toggleTarget?.nama ?? ''}" akan tampil kembali di menu penjualan kasir.`
        }
        confirmLabel={toggleTarget?.aktif ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        confirmVariant={toggleTarget?.aktif ? 'danger' : 'primary'}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}


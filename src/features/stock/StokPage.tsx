import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, Boxes, ClipboardCheck, History, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import { toLocalDateKey } from '../../domain/schedule';
import { getStockStatus } from '../../domain/stock';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

type StockTab = 'daftar' | 'masuk' | 'koreksi' | 'riwayat';

interface PrefillMasukState {
  pemasokId?: string;
  items?: { varianId: string; qty: number; hargaBeli: number }[];
}

export function StokPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const prefill = (location.state as PrefillMasukState | null) ?? null;

  const initialTab = (searchParams.get('tab') as StockTab) || 'daftar';
  const [tab, setTab] = useState<StockTab>(initialTab);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [catFilter, setCatFilter] = useState('');
  const [supFilter, setSupFilter] = useState('');

  // Barang Masuk form
  const [masukPemasokId, setMasukPemasokId] = useState(prefill?.pemasokId ?? '');
  const [masukTanggal, setMasukTanggal] = useState(toLocalDateKey(new Date()));
  const [masukCatatan, setMasukCatatan] = useState('');
  const [masukItems, setMasukItems] = useState<
    { varianId: string; qty: number; hargaBeli: number }[]
  >(prefill?.items ?? []);
  const [savingMasuk, setSavingMasuk] = useState(false);

  // Koreksi Stok form
  const [koreksiAlasan, setKoreksiAlasan] = useState('Hitung fisik rutin (stok opname)');
  const [koreksiMap, setKoreksiMap] = useState<Record<string, string>>({});
  const [savingKoreksi, setSavingKoreksi] = useState(false);

  useEffect(() => {
    const t = searchParams.get('tab') as StockTab | null;
    if (t && ['daftar', 'masuk', 'koreksi', 'riwayat'].includes(t)) {
      setTab(t);
    }
    const st = searchParams.get('status');
    if (st !== null) setStatusFilter(st);
  }, [searchParams]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.catalog.listCategories(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => api.suppliers.list(ctx),
  });

  const {
    data: catalogRes,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-catalog-stock'],
    queryFn: () => api.catalog.listForAdmin(ctx, '', { pageSize: 500 }),
  });

  const { data: stockHistory = [], isLoading: loadingHist } = useQuery({
    queryKey: ['stock-history'],
    queryFn: () => api.stock.riwayat(ctx),
    enabled: tab === 'riwayat',
  });

  const products = catalogRes?.items ?? [];
  const allVariantOptions = products.flatMap((p) =>
    p.varians.map((v) => ({
      varianId: v.id,
      barangId: p.id,
      label: `${p.kodeBarang} — ${p.nama} (${v.label})`,
      stok: v.stok,
      hargaBeli: v.hargaBeli,
      batasMinStok: p.batasMinStok,
      kategoriId: p.kategoriId,
    })),
  );

  const activeSuppliers = useMemo(() => suppliers.filter((s) => s.aktif), [suppliers]);

  // Initialize default supplier & item if empty or selected supplier becomes inactive
  useEffect(() => {
    const isCurrentActive = activeSuppliers.some((s) => s.id === masukPemasokId);
    if ((!masukPemasokId || !isCurrentActive) && activeSuppliers.length > 0) {
      setMasukPemasokId(activeSuppliers[0].id);
    } else if (!isCurrentActive && masukPemasokId) {
      setMasukPemasokId('');
    }
    if (masukItems.length === 0 && allVariantOptions.length > 0) {
      setMasukItems([
        {
          varianId: allVariantOptions[0].varianId,
          qty: 5,
          hargaBeli: allVariantOptions[0].hargaBeli,
        },
      ]);
    }
  }, [activeSuppliers, allVariantOptions, masukPemasokId, masukItems.length]);

  const filteredProducts = products
    .filter((p) => !catFilter || p.kategoriId === catFilter)
    .filter((p) => {
      if (!supFilter) return true;
      const sup = suppliers.find((s) => s.id === supFilter);
      return sup ? sup.kategoriDipasok.includes(p.kategoriNama) : true;
    })
    .filter((p) => {
      if (!statusFilter) return true;
      if (statusFilter === 'menipis') {
        return (
          p.statusStok === 'menipis' ||
          p.statusStok === 'habis' ||
          p.varians.some((v) => v.stok <= p.batasMinStok)
        );
      }
      return p.statusStok === statusFilter;
    });

  const handleSaveBarangMasuk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMasuk(true);
    try {
      await api.stock.masuk(ctx, {
        pemasokId: masukPemasokId,
        tanggal: masukTanggal,
        catatan: masukCatatan,
        items: masukItems,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-catalog-stock'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      await queryClient.invalidateQueries({ queryKey: ['kasir-catalog'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['stock-history'] });
      pushToast('success', 'Barang Masuk berhasil dicatat. Stok bertambah otomatis.');
      setMasukCatatan('');
      setTab('daftar');
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setSavingMasuk(false);
    }
  };

  const handleSaveKoreksi = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToCorrect = Object.entries(koreksiMap)
      .filter(([, val]) => val.trim() !== '')
      .map(([varianId, val]) => ({
        varianId,
        stokFisik: Number.parseInt(val, 10),
      }));

    if (itemsToCorrect.length === 0) {
      pushToast('warning', 'Isi minimal satu kolom Stok Fisik terlebih dahulu.');
      return;
    }

    setSavingKoreksi(true);
    try {
      await api.stock.koreksi(ctx, {
        tanggal: toLocalDateKey(new Date()),
        alasan: koreksiAlasan,
        items: itemsToCorrect,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-catalog-stock'] });
      await queryClient.invalidateQueries({ queryKey: ['kasir-catalog'] });
      await queryClient.invalidateQueries({ queryKey: ['stock-history'] });
      pushToast('success', 'Koreksi Stok berhasil disimpan.');
      setKoreksiMap({});
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setSavingKoreksi(false);
    }
  };

  const switchTab = (next: StockTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Manajemen Stok</h1>
        <p className="text-base text-text-muted">
          Pantau sisa stok, catat Barang Masuk dari pemasok, lakukan Koreksi Stok, dan lihat riwayat keluar-masuk.
        </p>
      </div>

      {/* Tab Navigasi */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {[
          { id: 'daftar', label: 'Daftar Stok', icon: Boxes },
          { id: 'masuk', label: 'Barang Masuk', icon: ArrowDownToLine },
          { id: 'koreksi', label: 'Koreksi Stok', icon: ClipboardCheck },
          { id: 'riwayat', label: 'Riwayat Stok', icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <Button
              key={t.id}
              type="button"
              variant={active ? 'secondary' : 'outline'}
              onClick={() => switchTab(t.id as StockTab)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{t.label}</span>
            </Button>
          );
        })}
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {/* TAB 1: Daftar Stok */}
      {!isLoading && !error && tab === 'daftar' && (
        <div className="space-y-4">
          <Card className="flex flex-wrap gap-3">
            <Select
              label="Status Stok"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Semua Status</option>
              <option value="menipis">Stok Menipis & Habis</option>
              <option value="habis">Habis Saja (0)</option>
              <option value="aman">Aman</option>
            </Select>
            <Select
              label="Kategori"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </Select>
            <Select
              label="Pemasok (Kategori Terkait)"
              value={supFilter}
              onChange={(e) => setSupFilter(e.target.value)}
            >
              <option value="">Semua Pemasok</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                  {!s.aktif ? ' (Nonaktif)' : ''}
                </option>
              ))}
            </Select>
          </Card>

          {filteredProducts.length === 0 ? (
            <EmptyState
              title="Tidak Ada Barang pada Filter Ini"
              description="Semua stok dalam kondisi aman atau tidak ada barang yang cocok."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-bg text-text-muted">
                  <tr>
                    <th className="p-3.5">Kode & Nama Barang</th>
                    <th className="p-3.5">Varian</th>
                    <th className="p-3.5">Min Stok</th>
                    <th className="p-3.5">Sisa Stok</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProducts.flatMap((p) =>
                    p.varians.map((v) => {
                      const st = getStockStatus(v.stok, p.batasMinStok);
                      return (
                        <tr key={v.id}>
                          <td className="p-3.5">
                            <div className="font-bold text-text">{p.nama}</div>
                            <div className="text-xs text-text-muted">
                              {p.kodeBarang} • {p.kategoriNama}
                            </div>
                          </td>
                          <td className="p-3.5 font-medium">{v.label}</td>
                          <td className="p-3.5 tabular-nums">{p.batasMinStok}</td>
                          <td className="p-3.5 font-extrabold tabular-nums">{v.stok}</td>
                          <td className="p-3.5">
                            <StockStatusBadge status={st} />
                          </td>
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: Barang Masuk */}
      {!isLoading && !error && tab === 'masuk' && (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-text">Catat Barang Masuk dari Pemasok</h2>
          <form onSubmit={(e) => void handleSaveBarangMasuk(e)} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                label="Pemasok *"
                value={masukPemasokId}
                onChange={(e) => setMasukPemasokId(e.target.value)}
              >
                {activeSuppliers.length === 0 ? (
                  <option value="">Tidak ada pemasok aktif</option>
                ) : (
                  activeSuppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))
                )}
              </Select>
              <Input
                label="Tanggal Terima *"
                type="date"
                value={masukTanggal}
                onChange={(e) => setMasukTanggal(e.target.value)}
              />
              <Input
                label="Catatan (Opsional)"
                value={masukCatatan}
                onChange={(e) => setMasukCatatan(e.target.value)}
                placeholder="No. surat jalan / catatan kondisi"
              />
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-text">Daftar Barang Diterima</h3>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (allVariantOptions[0]) {
                      setMasukItems((prev) => [
                        ...prev,
                        {
                          varianId: allVariantOptions[0].varianId,
                          qty: 5,
                          hargaBeli: allVariantOptions[0].hargaBeli,
                        },
                      ]);
                    }
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah Baris</span>
                </Button>
              </div>

              {masukItems.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-bg/50 p-3 sm:grid-cols-12 items-end"
                >
                  <div className="sm:col-span-6">
                    <Select
                      label="Pilih Barang & Varian"
                      value={row.varianId}
                      onChange={(e) => {
                        const chosen = allVariantOptions.find(
                          (o) => o.varianId === e.target.value,
                        );
                        setMasukItems((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? {
                                  ...r,
                                  varianId: e.target.value,
                                  hargaBeli: chosen?.hargaBeli ?? r.hargaBeli,
                                }
                              : r,
                          ),
                        );
                      }}
                    >
                      {allVariantOptions.map((opt) => (
                        <option key={opt.varianId} value={opt.varianId}>
                          {opt.label} (Stok: {opt.stok})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Jumlah"
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) =>
                        setMasukItems((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, qty: Math.max(1, Number.parseInt(e.target.value || '1', 10) || 1) }
                              : r,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Harga Beli (Rp)"
                      type="number"
                      min={0}
                      value={row.hargaBeli}
                      onChange={(e) =>
                        setMasukItems((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? {
                                  ...r,
                                  hargaBeli: Math.max(
                                    0,
                                    Number.parseInt(e.target.value || '0', 10) || 0,
                                  ),
                                }
                              : r,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {masukItems.length > 1 && (
                      <button
                        type="button"
                        aria-label="Hapus baris barang masuk"
                        onClick={() =>
                          setMasukItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-danger-700 hover:bg-danger-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div className="text-base font-bold text-text">
                Total Nilai Pembelian:{' '}
                <span className="text-xl text-primary-700 tabular-nums">
                  {formatRupiah(
                    masukItems.reduce((s, r) => s + r.qty * r.hargaBeli, 0),
                  )}
                </span>
              </div>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={savingMasuk || !masukPemasokId}
              >
                {savingMasuk ? 'Menyimpan...' : 'Simpan Barang Masuk'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* TAB 3: Koreksi Stok */}
      {!isLoading && !error && tab === 'koreksi' && (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-text">Koreksi Stok (Hitung Fisik)</h2>
          <p className="text-sm text-text-muted">
            Isi kolom <strong>Stok Fisik</strong> hanya pada barang yang jumlah nyatanya berbeda dengan catatan sistem.
          </p>

          <form onSubmit={(e) => void handleSaveKoreksi(e)} className="mt-4 space-y-4">
            <Input
              label="Alasan Koreksi Stok *"
              value={koreksiAlasan}
              onChange={(e) => setKoreksiAlasan(e.target.value)}
            />

            <div className="max-h-[420px] overflow-y-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-border bg-bg text-text-muted">
                  <tr>
                    <th className="p-3">Barang & Varian</th>
                    <th className="p-3">Stok Sistem</th>
                    <th className="p-3">Stok Fisik</th>
                    <th className="p-3">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allVariantOptions.map((opt) => {
                    const raw = koreksiMap[opt.varianId] ?? '';
                    const parsed = raw !== '' ? Number.parseInt(raw, 10) : null;
                    const diff = parsed !== null && !Number.isNaN(parsed) ? parsed - opt.stok : null;
                    return (
                      <tr key={opt.varianId}>
                        <td className="p-3 font-medium">{opt.label}</td>
                        <td className="p-3 font-bold tabular-nums">{opt.stok}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Stok fisik ${opt.label}`}
                            value={raw}
                            placeholder={String(opt.stok)}
                            onChange={(e) =>
                              setKoreksiMap((prev) => ({
                                ...prev,
                                [opt.varianId]: e.target.value,
                              }))
                            }
                            className="min-h-[44px] w-24 rounded-xl border border-border bg-surface px-3 text-right font-bold tabular-nums"
                          />
                        </td>
                        <td className="p-3 font-bold tabular-nums">
                          {diff === null ? (
                            <span className="text-text-muted">—</span>
                          ) : diff > 0 ? (
                            <span className="text-success-700">+{diff}</span>
                          ) : diff < 0 ? (
                            <span className="text-danger-700">{diff}</span>
                          ) : (
                            <span>0</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="lg" disabled={savingKoreksi}>
                {savingKoreksi ? 'Menyimpan...' : 'Simpan Koreksi Stok'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* TAB 4: Riwayat Stok */}
      {tab === 'riwayat' && (
        <Card className="p-0 overflow-x-auto">
          {loadingHist ? (
            <div className="p-4">
              <SkeletonList rows={4} />
            </div>
          ) : stockHistory.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Belum Ada Riwayat Perubahan Stok"
                description="Setiap Barang Masuk, penjualan, pembatalan transaksi, dan Koreksi Stok akan tercatat di sini."
              />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-bg text-text-muted">
                <tr>
                  <th className="p-3.5">Waktu</th>
                  <th className="p-3.5">Barang</th>
                  <th className="p-3.5">Jenis</th>
                  <th className="p-3.5">Perubahan</th>
                  <th className="p-3.5">Stok Akhir</th>
                  <th className="p-3.5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stockHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="p-3.5 whitespace-nowrap text-text-muted">
                      {new Date(h.waktu).toLocaleString('id-ID')}
                    </td>
                    <td className="p-3.5 font-semibold">
                      {h.barangNama} ({h.varianLabel})
                    </td>
                    <td className="p-3.5 uppercase text-xs font-bold">{h.jenis}</td>
                    <td
                      className={`p-3.5 font-extrabold tabular-nums ${
                        h.perubahan >= 0 ? 'text-success-700' : 'text-danger-700'
                      }`}
                    >
                      {h.perubahan >= 0 ? `+${h.perubahan}` : h.perubahan}
                    </td>
                    <td className="p-3.5 font-bold tabular-nums">{h.stokSesudah}</td>
                    <td className="p-3.5 text-text-muted">
                      {h.keterangan} ({h.olehNama})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}


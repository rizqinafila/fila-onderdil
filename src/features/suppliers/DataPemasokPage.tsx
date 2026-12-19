import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Edit3,
  ExternalLink,
  MapPin,
  MessageCircle,
  Plus,
  Power,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input } from '../../components/ui/Input';
import { GenericBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { Pemasok } from '../../domain/types';
import { PRODUCT_CATEGORIES } from '../../lib/constants';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

export function DataPemasokPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const [searchParams] = useSearchParams();

  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Pemasok | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Pemasok | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    kontakWA: '',
    jalan: '',
    kota: '',
    provinsi: '',
    kodePos: '',
    petaUrl: '',
    leadTimeHari: '3',
    syaratBayar: 'Tempo 7 Hari',
    catatanKualitas: '',
    kategoriDipasok: ['Ban dan Ban Dalam'] as string[],
  });

  const {
    data: suppliers = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => api.suppliers.list(ctx),
  });

  useEffect(() => {
    if (!selectedId && suppliers.length > 0) {
      setSelectedId(suppliers[0].id);
    }
  }, [suppliers, selectedId]);

  const { data: detail } = useQuery({
    queryKey: ['supplier-detail', selectedId],
    queryFn: () => api.suppliers.detail(ctx, selectedId!),
    enabled: Boolean(selectedId),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      nama: '',
      kontakWA: '',
      jalan: '',
      kota: '',
      provinsi: '',
      kodePos: '',
      petaUrl: '',
      leadTimeHari: '3',
      syaratBayar: 'Tempo 7 Hari',
      catatanKualitas: '',
      kategoriDipasok: [PRODUCT_CATEGORIES[0]],
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (sup: Pemasok) => {
    setEditing(sup);
    setForm({
      nama: sup.nama,
      kontakWA: sup.kontakWA,
      jalan: sup.alamat.jalan,
      kota: sup.alamat.kota,
      provinsi: sup.alamat.provinsi,
      kodePos: sup.alamat.kodePos,
      petaUrl: sup.petaUrl ?? '',
      leadTimeHari: String(sup.leadTimeHari),
      syaratBayar: sup.syaratBayar,
      catatanKualitas: sup.catatanKualitas ?? '',
      kategoriDipasok: sup.kategoriDipasok,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const saved = await api.suppliers.upsert(ctx, {
        id: editing?.id,
        nama: form.nama,
        kontakWA: form.kontakWA,
        kategoriDipasok: form.kategoriDipasok,
        alamat: {
          jalan: form.jalan,
          kota: form.kota,
          provinsi: form.provinsi,
          kodePos: form.kodePos,
        },
        petaUrl: form.petaUrl,
        leadTimeHari: Number.parseInt(form.leadTimeHari || '3', 10) || 3,
        syaratBayar: form.syaratBayar,
        catatanKualitas: form.catatanKualitas,
        aktif: editing ? editing.aktif : true,
      });
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      await queryClient.invalidateQueries({ queryKey: ['supplier-detail', saved.id] });
      setSelectedId(saved.id);
      setModalOpen(false);
      pushToast('success', `Data pemasok "${saved.nama}" berhasil disimpan.`);
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    const nextAktif = !toggleTarget.aktif;
    try {
      await api.suppliers.toggleAktif(ctx, toggleTarget.id, nextAktif);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['suppliers'] }),
        queryClient.invalidateQueries({ queryKey: ['supplier-detail', toggleTarget.id] }),
        queryClient.invalidateQueries({ queryKey: ['restock'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-logs'] }),
      ]);
      pushToast(
        'info',
        `Pemasok "${toggleTarget.nama}" ${nextAktif ? 'diaktifkan kembali' : 'dinonaktifkan'}.`,
      );
      setToggleTarget(null);
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    }
  };

  const copyAddress = async (sup: Pemasok) => {
    const full = `${sup.alamat.jalan}, ${sup.alamat.kota}, ${sup.alamat.provinsi} ${sup.alamat.kodePos}`;
    try {
      await navigator.clipboard.writeText(full);
      pushToast('success', 'Alamat pemasok berhasil disalin.');
    } catch {
      pushToast('info', full);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Data Pemasok</h1>
          <p className="text-base text-text-muted">
            Kelola kontak WhatsApp, alamat lengkap pemasok, barang dipasok, dan riwayat pembelian.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={openCreate}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Tambah Pemasok</span>
        </Button>
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && suppliers.length === 0 && (
        <EmptyState
          title="Belum Ada Data Pemasok"
          description="Tambahkan pemasok onderdil sepeda untuk mencatat Barang Masuk dan Restock."
          icon={<Truck className="h-8 w-8" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && suppliers.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Daftar Pemasok */}
          <div className="space-y-2.5 lg:col-span-5">
            {suppliers.map((sup) => (
              <button
                key={sup.id}
                type="button"
                onClick={() => setSelectedId(sup.id)}
                className={`w-full rounded-xl border p-4 text-left transition-all ${
                  selectedId === sup.id
                    ? 'border-primary-700 bg-primary-50/70'
                    : 'border-border bg-surface hover:border-primary-700'
                } ${!sup.aktif ? 'opacity-65' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-lg text-text">{sup.nama}</div>
                  <GenericBadge
                    tone={sup.aktif ? 'success' : 'muted'}
                    icon={sup.aktif ? 'check' : 'minus'}
                    text={sup.aktif ? 'Aktif' : 'Nonaktif'}
                  />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm text-text-muted">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {sup.alamat.kota}, {sup.alamat.provinsi}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-primary-700">
                  {sup.kategoriDipasok.join(' • ')}
                </div>
              </button>
            ))}
          </div>

          {/* Detail Pemasok */}
          <div className="lg:col-span-7">
            {detail ? (
              <Card className="space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-extrabold text-text">{detail.pemasok.nama}</h2>
                      <GenericBadge
                        tone={detail.pemasok.aktif ? 'success' : 'muted'}
                        icon={detail.pemasok.aktif ? 'check' : 'minus'}
                        text={detail.pemasok.aktif ? 'Aktif' : 'Nonaktif'}
                      />
                    </div>
                    <p className="mt-0.5 text-sm text-text-muted">
                      Kirim {detail.pemasok.leadTimeHari} hari • {detail.pemasok.syaratBayar}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEdit(detail.pemasok)}
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      <span>Ubah</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setToggleTarget(detail.pemasok)}
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                      <span>{detail.pemasok.aktif ? 'Nonaktifkan' : 'Aktifkan'}</span>
                    </Button>
                    <a
                      href={buildWhatsAppUrl(
                        detail.pemasok.kontakWA,
                        `Halo ${detail.pemasok.nama}, kami ingin menanyakan stok onderdil sepeda.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button type="button" variant="primary">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Hubungi WhatsApp</span>
                      </Button>
                    </a>
                  </div>
                </div>

                {/* Alamat Lengkap + Salin Alamat */}
                <div className="rounded-xl border border-border bg-bg p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-text">Alamat Lengkap Pemasok</span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void copyAddress(detail.pemasok)}
                        className="!min-h-[38px] !px-3 text-xs"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salin Alamat</span>
                      </Button>
                      {detail.pemasok.petaUrl && (
                        <a
                          href={detail.pemasok.petaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button
                            type="button"
                            variant="outline"
                            className="!min-h-[38px] !px-3 text-xs"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Buka Peta</span>
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                  <p className="text-base text-text">
                    {detail.pemasok.alamat.jalan}, {detail.pemasok.alamat.kota},{' '}
                    {detail.pemasok.alamat.provinsi} {detail.pemasok.alamat.kodePos}
                  </p>
                  <p className="text-sm text-text-muted">
                    WhatsApp: <strong>{detail.pemasok.kontakWA}</strong>
                  </p>
                  {detail.pemasok.catatanKualitas && (
                    <p className="text-sm text-text-muted italic">
                      Catatan: {detail.pemasok.catatanKualitas}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-primary-50 p-4 flex items-center justify-between">
                  <span className="font-bold text-primary-700">Total Pembelian Tercatat</span>
                  <span className="text-2xl font-extrabold text-primary-700 tabular-nums">
                    {formatRupiah(detail.totalPembelian)}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-text mb-2">
                    Barang yang Dipasok ({detail.barangDipasok.length})
                  </h3>
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-bg text-text-muted">
                        <tr>
                          <th className="p-2.5">Barang</th>
                          <th className="p-2.5">Varian</th>
                          <th className="p-2.5">Harga Beli</th>
                          <th className="p-2.5">Stok</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detail.barangDipasok.map((b) => (
                          <tr key={b.varianId}>
                            <td className="p-2.5 font-semibold">{b.namaBarang}</td>
                            <td className="p-2.5 text-text-muted">{b.varianLabel}</td>
                            <td className="p-2.5 font-bold tabular-nums">
                              {formatRupiah(b.hargaBeli)}
                            </td>
                            <td className="p-2.5 tabular-nums">{b.stok}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold text-text mb-2">
                    Riwayat Barang Masuk ({detail.riwayatMasuk.length})
                  </h3>
                  {detail.riwayatMasuk.length === 0 ? (
                    <p className="text-sm text-text-muted">Belum ada catatan Barang Masuk.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.riwayatMasuk.map((bm) => (
                        <div
                          key={bm.id}
                          className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm"
                        >
                          <div>
                            <span className="font-bold">{bm.tanggal}</span> •{' '}
                            <span>{bm.items.length} jenis barang</span>
                          </div>
                          <span className="font-extrabold tabular-nums">
                            {formatRupiah(bm.totalNilai)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <EmptyState
                title="Pilih Pemasok"
                description="Klik salah satu pemasok di kiri untuk melihat alamat dan riwayat pembelian."
              />
            )}
          </div>
        </div>
      )}

      {/* Modal Form Pemasok */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[95vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Dialog.Title className="text-xl font-bold text-text">
                {editing ? `Ubah Pemasok: ${editing.nama}` : 'Tambah Pemasok Baru'}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal pemasok"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-primary-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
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
                  label="Nama Pemasok *"
                  value={form.nama}
                  onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                />
                <Input
                  label="Kontak WhatsApp (08... / 62...) *"
                  value={form.kontakWA}
                  onChange={(e) => setForm((f) => ({ ...f, kontakWA: e.target.value }))}
                  placeholder="081234567890"
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Alamat Jalan Lengkap *"
                    value={form.jalan}
                    onChange={(e) => setForm((f) => ({ ...f, jalan: e.target.value }))}
                    placeholder="Jl. Soekarno Hatta No. 123"
                  />
                </div>
                <Input
                  label="Kota / Kabupaten *"
                  value={form.kota}
                  onChange={(e) => setForm((f) => ({ ...f, kota: e.target.value }))}
                />
                <Input
                  label="Provinsi *"
                  value={form.provinsi}
                  onChange={(e) => setForm((f) => ({ ...f, provinsi: e.target.value }))}
                />
                <Input
                  label="Kode Pos *"
                  value={form.kodePos}
                  onChange={(e) => setForm((f) => ({ ...f, kodePos: e.target.value }))}
                />
                <Input
                  label="Tautan Peta (Opsional)"
                  value={form.petaUrl}
                  onChange={(e) => setForm((f) => ({ ...f, petaUrl: e.target.value }))}
                  placeholder="https://maps.google.com/..."
                />
                <Input
                  label="Estimasi Kirim (Hari)"
                  type="number"
                  min={1}
                  value={form.leadTimeHari}
                  onChange={(e) => setForm((f) => ({ ...f, leadTimeHari: e.target.value }))}
                />
                <Input
                  label="Syarat Pembayaran"
                  value={form.syaratBayar}
                  onChange={(e) => setForm((f) => ({ ...f, syaratBayar: e.target.value }))}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Catatan Kualitas (Opsional)"
                    value={form.catatanKualitas}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, catatanKualitas: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold text-text">Kategori yang Dipasok</div>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const checked = form.kategoriDipasok.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            kategoriDipasok: checked
                              ? f.kategoriDipasok.filter((c) => c !== cat)
                              : [...f.kategoriDipasok, cat],
                          }))
                        }
                        className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold ${
                          checked
                            ? 'border-primary-700 bg-primary-700 text-white'
                            : 'border-border bg-bg text-text'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Pemasok'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onOpenChange={(v) => {
          if (!v) setToggleTarget(null);
        }}
        title={toggleTarget?.aktif ? 'Nonaktifkan Pemasok?' : 'Aktifkan Pemasok?'}
        description={
          toggleTarget?.aktif
            ? `Pemasok "${toggleTarget.nama}" tidak akan muncul pada pilihan Barang Masuk dan daftar Perlu Restok selama dinonaktifkan.`
            : `Pemasok "${toggleTarget?.nama ?? ''}" akan diaktifkan kembali sehingga dapat dipilih di Barang Masuk dan Perlu Restok.`
        }
        confirmLabel={toggleTarget?.aktif ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        confirmVariant={toggleTarget?.aktif ? 'danger' : 'primary'}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}


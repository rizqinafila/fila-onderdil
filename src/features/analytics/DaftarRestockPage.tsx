import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, CheckCircle2, MessageCircle, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import { buildRestockWhatsAppMessage } from '../../domain/restock';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import { api } from '../../services/mockAdapter';

export function DaftarRestockPage() {
  const ctx = useServiceContext();
  const navigate = useNavigate();

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const {
    data: groups = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['restock-list'],
    queryFn: () => api.reports.restock(ctx),
  });

  const storeName = settings?.namaToko ?? 'Toko Onderdil Sepeda';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Daftar Perlu Restok</h1>
        <p className="text-base text-text-muted">
          Menampilkan barang laris (25% teratas 30 hari terakhir) yang stoknya menipis atau habis, dikelompokkan per pemasok.
        </p>
      </div>

      {isLoading && <SkeletonList rows={4} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && groups.length === 0 && (
        <EmptyState
          title="Stok Aman — Tidak Ada Barang Perlu Restok"
          description="Semua barang laris masih memiliki stok di atas batas minimum."
          icon={<CheckCircle2 className="h-8 w-8 text-success-700" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && groups.length > 0 && (
        <div className="space-y-4">
          {groups.map((grp) => {
            const waText = buildRestockWhatsAppMessage(
              grp.pemasok.nama,
              storeName,
              grp.items,
            );
            const waUrl = buildWhatsAppUrl(grp.pemasok.kontakWA, waText);

            return (
              <Card key={grp.pemasok.id} className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="h-5 w-5 text-primary-700" aria-hidden="true" />
                      <h2 className="text-xl font-bold text-text">{grp.pemasok.nama}</h2>
                    </div>
                    <p className="mt-0.5 text-sm text-text-muted">
                      {grp.pemasok.alamat.kota} • Waktu kirim: {grp.pemasok.leadTimeHari} hari •
                      Syarat bayar: {grp.pemasok.syaratBayar}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a href={waUrl} target="_blank" rel="noopener noreferrer">
                      <Button type="button" variant="primary">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Hubungi lewat WhatsApp</span>
                      </Button>
                    </a>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        navigate('/admin/stok?tab=masuk', {
                          state: {
                            pemasokId: grp.pemasok.id,
                            items: grp.items.map((it) => ({
                              varianId: it.varianId,
                              qty: it.saranQty,
                              hargaBeli: it.hargaBeliTerakhir,
                            })),
                          },
                        })
                      }
                    >
                      <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                      <span>Catat Barang Masuk</span>
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-text-muted">
                      <tr>
                        <th className="py-2 pr-3">Barang & Varian</th>
                        <th className="py-2 pr-3">Terjual 30 Hr</th>
                        <th className="py-2 pr-3">Sisa Stok</th>
                        <th className="py-2 pr-3">Saran Beli</th>
                        <th className="py-2 pr-3">Harga Beli Terakhir</th>
                        <th className="py-2">Estimasi Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {grp.items.map((it) => (
                        <tr key={it.varianId}>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-text">{it.namaBarang}</div>
                            <div className="text-xs text-text-muted">
                              {it.kodeBarang} • {it.varianLabel}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums">{it.qty30Hari}</td>
                          <td className="py-2.5 pr-3">
                            <StockStatusBadge status={it.statusStok} stok={it.stok} />
                          </td>
                          <td className="py-2.5 pr-3 font-extrabold text-accent-600 tabular-nums">
                            {it.saranQty} pcs
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums">
                            {formatRupiah(it.hargaBeliTerakhir)}
                          </td>
                          <td className="py-2.5 font-bold tabular-nums">
                            {formatRupiah(it.saranQty * it.hargaBeliTerakhir)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end border-t border-border pt-3 text-base font-extrabold text-primary-700 tabular-nums">
                  Estimasi Total Pembelian: {formatRupiah(grp.estimasiTotal)}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}


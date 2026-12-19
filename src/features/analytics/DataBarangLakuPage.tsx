import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Select } from '../../components/ui/Input';
import { GenericBadge, StockStatusBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import type { AnalyticsPeriod } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import {
  exportProductSalesExcel,
  exportProductSalesPdf,
} from '../../services/exportService';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';

export function DataBarangLakuPage() {
  const ctx = useServiceContext();
  const user = useAuthStore((s) => s.user);
  const [period, setPeriod] = useState<AnalyticsPeriod>('bulan');
  const [tab, setTab] = useState<'terlaris' | 'kurang' | 'tidak_laku'>('terlaris');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['barang-laku', period],
    queryFn: () => api.reports.barangLaku(ctx, period),
  });

  const activeList =
    tab === 'terlaris'
      ? data?.terlaris ?? []
      : tab === 'kurang'
        ? data?.kurangLaku ?? []
        : data?.tidakLaku ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Data Barang Laku & Tidak Laku</h1>
          <p className="text-base text-text-muted">
            Pantau produk terlaris, kurang laku, dan Barang Tidak Laku (&gt; 60 hari tanpa penjualan).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={activeList.length === 0}
            onClick={() => exportProductSalesExcel(activeList, user?.role)}
          >
            <FileSpreadsheet className="h-4 w-4 text-success-700" aria-hidden="true" />
            <span>Excel</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={activeList.length === 0}
            onClick={() => exportProductSalesPdf(tab.toUpperCase(), activeList, user?.role)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor PDF</span>
          </Button>
        </div>
      </div>

      <Card className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={tab === 'terlaris' ? 'secondary' : 'outline'}
            onClick={() => setTab('terlaris')}
          >
            Terlaris
          </Button>
          <Button
            type="button"
            variant={tab === 'kurang' ? 'secondary' : 'outline'}
            onClick={() => setTab('kurang')}
          >
            Kurang Laku
          </Button>
          <Button
            type="button"
            variant={tab === 'tidak_laku' ? 'secondary' : 'outline'}
            onClick={() => setTab('tidak_laku')}
          >
            Barang Tidak Laku (&gt;60 hari)
            {data ? ` (${data.tidakLaku.length})` : ''}
          </Button>
        </div>

        <div className="w-full sm:w-52">
          <Select
            label="Periode Hitung"
            value={period}
            onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
          >
            <option value="hari">Hari Ini</option>
            <option value="minggu">7 Hari Terakhir</option>
            <option value="bulan">30 Hari Terakhir</option>
            <option value="tahun">1 Tahun Terakhir</option>
          </Select>
        </div>
      </Card>

      {isLoading && <SkeletonList rows={5} />}
      {error && (
        <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && activeList.length === 0 && (
        <EmptyState
          title="Tidak Ada Data pada Kategori Ini"
          description="Belum ada barang yang memenuhi kriteria periode atau batas > 60 hari."
        />
      )}

      {!isLoading && !error && activeList.length > 0 && (
        <Card className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-bg text-text-muted">
              <tr>
                <th className="p-3.5">Barang & Varian</th>
                <th className="p-3.5">Terjual</th>
                <th className="p-3.5">Omzet</th>
                <th className="p-3.5">Laba</th>
                <th className="p-3.5">Stok & Status</th>
                <th className="p-3.5">Terakhir Terjual / Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {activeList.map((row) => (
                <tr key={row.varianId}>
                  <td className="p-3.5">
                    <div className="font-bold text-text">{row.namaBarang}</div>
                    <div className="text-xs text-text-muted">
                      {row.kodeBarang} • {row.varianLabel} • {row.kategoriNama}
                    </div>
                  </td>
                  <td className="p-3.5 font-extrabold tabular-nums">{row.qtyTerjual}</td>
                  <td className="p-3.5 font-bold tabular-nums">{formatRupiah(row.omzet)}</td>
                  <td className="p-3.5 font-bold text-success-700 tabular-nums">
                    {formatRupiah(row.laba)}
                  </td>
                  <td className="p-3.5 space-y-1">
                    <StockStatusBadge status={row.statusStok} stok={row.stok} />
                    {row.isPerluRestok && (
                      <div>
                        <Link to="/admin/restock">
                          <GenericBadge tone="warning" icon="warn" text="Perlu Restok" />
                        </Link>
                      </div>
                    )}
                    {row.isTidakLaku && (
                      <div>
                        <GenericBadge tone="danger" icon="clock" text="Tidak Laku >60 hr" />
                      </div>
                    )}
                  </td>
                  <td className="p-3.5 space-y-2">
                    <div className="text-xs text-text-muted">
                      {row.daysSinceLastSold !== null
                        ? `Terakhir terjual: ${row.daysSinceLastSold} hari lalu`
                        : `Belum pernah terjual (usia ${row.ageDays} hari)`}
                    </div>
                    {row.pemasokUtama && (
                      <div className="flex flex-wrap gap-1.5">
                        <Link to={`/admin/pemasok?id=${row.pemasokUtama.id}`}>
                          <Button type="button" variant="outline" className="!min-h-[38px] !px-2.5 text-xs">
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Lihat Pemasok</span>
                          </Button>
                        </Link>
                        <a
                          href={buildWhatsAppUrl(
                            row.pemasokUtama.kontakWA,
                            `Halo ${row.pemasokUtama.nama}, kami ingin konsultasi mengenai barang ${row.namaBarang} (${row.varianLabel}) yang perputarannya lambat / butuh penyesuaian.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button type="button" variant="secondary" className="!min-h-[38px] !px-2.5 text-xs">
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </Button>
                        </a>
                      </div>
                    )}
                    {row.isPerluRestok && (
                      <div className="flex items-center gap-1 text-xs font-semibold text-warning-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Laris namun stok menipis</span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}


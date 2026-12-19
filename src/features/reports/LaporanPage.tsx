import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Download,
  FileSpreadsheet,
  Minus,
} from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input, Select } from '../../components/ui/Input';
import { GenericBadge } from '../../components/ui/StatusBadge';
import { formatRupiah } from '../../domain/money';
import { toLocalDateKey } from '../../domain/schedule';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import {
  exportDailyReportExcel,
  exportDailyReportPdf,
  exportMonthlyReportExcel,
  exportMonthlyReportPdf,
} from '../../services/exportService';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function LaporanPage() {
  const ctx = useServiceContext();
  const user = useAuthStore((s) => s.user);
  const now = new Date();

  const [tab, setTab] = useState<'harian' | 'bulanan'>('harian');
  const [tanggal, setTanggal] = useState(toLocalDateKey(now));
  const [tahun, setTahun] = useState(now.getFullYear());
  const [bulan, setBulan] = useState(now.getMonth() + 1);

  const { data: settings } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const {
    data: daily,
    isLoading: loadingDaily,
    error: errDaily,
    refetch: refetchDaily,
  } = useQuery({
    queryKey: ['report-daily', tanggal],
    queryFn: () => api.reports.harian(ctx, tanggal),
    enabled: tab === 'harian',
  });

  const {
    data: monthly,
    isLoading: loadingMonthly,
    error: errMonthly,
    refetch: refetchMonthly,
  } = useQuery({
    queryKey: ['report-monthly', tahun, bulan],
    queryFn: () => api.reports.bulanan(ctx, tahun, bulan),
    enabled: tab === 'bulanan',
  });

  const storeName = settings?.namaToko ?? 'Toko Onderdil Sepeda';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Laporan Penjualan</h1>
          <p className="text-base text-text-muted">
            Beralih antara Laporan Harian dan Bulanan dalam 1 klik, lalu ekspor PDF atau Excel.
          </p>
        </div>

        {/* Tab 1 klik: Harian | Bulanan (FR-016) */}
        <div className="flex gap-2 rounded-xl border border-border bg-surface p-1">
          <Button
            type="button"
            variant={tab === 'harian' ? 'secondary' : 'ghost'}
            onClick={() => setTab('harian')}
          >
            Harian
          </Button>
          <Button
            type="button"
            variant={tab === 'bulanan' ? 'secondary' : 'ghost'}
            onClick={() => setTab('bulanan')}
          >
            Bulanan
          </Button>
        </div>
      </div>

      {/* ==================== HARIAN ==================== */}
      {tab === 'harian' && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full sm:w-64">
              <Input
                label="Pilih Tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
              />
            </div>
            {daily && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => exportDailyReportExcel(daily, user?.role)}
                >
                  <FileSpreadsheet className="h-4 w-4 text-success-700" aria-hidden="true" />
                  <span>Ekspor Excel</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => exportDailyReportPdf(daily, storeName, user?.role)}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Ekspor PDF</span>
                </Button>
              </div>
            )}
          </Card>

          {loadingDaily && <SkeletonList rows={4} />}
          {errDaily && (
            <ErrorState
              message={toFriendlyError(errDaily).message}
              onRetry={() => void refetchDaily()}
            />
          )}

          {!loadingDaily && !errDaily && daily && daily.jumlahTransaksi === 0 && (
            <EmptyState
              title="Tidak Ada Transaksi pada Tanggal Ini"
              description={`Belum ada transaksi selesai tercatat pada ${tanggal}.`}
              icon={<Calendar className="h-8 w-8" aria-hidden="true" />}
            />
          )}

          {!loadingDaily && !errDaily && daily && daily.jumlahTransaksi > 0 && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card>
                  <div className="text-sm font-semibold text-text-muted">Omzet Harian</div>
                  <div className="mt-1 text-2xl font-extrabold text-primary-700 tabular-nums">
                    {formatRupiah(daily.omzet)}
                  </div>
                </Card>
                <Card>
                  <div className="text-sm font-semibold text-text-muted">Jumlah Transaksi</div>
                  <div className="mt-1 text-2xl font-extrabold text-text tabular-nums">
                    {daily.jumlahTransaksi} transaksi
                  </div>
                </Card>
                <Card>
                  <div className="text-sm font-semibold text-text-muted">Rata-rata per Transaksi</div>
                  <div className="mt-1 text-2xl font-extrabold text-text tabular-nums">
                    {formatRupiah(daily.rataRataTransaksi)}
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="space-y-3">
                  <h2 className="text-lg font-bold text-text">Rincian per Metode Bayar</h2>
                  <div className="space-y-2">
                    {daily.perMetode.map((m) => (
                      <div
                        key={m.metode}
                        className="flex items-center justify-between rounded-xl bg-bg px-3.5 py-2.5"
                      >
                        <span className="font-bold uppercase">{m.metode}</span>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums">{formatRupiah(m.total)}</div>
                          <div className="text-xs text-text-muted">
                            {m.jumlahTransaksi} transaksi
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="space-y-3">
                  <h2 className="text-lg font-bold text-text">Rincian per Kasir</h2>
                  <div className="space-y-2">
                    {daily.perKasir.map((k) => (
                      <div
                        key={k.kasirId}
                        className="flex items-center justify-between rounded-xl bg-bg px-3.5 py-2.5"
                      >
                        <span className="font-bold">{k.kasirNama}</span>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums">{formatRupiah(k.total)}</div>
                          <div className="text-xs text-text-muted">
                            {k.jumlahTransaksi} transaksi
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <Card className="p-0 overflow-x-auto">
                <div className="border-b border-border p-4 font-bold text-lg">
                  Barang Terjual ({daily.perBarang.length} jenis)
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-bg text-text-muted">
                    <tr>
                      <th className="p-3.5">Barang</th>
                      <th className="p-3.5">Varian</th>
                      <th className="p-3.5">Jumlah</th>
                      <th className="p-3.5">Omzet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {daily.perBarang.map((b) => (
                      <tr key={b.varianId}>
                        <td className="p-3.5 font-semibold">{b.nama}</td>
                        <td className="p-3.5 text-text-muted">{b.varianLabel}</td>
                        <td className="p-3.5 font-bold tabular-nums">{b.qty}</td>
                        <td className="p-3.5 font-bold text-primary-700 tabular-nums">
                          {formatRupiah(b.omzet)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ==================== BULANAN ==================== */}
      {tab === 'bulanan' && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <Select
                label="Bulan"
                value={bulan}
                onChange={(e) => setBulan(Number.parseInt(e.target.value, 10))}
              >
                {NAMA_BULAN.map((nama, idx) => (
                  <option key={nama} value={idx + 1}>
                    {nama}
                  </option>
                ))}
              </Select>
              <Select
                label="Tahun"
                value={tahun}
                onChange={(e) => setTahun(Number.parseInt(e.target.value, 10))}
              >
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {monthly?.isInProgress && (
                <GenericBadge tone="warning" icon="clock" text="Belum selesai" />
              )}
              {monthly && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => exportMonthlyReportExcel(monthly, user?.role)}
                  >
                    <FileSpreadsheet className="h-4 w-4 text-success-700" aria-hidden="true" />
                    <span>Ekspor Excel</span>
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => exportMonthlyReportPdf(monthly, storeName, user?.role)}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Ekspor PDF</span>
                  </Button>
                </>
              )}
            </div>
          </Card>

          {loadingMonthly && <SkeletonList rows={4} />}
          {errMonthly && (
            <ErrorState
              message={toFriendlyError(errMonthly).message}
              onRetry={() => void refetchMonthly()}
            />
          )}

          {!loadingMonthly && !errMonthly && monthly && monthly.jumlahTransaksi === 0 && (
            <EmptyState
              title={`Belum Ada Penjualan di ${NAMA_BULAN[bulan - 1]} ${tahun}`}
              description="Pilih bulan lain untuk melihat laporan atau tren perbandingan."
              icon={<Calendar className="h-8 w-8" aria-hidden="true" />}
            />
          )}

          {!loadingMonthly && !errMonthly && monthly && monthly.jumlahTransaksi > 0 && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card>
                  <div className="text-sm font-semibold text-text-muted">Omzet Bulanan</div>
                  <div className="mt-1 text-2xl font-extrabold text-primary-700 tabular-nums">
                    {formatRupiah(monthly.omzet)}
                  </div>
                  <div className="mt-1 text-xs text-text-muted">
                    {monthly.jumlahTransaksi} transaksi
                  </div>
                </Card>

                <Card>
                  <div className="text-sm font-semibold text-text-muted">
                    Perbandingan Bulan Lalu
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xl font-extrabold tabular-nums">
                    {monthly.pembandingBulanLalu.selisihNominal > 0 ? (
                      <ArrowUp className="h-5 w-5 text-success-700" aria-hidden="true" />
                    ) : monthly.pembandingBulanLalu.selisihNominal < 0 ? (
                      <ArrowDown className="h-5 w-5 text-danger-700" aria-hidden="true" />
                    ) : (
                      <Minus className="h-5 w-5 text-text-muted" aria-hidden="true" />
                    )}
                    <span
                      className={
                        monthly.pembandingBulanLalu.selisihNominal > 0
                          ? 'text-success-700'
                          : monthly.pembandingBulanLalu.selisihNominal < 0
                            ? 'text-danger-700'
                            : 'text-text'
                      }
                    >
                      {formatRupiah(monthly.pembandingBulanLalu.selisihNominal)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-text-muted">
                    {monthly.pembandingBulanLalu.selisihPersen !== null
                      ? `${monthly.pembandingBulanLalu.selisihPersen >= 0 ? '+' : ''}${monthly.pembandingBulanLalu.selisihPersen}% vs bulan lalu (${formatRupiah(monthly.pembandingBulanLalu.omzetBulanLalu)})`
                      : `Bulan lalu Rp 0`}
                  </div>
                </Card>

                <Card>
                  <div className="text-sm font-semibold text-text-muted">
                    Laba Kotor (Penjualan − Modal)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-success-700 tabular-nums">
                    {formatRupiah(monthly.labaKotor)}
                  </div>
                  <div className="mt-1 text-xs text-text-muted tabular-nums">
                    Modal terjual: {formatRupiah(monthly.totalHargaModal)}
                  </div>
                </Card>

                <Card>
                  <div className="text-sm font-semibold text-text-muted">
                    Total Pembelian (Barang Masuk)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-text tabular-nums">
                    {formatRupiah(monthly.totalPembelian)}
                  </div>
                </Card>
              </div>

              <Card className="p-5">
                <h2 className="text-lg font-bold text-text">Tren Penjualan Harian</h2>
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthly.trenHarian}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                      <XAxis dataKey="hari" />
                      <YAxis tickFormatter={(v: number) => `${Math.round(v / 1000)}rb`} />
                      <Tooltip formatter={(val: number) => formatRupiah(val)} />
                      <Line
                        type="monotone"
                        dataKey="omzet"
                        name="Omzet"
                        stroke="#C2410C"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-0 overflow-x-auto">
                <div className="border-b border-border p-4 font-bold text-lg">
                  Rincian Penjualan per Kategori
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-bg text-text-muted">
                    <tr>
                      <th className="p-3.5">Kategori</th>
                      <th className="p-3.5">Barang Terjual</th>
                      <th className="p-3.5">Omzet</th>
                      <th className="p-3.5">Laba Kotor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {monthly.perKategori.map((c) => (
                      <tr key={c.kategoriId}>
                        <td className="p-3.5 font-bold">{c.kategoriNama}</td>
                        <td className="p-3.5 tabular-nums">{c.qty}</td>
                        <td className="p-3.5 font-bold text-primary-700 tabular-nums">
                          {formatRupiah(c.omzet)}
                        </td>
                        <td className="p-3.5 font-bold text-success-700 tabular-nums">
                          {formatRupiah(c.laba)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}


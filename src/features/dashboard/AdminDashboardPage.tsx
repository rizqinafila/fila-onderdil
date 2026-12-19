import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Clock,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { formatRupiah } from '../../domain/money';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';

export function AdminDashboardPage() {
  const ctx = useServiceContext();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.reports.dashboardAdmin(ctx),
  });

  if (isLoading) return <SkeletonList rows={5} />;
  if (error || !data) {
    return (
      <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Dashboard Admin</h1>
          <p className="text-base text-text-muted">
            Ringkasan toko hari ini: omzet, stok menipis, antrean persetujuan, dan shift aktif.
          </p>
        </div>
        <Link to="/admin/laporan">
          <Button type="button" variant="primary">
            <span>Buka Laporan Lengkap</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-muted">
            <TrendingUp className="h-4 w-4 text-primary-700" aria-hidden="true" />
            <span>Omzet Hari Ini</span>
          </div>
          <div className="text-2xl font-extrabold text-primary-700 tabular-nums">
            {formatRupiah(data.omzetHariIni)}
          </div>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-muted">
            <Receipt className="h-4 w-4 text-primary-700" aria-hidden="true" />
            <span>Jumlah Transaksi Hari Ini</span>
          </div>
          <div className="text-2xl font-extrabold text-text tabular-nums">
            {data.jumlahTransaksiHariIni} transaksi
          </div>
        </Card>

        {/* 1 klik ke daftar barang menipis (Kriteria sukses & FR-012) */}
        <Link to="/admin/stok?tab=daftar&status=menipis" className="block group">
          <Card className="h-full space-y-1 border-warning-700/30 bg-warning-50/50 transition-all group-hover:border-accent-600">
            <div className="flex items-center justify-between text-sm font-bold text-warning-700">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>Stok Menipis / Habis</span>
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold text-warning-700 tabular-nums">
              {data.jumlahBarangMenipis} barang
            </div>
            <div className="text-xs font-semibold text-text-muted">
              Klik untuk melihat & catat Barang Masuk
            </div>
          </Card>
        </Link>

        <Link to="/admin/persetujuan" className="block group">
          <Card className="h-full space-y-1 border-primary-700/20 transition-all group-hover:border-primary-700">
            <div className="flex items-center justify-between text-sm font-bold text-primary-700">
              <span className="flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                <span>Menunggu Persetujuan</span>
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold text-text tabular-nums">
              {data.voidMenungguCount} pengajuan
            </div>
            <div className="text-xs text-text-muted">Batalkan Transaksi / Retur</div>
          </Card>
        </Link>
      </div>

      {/* Grafik Per Jam & Barang Terlaris Hari Ini */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="text-lg font-bold text-text">Penjualan Per Jam Hari Ini</h2>
          {data.perJamHariIni.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Belum Ada Transaksi Hari Ini"
                description="Grafik per jam akan otomatis terisi begitu transaksi pertama selesai."
              />
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.perJamHariIni}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                  <XAxis dataKey="jam" />
                  <YAxis tickFormatter={(v: number) => `${Math.round(v / 1000)}rb`} />
                  <Tooltip formatter={(val: number) => formatRupiah(val)} />
                  <Bar dataKey="omzet" name="Omzet" fill="#0F3D6B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card className="p-5">
            <h2 className="text-lg font-bold text-text">Barang Terlaris Hari Ini</h2>
            {data.terlarisHariIni.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">Belum ada barang terjual hari ini.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {data.terlarisHariIni.map((item, idx) => (
                  <div
                    key={`${item.nama}-${item.varianLabel}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg/50 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-text truncate">
                        {idx + 1}. {item.nama}
                      </div>
                      <div className="text-xs text-text-muted">{item.varianLabel}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-primary-700 tabular-nums">
                        {item.qty} terjual
                      </div>
                      <div className="text-xs text-text-muted tabular-nums">
                        {formatRupiah(item.omzet)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-lg font-bold text-text">
              <Clock className="h-5 w-5 text-primary-700" aria-hidden="true" />
              <h2>Shift Sedang Berjalan</h2>
            </div>
            {data.shiftBerjalan.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                Belum ada kasir yang membuka shift saat ini.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.shiftBerjalan.map((sh) => (
                  <div
                    key={sh.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-bg/50 px-3 py-2.5"
                  >
                    <div>
                      <div className="font-bold text-text">{sh.userName}</div>
                      <div className="text-xs text-text-muted">
                        Buka pukul {new Date(sh.bukaAt).toLocaleTimeString('id-ID')}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-primary-700 tabular-nums">
                      Kas Awal: {formatRupiah(sh.kasAwal)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}


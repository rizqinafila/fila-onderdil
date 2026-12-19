import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '../components/layout/AdminLayout';
import { CashierLayout } from '../components/layout/CashierLayout';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DaftarRestockPage } from '../features/analytics/DaftarRestockPage';
import { DataBarangLakuPage } from '../features/analytics/DataBarangLakuPage';
import { AdminDashboardPage } from '../features/dashboard/AdminDashboardPage';
import { LoginPage } from '../features/login/LoginPage';
import { PembayaranPage } from '../features/payment/PembayaranPage';
import { SuksesPage } from '../features/payment/SuksesPage';
import { DataBarangPage } from '../features/products/DataBarangPage';
import { LaporanPage } from '../features/reports/LaporanPage';
import { MenuPenjualanPage } from '../features/sales/MenuPenjualanPage';
import { PesananTertahanPage } from '../features/sales/PesananTertahanPage';
import { RiwayatHariIniPage } from '../features/sales/RiwayatHariIniPage';
import { JadwalShiftPage } from '../features/schedule/JadwalShiftPage';
import { PengaturanPage } from '../features/settings/PengaturanPage';
import { BukaShiftPage } from '../features/shift/BukaShiftPage';
import { JadwalSayaPage } from '../features/shift/JadwalSayaPage';
import { TutupShiftPage } from '../features/shift/TutupShiftPage';
import { StokPage } from '../features/stock/StokPage';
import { DataPemasokPage } from '../features/suppliers/DataPemasokPage';
import { PenggunaPage } from '../features/users/PenggunaPage';
import { PersetujuanVoidPage } from '../features/voids/PersetujuanVoidPage';
import { useAuthStore } from '../stores/authStore';
import { useShiftStore } from '../stores/shiftStore';

function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg p-4">
        <Card className="max-w-md text-center space-y-4 p-6">
          <h1 className="text-xl font-bold text-danger-700">Akses Ditolak</h1>
          <p className="text-base text-text-muted">
            Anda tidak punya akses ke halaman ini. Halaman ini khusus untuk Admin.
          </p>
          <a href="/kasir">
            <Button type="button" variant="primary" fullWidth>
              Kembali ke Menu Kasir
            </Button>
          </a>
        </Card>
      </div>
    );
  }
  return <>{children}</>;
}

function RequireOpenShift({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const activeShift = useShiftStore((s) => s.activeShift);
  const loading = useShiftStore((s) => s.loading);
  const loadForUser = useShiftStore((s) => s.loadForUser);

  useEffect(() => {
    if (user && !activeShift && !loading) {
      void loadForUser(user.id);
    }
  }, [user, activeShift, loading, loadForUser]);

  if (!user) return <Navigate to="/login" replace />;
  if (!activeShift && !loading) {
    return <Navigate to="/buka-shift" replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  const user = useAuthStore((s) => s.user);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/buka-shift"
        element={
          <RequireAuth>
            <BukaShiftPage />
          </RequireAuth>
        }
      />
      <Route
        path="/tutup-shift"
        element={
          <RequireAuth>
            <TutupShiftPage />
          </RequireAuth>
        }
      />

      {/* Kasir Routes */}
      <Route
        path="/kasir"
        element={
          <RequireOpenShift>
            <CashierLayout />
          </RequireOpenShift>
        }
      >
        <Route index element={<MenuPenjualanPage />} />
        <Route path="pembayaran" element={<PembayaranPage />} />
        <Route path="sukses" element={<SuksesPage />} />
        <Route path="tertahan" element={<PesananTertahanPage />} />
        <Route path="riwayat" element={<RiwayatHariIniPage />} />
        <Route path="jadwal" element={<JadwalSayaPage />} />
      </Route>

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="barang" element={<DataBarangPage />} />
        <Route path="stok" element={<StokPage />} />
        <Route path="laporan" element={<LaporanPage />} />
        <Route path="barang-laku" element={<DataBarangLakuPage />} />
        <Route path="restock" element={<DaftarRestockPage />} />
        <Route path="pemasok" element={<DataPemasokPage />} />
        <Route path="jadwal" element={<JadwalShiftPage />} />
        <Route path="persetujuan" element={<PersetujuanVoidPage />} />
        <Route path="pengguna" element={<PenggunaPage />} />
        <Route path="pengaturan" element={<PengaturanPage />} />
      </Route>

      <Route
        path="*"
        element={
          <Navigate
            to={!user ? '/login' : user.role === 'admin' ? '/admin' : '/kasir'}
            replace
          />
        }
      />
    </Routes>
  );
}


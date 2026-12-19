import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bike,
  Boxes,
  CalendarRange,
  CheckSquare,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { useShiftStore } from '../../stores/shiftStore';
import { CoachmarkTour } from '../feedback/CoachmarkTour';
import { Button } from '../ui/Button';
import { StatusBar } from './StatusBar';

export function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const clearShift = useShiftStore((s) => s.clearShift);
  const navigate = useNavigate();
  const ctx = useServiceContext();

  const { data: waitingVoids = [] } = useQuery({
    queryKey: ['void-waiting-count'],
    queryFn: () => api.voids.listMenunggu(ctx),
    enabled: user?.role === 'admin',
    refetchInterval: 15000,
  });

  const navItems = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/barang', label: 'Data Barang', icon: Package },
    { to: '/admin/stok', label: 'Stok & Masuk', icon: Boxes },
    { to: '/admin/laporan', label: 'Laporan', icon: FileSpreadsheet },
    { to: '/admin/barang-laku', label: 'Barang Laku', icon: BarChart3 },
    { to: '/admin/restock', label: 'Perlu Restok', icon: ShoppingBag },
    { to: '/admin/pemasok', label: 'Data Pemasok', icon: Truck },
    { to: '/admin/jadwal', label: 'Jadwal Shift', icon: CalendarRange },
    {
      to: '/admin/persetujuan',
      label: 'Persetujuan',
      icon: CheckSquare,
      badge: waitingVoids.length,
    },
    { to: '/admin/pengguna', label: 'Pengguna & Log', icon: Users },
    { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
  ];

  const handleLogout = () => {
    clearShift();
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <div className="sticky top-0 z-30">
        <StatusBar tourKey="admin" sticky={false} />

        {/* Mobile / Tablet Admin Header */}
        <header className="flex items-center justify-between border-b border-border bg-primary-700 px-4 py-3 text-white lg:hidden">
          <div className="flex items-center gap-2">
            <Bike className="h-6 w-6" aria-hidden="true" />
            <span className="text-lg font-extrabold">KasirSepeda Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/kasir">
              <Button
                type="button"
                variant="outline"
                className="!min-h-[44px] !bg-white/10 !text-white !border-white/30"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                <span>Kasir</span>
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Buka menu admin"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-white/15"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <nav
            aria-label="Menu Admin Seluler"
            className="max-h-[calc(100vh-120px)] overflow-y-auto border-b border-border bg-surface p-3 grid grid-cols-2 gap-2 lg:hidden"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      'flex min-h-[48px] items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold',
                      isActive ? 'bg-primary-700 text-white' : 'bg-bg text-text',
                    )
                  }
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-accent-600 px-2 py-0.5 text-xs font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="col-span-2"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Keluar</span>
            </Button>
          </nav>
        )}
      </div>

      <div className="flex flex-1">
        {/* Desktop Sidebar (> 1024px) */}
        <aside className="hidden lg:flex lg:sticky lg:top-[57px] lg:h-[calc(100vh-57px)] lg:self-start w-64 shrink-0 flex-col border-r border-border bg-surface">
          <div className="flex shrink-0 items-center gap-3 bg-primary-700 px-4 py-4 text-white">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <Bike className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-lg font-extrabold leading-tight">KasirSepeda</div>
              <div className="text-xs text-white/80">Admin • {user?.nama}</div>
            </div>
          </div>

          <nav aria-label="Navigasi Admin" className="flex-1 space-y-1 p-3 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    clsx(
                      'flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-primary-700 text-white'
                        : 'text-text hover:bg-primary-50',
                    )
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-accent-600 px-2 py-0.5 text-xs font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="shrink-0 space-y-2 border-t border-border p-3">
            <Link to="/kasir" className="block">
              <Button type="button" variant="secondary" fullWidth>
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                <span>Buka Mode Kasir</span>
              </Button>
            </Link>
            <Button type="button" variant="outline" fullWidth onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Keluar</span>
            </Button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>

      <CoachmarkTour tourKey="admin" autoShow />
    </div>
  );
}


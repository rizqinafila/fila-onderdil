import {
  Bike,
  CalendarDays,
  History,
  LayoutDashboard,
  LogOut,
  PauseCircle,
  ShoppingCart,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useShiftStore } from '../../stores/shiftStore';
import { CoachmarkTour } from '../feedback/CoachmarkTour';
import { Button } from '../ui/Button';
import { StatusBar } from './StatusBar';

export function CashierLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const activeShift = useShiftStore((s) => s.activeShift);
  const clearShift = useShiftStore((s) => s.clearShift);
  const navigate = useNavigate();

  const navItems = [
    { to: '/kasir', label: 'Penjualan', icon: ShoppingCart, end: true },
    { to: '/kasir/tertahan', label: 'Tertahan', icon: PauseCircle },
    { to: '/kasir/riwayat', label: 'Riwayat', icon: History },
    { to: '/kasir/jadwal', label: 'Jadwal Saya', icon: CalendarDays },
  ];

  const handleCloseShiftOrLogout = () => {
    if (activeShift) {
      navigate('/tutup-shift');
    } else {
      clearShift();
      logout();
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text pb-20 sm:pb-0">
      <div className="sticky top-0 z-30">
        <StatusBar tourKey="kasir" sticky={false} />

        <header className="bg-primary-700 text-white shadow-sm">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <Bike className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="text-lg font-extrabold leading-tight">KasirSepeda</div>
                <div className="text-xs text-white/80">
                  Kasir: {user?.nama ?? '-'} {activeShift ? '• Shift Aktif' : ''}
                </div>
              </div>
            </div>

            <nav aria-label="Navigasi Kasir" className="hidden sm:flex items-center gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      clsx(
                        'inline-flex min-h-[48px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                        isActive ? 'bg-white text-primary-700' : 'text-white/90 hover:bg-white/15',
                      )
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              {user?.role === 'admin' && (
                <Link to="/admin">
                  <Button
                    type="button"
                    variant="outline"
                    className="!min-h-[44px] !bg-white/10 !text-white !border-white/30 hover:!bg-white/20"
                  >
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    <span>Mode Admin</span>
                  </Button>
                </Link>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseShiftOrLogout}
                className="!min-h-[44px] !bg-white !text-primary-700 !border-transparent hover:!bg-primary-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{activeShift ? 'Tutup Shift' : 'Keluar'}</span>
              </Button>
            </div>
          </div>
        </header>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav (< 640px) */}
      <nav
        aria-label="Navigasi Bawah Kasir"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-surface px-2 py-1.5 sm:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold',
                  isActive ? 'text-accent-600 bg-accent-50' : 'text-text-muted',
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <CoachmarkTour tourKey="kasir" autoShow />
    </div>
  );
}


import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { SessionExpiredModal } from './components/layout/SessionExpiredModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppRoutes } from './app/router';
import { api } from './services/mockAdapter';
import { useAuthStore } from './stores/authStore';
import { useCartStore } from './stores/cartStore';
import { useOfflineStore } from './stores/offlineStore';
import { useUiStore } from './stores/uiStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
    },
  },
});

export function App() {
  const theme = useUiStore((s) => s.theme);
  const hydrateCart = useCartStore((s) => s.hydrate);
  const setBrowserOnline = useOfflineStore((s) => s.setBrowserOnline);
  const user = useAuthStore((s) => s.user);
  const sessionExpiresAt = useAuthStore((s) => s.sessionExpiresAt);
  const markSessionExpired = useAuthStore((s) => s.markSessionExpired);
  const touchActivity = useAuthStore((s) => s.touchActivity);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    void api.ensureSeeded();
    void hydrateCart();
  }, [hydrateCart]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setBrowserOnline]);

  // Idle session expiration watcher (Blueprint Section 17: 30 menit tidak aktif)
  useEffect(() => {
    if (!user) return;
    const onActivity = () => touchActivity();
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });

    const interval = setInterval(() => {
      if (sessionExpiresAt && Date.now() > Date.parse(sessionExpiresAt)) {
        markSessionExpired();
      }
    }, 30_000);

    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      clearInterval(interval);
    };
  }, [user, sessionExpiresAt, markSessionExpired, touchActivity]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
          <SessionExpiredModal />
          <ToastContainer />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;


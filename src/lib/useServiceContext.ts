import { useMemo } from 'react';
import type { ServiceContext } from '../services/contracts';
import { useAuthStore } from '../stores/authStore';
import { useOfflineStore } from '../stores/offlineStore';
import { useUiStore } from '../stores/uiStore';

export function useServiceContext(): ServiceContext {
  const user = useAuthStore((s) => s.user);
  const browserOnline = useOfflineStore((s) => s.browserOnline);
  const devFlags = useUiStore((s) => s.devFlags);

  return useMemo(
    () => ({
      actorUserId: user?.id,
      actorRole: user?.role,
      actorName: user?.nama,
      isOffline: !browserOnline || devFlags.simulateOffline,
      simulateLatency: devFlags.simulateLatency,
      simulateError: devFlags.simulateError,
      simulateQrisFail: devFlags.simulateQrisFail,
      simulateTransferFail: devFlags.simulateTransferFail,
    }),
    [
      user?.id,
      user?.role,
      user?.nama,
      browserOnline,
      devFlags.simulateOffline,
      devFlags.simulateLatency,
      devFlags.simulateError,
      devFlags.simulateQrisFail,
      devFlags.simulateTransferFail,
    ],
  );
}


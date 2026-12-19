import { create } from 'zustand';
import { api } from '../services/mockAdapter';
import type { ServiceContext } from '../services/contracts';

export type NetworkVisualStatus = 'online' | 'offline' | 'sinkron' | 'gagal';

interface OfflineState {
  browserOnline: boolean;
  syncStatus: NetworkVisualStatus;
  pendingCount: number;
  setBrowserOnline: (online: boolean) => void;
  refreshPendingCount: () => Promise<void>;
  syncNow: (ctx: ServiceContext, forceOffline?: boolean) => Promise<void>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  syncStatus: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online',
  pendingCount: 0,

  setBrowserOnline: (online) =>
    set((s) => ({
      browserOnline: online,
      syncStatus: !online ? 'offline' : s.syncStatus === 'offline' ? 'online' : s.syncStatus,
    })),

  refreshPendingCount: async () => {
    try {
      const count = await api.sync.pendingCount();
      set({ pendingCount: count });
    } catch {
      // ignore
    }
  },

  syncNow: async (ctx, forceOffline = false) => {
    const effectiveOffline = forceOffline || !get().browserOnline;
    if (effectiveOffline) {
      const count = await api.sync.pendingCount();
      set({ syncStatus: 'offline', pendingCount: count });
      return;
    }

    const pending = await api.sync.pendingCount();
    if (pending === 0) {
      set({ syncStatus: 'online', pendingCount: 0 });
      return;
    }

    set({ syncStatus: 'sinkron' });
    const res = await api.sync.flush({ ...ctx, isOffline: false });
    const left = await api.sync.pendingCount();
    set({
      pendingCount: left,
      syncStatus: res.status === 'gagal' ? 'gagal' : 'online',
    });
  },
}));


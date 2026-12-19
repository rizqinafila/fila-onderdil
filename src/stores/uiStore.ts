import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface ToastItem {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

export interface DevFlags {
  simulateOffline: boolean;
  simulateLatency: boolean;
  simulateError: boolean;
  simulateQrisFail: boolean;
  simulateTransferFail: boolean;
}

interface UiState {
  theme: 'light' | 'dark';
  seenCoachmarks: Record<string, boolean>;
  activeCoachmarkKey: string | null;
  devFlags: DevFlags;
  toasts: ToastItem[];
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  markCoachmarkSeen: (key: string) => void;
  openCoachmark: (key: string) => void;
  closeCoachmark: () => void;
  setDevFlag: <K extends keyof DevFlags>(key: K, value: DevFlags[K]) => void;
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      seenCoachmarks: {},
      activeCoachmarkKey: null,
      devFlags: {
        simulateOffline: false,
        simulateLatency: false,
        simulateError: false,
        simulateQrisFail: false,
        simulateTransferFail: false,
      },
      toasts: [],

      toggleTheme: () => {
        const next = get().theme === 'light' ? 'dark' : 'light';
        if (typeof document !== 'undefined') {
          document.documentElement.setAttribute('data-theme', next);
        }
        set({ theme: next });
      },

      setTheme: (theme) => {
        if (typeof document !== 'undefined') {
          document.documentElement.setAttribute('data-theme', theme);
        }
        set({ theme });
      },

      markCoachmarkSeen: (key) =>
        set((s) => ({
          seenCoachmarks: { ...s.seenCoachmarks, [key]: true },
          activeCoachmarkKey: s.activeCoachmarkKey === key ? null : s.activeCoachmarkKey,
        })),

      openCoachmark: (key) => set({ activeCoachmarkKey: key }),
      closeCoachmark: () => set({ activeCoachmarkKey: null }),

      setDevFlag: (key, value) =>
        set((s) => ({
          devFlags: { ...s.devFlags, [key]: value },
        })),

      pushToast: (type, message) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, type, message }] }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 4200);
      },

      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'kasir-sepeda-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        seenCoachmarks: s.seenCoachmarks,
        devFlags: s.devFlags,
      }),
    },
  ),
);


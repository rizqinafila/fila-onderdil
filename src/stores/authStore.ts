import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { JadwalShift, UserPublic } from '../domain/types';
import { SESSION_TIMEOUT_MINUTES } from '../lib/constants';

interface AuthState {
  user: UserPublic | null;
  sessionToken: string | null;
  sessionExpiresAt: string | null;
  sessionExpired: boolean;
  todaySchedule: JadwalShift | null;
  outsideScheduleConfirmed: boolean;
  setSession: (params: {
    user: UserPublic;
    token: string;
    expiresAt: string;
    todaySchedule: JadwalShift | null;
  }) => void;
  confirmOutsideSchedule: () => void;
  touchActivity: () => void;
  markSessionExpired: () => void;
  reauthenticate: (token: string, expiresAt: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      sessionToken: null,
      sessionExpiresAt: null,
      sessionExpired: false,
      todaySchedule: null,
      outsideScheduleConfirmed: false,

      setSession: ({ user, token, expiresAt, todaySchedule }) =>
        set({
          user,
          sessionToken: token,
          sessionExpiresAt: expiresAt,
          sessionExpired: false,
          todaySchedule,
          outsideScheduleConfirmed: true,
        }),

      confirmOutsideSchedule: () => set({ outsideScheduleConfirmed: true }),

      touchActivity: () => {
        const { user, sessionExpired } = get();
        if (!user || sessionExpired) return;
        const expiresAt = new Date(
          Date.now() + SESSION_TIMEOUT_MINUTES * 60 * 1000,
        ).toISOString();
        set({ sessionExpiresAt: expiresAt });
      },

      markSessionExpired: () => set({ sessionExpired: true }),

      reauthenticate: (token, expiresAt) =>
        set({
          sessionToken: token,
          sessionExpiresAt: expiresAt,
          sessionExpired: false,
        }),

      logout: () =>
        set({
          user: null,
          sessionToken: null,
          sessionExpiresAt: null,
          sessionExpired: false,
          todaySchedule: null,
          outsideScheduleConfirmed: false,
        }),
    }),
    {
      name: 'kasir-sepeda-auth',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);


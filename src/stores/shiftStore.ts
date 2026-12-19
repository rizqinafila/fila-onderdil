import { create } from 'zustand';
import type { Shift } from '../domain/types';
import { api } from '../services/mockAdapter';

interface ShiftState {
  activeShift: Shift | null;
  loading: boolean;
  loadForUser: (userId: string) => Promise<Shift | null>;
  setActiveShift: (shift: Shift | null) => void;
  clearShift: () => void;
}

export const useShiftStore = create<ShiftState>((set) => ({
  activeShift: null,
  loading: false,

  loadForUser: async (userId: string) => {
    set({ loading: true });
    try {
      const shift = await api.shift.aktifUntuk(userId);
      set({ activeShift: shift, loading: false });
      return shift;
    } catch {
      set({ loading: false });
      return null;
    }
  },

  setActiveShift: (shift) => set({ activeShift: shift }),
  clearShift: () => set({ activeShift: null }),
}));


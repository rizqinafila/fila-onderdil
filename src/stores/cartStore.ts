import { create } from 'zustand';
import type { CartItem, DiscountInput, HeldOrder } from '../domain/types';
import { db } from '../services/db';

interface CartState {
  items: CartItem[];
  diskon: DiscountInput;
  catatan: string;
  pelanggan: string;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addItem: (item: Omit<CartItem, 'qty'>, qty?: number) => { ok: boolean; error?: string };
  updateQty: (varianId: string, qty: number, allowOverride?: boolean) => { ok: boolean; error?: string };
  removeItem: (varianId: string) => void;
  setDiscount: (diskon: DiscountInput) => void;
  setCatatan: (catatan: string) => void;
  setPelanggan: (pelanggan: string) => void;
  loadFromHeldOrder: (order: HeldOrder) => void;
  clearCart: () => void;
}

function persistCartDraft(state: Pick<CartState, 'items' | 'diskon' | 'catatan' | 'pelanggan'>) {
  void db.cartDraft
    .put({
      id: 'active',
      items: state.items,
      diskon: state.diskon,
      catatan: state.catatan,
      pelanggan: state.pelanggan,
      updatedAt: new Date().toISOString(),
    })
    .catch(() => {});
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  diskon: { type: 'nominal', value: 0 },
  catatan: '',
  pelanggan: '',
  hydrated: false,

  hydrate: async () => {
    try {
      const draft = await db.cartDraft.get('active');
      if (draft) {
        set({
          items: draft.items ?? [],
          diskon: draft.diskon ?? { type: 'nominal', value: 0 },
          catatan: draft.catatan ?? '',
          pelanggan: draft.pelanggan ?? '',
          hydrated: true,
        });
        return;
      }
    } catch {
      // ignore IndexedDB unavailability
    }
    set({ hydrated: true });
  },

  addItem: (incoming, qty = 1) => {
    const cleanQty = Math.max(1, Math.floor(qty));
    const current = get().items;
    const idx = current.findIndex((i) => i.varianId === incoming.varianId);

    const allowOverride = Boolean(incoming.overrideAdminId);
    if (idx >= 0) {
      const existing = current[idx];
      const nextQty = existing.qty + cleanQty;
      if (!allowOverride && !existing.overrideAdminId && nextQty > existing.stokTersedia) {
        return {
          ok: false,
          error: `Stok tinggal ${existing.stokTersedia}. Kurangi jumlah.`,
        };
      }
      const nextItems = current.map((it, i) =>
        i === idx
          ? {
              ...it,
              qty: nextQty,
              overrideAdminId: incoming.overrideAdminId ?? it.overrideAdminId,
            }
          : it,
      );
      set({ items: nextItems });
      persistCartDraft({ ...get(), items: nextItems });
      return { ok: true };
    }

    if (!allowOverride && incoming.stokTersedia <= 0) {
      return { ok: false, error: 'Stok habis. Minta izin admin untuk melanjutkan.' };
    }
    if (!allowOverride && cleanQty > incoming.stokTersedia) {
      return {
        ok: false,
        error: `Stok tinggal ${incoming.stokTersedia}. Kurangi jumlah.`,
      };
    }

    const nextItems = [...current, { ...incoming, qty: cleanQty }];
    set({ items: nextItems });
    persistCartDraft({ ...get(), items: nextItems });
    return { ok: true };
  },

  updateQty: (varianId, qty, allowOverride = false) => {
    const cleanQty = Math.floor(qty);
    if (!Number.isFinite(cleanQty) || cleanQty < 1) {
      return { ok: false, error: 'Jumlah harus angka minimal 1.' };
    }
    const current = get().items;
    const target = current.find((i) => i.varianId === varianId);
    if (!target) return { ok: false, error: 'Barang tidak ada di keranjang.' };

    if (!allowOverride && !target.overrideAdminId && cleanQty > target.stokTersedia) {
      return {
        ok: false,
        error: `Stok tinggal ${target.stokTersedia}. Kurangi jumlah.`,
      };
    }

    const nextItems = current.map((i) => (i.varianId === varianId ? { ...i, qty: cleanQty } : i));
    set({ items: nextItems });
    persistCartDraft({ ...get(), items: nextItems });
    return { ok: true };
  },

  removeItem: (varianId) => {
    const nextItems = get().items.filter((i) => i.varianId !== varianId);
    set({ items: nextItems });
    persistCartDraft({ ...get(), items: nextItems });
  },

  setDiscount: (diskon) => {
    set({ diskon });
    persistCartDraft({ ...get(), diskon });
  },

  setCatatan: (catatan) => {
    set({ catatan });
    persistCartDraft({ ...get(), catatan });
  },

  setPelanggan: (pelanggan) => {
    set({ pelanggan });
    persistCartDraft({ ...get(), pelanggan });
  },

  loadFromHeldOrder: (order) => {
    const nextState = {
      items: order.items,
      diskon: order.diskon,
      catatan: order.catatan ?? '',
      pelanggan: order.pelanggan ?? '',
    };
    set(nextState);
    persistCartDraft(nextState);
  },

  clearCart: () => {
    const empty = {
      items: [],
      diskon: { type: 'nominal' as const, value: 0 },
      catatan: '',
      pelanggan: '',
    };
    set(empty);
    persistCartDraft(empty);
  },
}));


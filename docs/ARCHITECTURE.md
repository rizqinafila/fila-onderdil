# Arsitektur Sistem — KasirSepeda

## 1. Pemisahan 3 Lapisan

```text
UI (src/features/, src/components/)
   └─ State & Query (src/stores/, TanStack Query)
        └─ Domain Logic Murni (src/domain/)  <-- Tanpa import React, diuji penuh Vitest
             └─ Service Interface (src/services/contracts.ts)
                  └─ MockServiceAdapter + Dexie IndexedDB (src/services/mockAdapter.ts)
                     [Siap diganti HttpServiceAdapter saat backend tersedia]
```

## 2. Direktori Utama

- `src/domain/` — Fungsi murni untuk uang Rupiah integer (`money.ts`), keranjang & grosir (`cart.ts`), status stok (`stock.ts`), shift & pecahan kas (`shift.ts`), mesin status login (`pin.ts`), mesin status pembayaran (`payment.ts`), jadwal & deteksi bentrok (`schedule.ts`), laporan harian/bulanan & barang tidak laku (`reports.ts`), rekomendasi restok (`restock.ts`), efek void/retur (`voidRetur.ts`), dan parser CSV (`csvImport.ts`).
- `src/services/` — Kontrak service (`contracts.ts`), database lokal Dexie (`db.ts`), generator data contoh realistis 90 hari (`seed.ts`), implementasi `MockServiceAdapter` dengan penjagaan RBAC (`mockAdapter.ts`), ekspor PDF/Excel (`exportService.ts`), dan simulasi hash PIN (`crypto.ts`).
- `src/stores/` — State frontend:
  - `authStore.ts` (`sessionStorage`): sesi pengguna aktif, jadwal hari ini, status kedaluwarsa sesi.
  - `shiftStore.ts` (`IndexedDB` via `ShiftService`): shift aktif pengguna.
  - `cartStore.ts` (`IndexedDB` `cartDraft`): item keranjang, diskon, pelanggan, catatan (aman saat refresh).
  - `offlineStore.ts`: status jaringan (`online`/`offline`/`sinkron`/`gagal`) dan jumlah antrean.
  - `uiStore.ts` (`localStorage`): tema terang/gelap, toast, flag simulasi dev.

## 3. Cara Mengganti ke Backend Asli

1. Buat `src/services/httpAdapter.ts` yang mengimplementasikan seluruh interface di `src/services/contracts.ts`.
2. Petakan setiap metode ke endpoint REST/GraphQL server dengan token sesi `Authorization` di header HTTP.
3. Ganti ekspor `api` atau pilih adapter berdasarkan environment variable di `src/services/mockAdapter.ts` tanpa mengubah komponen UI maupun fungsi di `src/domain/`.


# KasirSepeda — Web Kasir & Admin Toko Onderdil Sepeda

Aplikasi web **KasirSepeda** (Projek UAS) untuk pengelolaan penjualan kasir dan administrasi stok/laporan toko onderdil sepeda, dibangun berdasarkan `blueprint-kasir-admin-toko-onderdil-sepeda.md`.

> **Catatan Jujur (Simulasi Frontend):** Proyek ini berfokus pada tampilan (UI/UX) dan logika front end. Belum ada backend, database server, payment gateway, maupun perangkat printer thermal asli. Seluruh data disimpan secara lokal di browser menggunakan IndexedDB (Dexie).

## Cara Menjalankan

```bash
npm install
npm run dev
```

Perintah verifikasi kualitas:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm test            # Vitest (unit, komponen, alur layanan, aksesibilitas axe-core)
npm run build       # Build statis Vite ke dist/
```

## Akun Demo Simulasi

| Nama | Username | Kata Sandi | Peran | Catatan |
|---|---|---|---|---|
| **Nafila (Admin)** | `nafila` | `admin123` | Admin / Pemilik | Otomatis masuk ke Dashboard Admin |
| **Budi Santoso** | `budi` | `kasir123` | Kasir | Jadwal Shift Pagi (08:00–14:00) |
| **Siti Rahmawati** | `siti` | `kasir123` | Kasir | Jadwal Shift Siang (13:00–19:00) |
| **Pak Hendra** | `hendra` | `kasir123` | Kasir | Sengaja tidak punya jadwal hari ini (uji peringatan luar jadwal) |

## Daftar Fitur yang Disimulasikan

1. **Autentikasi Username & Kata Sandi:** Hash SHA-256 + salt di sisi klien (`src/services/crypto.ts`), penguncian 15 menit setelah 5× salah kata sandi, kedaluwarsa sesi 30 menit tidak aktif, serta pengarahan otomatis ke menu Admin atau Kasir sesuai peran akun.
2. **Persetujuan Pembuatan Akun via OTP Email Pemilik Toko (Simulasi):** Setiap pendaftaran akun baru (dari layar Login maupun Manajemen Pengguna Admin) mengirim kode OTP 6 digit ke `emailPemilik` (`pemilik@tokosepedamajujaya.id` — dapat diubah di Pengaturan Toko). Karena belum ada server SMTP, kotak masuk email pemilik toko ditampilkan sebagai simulasi pratinjau di layar.
2. **Pembayaran QRIS & Transfer:** QR contoh + simulasi status Menunggu / Berhasil / Gagal (dapat dipicu lewat **Simulasi Dev** di bilah atas).
3. **Cetak Struk Thermal 58 mm & WhatsApp:** Pratinjau struk 58 mm + `window.print()`, serta tautan `https://wa.me/...` terisi otomatis.
4. **Mode Offline & Antrean Sinkronisasi:** Toggle simulasi offline atau putus jaringan browser; transaksi tersimpan lokal berlabel *Belum tersinkron* dan otomatis tersinkron saat kembali terhubung.
5. **Latensi & Error Terkontrol:** Panel **Simulasi Dev** (hanya aktif di mode `development`) menyediakan toggle latensi 150–400 ms, error layanan, gagal QRIS, uji sesi habis, impor katalog CSV, dan reset data contoh.

## Dokumentasi Lengkap

- [Arsitektur Sistem](docs/ARCHITECTURE.md)
- [Keputusan & Asumsi (Q-001..Q-007)](docs/DECISIONS.md)
- [Perbandingan Referensi POS](docs/REFERENSI.md)
- [Panduan Desain & Istilah](docs/STYLEGUIDE.md)
- [Keamanan & Rencana Backend](docs/SECURITY.md)
- [Catatan Perubahan](docs/CHANGELOG.md)
- [Panduan Serah Terima (Handoff)](docs/HANDOFF.md)


# Catatan Perubahan (`CHANGELOG.md`)

## [0.5.0] — 2026-12-12
### Diubah & Ditambahkan
- **Simulasi QRIS & Transfer Berhasil/Tidak Berhasil:** Menambahkan kontrol simulasi langsung untuk **QRIS** (`Simulasi QRIS Berhasil` / `Simulasi QRIS Tidak Berhasil`) dan **Transfer / E-Wallet** (`Simulasi Transfer Berhasil` / `Simulasi Transfer Tidak Berhasil`) di [`PembayaranPage.tsx`](file:///d:/Semester%205/SMI/Projek%20UAS/src/features/payment/PembayaranPage.tsx), kode error `TRANSFER_GAGAL`, state `transfer_failed` pada `paymentReducer`, serta toggle `Simulasikan Gagal Bayar Transfer` di [`DevToolsDrawer.tsx`](file:///d:/Semester%205/SMI/Projek%20UAS/src/components/dev/DevToolsDrawer.tsx).
- **Tombol Aktif & Nonaktif Pemasok:** Menambahkan `SupplierService.toggleAktif` (`contracts.ts` & `mockAdapter.ts`), lencana status **Aktif/Nonaktif** serta tombol **Nonaktifkan / Aktifkan** + modal konfirmasi di [`DataPemasokPage.tsx`](file:///d:/Semester%205/SMI/Projek%20UAS/src/features/suppliers/DataPemasokPage.tsx), penyaringan pemasok nonaktif pada pilihan **Barang Masuk** di `StokPage.tsx`, dan validasi penolakan Barang Masuk untuk pemasok nonaktif.
- **Pembuatan Akun Khusus Kasir:** Menghapus opsi peran **Admin / Pemilik** pada formulir **Tambah Akun Baru** (`LoginPage.tsx`) dan **Tambah Akun Kasir Baru** (`PenggunaPage.tsx`), serta mengunci peran pembuatan akun menjadi `'kasir'` pada `AuthService` dan `UserService`.
- **Email Kasir & OTP Lupa Sandi ke Email Kasir:** Menambahkan field `email` wajib saat mendaftar/membuat akun kasir (`User.email`, Dexie v4, dan migrasi email default akun demo di `seed.ts`). Pengiriman OTP saat **Lupa Kata Sandi?** kini dikirim (simulasi) ke email akun/kasir yang bersangkutan, bukan ke email pemilik toko/admin.

## [0.4.0] — 2026-11-28
### Diperbaiki & Ditambahkan
- **Navbar Sticky Kasir & Admin:** Menjaga bilah navigasi tetap tersemat saat scroll di `CashierLayout` (status bar + navbar Kasir terpadu), `AdminLayout` (sidebar desktop sticky & header/menu seluler sticky), serta menyesuaikan offset sticky `CartPanel` agar panel keranjang tetap rapi di bawah navbar Kasir.
- **Lupa Kata Sandi dengan OTP Pemilik Toko:** Menambahkan fitur **Lupa Kata Sandi?** pada `LoginPage.tsx`, kontrak `AuthService` (`requestForgotPasswordOtp`, `confirmForgotPassword`), validasi `purpose: 'lupa_sandi'` di `MockServiceAdapter`, dan perluasan label `OwnerOtpPreviewCard` sehingga pembaruan kata sandi wajib disetujui OTP 6 digit ke email pemilik toko dan membuka kunci akun bila disetujui.

## [0.3.0] — 2026-11-27
### Ditambahkan
- **Gambar Produk pada Seluruh Katalog:** Menambahkan aset gambar produk 1:1 berlatar putih di `public/images/products/` (14 foto studio `.jpg` dan 7 ilustrasi studio `.svg`) beserta pemetaan di `src/lib/productImages.ts` dan migrasi otomatis data IndexedDB yang sudah ada.
- **Persetujuan Pemilik Toko via OTP Email pada Semua Pembuatan Akun:** Menambahkan modul domain murni `src/domain/otp.ts`, tabel Dexie `otpChallenges` (v3), field `emailPemilik` di **Pengaturan Toko**, komponen simulasi kotak masuk email pemilik `OwnerOtpPreviewCard.tsx`, serta alur 2 langkah OTP wajib pada **Tambah Akun Baru** (`LoginPage.tsx`) dan **Tambah Pengguna Baru** (`PenggunaPage.tsx`).

## [0.2.0] — 2026-11-26
### Ditambahkan & Diubah
- **Tambah Akun di Halaman Login:** Menambahkan fitur **Tambah Akun Baru** di layar login (`LoginPage.tsx` dan `AuthService.register`) untuk mendaftarkan akun Kasir atau Admin baru lengkap dengan validasi username unik & konfirmasi kata sandi.
- **Perbaikan Pengecekan Jadwal Shift:** Kasir terjadwal hari ini (`budi`, `siti`) kini dapat masuk kapan saja tanpa peringatan palsu di luar jadwal; peringatan luar jadwal tetap aktif untuk kasir yang tidak terjadwal hari ini (`hendra`).
- **Autentikasi & Layar Login:** Diubah dari pilih kartu karyawan + keypad PIN menjadi form **Username + Kata Sandi** (`LoginPage.tsx`, `SessionExpiredModal.tsx`, `AdminPinOverrideModal.tsx`, `PenggunaPage.tsx`, `MockServiceAdapter.auth`, serta migrasi Dexie v2) sesuai arahan pemilik proyek. Pengarahan halaman otomatis ke **Dashboard Admin** atau **Kasir** berdasarkan peran akun.
- **Tata Letak Keranjang Kasir:** Menematkan ringkasan Total Bayar dan tombol **Lanjut ke Pembayaran** di bagian bawah panel keranjang agar selalu terlihat tanpa harus scroll daftar barang.

## [0.1.0] — 2026-11-24
### Ditambahkan
- **Fondasi Proyek (Fase 0–1):** Setup Vite + React 18 + TypeScript strict, Tailwind CSS dengan token desain WCAG AA (`#0F3D6B` biru tua, `#C2410C` oranye), kamus istilah Bahasa Indonesia, Dexie IndexedDB, kontrak service, `MockServiceAdapter`, dan data contoh realistis (>50 barang lintas 9 kategori, 4 pemasok beralamat lengkap, 4 karyawan, jadwal mingguan, riwayat transaksi 90 hari).
- **Logika Domain Murni (Fase 2):** Implementasi teruji di `src/domain/` untuk uang integer Rupiah, keranjang & harga grosir otomatis, status stok, hitung pecahan kas awal/akhir & selisih kas, mesin status login (5× salah → kunci 15 menit), mesin status pembayaran, validasi bentrok jadwal, laporan harian & bulanan + pembanding bulan lalu, barang tidak laku (>60 hari & proteksi barang baru <60 hari), rekomendasi restok 25% terlaris, serta efek void/retur.
- **Alur Kasir Lengkap (Fase 3–4, 8):** Login pilih kartu karyawan + keypad PIN + peringatan di luar jadwal, Buka Shift dengan kalkulator pecahan kas awal, Menu Penjualan + pencarian cepat/barcode USB, Modal Pilih Varian dengan catatan kompatibilitas, Izin Admin (PIN override) untuk barang habis, Keranjang (grosir, diskon, catatan, Pesanan Tertahan), Pembayaran Tunai/QRIS (beserta layar gagal QRIS)/Transfer, Struk 58 mm & WhatsApp, Riwayat Hari Ini + pengajuan Batalkan Transaksi/Retur, Jadwal Saya, dan Tutup Shift + selisih kas.
- **Alur Admin Lengkap (Fase 5–8):** Dashboard Admin (1-klik ke Stok Menipis, grafik per jam, antrean persetujuan), Data Barang (CRUD + nonaktif + log perubahan harga), Manajemen Stok (Daftar, Barang Masuk, Koreksi Stok, Riwayat), Data Pemasok + Salin Alamat, Data Barang Laku & Tidak Laku, Daftar Perlu Restok + pesan WhatsApp otomatis + tautan langsung Barang Masuk, Laporan Harian & Bulanan (tab 1 klik, perbandingan bulan lalu, laba kotor, ekspor PDF & Excel), Jadwal Shift kalender mingguan anti-bentrok, Persetujuan Batalkan Transaksi/Retur (termasuk pilihan Kembalikan ke Stok vs Barang Rusak), Manajemen Pengguna & Log Aktivitas, dan Pengaturan Toko.
- **Kualitas & Operasional (Fase 9–10):** Simulasi mode offline + antrean sinkronisasi, coachmark tips pertama kali, panel Simulasi Dev + impor katalog CSV, mode gelap opsional, unit test, uji komponen & aksesibilitas `axe-core`, serta dokumentasi lengkap.


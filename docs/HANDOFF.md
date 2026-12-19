# Panduan Serah Terima Developer (`HANDOFF.md`)

Dokumen ini merangkum spesifikasi teknis, daftar layar, state interaksi, dan kesiapan kualitas untuk pengembang maupun penilaian UAS.

## 1. Peta Layar (Screen Inventory)

| ID | Rute | Komponen | State yang Didukung |
|---|---|---|---|
| S-A1 | `/login` | `LoginPage` | Input Username & Kata Sandi (lihat/sembunyikan sandi), Salah sandi (sisa percobaan), Terkunci 15 menit (hitung mundur), Di luar jadwal (konfirmasi), Pengarahan otomatis Admin vs Kasir |
| S-A2 | `/buka-shift` | `BukaShiftPage` | Pecahan vs Total langsung, Kas Awal Rp 0 (konfirmasi), Shift sudah terbuka |
| S-A3 | `/tutup-shift` | `TutupShiftPage` | Memuat, Terisi, Peringatan pesanan tertahan/offline, Selisih Lebih/Kurang/Pas |
| S-B1 | `/kasir` | `MenuPenjualanPage` | Memuat, Terisi, Kosong, Error, Barcode tidak dikenal, Stok Menipis/Habis |
| S-B2 | Modal | `VarianModal` | Belum memilih (tombol nonaktif), Varian habis (izin admin) |
| S-B3 | Panel | `CartPanel` | Kosong, Terisi, Harga grosir otomatis, Stok kurang, Konfirmasi hapus |
| S-B4 | `/kasir/pembayaran` | `PembayaranPage` | Tunai (nominal cepat & kurang bayar), QRIS (menunggu/gagal), Transfer, Offline |
| S-B5 | `/kasir/sukses` | `SuksesPage` | Ringkasan, Pratinjau Struk 58 mm, Kirim WhatsApp, Transaksi Baru |
| S-B6 | `/kasir/tertahan` | `PesananTertahanPage` | Memuat, Kosong, Terisi, Konfirmasi hapus |
| S-B7 | `/kasir/riwayat` | `RiwayatHariIniPage` | Memuat, Kosong, Terisi, Status pengajuan, Modal ajukan batal/retur |
| S-B8 | `/kasir/jadwal` | `JadwalSayaPage` | Memuat, Kosong, Terisi (read-only) |
| S-C1 | `/admin` | `AdminDashboardPage` | Memuat, Error, KPI, 1-klik Stok Menipis, Grafik per jam, Shift berjalan |
| S-C2 | `/admin/barang` | `DataBarangPage` | Memuat, Kosong, Terisi, Validasi form, Konfirmasi ubah harga & nonaktif |
| S-C3 | `/admin/stok` | `StokPage` | Daftar Stok, Barang Masuk, Koreksi Stok (tolak negatif), Riwayat Stok |
| S-C4/5 | `/admin/laporan` | `LaporanPage` | Tab Harian \| Bulanan, Bulan kosong, Bulan berjalan ("Belum selesai"), Ekspor PDF/Excel |
| S-C6 | `/admin/barang-laku` | `DataBarangLakuPage` | Terlaris, Kurang Laku, Tidak Laku (>60 hr), Perlu Restok, Aksi WhatsApp |
| S-C7 | `/admin/restock` | `DaftarRestockPage` | Kelompok per pemasok, Saran qty, WA otomatis, Tautan langsung Barang Masuk |
| S-C8 | `/admin/pemasok` | `DataPemasokPage` | Daftar & detail alamat lengkap, Salin Alamat, Validasi WA Indonesia |
| S-C9 | `/admin/jadwal` | `JadwalShiftPage` | Kalender mingguan, Validasi bentrok jadwal |
| S-C10 | `/admin/pengguna` | `PenggunaPage` | CRUD pengguna, Reset PIN, Buka kunci akun, Log Aktivitas |
| S-C11 | `/admin/persetujuan` | `PersetujuanVoidPage` | Antrean menunggu, Setujui (Void vs Retur Kembali/Rusak), Tolak |
| S-C12 | `/admin/pengaturan` | `PengaturanPage` | Identitas toko & struk, Pajak opsional, Metode bayar, Tema |

## 2. Breakpoint Responsif

- **Mobile (`< 640 px`):** Kasir menampilkan navigasi bawah (`bottom nav`), katalog 1 kolom; Admin memakai drawer menu atas.
- **Tablet Landscape (`640–1024 px`):** Layout utama kasir 2 kolom (katalog + keranjang).
- **Desktop (`> 1024 px`):** Admin menampilkan sidebar kiri tetap + area kerja utama; Kasir menampilkan grid katalog 3 kolom + keranjang sticky di kanan.

## 3. Aset & Ikon

- Ikon antarmuka menggunakan `lucide-react` dan **selalu disertai label teks**.
- Seluruh produk memiliki gambar 1:1 berlatar putih di `public/images/products/` (14 foto studio `.jpg` + 7 ilustrasi `.svg` dipetakan lewat `src/lib/productImages.ts`) dengan fallback ikon otomatis di `ProductIllustration.tsx`; mendukung upload foto produk JPG/PNG/WebP hingga 1 MB di halaman Data Barang.


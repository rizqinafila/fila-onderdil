# Panduan Desain & Sistem UI (`STYLEGUIDE.md`)

## 1. Token Warna & Verifikasi Kontras WCAG AA

Semua token didefinisikan di `src/index.css` dan dipetakan di `tailwind.config.js`:

| Token | Nilai Light Mode | Penggunaan | Rasio Kontras (terhadap `#FFFFFF`) |
|---|---|---|---|
| `--color-primary-700` | `#0F3D6B` | Header, navigasi aktif, tombol sekunder | ~10.9:1 (Lulus AAA) |
| `--color-accent-600` | `#C2410C` | **Satu-satunya aksen** tombol utama & sorotan | ~5.0:1 (Lulus AA teks putih) |
| `--color-success-700` | `#15803D` | Status Aman / Berhasil | ~5.1:1 (Lulus AA) |
| `--color-warning-700` | `#B45309` | Status Stok Menipis / Menunggu | ~5.0:1 (Lulus AA) |
| `--color-danger-700` | `#B91C1C` | Status Habis / Gagal | ~6.4:1 (Lulus AA) |
| `--color-text` | `#111827` | Teks utama | ~17.7:1 (Lulus AAA) |
| `--color-text-muted` | `#4B5563` | Keterangan / label sekunder | ~7.5:1 (Lulus AAA) |
| `--color-bg` | `#F6F8FB` | Latar aplikasi | — |

> **Aturan Status:** Status tidak pernah hanya berupa warna; selalu menampilkan **warna + ikon Lucide + teks**.

## 2. Tipografi & Area Sentuh

- Font: `Inter`, sans-serif dengan `tabular-nums` untuk seluruh nominal Rupiah dan angka stok.
- Ukuran minimal: Isi ≥ 16 px (`text-base`), keterangan ≥ 14 px (`text-sm`), judul layar ≥ 24 px (`text-2xl`), total bayar ≥ 32 px (`text-3xl`).
- Area sentuh tombol & input: minimal **48 × 48 px** (`min-h-[48px]`).

## 3. Kamus Istilah Wajib (Bagian 9.4)

| Istilah Teknis (Dilarang di UI) | Istilah UI Wajib |
|---|---|
| SKU | **Kode Barang** |
| Inbound / Goods receipt | **Barang Masuk** |
| Sold / Sales | **Barang Terjual** |
| Stock opname / Adjustment | **Koreksi Stok** |
| Hold order | **Pesanan Tertahan** |
| Void | **Batalkan Transaksi** |
| Cash opening / Float | **Kas Awal** |
| Low stock | **Stok Menipis** |
| Restock / PO | **Perlu Restok** |
| Dead stock | **Barang Tidak Laku** |

## 4. Pola Konsistensi Tombol

- **Satu tombol utama (oranye)** per layar.
- Tombol **Batal / Kembali** selalu di **kiri bawah**; tombol aksi utama di **kanan bawah**.
- Aksi penting (hapus, batalkan transaksi, ubah harga, tutup shift) selalu melalui modal konfirmasi.


# Perbandingan Referensi POS (`REFERENSI.md`)

Sesuai Blueprint Bagian 9.7, berikut adalah perbandingan alur **KasirSepeda** terhadap empat aplikasi POS referensi (*Moka POS, Pawoon, Majoo, Square POS*).

| Referensi POS | Hal yang Dipertahankan | Hal yang Dibuat Berbeda di KasirSepeda |
|---|---|---|
| **Moka POS** | Tata letak kasir 2 kolom (katalog kiri, keranjang kanan), dukungan tombol nominal tunai cepat, dan ringkasan shift sebelum logout. | Login memakai **kartu nama karyawan + keypad PIN** (bukan mengetik email/username); istilah teknis seperti *SKU/Void/Opname* diganti istilah sehari-hari (*Kode Barang, Batalkan Transaksi, Koreksi Stok*). |
| **Pawoon** | Alur bayar linear yang cepat untuk perangkat tablet, dukungan simpan pesanan sementara (*Pesanan Tertahan*), dan mode offline antrean lokal. | Ditambahkan **modal pilih varian dengan catatan kompatibilitas onderdil** (mis. ukuran ban 26/27.5/29, rantai 8–11 speed) agar kasir tidak salah memilih suku cadang. |
| **Majoo** | Kelengkapan modul stok (Barang Masuk, Koreksi Stok) dan laporan harian serta bulanan di sisi admin. | Ditambahkan **hitung pecahan uang kertas/koin** saat Buka Shift (Kas Awal) & Tutup Shift, serta **Daftar Perlu Restok** berbasis 25% barang terlaris + tombol pesan otomatis ke WhatsApp pemasok. |
| **Square POS** | Fokus pada satu tombol aksi utama yang jelas per layar, kartu produk bersih berlatar putih, dan umpan balik status pembayaran yang tegas. | Penekanan pada **aksesibilitas untuk karyawan beragam usia**: font isi ≥ 16 px, area sentuh ≥ 48 px, status selalu berupa **warna + ikon + teks**, serta alur khusus gagal bayar QRIS. |


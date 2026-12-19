# Blueprint — Web Kasir & Admin Toko Onderdil Sepeda

### AI Software Engineering Blueprint (Fokus: Tampilan & Logika Front End)

> **Sumber kebenaran proyek.** Dokumen ini diturunkan dari _Brief UI/UX: Aplikasi Kasir & Admin Toko Onderdil Sepeda_ (Projek UAS) ditambah perbaikan/fitur tambahan dari pemilik proyek (Nafila). Jika ada bagian yang tidak jelas, **tanyakan dulu sebelum menulis kode**. Hal yang belum diputuskan ditandai `TBD`.

---

## Peta Struktur

```text
A — Fondasi Proyek        (1 Overview · 2 Scope · 3 Role & Izin · 4 User Flow)
B — Requirements          (5 Functional · 6 Non-Functional · 7 Feature Catalog · 8 Spesifikasi Layar)
C — Desain                (9 UI/UX & Design System · 10 Aksesibilitas)
D — Arsitektur Teknis     (11 Stack · 12 Arsitektur · 13 Model Data · 14 Kontrak Service · 15 State · 16 Fitur AI)
E — Kualitas & Keamanan   (17 Security · 18 Privasi · 19 Error · 20 Testing · 21 Definition of Done)
F — Operasional           (22 Env · 23 Deploy · 24 Observability · 25 Dokumentasi)
G — Cara AI Bekerja       (26 Aturan · 27 Protokol · 28 Roadmap · 29 Git · 30 Change Log)
```

---

# BAGIAN A — Fondasi Proyek

## 1. Project Overview

- **Nama kerja:** _KasirSepeda_ (working title, `TBD` — boleh diganti)
- **Masalah:** Toko onderdil sepeda punya banyak jenis barang kecil yang mirip (beda ukuran/kompatibilitas). Pencatatan stok & penjualan manual → stok selisih, barang laku tidak terpantau, laporan telat. Karyawan beragam usia dan tidak semuanya terbiasa aplikasi.
- **Solusi:** Aplikasi web kasir (tablet/PC landscape) + admin (laptop, responsif HP) yang sangat mudah dipakai, dengan stok otomatis, laporan siap ekspor, dan pantauan barang laku/tidak laku.
- **Konteks:** Projek UAS. Fokus penilaian: **tampilan (UI/UX) dan logika front end**. Backend **belum dibangun**; data disimulasikan lewat lapisan _mock service_ yang bisa diganti API asli nanti.
- **Pengguna:** Admin (pemilik/manajer), Kasir (karyawan beragam usia, level teknis rendah–menengah).
- **Platform:** Web (SPA). Kasir: tablet/PC landscape, HP sebagai cadangan. Admin: laptop, responsif HP.
- **Kriteria sukses (terukur, dari brief):**

| Tujuan             | Ukuran                                                            |
| ------------------ | ----------------------------------------------------------------- |
| Mudah dipelajari   | Karyawan baru bisa transaksi pertama dalam 15 menit pelatihan     |
| Kasir cepat        | Transaksi 3 barang bayar tunai ≤ 45 detik                         |
| Cari barang cepat  | Ditemukan via pencarian/scan ≤ 5 detik                            |
| Stok terpantau     | Barang menipis terlihat ≤ 1 klik dari halaman awal admin          |
| Laporan siap pakai | Laporan harian, bulanan, barang laku terbuka & terekspor ≤ 3 klik |

## 2. Scope & Constraints

### In-scope

- **Tahap 1 (Wajib):** Login admin & kasir, menu penjualan, keranjang, pembayaran, stok barang, laporan harian.
- **Tahap 2 (Penting):** Laporan bulanan, data barang laku (terlaris & kurang laku), data pemasok, barang masuk, tutup shift, manajemen pengguna.
- **Tambahan dari pemilik proyek (masuk scope, lihat 7 & 8):** perbaikan login, laporan bulanan, barang tidak laku, restock, alamat supplier, kas awal saat buka shift, jadwal shift.

### Out-of-scope (Non-Goals)

- Tahap 3: Purchase Order ke pemasok, retur ke pemasok, diskon/promo kompleks, multi-cabang, notifikasi WhatsApp otomatis.
- Di luar cakupan brief: toko online, aplikasi pelanggan, integrasi marketplace, bengkel/servis.
- **Backend nyata, database server, integrasi payment gateway/QRIS asli, printer thermal asli** — semuanya **disimulasikan** (lihat 12).

### Batasan

- Bahasa Indonesia, mata uang Rupiah (contoh `Rp 85.000`).
- Mode terang wajib; mode gelap opsional.
- Waktu/anggaran/kontak: `TBD` (dikosongkan di brief).
- Referensi alur: Moka POS, Pawoon, Majoo, Square POS → dokumentasikan **apa yang dipertahankan & apa yang dibuat berbeda** (lihat 9).

### Asumsi & Pertanyaan Terbuka (`TBD`)

| ID    | Hal                                                         | Catatan / asumsi sementara                                                                                                                                                                                                                                                                                  |
| ----- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-001 | **"Login tambah barang lain"** — maksudnya belum jelas      | Kemungkinan: (a) di layar login ada pintasan/tautan ke fungsi tambahan, (b) tambah peran lain selain Admin/Kasir (mis. Gudang), atau (c) tambah barang dari layar awal. **AI tidak boleh menebak.** Sementara: Login mengikuti brief (pilih nama → PIN) tanpa tambahan. Pemilik proyek harus mengonfirmasi. |
| Q-002 | Harga grosir: berlaku mulai berapa pcs?                     | Asumsi: field `minQtyGrosir` per barang; jika jumlah ≥ itu, harga grosir otomatis dipakai.                                                                                                                                                                                                                  |
| Q-003 | Login di luar jadwal shift: diblokir atau hanya peringatan? | Asumsi konservatif: **peringatan + wajib konfirmasi**, tidak diblokir.                                                                                                                                                                                                                                      |
| Q-004 | Retur: stok kembali otomatis?                               | Void → stok kembali. Retur → admin memilih "kembalikan ke stok / barang rusak".                                                                                                                                                                                                                             |
| Q-005 | Admin mengizinkan jual barang Habis: lewat apa?             | Asumsi: kasir minta izin → admin memasukkan PIN di layar kasir (override).                                                                                                                                                                                                                                  |
| Q-006 | Pajak (PPN) aktif atau tidak                                | Opsional di Pengaturan; default nonaktif.                                                                                                                                                                                                                                                                   |
| Q-007 | Daftar barang & harga asli toko                             | Akan dikirim pemilik terpisah; pakai data contoh dulu.                                                                                                                                                                                                                                                      |

## 3. User Roles & Permission Matrix

| Kemampuan                                                     | Admin |       Kasir        |
| ------------------------------------------------------------- | :---: | :----------------: |
| Login (pilih nama + PIN)                                      |  ✅   |         ✅         |
| Cari barang, input penjualan, terima bayar, cetak/kirim struk |  ✅   |         ✅         |
| Lihat jumlah stok                                             |  ✅   |         ✅         |
| Buka shift (input kas awal) & tutup shift **sendiri**         |  ✅   | ✅ (milik sendiri) |
| Lihat jadwal shift milik sendiri                              |  ✅   |   ✅ (read-only)   |
| Ajukan void/retur (dengan alasan)                             |  ✅   |         ✅         |
| **Setujui** void/retur                                        |  ✅   |         ❌         |
| Lihat laporan keuangan, **harga modal**, laba                 |  ✅   |         ❌         |
| Lihat data pemasok & alamat supplier                          |  ✅   |         ❌         |
| Ubah harga / stok / koreksi stok                              |  ✅   |         ❌         |
| Barang Masuk, daftar restock                                  |  ✅   |         ❌         |
| Kelola jadwal shift                                           |  ✅   |         ❌         |
| Kelola pengguna, reset PIN, log aktivitas, pengaturan         |  ✅   |         ❌         |

**Aturan penegakan (front end):** guard di _route_, _komponen_, **dan** _service layer_ (data modal/laba/pemasok **tidak pernah dikirim** ke sesi kasir; bukan sekadar disembunyikan lewat CSS).

## 4. User Flow

### Happy path utama (7 prototype wajib)

```text
F1  Kasir login → (buka shift + kas awal) → scan 2 barang (1 pilih varian ukuran) → bayar tunai → cetak struk
F2  Kasir cari barang Habis → muncul peringatan (tidak bisa dijual; minta izin admin)
F3  Kasir ajukan void (alasan) → Admin menyetujui → tercatat di log
F4  Admin lihat Barang Menipis → catat Barang Masuk dari pemasok → stok bertambah
F5  Admin buka Data Barang Laku → lihat barang tidak laku → hubungi pemasok (WhatsApp)
F6  Admin buka laporan harian → pindah ke bulanan → ekspor PDF
F7  Kasir tutup shift → hitung kas → tampil selisih kas → logout
```

Tambahan alur dari fitur baru:

```text
F8  Admin buat/ubah Jadwal Shift → kasir melihat jadwalnya saat login
F9  Admin buka Daftar Restock → pilih barang laris menipis → kirim pesan WhatsApp ke pemasok
```

### Kondisi non-happy-path (wajib didesain & diprogram)

Kosong · Memuat · Error · Offline · Barcode tidak dikenal · Stok tidak cukup · PIN salah · Akun terkunci · Gagal bayar QRIS · Konfirmasi hapus/void · Sukses · Sesi habis · Login di luar jadwal shift · Belum buka shift.

---

# BAGIAN B — Requirements

## 5. Functional Requirements

Format: ID + Acceptance Criteria (AC).

**FR-001 — Login pilih nama + PIN.**

- AC: Daftar karyawan aktif tampil sebagai kartu besar (nama + peran), bukan input username.
- AC: PIN 4–6 digit via keypad layar besar (angka tersamar).
- AC: Salah PIN 5 kali berturut-turut → akun terkunci 15 menit, tampil hitung mundur & petunjuk "Hubungi admin untuk atur ulang PIN".
- AC: Pesan salah PIN menjelaskan sisa percobaan.

**FR-002 — Buka shift & kas awal (BARU).**

- AC: Setelah login, kasir tanpa shift terbuka diarahkan ke layar **Buka Shift**; transaksi **tidak bisa** dimulai sebelum shift dibuka.
- AC: Input **Jumlah Kas Awal** (tunai di laci) via hitung pecahan (100rb, 50rb, 20rb, 10rb, 5rb, 2rb, 1rb, koin) _atau_ ketik total; total dihitung otomatis.
- AC: Kas awal wajib terisi (boleh `Rp 0` dengan konfirmasi), tersimpan di data shift, dan menjadi dasar perhitungan selisih kas saat tutup shift.

**FR-003 — Jadwal shift (BARU).**

- AC: Admin dapat membuat/ubah/hapus jadwal: karyawan, tanggal, nama shift (Pagi/Siang/Sore/Custom), jam mulai & selesai. Tampilan minimal: **kalender mingguan**.
- AC: Validasi: satu karyawan tidak boleh punya dua shift yang jam-nya bertumpuk di hari yang sama (pesan error jelas).
- AC: Kasir melihat "Jadwal Saya" (read-only) dan banner "Shift Anda hari ini: 08.00–15.00" di layar awal.
- AC: Login di luar jadwal → peringatan + konfirmasi (lihat Q-003). Jadwal dapat dihubungkan ke shift yang dibuka (`scheduledShiftId`, nullable).

**FR-004 — Menu penjualan.**

- AC: Kolom pencarian besar (nama, kode, merek, scan barcode); hasil tampil ≤ 5 detik pada data uji.
- AC: Kategori: Ban dan Ban Dalam, Rantai dan Gir, Rem, Setang dan Handle, Sadel dan Seatpost, Pedal, Lampu dan Aksesori, Perkakas, Pelumas.
- AC: Kartu barang: foto (latar putih), nama, ukuran/varian, harga, sisa stok, tanda **Habis** / **Menipis** (warna + ikon + teks).

**FR-005 — Pilih varian.**

- AC: Barang berbentuk varian (ban 26/27.5/29 inci, rantai 8–11 speed, rem V-brake/cakram) membuka layar pilih varian dengan catatan kompatibilitas singkat, stok & harga per varian.
- AC: Tombol "Tambah ke Keranjang" nonaktif sampai varian dipilih (dengan petunjuk "Pilih ukuran dulu").

**FR-006 — Keranjang.**

- AC: Ubah jumlah (+/−, ketik), harga satuan & grosir otomatis (Q-002), diskon sederhana (nominal/persen per transaksi), catatan, nama pelanggan opsional.
- AC: Jumlah melebihi stok → pesan "Stok tinggal N. Kurangi jumlah." dan tidak bisa lanjut.
- AC: Total, diskon, dan subtotal selalu konsisten (lihat 13, aturan hitung).

**FR-007 — Pembayaran.**

- AC: Tunai: input nominal, tombol nominal cepat (Uang Pas + pecahan terdekat), kembalian dihitung otomatis; kurang bayar ditolak dengan pesan jelas.
- AC: QRIS (simulasi): tampil QR contoh, status Menunggu → Berhasil/Gagal; **gagal QRIS** punya layar sendiri + opsi "Coba lagi / Ganti metode".
- AC: Transfer/e-wallet (simulasi): pilih jenis, status konfirmasi manual.
- AC: Layar sukses: ringkasan, opsi Cetak struk (pratinjau thermal 58 mm) atau Kirim struk WhatsApp (simulasi tautan `wa.me`).

**FR-008 — Pesanan tertahan.** Simpan keranjang sementara dengan label, tampilkan daftar, lanjutkan kapan saja; stok **tidak** dikurangi saat ditahan.

**FR-009 — Riwayat hari ini (kasir).** Daftar transaksi shift/hari ini, cari, ajukan void/retur ke admin dengan alasan wajib (pilihan alasan + catatan).

**FR-010 — Void/Retur & persetujuan.**

- AC: Pengajuan masuk antrean "Menunggu persetujuan" di dashboard admin (badge jumlah).
- AC: Admin Setujui/Tolak (alasan tolak opsional); semua tercatat di log (siapa, kapan, alasan).
- AC: Setelah disetujui, stok & laporan diperbarui sesuai aturan Q-004.

**FR-011 — Aturan stok.**

- AC: Stok berkurang otomatis saat transaksi sukses; bertambah saat Barang Masuk/ koreksi/ void.
- AC: Status: **Aman** (stok > min), **Menipis** (0 < stok ≤ min), **Habis** (0). Peringatan muncul saat stok mencapai batas minimum.
- AC: Barang Habis tidak bisa ditambahkan ke keranjang; kasir melihat peringatan jelas; admin dapat mengizinkan (Q-005).

**FR-012 — Dashboard admin.** Omzet hari ini, jumlah transaksi, barang terlaris hari ini, **barang menipis (1 klik ke daftar)**, grafik penjualan per jam, permintaan void/retur menunggu, ringkasan shift berjalan.

**FR-013 — Data barang (admin).** Tambah/ubah/nonaktifkan barang (tidak hapus permanen): foto, kode barang (+barcode), kategori, merek, varian, harga beli (modal), harga jual, harga grosir (+`minQtyGrosir`), satuan, batas stok minimum, lokasi rak. Perubahan harga jual **dicatat di log beserta pelakunya**.

**FR-014 — Stok (admin).** Daftar semua barang + status (warna + ikon + teks), filter kategori & pemasok; **Barang Masuk** (catat pembelian dari pemasok → stok naik); **Koreksi Stok** (stok opname, tampil selisih); riwayat keluar-masuk.

**FR-015 — Laporan harian.** Filter tanggal; omzet, jumlah transaksi, rata-rata per transaksi; rincian per barang, per metode bayar, per kasir, per jam; ekspor PDF/Excel.

**FR-016 — Laporan bulanan (PERBAIKAN).**

- AC: Pilih bulan & tahun; tren penjualan per hari (grafik garis); **perbandingan dengan bulan lalu** (selisih nominal & persen, panah naik/turun + teks); total pembelian barang; **laba kotor = penjualan − harga modal**; rincian per kategori; ekspor PDF/Excel.
- AC: Dapat dibuka dari laporan harian ≤ 1 klik (tab "Harian | Bulanan"); keseluruhan alur buka+ekspor ≤ 3 klik.
- AC: Bulan tanpa data menampilkan **empty state** yang jelas; bulan berjalan diberi label "Belum selesai".

**FR-017 — Data barang laku & tidak laku (PERBAIKAN).**

- AC: Peringkat **terlaris** dan **kurang laku**; periode: hari/minggu/bulan/tahun; kolom: jumlah terjual, omzet, laba per barang (admin saja).
- AC: Penanda **Tidak Laku** bila tidak ada penjualan > 60 hari (berdasarkan `lastSoldAt`); tampil "Terakhir terjual: N hari lalu" atau "Belum pernah terjual".
- AC: Tiap baris barang tidak laku punya aksi cepat: "Lihat Pemasok" / "Hubungi lewat WhatsApp" (F5).
- AC: Barang baru (usia < 60 hari sejak dibuat) **tidak** ditandai tidak laku.

**FR-018 — Restock (PERBAIKAN).**

- AC: Saran **"Perlu Restok"** muncul untuk barang yang **laris** dan **stoknya menipis/habis** (definisi di 13.4).
- AC: Layar **Daftar Restock**: dikelompokkan per pemasok, menampilkan saran jumlah beli, harga beli terakhir, jangka waktu pengiriman; tombol "Hubungi lewat WhatsApp" dengan **pesan terisi otomatis** (daftar barang & jumlah).
- AC: Dari daftar, admin dapat langsung ke form **Barang Masuk** saat barang tiba. (PO resmi = Tahap 3, **tidak dibuat**.)

**FR-019 — Data pemasok (PERBAIKAN: alamat).**

- AC: Field: nama, kategori barang dipasok, kontak WhatsApp, **alamat lengkap (jalan, kota, provinsi, kode pos)**, tautan peta (opsional), jangka waktu pengiriman, syarat bayar, catatan kualitas.
- AC: Detail pemasok: barang yang dipasok + harga beli, riwayat Barang Masuk, total pembelian; tombol "Hubungi lewat WhatsApp"; alamat dapat disalin (tombol "Salin Alamat").
- AC: Validasi nomor WhatsApp format Indonesia (`08…` atau `62…`), alamat wajib terisi.

**FR-020 — Pengguna (admin).** Tambah/nonaktifkan akun, atur/reset PIN, buka kunci akun, **log aktivitas** (siapa ubah harga, stok, void, buka/tutup shift).

**FR-021 — Tutup shift.** Tampilkan: **kas awal**, total per metode bayar, jumlah transaksi, **kas seharusnya = kas awal + tunai masuk − tunai kembali/void-retur tunai**, hitung uang akhir (pecahan), **selisih kas** (kurang/lebih/pas dengan warna + ikon + teks), lalu logout. Konfirmasi sebelum menutup.

**FR-022 — Pengaturan.** Nama & logo toko, pajak opsional, format struk, metode bayar aktif.

**FR-023 — Mode offline (simulasi).** Indikator status selalu terlihat (Online / Offline / Menyinkronkan / Gagal sinkron); transaksi offline masuk **antrean lokal** berlabel "Belum tersinkron" lalu tersinkron otomatis saat online.

**FR-024 — Bantuan pertama kali.** Tips singkat (coachmark) yang bisa dilewati & dibuka ulang dari menu "Bantuan".

## 6. Non-Functional Requirements

- **Kegunaan:** satu tugas per layar, satu tombol utama jelas, istilah sehari-hari (lihat 9.4).
- **Performa:** First render < 2,5 detik (laptop menengah); pencarian ≤ 300 ms untuk ≥ 2.000 barang contoh (debounce + indeks pencarian lokal); transaksi 3 barang bisa diselesaikan ≤ 45 detik oleh pengguna terlatih.
- **Responsif:** Kasir landscape tablet/PC (utama), HP (cadangan); Admin laptop + HP.
- **Aksesibilitas:** WCAG AA, area sentuh ≥ 48 px (lihat 10).
- **Keandalan:** tidak ada kehilangan data keranjang saat refresh (persist state); aksi destruktif punya konfirmasi & bisa dibatalkan.
- **Keamanan:** lihat 17 (batasan jujur karena front-end-only).
- **Kompatibilitas browser:** Chrome/Edge/Safari versi 2 tahun terakhir; Android Chrome & iPadOS Safari.
- **Kepatuhan:** minim data pribadi (nama karyawan/pelanggan opsional); lihat 18 (UU PDP).

## 7. Feature Catalog (MoSCoW)

| ID    | Fitur                                                           | Role        | Tahap brief   | Prioritas       |
| ----- | --------------------------------------------------------------- | ----------- | ------------- | --------------- |
| F-001 | Login nama + PIN + kunci akun                                   | Semua       | 1             | Must            |
| F-002 | **Buka shift + kas awal**                                       | Kasir       | baru          | Must            |
| F-003 | Menu penjualan + pencarian/scan                                 | Kasir       | 1             | Must            |
| F-004 | Pilih varian + kompatibilitas                                   | Kasir       | 1             | Must            |
| F-005 | Keranjang (grosir, diskon, catatan)                             | Kasir       | 1             | Must            |
| F-006 | Pembayaran tunai/QRIS/transfer + struk                          | Kasir       | 1             | Must            |
| F-007 | Stok barang + status + peringatan                               | Admin/Kasir | 1             | Must            |
| F-008 | Laporan harian + ekspor                                         | Admin       | 1             | Must            |
| F-009 | Dashboard admin                                                 | Admin       | 1             | Must            |
| F-010 | Data barang (CRUD nonaktif)                                     | Admin       | 1             | Must            |
| F-011 | Tutup shift + selisih kas                                       | Kasir       | 2             | Must            |
| F-012 | **Jadwal shift**                                                | Admin/Kasir | baru          | Should          |
| F-013 | **Laporan bulanan**                                             | Admin       | 2             | Must            |
| F-014 | **Data barang laku & tidak laku**                               | Admin       | 2             | Must            |
| F-015 | **Restock (daftar & WhatsApp)**                                 | Admin       | 2             | Should          |
| F-016 | **Data pemasok + alamat**                                       | Admin       | 2             | Must            |
| F-017 | Barang Masuk & Koreksi Stok                                     | Admin       | 2             | Must            |
| F-018 | Void/Retur + persetujuan + log                                  | Kasir/Admin | 2             | Must            |
| F-019 | Pesanan tertahan, Riwayat hari ini                              | Kasir       | 1–2           | Should          |
| F-020 | Manajemen pengguna + log aktivitas                              | Admin       | 2             | Should          |
| F-021 | Mode offline (simulasi)                                         | Kasir       | asumsi teknis | Should          |
| F-022 | Pengaturan toko/struk                                           | Admin       | –             | Could           |
| F-023 | Mode gelap                                                      | Semua       | opsional      | Could           |
| F-024 | Tips pertama kali (coachmark)                                   | Semua       | prinsip       | Should          |
| F-025 | **Login: tambahan "barang lain"**                               | –           | baru          | **TBD (Q-001)** |
| —     | PO, retur ke pemasok, promo kompleks, multi-cabang, WA otomatis | –           | 3             | Won't           |

## 8. Screen / Page Specification

Format: **Purpose · Komponen · State**. Semua layar wajib punya state: _Memuat / Terisi / Kosong / Error_, kecuali dinyatakan lain.

### A. Umum

| ID   | Layar                   | Isi utama                                                                                                 | State khusus                                                                                               |
| ---- | ----------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| S-A1 | **Login**               | Grid kartu nama karyawan → keypad PIN                                                                     | PIN salah (sisa percobaan), **terkunci 15 menit** (hitung mundur), di luar jadwal (konfirmasi), sesi habis |
| S-A2 | **Buka Shift** _(baru)_ | Sapaan, info jadwal hari ini, input **Kas Awal** (pecahan/total), tombol "Mulai Shift"                    | Kas awal 0 (konfirmasi), sudah ada shift terbuka (lanjutkan)                                               |
| S-A3 | **Tutup Shift**         | Kas awal, ringkasan per metode, jumlah transaksi, hitung uang akhir, **selisih kas**, konfirmasi → logout | Selisih kurang/lebih/pas, ada pesanan tertahan (peringatan), transaksi belum tersinkron (peringatan)       |

### B. Kasir

| ID   | Layar                    | Isi utama                                                                               | State khusus                                                                           |
| ---- | ------------------------ | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| S-B1 | **Menu Penjualan**       | Pencarian besar + tombol scan, tab kategori, grid kartu barang, panel keranjang ringkas | Kosong (cari tidak ketemu), **barcode tidak dikenal**, Habis/Menipis, belum buka shift |
| S-B2 | **Pilih Varian**         | Kartu varian (ukuran/tipe), kompatibilitas, stok & harga                                | Varian habis (nonaktif + alasan), belum memilih                                        |
| S-B3 | **Keranjang**            | Daftar item, +/−, harga satuan/grosir, diskon, catatan, nama pelanggan, total           | **Stok tidak cukup**, keranjang kosong, konfirmasi hapus item                          |
| S-B4 | **Pembayaran**           | Pilih metode; tunai: nominal cepat + kembalian; QRIS; transfer/e-wallet                 | Kurang bayar, **gagal QRIS**, menunggu, offline                                        |
| S-B5 | **Sukses**               | Ringkasan, Cetak/Kirim struk, "Transaksi Baru" (tombol utama tunggal)                   | Printer tidak tersedia (alternatif), nomor WA tidak valid                              |
| S-B6 | **Pesanan Tertahan**     | Daftar pesanan, lanjutkan/hapus                                                         | Kosong, konfirmasi hapus                                                               |
| S-B7 | **Riwayat Hari Ini**     | Daftar transaksi, cari, tombol "Ajukan Void/Retur" + alasan                             | Kosong, status pengajuan (menunggu/disetujui/ditolak)                                  |
| S-B8 | **Jadwal Saya** _(baru)_ | Jadwal minggu ini milik sendiri (read-only)                                             | Kosong ("Belum ada jadwal, hubungi admin")                                             |

### C. Admin

| ID    | Layar                       | Isi utama                                                                                                                        | State khusus                                |
| ----- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| S-C1  | **Dashboard**               | KPI (omzet, transaksi), terlaris hari ini, **kartu Barang Menipis (1 klik)**, grafik per jam, antrean void/retur, shift berjalan | Hari baru belum ada transaksi               |
| S-C2  | **Data Barang**             | Tabel/kartu, form tambah/ubah (varian, harga modal/jual/grosir, min stok, rak), nonaktifkan                                      | Validasi form, konfirmasi ubah harga        |
| S-C3  | **Stok**                    | Daftar + status, filter kategori/pemasok; tab **Barang Masuk**, **Koreksi Stok**, **Riwayat**                                    | Selisih opname, stok minus ditolak          |
| S-C4  | **Laporan Harian**          | Filter tanggal, KPI, rincian per barang/metode/kasir/jam, ekspor                                                                 | Tanggal tanpa transaksi                     |
| S-C5  | **Laporan Bulanan**         | Pilih bulan, tren harian, **perbandingan bulan lalu**, total pembelian, laba kotor, per kategori, ekspor                         | Bulan kosong, bulan berjalan                |
| S-C6  | **Data Barang Laku**        | Tab Terlaris / Kurang Laku / **Tidak Laku (>60 hari)**, periode, saran **Perlu Restok**, aksi WA                                 | Kosong                                      |
| S-C7  | **Daftar Restock** _(baru)_ | Per pemasok: barang, saran jumlah, harga beli terakhir, lead time, WA berisi pesan otomatis                                      | Tidak ada barang perlu restok ("Stok aman") |
| S-C8  | **Data Pemasok**            | Daftar + detail (**alamat lengkap**, barang & harga beli, riwayat masuk, total pembelian)                                        | Form validasi alamat/WA                     |
| S-C9  | **Jadwal Shift** _(baru)_   | Kalender mingguan, buat/ubah/hapus jadwal, filter karyawan                                                                       | Bentrok jadwal, kosong                      |
| S-C10 | **Pengguna**                | Tambah/nonaktifkan, atur PIN, buka kunci, **log aktivitas**                                                                      | Konfirmasi                                  |
| S-C11 | **Persetujuan Void/Retur**  | Daftar menunggu, detail transaksi, alasan, Setujui/Tolak                                                                         | Kosong                                      |
| S-C12 | **Pengaturan**              | Toko, pajak, struk, metode bayar                                                                                                 | –                                           |

### Komponen global

Bilah status (Online/Offline/Sinkron), banner shift, toast, modal konfirmasi (kalimat jelas + tombol Batal), coachmark tips, empty-state, skeleton loader.

---

# BAGIAN C — Desain

## 9. UI/UX Guidelines & Design System

### 9.1 Filosofi

Bersih, ringan, **sporty-ramah**. Satu tugas per layar, alur linear, **satu tombol utama** (oranye) per layar. Konsisten: posisi tombol, warna, istilah sama di semua layar.

### 9.2 Warna (token; **wajib diverifikasi kontras WCAG AA** sebelum dipakai)

```text
--color-primary-700 : #0F3D6B   /* biru tua – header, navigasi, tombol sekunder */
--color-primary-50  : #EAF1F8
--color-accent-600  : #C2410C   /* oranye – SATU-SATUNYA aksen: tombol utama + peringatan */
--color-accent-50   : #FFF1E8
--color-success-700 : #15803D   /* Aman / Berhasil (selalu + ikon + teks) */
--color-warning-700 : #B45309   /* Menipis */
--color-danger-700  : #B91C1C   /* Habis / Gagal */
--color-text        : #111827   --color-text-muted: #4B5563
--color-surface     : #FFFFFF   --color-bg: #F6F8FB   --color-border: #D1D5DB
```

Alternatif palet hijau tua boleh bila disetujui; **hanya satu warna utama** (biru _atau_ hijau) + satu aksen oranye. Status **tidak boleh hanya warna**: selalu warna + ikon + teks.

### 9.3 Tipografi, jarak, bentuk

- Sans-serif jelas (mis. _Inter_ / _Nunito Sans_). **Isi ≥ 16 px, keterangan ≥ 14 px**, judul layar ≥ 24 px, angka total ≥ 32 px (tabular numerals).
- Area sentuh **≥ 48 × 48 px**, jarak antar tombol ≥ 8 px. Skala spasi 4/8/12/16/24/32. Radius 12 px, bayangan lembut.
- Ikon (mis. Lucide) **selalu disertai teks**.
- Foto barang: latar putih, rasio 1:1, konsisten (placeholder ilustratif untuk data contoh).

### 9.4 Kamus istilah (UI wajib pakai kolom kanan)

| Teknis                    | Tampilkan                             |
| ------------------------- | ------------------------------------- |
| SKU                       | **Kode Barang**                       |
| Inbound / Goods receipt   | **Barang Masuk**                      |
| Sold / Sales              | **Barang Terjual**                    |
| Stock opname / Adjustment | **Koreksi Stok**                      |
| Hold order                | **Pesanan Tertahan**                  |
| Void                      | **Batalkan Transaksi** (alasan wajib) |
| Cash opening / Float      | **Kas Awal**                          |
| Low stock                 | **Stok Menipis**                      |
| Restock / PO              | **Perlu Restok** (tanpa istilah PO)   |
| Dead stock                | **Barang Tidak Laku**                 |

### 9.5 Pola interaksi

- Aksi penting (hapus, batalkan, ubah harga, tutup shift) → modal konfirmasi berbunyi mis. _"Batalkan transaksi #0042 senilai Rp 85.000? Stok akan dikembalikan."_ + tombol **Batal** (netral) & **Ya, Batalkan** (jelas).
- Pesan error = apa yang salah + cara memperbaiki. Contoh: _"PIN salah. Sisa 3 percobaan. Periksa angka lalu coba lagi."_
- Tombol Batal/Kembali selalu di posisi tetap (kiri bawah); tombol utama di kanan bawah.
- Tips pertama kali: coachmark ≤ 4 langkah/layar, tombol "Lewati", bisa dibuka ulang.
- **Indikator offline:** pita tetap di atas — hijau "Terhubung" (diringkas), **jingga "Tanpa internet — transaksi tetap tersimpan (3 menunggu sinkron)"**, biru berputar "Menyinkronkan…", merah "Gagal sinkron — Coba lagi".

### 9.6 Responsif (breakpoint)

```text
Mobile (HP)   : < 640 px   (cadangan kasir, admin responsif; navigasi bawah)
Tablet        : 640–1024   (kasir landscape: 2 kolom — katalog + keranjang)
Desktop       : > 1024     (admin: sidebar kiri + konten)
```

### 9.7 Perbandingan dengan referensi (deliverable dokumentasi)

Buat tabel `docs/REFERENSI.md` berisi, untuk **Moka POS, Pawoon, Majoo, Square POS**: _dipertahankan_ vs _dibuat berbeda_. Titik beda yang diusulkan: login pilih nama (bukan ketik), 1 tombol utama per layar, varian dengan catatan kompatibilitas, kamus istilah sehari-hari, hitung pecahan untuk kas awal/akhir, saran restok berbasis penjualan.

### 9.8 Mode gelap

Opsional; bila dibuat, semua warna lewat token CSS variable + kontras tetap ≥ AA.

## 10. Accessibility

- HTML semantik (`button`, `nav`, `main`, `table`), label form terhubung, `aria-live` untuk toast/total/kembalian, fokus terlihat jelas.
- Navigasi keyboard penuh (penting untuk PC kasir + scanner USB: scanner mengirim ketikan cepat + Enter → fokus pencarian harus selalu siap).
- Kontras ≥ 4.5:1 (teks), ≥ 3:1 (komponen besar/ikon). Alt text foto = nama barang + varian.
- Hormati `prefers-reduced-motion`. Zoom 200% tanpa kehilangan fungsi.
- Status bukan hanya warna (warna + ikon + teks).
- Angka & Rupiah dibaca jelas (`Rp 85.000` → label aksesibel "delapan puluh lima ribu rupiah" bila perlu pada total).

---

# BAGIAN D — Arsitektur Teknis

## 11. Technology Stack (rekomendasi — dapat diubah, konfirmasi di awal)

```text
Bahasa       : TypeScript (strict)
Framework    : React 18 + Vite
Routing      : React Router (route guard per peran)
Styling      : Tailwind CSS + token di atas; komponen dasar: shadcn/ui (Radix) agar aksesibel
State        : Zustand (state global) + TanStack Query (cache data service mock)
Form/Validasi: React Hook Form + Zod (skema dipakai ulang di service)
Mock backend : Service layer in-memory + persist ke IndexedDB (Dexie)  [data seed realistis]
Grafik       : Recharts
Ekspor       : jsPDF + autotable (PDF), SheetJS/xlsx (Excel) — dilakukan di browser
Barcode      : input scanner USB (keyboard wedge) + kamera via BarcodeDetector/ZXing (opsional)
Tanggal/Rp   : date-fns (locale id), Intl.NumberFormat('id-ID')
Uang         : integer Rupiah (tanpa desimal/float)
Test         : Vitest + Testing Library + Playwright (alur F1–F9) + axe (aksesibilitas)
Lint/Format  : ESLint + Prettier + tsc --noEmit
PWA (opsional): vite-plugin-pwa untuk offline shell (simulasi offline)
```

> Dependency tambahan di luar daftar ini **harus dijustifikasi** (lihat 26, aturan 5).

## 12. System Architecture

```text
UI (pages/components)
   └─ hooks (useCart, useShift, useStock, ...)
        └─ domain logic MURNI (fungsi tanpa efek samping, mudah di-unit-test)
             └─ service interface (repository)  ←→  MockAdapter (IndexedDB)   [sekarang]
                                                 ↘  HttpAdapter (REST)         [nanti, backend asli]
```

- **Pemisahan wajib:** logika bisnis (hitung keranjang, status stok, selisih kas, restok) berada di `src/domain/` sebagai fungsi murni **tanpa import React**.
- **Service interface** didefinisikan sekarang (14) agar penggantian ke backend nyata tidak mengubah UI.
- **Simulasi** (ditandai jelas di UI developer-mode & README): QRIS, printer thermal (pratinjau HTML 58 mm + `window.print`), WhatsApp (`https://wa.me/<nomor>?text=…`), offline (toggle di dev panel + deteksi `navigator.onLine`), sinkron (antrean lokal).
- Struktur folder:

```text
src/
  app/            (router, providers, guard peran)
  domain/         (cart.ts, money.ts, stock.ts, shift.ts, reports.ts, restock.ts, pin.ts, schedule.ts)
  services/       (interface + mockAdapter + seed)
  stores/         (auth, cart, shift, offlineQueue, ui)
  features/       (login, shift, sales, payment, stock, reports, suppliers, schedule, users, settings)
  components/     (ui/ dasar, layout/, feedback/)
  lib/            (format, constants, i18n id)
  tests/          (unit, e2e)
docs/             (README, ARCHITECTURE, REFERENSI, DECISIONS)
```

## 13. Model Data (pengganti ERD — skema TypeScript + aturan)

### 13.1 Entitas (ringkas)

```ts
type Role = 'admin' | 'kasir';
interface User {
  id;
  nama;
  role: Role;
  pinHash;
  aktif: boolean;
  gagalPin: number;
  terkunciSampai?: string;
} // lock 15 mnt setelah 5 gagal
interface Kategori {
  id;
  nama;
}
interface Barang {
  id;
  kodeBarang;
  barcode?;
  nama;
  merek;
  kategoriId;
  fotoUrl;
  satuan;
  aktif: boolean;
  batasMinStok: number;
  lokasiRak?: string;
  createdAt;
  lastSoldAt?: string;
}
interface Varian {
  id;
  barangId;
  label /* "27.5 inci" */;
  catatanKompatibilitas?;
  hargaBeli: number /* ADMIN ONLY */;
  hargaJual: number;
  hargaGrosir?: number;
  minQtyGrosir?: number;
  stok: number;
  barcode?: string;
}
interface Pemasok {
  id;
  nama;
  kategoriDipasok: string[];
  kontakWA;
  alamat: { jalan; kota; provinsi; kodePos };
  petaUrl?;
  leadTimeHari: number;
  syaratBayar;
  catatanKualitas?;
}
interface HargaPemasok {
  pemasokId;
  varianId;
  hargaBeli: number;
  updatedAt;
}
interface BarangMasuk {
  id;
  pemasokId;
  tanggal;
  items: { varianId; qty; hargaBeli }[];
  dicatatOleh;
}
interface JadwalShift {
  id;
  userId;
  tanggal;
  namaShift: 'Pagi' | 'Siang' | 'Sore' | 'Custom';
  mulai: 'HH:mm';
  selesai: 'HH:mm';
}
interface Shift {
  id;
  userId;
  scheduledShiftId?: string;
  bukaAt;
  kasAwal: number;
  tutupAt?;
  kasAkhirDihitung?: number;
  kasSeharusnya?: number;
  selisih?: number;
}
interface Transaksi {
  id;
  nomor;
  shiftId;
  kasirId;
  items: ItemTrx[];
  diskon;
  subtotal;
  total;
  metode: 'tunai' | 'qris' | 'transfer';
  dibayar?;
  kembalian?;
  status: 'selesai' | 'void' | 'retur';
  syncStatus: 'tersinkron' | 'menunggu' | 'gagal';
  pelanggan?;
  catatan?;
  createdAt;
}
interface PengajuanVoidRetur {
  id;
  transaksiId;
  jenis: 'void' | 'retur';
  alasan;
  diajukanOleh;
  status: 'menunggu' | 'disetujui' | 'ditolak';
  diputuskanOleh?;
  diputuskanAt?;
}
interface LogAktivitas {
  id;
  waktu;
  userId;
  aksi: string;
  target: string;
  sebelum?;
  sesudah?;
}
```

### 13.2 Aturan hitung (fungsi murni, wajib unit test)

- Semua uang **integer Rupiah**. Format via `Intl.NumberFormat('id-ID')` → `Rp 85.000`.
- `hargaSatuanEfektif = (hargaGrosir && qty >= minQtyGrosir) ? hargaGrosir : hargaJual`
- `subtotal = Σ (qty × hargaSatuanEfektif)`; `diskon` (nominal atau persen → dibulatkan ke rupiah, tidak boleh > subtotal); `total = subtotal − diskon (+ pajak jika aktif)`.
- Tunai: `kembalian = dibayar − total`; ditolak bila `< 0`. **Nominal cepat** = _Uang Pas_ + kelipatan pecahan (5rb/10rb/20rb/50rb/100rb) terdekat ≥ total (tanpa duplikat, maks 5 tombol).
- Stok: `status = stok == 0 ? 'habis' : stok <= batasMinStok ? 'menipis' : 'aman'` (stok per barang = jumlah semua varian; status juga dihitung per varian).

### 13.3 Aturan shift & kas (BARU)

- Kasir hanya boleh punya **satu shift terbuka**.
- `kasSeharusnya = kasAwal + Σ tunai transaksi selesai − Σ tunai dikembalikan (void/retur tunai disetujui)`
- `selisih = kasAkhirDihitung − kasSeharusnya` → `>0` "Lebih", `<0` "Kurang", `0` "Pas".
- Pecahan dihitung dari input jumlah lembar: `total = Σ (nominal × lembar)`.

### 13.4 Aturan barang laku, tidak laku, restock (PERBAIKAN)

```text
Tidak Laku  : aktif && (hari sejak lastSoldAt > 60  ||  (belum pernah terjual && umur barang > 60 hari))
Terlaris    : urut qty terjual (periode dipilih) menurun; tie-break omzet
Kurang laku : urut qty terjual (periode dipilih) menaik, hanya barang aktif
Laris       : termasuk 25% teratas qty terjual 30 hari terakhir (nilai ambang = konstanta, mudah diubah)
Perlu Restok: Laris && status stok ∈ {menipis, habis}
Saran qty   : max( ceil(rataHarian30hr × (leadTimeHari + 7)) − stok , 1 )   // 7 hari = stok pengaman (konstanta)
```

- `lastSoldAt` diperbarui saat transaksi selesai; void menghitung ulang bila perlu.

### 13.5 Aturan void/retur

Kasir ajukan (alasan wajib) → status `menunggu` → Admin setujui/tolak. Disetujui: transaksi → `void/retur`, stok dikembalikan (Q-004), laporan & `kasSeharusnya` dikoreksi, `LogAktivitas` ditulis. Tanpa persetujuan admin, tidak ada efek ke stok/laporan.

### 13.6 Data contoh (seed realistis — bukan lorem ipsum)

- Barang: Ban Luar 27.5 x 2.1, Ban Dalam 26 Presta, Rantai 10 Speed, Kampas Rem Cakram, Handle Grip, Sadel Nyaman, Lampu Depan USB, Pelumas Rantai 100 ml (+ ± 40–60 barang lain lintas 9 kategori; sebagian dengan stok menipis/habis, sebagian tidak terjual > 60 hari).
- Pemasok (3–4, kota berbeda, **dengan alamat lengkap**): mis. Bandung, Semarang, Surabaya, Jakarta (nama & alamat fiktif).
- Karyawan: 1 admin + 3 kasir (usia beragam) dengan jadwal shift minggu berjalan.
- Riwayat transaksi 90 hari (agar laporan bulanan, perbandingan bulan lalu, dan tidak laku bermakna).
- Daftar harga asli toko menyusul (Q-007): sediakan **skrip/fitur impor CSV** di dev tools.

## 14. Kontrak Service (pengganti API Specification)

Karena belum ada backend, definisikan **interface** yang kelak dipetakan ke REST. Format error konsisten: `{ code: string, message: string /* bahasa Indonesia, ramah */, field?: string }`.

```ts
interface AuthService {
  listKaryawanAktif(): Promise<Pick<User,'id'|'nama'|'role'>[]>;      // tanpa data sensitif
  verifyPin(userId, pin): Promise<{user, sesi} | LoginError>;          // hitung gagal & kunci
  resetPin(userId, pinBaru): Promise<void>;                            // admin
}
interface CatalogService {                                             // output kasir TANPA hargaBeli
  search(q, {kategoriId?, limit?}): Promise<BarangView[]>;
  getByBarcode(code): Promise<VarianView | null>;                      // null → "barcode tidak dikenal"
  upsertBarang(...); nonaktifkan(id);                                  // admin; catat log harga
}
interface StockService { masuk(dto); koreksi(dto); riwayat(filter); listMenipis(); }
interface SalesService { buatTransaksi(cart, bayar); tahan(cart); listTertahan(); riwayatHariIni(shiftId); }
interface VoidService  { ajukan(dto); listMenunggu(); putuskan(id, setuju, alasan?); }
interface ShiftService { buka(userId, kasAwal, scheduledShiftId?); tutup(shiftId, kasAkhirDihitung); aktifUntuk(userId); }
interface ScheduleService { list(rentang, userId?); upsert(jadwal) /* validasi bentrok */; hapus(id); }
interface ReportService { harian(tgl); bulanan(tahun, bulan); /* + pembanding bulan lalu */ barangLaku(periode); restock(); export(jenis, 'pdf'|'xlsx'); }
interface SupplierService { list(); detail(id); upsert(dto); }
interface SyncService { enqueue(op); flush(); status$(): Observable<'online'|'offline'|'sinkron'|'gagal'>; }
```

Aturan: pagination (`page`, `pageSize`), filter & sort eksplisit; semua method mock **bersimulasi latensi 150–400 ms** (toggle) agar state _Memuat_ teruji; mock dapat memicu error terkontrol (dev panel) untuk menguji state _Error_.

## 15. State Management (Frontend)

| Store          | Isi                                                            | Persist                       |
| -------------- | -------------------------------------------------------------- | ----------------------------- |
| `auth`         | user aktif, peran, sesi, kedaluwarsa                           | sessionStorage                |
| `shift`        | shift terbuka, kas awal, jadwal hari ini                       | IndexedDB                     |
| `cart`         | item, diskon, catatan, pelanggan                               | IndexedDB (aman saat refresh) |
| `heldOrders`   | pesanan tertahan                                               | IndexedDB                     |
| `offlineQueue` | transaksi/aksi belum tersinkron                                | IndexedDB                     |
| `ui`           | tema, status jaringan, coachmark yang sudah dilihat, dev flags | localStorage                  |

Aturan: data server-ish (barang, laporan) lewat TanStack Query; jangan duplikasi ke Zustand. **Mesin status pembayaran** (idle → memproses → berhasil/gagal) dan **mesin status login** (idle → salah → terkunci) ditulis eksplisit (mis. reducer/XState) — bukan flag boolean tersebar.

## 16. Spesifikasi Fitur AI

**Tidak ada fitur AI di dalam aplikasi.** (Bagian ini hanya dipakai bila kelak ditambah; saran restok memakai **rumus deterministik** di 13.4, bukan model AI.)

---

# BAGIAN E — Kualitas & Keamanan

## 17. Security Requirements

> **Catatan jujur:** karena ini proyek front-end dengan data mock, **keamanan nyata (auth, otorisasi, penyimpanan data) belum tercapai** — semuanya simulasi. Tujuannya: desain & logika benar, siap dipasangi backend. AI **tidak boleh mengklaim** aplikasi "aman" untuk produksi.

- RBAC pada route guard, komponen, dan **service layer** (kasir tidak pernah menerima `hargaBeli`, laba, data pemasok).
- PIN: simulasi hashing (mis. Web Crypto SHA-256 + salt) hanya untuk demo; **jangan simpan PIN plaintext**, jangan log PIN. Pembatasan percobaan (5×, kunci 15 menit) diterapkan di service & ditulis agar dipindah ke server nanti.
- Validasi & sanitasi semua input (Zod); hindari `dangerouslySetInnerHTML`; escape teks catatan/nama pelanggan; validasi file upload foto (tipe & ukuran).
- Tidak ada secret/API key di source; konfigurasi lewat `.env` (`VITE_*` hanya untuk nilai non-rahasia).
- Sesi: kedaluwarsa karena tidak aktif (mis. 30 menit, `TBD`) → layar "Sesi habis, masukkan PIN lagi" tanpa kehilangan keranjang.
- Ekspor PDF/Excel: pastikan kasir tidak bisa mengakses (role guard) dan file tidak memuat kolom modal bagi role non-admin.
- **Rencana backend nanti (dicatat di `docs/SECURITY.md`):** hash PIN server-side (Argon2/bcrypt), rate limiting, token sesi, otorisasi di server, audit log server-side, HTTPS, CORS terbatas.

## 18. Privacy & Data Protection

- Data pribadi minimum: nama karyawan, nama pelanggan (opsional), nomor WhatsApp pemasok/pelanggan.
- Nomor WA & alamat **jangan dicatat di log konsol/analitik**.
- Data demo harus fiktif; jangan commit data toko asli ke repo publik.
- Kebijakan retensi (nonaktifkan, bukan hapus; log aktivitas tidak dapat dihapus kasir) — detail retensi `TBD`.
- UU PDP: bila produksi, perlu persetujuan & kebijakan privasi (`TBD`).

## 19. Error Handling Standard

```text
Kode UI → pesan ramah + cara memperbaiki; tanpa detail teknis
VALIDASI     "Jumlah harus angka minimal 1."
STOK_KURANG  "Stok tinggal 3. Kurangi jumlah atau pilih barang lain."
BARCODE_ASING"Kode tidak dikenal. Coba scan ulang atau cari lewat nama."
PIN_SALAH    "PIN salah. Sisa 3 percobaan."
AKUN_TERKUNCI"Akun terkunci sampai 14.32. Hubungi admin untuk atur ulang PIN."
QRIS_GAGAL   "Pembayaran QRIS belum berhasil. Coba lagi atau pilih metode lain."
OFFLINE      "Tidak ada internet. Transaksi tetap tersimpan dan dikirim otomatis nanti."
FORBIDDEN    "Anda tidak punya akses ke halaman ini."
SESI_HABIS   "Sesi berakhir. Masukkan PIN untuk lanjut."
TIDAK_TERDUGA"Terjadi masalah. Coba lagi. Jika tetap terjadi, hubungi admin."
```

- Error boundary tingkat halaman (tidak layar putih). Stack trace tidak tampil ke pengguna.

## 20. Testing Strategy

- **Unit (Vitest) — WAJIB untuk `src/domain/`:** hitung keranjang (grosir, diskon, pembulatan), kembalian & nominal cepat, status stok, kas awal/kas seharusnya/selisih, penguncian PIN (5× → 15 mnt), tidak laku (>60 hari, barang baru), laris & perlu restok & saran qty, bentrok jadwal shift, void/retur menyesuaikan stok & laporan, perbandingan bulan lalu (termasuk bulan lalu = 0), format Rupiah.
- **Komponen (Testing Library):** keypad PIN, kartu barang (Habis/Menipis), pilih varian, modal konfirmasi, bilah offline.
- **E2E (Playwright):** alur F1–F9 pada tablet landscape + HP.
- **Aksesibilitas:** axe-core per layar; cek kontras token; uji keyboard.
- **Uji kegunaan (sesuai brief):** 3 karyawan usia berbeda mencoba F1 → catat waktu (target ≤ 45 dtk untuk 3 barang tunai; ≤ 15 menit onboarding) → revisi.
- **Performa:** pencarian pada ≥ 2.000 barang seed.

## 21. Quality Gates / Definition of Done

```text
Sebuah fitur SELESAI bila:
[ ] Acceptance criteria FR terkait terpenuhi
[ ] Logika di src/domain/ punya unit test & lulus
[ ] Punya state: Memuat / Kosong / Error (+ Offline bila relevan)
[ ] Istilah mengikuti kamus 9.4; pesan error sesuai 19
[ ] Area sentuh ≥ 48px, font ≥ 16/14px, kontras AA (axe lulus)
[ ] Status tidak hanya warna (ikon + teks)
[ ] Guard peran: kasir tidak bisa melihat modal/laba/pemasok (diuji)
[ ] tsc --noEmit, ESLint, Prettier lulus; tidak ada console error/warning
[ ] Responsif di tablet landscape, laptop, HP
[ ] Dokumentasi & Change Log diperbarui
```

---

# BAGIAN F — Operasional (disederhanakan untuk projek UAS)

## 22. Environment Configuration

`development` (dev panel: toggle offline, latensi, error simulasi, reset seed) dan `production-demo` (dev panel mati). `.env.example` disertakan; tidak ada secret.

## 23. Deployment & CI/CD

Build statis (`vite build`) → host statis (Vercel/Netlify/GitHub Pages; `TBD`). CI sederhana (GitHub Actions): install → lint → typecheck → unit test → build. Tidak ada migrasi database.

## 24. Observability

Log konsol hanya di development, format `[TIMESTAMP] - [LEVEL] - [MESSAGE]`; tanpa data sensitif (PIN, nomor WA). `ErrorBoundary` menampilkan pesan ramah. Monitoring eksternal tidak diperlukan.

## 25. Documentation Requirements

```text
README.md (cara menjalankan, akun demo, daftar simulasi)   ARCHITECTURE.md
DECISIONS.md (keputusan & asumsi, jawaban Q-xxx)           REFERENSI.md (Moka/Pawoon/Majoo/Square)
STYLEGUIDE.md (token, komponen)  SECURITY.md (batasan + rencana backend)  CHANGELOG.md
HANDOFF.md (spesifikasi, ekspor aset, catatan interaksi untuk developer — sesuai Tahap 4 brief)
```

---

# BAGIAN G — Cara AI Bekerja

## 26. AI Operating Rules

```text
1. Jangan mengarang requirement yang tidak ada di dokumen ini. Fitur "login tambah barang lain" (Q-001) JANGAN diimplementasi sebelum dijelaskan pemilik proyek.
2. Jangan mengubah arsitektur (lapisan domain → service → UI) tanpa alasan tertulis.
3. Jangan menghapus fungsionalitas yang sudah ada tanpa persetujuan eksplisit.
4. Jangan menaruh secret/API key di source code.
5. Jangan menambah dependency di luar daftar 11 tanpa alasan jelas; cek dulu yang sudah ada.
6. Jangan anggap selesai hanya karena build/jalan — cocokkan Quality Gates (21).
7. Selalu validasi input dan tangani error + state kosong/memuat di setiap layar.
8. Logika bisnis ke src/domain/ (fungsi murni) + unit test; JANGAN menaruh perhitungan uang/stok/kas di komponen UI.
9. Semua uang integer Rupiah; jangan pakai float untuk uang.
10. Jangan pernah menampilkan/mengirim harga modal, laba, atau data pemasok ke sesi kasir.
11. Ketika ambigu, tandai sebagai ambiguitas (tambahkan ke DECISIONS.md) dan ambil keputusan paling konservatif — jangan menebak diam-diam.
12. Jangan menyatakan aplikasi "aman/siap produksi"; semua autentikasi & backend adalah simulasi.
13. Gunakan istilah UI dari kamus 9.4; semua teks UI dalam Bahasa Indonesia.
14. Satu tombol utama per layar; konsistensi posisi tombol.
15. Laporkan file yang diubah dan risiko tersisa di akhir tiap tahap.
```

## 27. AI Execution Protocol

```text
STEP 1  — Baca bagian dokumen yang relevan (FR, layar, aturan hitung)
STEP 2  — Periksa kode yang sudah ada
STEP 3  — Identifikasi dependency yang diperlukan (utamakan yang sudah ada)
STEP 4  — Tulis rencana implementasi singkat → minta review pemilik proyek
STEP 5  — Tulis TEST logika domain dulu (bila ada), lalu implementasi
STEP 6  — Bangun UI semua state (memuat/kosong/error/offline)
STEP 7  — Jalankan lint, typecheck, unit test, axe
STEP 8  — Cek checklist keamanan (17) & Quality Gates (21)
STEP 9  — Perbaiki temuan
STEP 10 — Laporkan perubahan, asumsi baru (DECISIONS.md), dan sisa risiko
```

## 28. Development Roadmap

| Fase | Isi                                                                                                                                         | Hasil / cek                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 0    | Konfirmasi Q-001…Q-007; setup repo, token desain, kamus istilah                                                                             | `DECISIONS.md` terisi                 |
| 1    | Fondasi: Vite+TS, router + guard peran, layout kasir/admin, design system, utilitas Rupiah, service interface + MockAdapter + **seed data** | Layout & komponen dasar; test `money` |
| 2    | **Domain logic murni + unit test** (cart, stock, shift, pin, schedule, reports, restock)                                                    | Cakupan tinggi pada `domain/`         |
| 3    | Login (nama + PIN + kunci) → **Buka Shift (kas awal)** → Menu penjualan → Varian → Keranjang → Pembayaran → Sukses/struk (**F1, F2**)       | Alur F1 ≤ 45 dtk (3 barang)           |
| 4    | Pesanan tertahan, Riwayat, **Void/Retur + persetujuan + log** (**F3**)                                                                      | Log tercatat                          |
| 5    | Admin: Dashboard, Data Barang, Stok, Barang Masuk, Koreksi (**F4**)                                                                         | Stok bertambah, status benar          |
| 6    | **Pemasok (alamat)**, **Data Barang Laku/Tidak Laku**, **Daftar Restock + WA** (**F5, F9**)                                                 | Aturan 13.4 lolos test                |
| 7    | **Laporan harian + bulanan (+ pembanding)**, ekspor PDF/Excel (**F6**)                                                                      | ≤ 3 klik                              |
| 8    | **Jadwal Shift** + tampilan kasir; **Tutup Shift + selisih kas** (**F7, F8**)                                                               | Aturan 13.3 lolos test                |
| 9    | Mode offline (simulasi + antrean + bilah status), tips pertama kali, pengguna & log, pengaturan                                             | State offline lengkap                 |
| 10   | Aksesibilitas (axe, kontras), responsif, mode gelap (opsional), E2E 9 alur                                                                  | Quality Gates lulus                   |
| 11   | Uji kegunaan 3 karyawan, revisi, dokumentasi & **HANDOFF.md**                                                                               | Siap demo UAS                         |

> Kerjakan **per fase**, review tiap fase sebelum lanjut. Jangan minta semua fitur sekaligus.

## 29. Git & Version Control Workflow

```text
Branch : main (stabil), develop, feature/<fitur>, fix/<masalah>, refactor/<area>
Commit : feat: fix: refactor: test: docs: chore:   (contoh: feat(shift): input kas awal pecahan)
PR     : 1 fitur = 1 PR kecil; wajib lulus CI (lint+typecheck+test); checklist Quality Gates ditempel di deskripsi
Rollback: revert PR bermasalah; tag rilis per fase (v0.1 … )
```

## 30. Change Log

```text
[2026-11-24] — Blueprint awal dibuat dari brief UI/UX + tambahan: perbaikan login (Q-001 TBD), laporan bulanan, barang tidak laku, restock, alamat supplier, kas awal saat buka shift, jadwal shift — Alasan: pemilik proyek (Nafila) ingin membangun web berfokus tampilan & logika front end.
```

---

## Cara Memakai Dokumen Ini dengan AI Coding Agent

1. **Upload dokumen ini utuh** di awal sesi. Awali dengan: _"Jadikan dokumen ini sumber kebenaran utama. Jika ada yang tidak jelas, tanyakan dulu sebelum menulis kode."_
2. Mulai dari **Fase 0** (jawab Q-001…Q-007), lalu minta **rencana implementasi** sebelum kode (Protokol Step 4).
3. Kerjakan **bertahap sesuai Roadmap**, review tiap fase; minta review keamanan & aksesibilitas eksplisit setelah tiap fitur.
4. Perbarui **Change Log** dan `DECISIONS.md` setiap ada keputusan baru.

# Keputusan Desain & Asumsi (`DECISIONS.md`)

Dokumen ini mencatat seluruh keputusan arsitektur serta penanganan pertanyaan terbuka (`Q-001` s/d `Q-007`) dari `blueprint-kasir-admin-toko-onderdil-sepeda.md`.

## Status Pertanyaan Terbuka Blueprint

| ID | Pertanyaan | Keputusan / Asumsi Konservatif Saat Ini | Status |
|---|---|---|---|
| **Q-001** | Maksud **"Login tambah barang lain"** belum jelas | **TIDAK diimplementasikan** sesuai Aturan AI #1 (tidak menebak). Layar login murni menampilkan grid kartu karyawan aktif → keypad PIN. Menunggu konfirmasi pemilik proyek (Nafila). | Terbuka (`TBD`) |
| **Q-002** | Harga grosir berlaku mulai berapa pcs? | Field `minQtyGrosir` dan `hargaGrosir` per varian. Saat jumlah item di keranjang ≥ `minQtyGrosir`, harga grosir otomatis diterapkan pada perhitungan subtotal. | Terapkan Asumsi |
| **Q-003** | Login di luar jadwal shift: diblokir atau peringatan? | **Peringatan + modal konfirmasi** ("Tetap Masuk / Batal"), tidak memblokir kasir agar operasional toko tetap berjalan bila ada pergantian mendadak. | Terapkan Asumsi |
| **Q-004** | Retur: stok kembali otomatis? | **Batalkan Transaksi (Void)** mengembalikan stok otomatis setelah disetujui admin. **Retur** memberi pilihan admin saat menyetujui: *Kembalikan ke Stok* atau *Barang Rusak* (tidak menambah stok jual). | Terapkan Asumsi |
| **Q-005** | Admin mengizinkan jual barang Habis lewat apa? | Kasir diblokir saat memilih barang berstok 0 dan diberi tombol **Minta Izin Admin**. Admin memasukkan username & kata sandi admin pada modal di layar kasir; tindakan dicatat di `LogAktivitas`. | Terapkan Asumsi |
| **Q-006** | Pajak (PPN) aktif atau tidak? | Tersedia di menu **Pengaturan**, default **nonaktif** (0%). | Terapkan Asumsi |
| **Q-007** | Daftar barang & harga asli toko menyusul | Menggunakan >50 barang contoh realistis lintas 9 kategori + disediakan fitur **Impor Katalog CSV** di Panel Simulasi Dev untuk mengunggah daftar barang asli saat siap. | Menunggu Data |

## Keputusan Teknis Tambahan

1. **Pure-JS SHA-256 Fallback:** Selain `crypto.subtle.digest`, disediakan fallback SHA-256 pure JS pada `src/services/crypto.ts` agar hashing simulasi tetap berjalan di browser yang mengakses alamat HTTP non-localhost (misal tablet di jaringan LAN lokal).
2. **Boundary Keamanan Lapis Service:** `MockServiceAdapter` membuang `hargaBeli` (`VarianKasirView`) dan `hargaBeliSnapshot` pada output kasir serta melempar `FORBIDDEN` jika akun berperan `kasir` memanggil method khusus `admin`.
3. **Uang Integer Rupiah:** Seluruh harga, diskon persentase, pajak, dan selisih kas dihitung menggunakan integer Rupiah tanpa floating-point desimal uang.
4. **Perubahan Alur Login atas Permintaan Pemilik Proyek (2026-11-26):** Layar login diubah dari kartu pilihan karyawan + keypad PIN menjadi form **Username + Kata Sandi**. Akses ke halaman Kasir atau Dashboard Admin ditentukan otomatis oleh `role` akun yang masuk. Modal Sesi Berakhir, Izin Admin Jual Barang Habis, dan Manajemen Pengguna disesuaikan memakai username dan kata sandi.
5. **Pengecekan Jadwal Shift Saat Login & Tambah Akun di Login (2026-11-26):** Peringatan "Masuk di Luar Jadwal Shift" hanya muncul bagi kasir yang **tidak memiliki jadwal shift pada tanggal hari ini** (mis. Pak Hendra), sehingga kasir yang terjadwal hari ini (`budi`, `siti`) dapat masuk kapan saja tanpa terblokir oleh perbedaan jam demo. Ditambahkan pula tombol **Tambah Akun Baru** di layar login untuk mendaftarkan akun Kasir/Admin baru secara langsung.
6. **Wajib OTP Email Pemilik Toko untuk Semua Pembuatan Akun (2026-11-27):** Seluruh pembuatan akun baru — baik dari tombol **Tambah Akun Baru** di layar login maupun dari menu Admin **Pengguna** — wajib melalui pengiriman dan verifikasi kode OTP 6 digit ke email pemilik toko (`StoreSettings.emailPemilik`, default `pemilik@tokosepedamajujaya.id`). Pengiriman email disimulasikan lewat pratinjau kotak masuk email pemilik toko di UI (`OwnerOtpPreviewCard`) dengan masa berlaku 5 menit, maks 5 kali salah, dan sekali pakai.
7. **Lupa Kata Sandi Wajib Persetujuan OTP Email Pemilik Toko & Navbar Sticky Terpadu (2026-11-28):**
   - Menambahkan alur **Lupa Kata Sandi?** di halaman login (`LoginPage.tsx`, `AuthService.requestForgotPasswordOtp` & `confirmForgotPassword`) menggunakan `OtpChallenge` berjenis `purpose: 'lupa_sandi'`. Setelah disetujui, kata sandi diperbarui dan akun yang sebelumnya terkunci otomatis dibuka (`gagalPin = 0`, `terkunciSampai = undefined`). OTP pembuatan akun (`daftar_akun`) tidak dapat dipakai untuk reset kata sandi dan sebaliknya.
   - Menyatukan `StatusBar` dan header navigasi Kasir (`CashierLayout`) serta header seluler Admin (`AdminLayout`) dalam satu kontainer `sticky top-0 z-30`, membuat sidebar desktop Admin `lg:sticky lg:top-[57px] lg:h-[calc(100vh-57px)]`, serta menyesuaikan offset sticky `CartPanel` (`lg:top-[140px] lg:max-h-[calc(100vh-9.5rem)]`) agar bilah navigasi selalu terlihat saat halaman di-scroll.
8. **Pendaftaran Akun Khusus Kasir & OTP Lupa Sandi ke Email Kasir (2026-12-12):**
   - Menghapus opsi peran **Admin / Pemilik** saat membuat akun baru (baik pada **Tambah Akun Baru** di `LoginPage.tsx` maupun **Tambah Akun Kasir Baru** di `PenggunaPage.tsx`) dan menetapkan `role: 'kasir'` di kontrak & `MockServiceAdapter`.
   - Menambahkan field wajib `email` pada pendaftaran kasir (`User.email`, `UserAdminView.email`, Dexie v4, beserta migrasi non-destruktif email akun demo pada `seed.ts`). Pembuatan akun baru tetap memakai OTP persetujuan ke `StoreSettings.emailPemilik`, sedangkan **Lupa Kata Sandi?** mengirim kode OTP ke **email akun/kasir yang bersangkutan** (bukan ke email admin).





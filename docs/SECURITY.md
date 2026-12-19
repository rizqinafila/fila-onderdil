# Keamanan & Rencana Backend Produksi (`SECURITY.md`)

> **Pernyataan Jujur:** Aplikasi **KasirSepeda** saat ini adalah prototipe **front-end-only dengan data simulasi (IndexedDB/Dexie)**. Aplikasi ini **belum aman untuk penggunaan produksi nyata** karena autentikasi, penyimpanan data, dan kontrol akses berjalan sepenuhnya di browser pengguna.

## 1. Batasan yang Sudah Diterapkan di Simulasi Frontend

1. **RBAC 3 Lapisan:** Penjagaan peran diterapkan di route guard (`RequireAdmin`), komponen UI, dan **service layer** (`MockServiceAdapter`). Sesi kasir tidak pernah menerima field `hargaBeli`, laba, maupun daftar pemasok; panggilan endpoint admin dari peran `kasir` ditolak dengan kode `FORBIDDEN`.
2. **Hashing & Penguncian PIN Simulasi:** PIN tidak disimpan sebagai plaintext melainkan di-hash menggunakan SHA-256 + salt (`src/services/crypto.ts`). Lima kali gagal beruntun mengunci akun selama 15 menit.
3. **Privasi Log:** Utilitas `src/lib/logger.ts` hanya aktif di mode `development` dan menyensor field sensitif (`pin`, `pinHash`, `kontakWA`, `alamat`, `pelanggan`).
4. **Sanitasi & Validasi:** Tidak ada penggunaan `dangerouslySetInnerHTML`; seluruh form & impor CSV divalidasi terlebih dahulu.
5. **Sesi Kedaluwarsa:** Setelah 30 menit tidak aktif, layar terkunci dengan modal `SessionExpiredModal` yang meminta kata sandi ulang tanpa menghapus keranjang.
6. **Persetujuan OTP Pembuatan Akun (Simulasi):** Setiap pembuatan akun wajib memverifikasi OTP 6 digit (hash SHA-256 + salt, sekali pakai, berlaku 5 menit, maks 5 percobaan salah). Kode OTP tidak dicatat ke log konsol (`src/lib/logger.ts`). Karena belum ada server SMTP, pratinjau kotak masuk email pemilik ditampilkan di UI hanya untuk keperluan demo.

## 2. Rencana Pengamanan Saat Backend Dibangun (Produksi)

Saat beralih dari `MockServiceAdapter` ke server nyata:

1. **Autentikasi & Pengiriman Email OTP Server-Side:** Hash kata sandi dengan **Argon2id** atau **bcrypt** di server; hasilkan dan verifikasi OTP sepenuhnya di server lalu kirim email ke `emailPemilik` melalui layanan SMTP/transactional email (tanpa pernah mengembalikan kode OTP di respons API klien). Terbitkan JWT / HTTP-only secure cookie session dengan masa berlaku pendek & refresh rotation.
2. **Rate Limiting di Server:** Terapkan batas percobaan PIN per akun dan per IP (Redis/sliding window) di API gateway agar tidak bisa diakali lewat manipulasi local storage.
3. **Otorisasi Server-Side:** Verifikasi role `admin` vs `kasir` pada setiap endpoint API dan hilangkan kolom `harga_beli` dari query SQL untuk non-admin.
4. **Audit Log Immutable:** Simpan `LogAktivitas` di tabel database append-only server-side dengan timestamp server.
5. **Transport & Infrastruktur:** Wajib HTTPS/TLS, header keamanan (`CSP`, `HSTS`, `X-Frame-Options`), pembatasan CORS ke domain resmi toko, serta enkripsi backup database sesuai prinsip perlindungan data pribadi (UU PDP).


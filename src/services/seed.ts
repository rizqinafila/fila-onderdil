import { SHIFT_PRESETS } from '../lib/constants';
import { resolveProductImage } from '../lib/productImages';
import { hashPin } from './crypto';
import type { KasirSepedaDB } from './db';
import type {
  Barang,
  BarangMasuk,
  HargaPemasok,
  JadwalShift,
  Kategori,
  LogAktivitas,
  PaymentMethod,
  Pemasok,
  PengajuanVoidRetur,
  RiwayatStok,
  Shift,
  StoreSettings,
  Transaksi,
  User,
  Varian,
} from '../domain/types';

function isoDaysAgo(days: number, hour = 10, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateKeyOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function seedDatabase(database: KasirSepedaDB, force = false): Promise<void> {
  const existingUsers = await database.users.toArray();
  const needsUsernameMigration =
    existingUsers.length > 0 && existingUsers.some((u) => !u.username);
  if (existingUsers.length > 0 && !force && !needsUsernameMigration) {
    // Upgrade non-destruktif: isi email default akun demo bila belum ada
    const defaultDemoEmails: Record<string, string> = {
      'usr-admin-1': 'pemilik@tokosepedamajujaya.id',
      'usr-kasir-1': 'budi@tokosepedamajujaya.id',
      'usr-kasir-2': 'siti@tokosepedamajujaya.id',
      'usr-kasir-3': 'hendra@tokosepedamajujaya.id',
    };
    const usersToUpgrade = existingUsers.filter((u) => !u.email && defaultDemoEmails[u.id]);
    if (usersToUpgrade.length > 0) {
      await Promise.all(
        usersToUpgrade.map((u) =>
          database.users.update(u.id, { email: defaultDemoEmails[u.id] }),
        ),
      );
    }

    // Upgrade non-destruktif: ganti foto placeholder 'category:...' menjadi path gambar produk asli
    const existingProducts = await database.products.toArray();
    const toUpgrade = existingProducts.filter((p) => p.fotoUrl.startsWith('category:'));
    if (toUpgrade.length > 0) {
      await Promise.all(
        toUpgrade.map((p) => {
          const nextUrl = resolveProductImage(p.fotoUrl, p.kodeBarang, p.kategoriId);
          return nextUrl ? database.products.update(p.id, { fotoUrl: nextUrl }) : Promise.resolve();
        }),
      );
    }
    return;
  }

  // Pre-compute password hashes before opening the IndexedDB transaction
  // (awaiting non-IndexedDB Web Crypto promises inside a Dexie transaction causes PrematureCommitError)
  const [hashNafila, hashBudi, hashSiti, hashHendra] = await Promise.all([
    hashPin('admin123', 'salt-nafila'),
    hashPin('kasir123', 'salt-budi'),
    hashPin('kasir123', 'salt-siti'),
    hashPin('kasir123', 'salt-hendra'),
  ]);

  await database.transaction(
    'rw',
    [
      database.users,
      database.categories,
      database.products,
      database.variants,
      database.suppliers,
      database.supplierPrices,
      database.barangMasuk,
      database.koreksiStok,
      database.stockHistory,
      database.schedules,
      database.shifts,
      database.transactions,
      database.voidRequests,
      database.activityLogs,
      database.heldOrders,
      database.offlineQueue,
      database.cartDraft,
      database.settings,
      database.otpChallenges,
    ],
    async () => {
      await Promise.all([
        database.users.clear(),
        database.categories.clear(),
        database.products.clear(),
        database.variants.clear(),
        database.suppliers.clear(),
        database.supplierPrices.clear(),
        database.barangMasuk.clear(),
        database.koreksiStok.clear(),
        database.stockHistory.clear(),
        database.schedules.clear(),
        database.shifts.clear(),
        database.transactions.clear(),
        database.voidRequests.clear(),
        database.activityLogs.clear(),
        database.heldOrders.clear(),
        database.offlineQueue.clear(),
        database.cartDraft.clear(),
        database.settings.clear(),
        database.otpChallenges.clear(),
      ]);

      // 1. Settings
      const settings: StoreSettings = {
        id: 'default',
        namaToko: 'Toko Onderdil Sepeda Maju Jaya',
        alamatToko: 'Jl. Ahmad Yani No. 142, Bandung 40121',
        teleponToko: '0812-3456-7890',
        emailPemilik: 'pemilik@tokosepedamajujaya.id',
        headerStruk: 'Suku Cadang Sepeda Lengkap & Terpercaya',
        footerStruk: 'Terima kasih sudah berbelanja! Simpan struk untuk garansi tukar ukuran.',
        pajakAktif: false,
        pajakPersen: 11,
        metodeAktif: { tunai: true, qris: true, transfer: true },
      };
      await database.settings.put(settings);

      // 2. Users (1 Admin + 3 Kasir, kata sandi di-hash SHA-256 + salt)
      const users: User[] = [
        {
          id: 'usr-admin-1',
          nama: 'Nafila (Admin)',
          username: 'nafila',
          email: 'pemilik@tokosepedamajujaya.id',
          role: 'admin',
          pinSalt: 'salt-nafila',
          pinHash: hashNafila,
          aktif: true,
          gagalPin: 0,
          createdAt: isoDaysAgo(180),
        },
        {
          id: 'usr-kasir-1',
          nama: 'Budi Santoso',
          username: 'budi',
          email: 'budi@tokosepedamajujaya.id',
          role: 'kasir',
          pinSalt: 'salt-budi',
          pinHash: hashBudi,
          aktif: true,
          gagalPin: 0,
          createdAt: isoDaysAgo(150),
        },
        {
          id: 'usr-kasir-2',
          nama: 'Siti Rahmawati',
          username: 'siti',
          email: 'siti@tokosepedamajujaya.id',
          role: 'kasir',
          pinSalt: 'salt-siti',
          pinHash: hashSiti,
          aktif: true,
          gagalPin: 0,
          createdAt: isoDaysAgo(120),
        },
        {
          id: 'usr-kasir-3',
          nama: 'Pak Hendra',
          username: 'hendra',
          email: 'hendra@tokosepedamajujaya.id',
          role: 'kasir',
          pinSalt: 'salt-hendra',
          pinHash: hashHendra,
          aktif: true,
          gagalPin: 0,
          createdAt: isoDaysAgo(90),
        },
      ];
      await database.users.bulkPut(users);

      // 3. Categories (9 exact categories from blueprint)
      const categories: Kategori[] = [
        { id: 'cat-ban', nama: 'Ban dan Ban Dalam' },
        { id: 'cat-rantai', nama: 'Rantai dan Gir' },
        { id: 'cat-rem', nama: 'Rem' },
        { id: 'cat-setang', nama: 'Setang dan Handle' },
        { id: 'cat-sadel', nama: 'Sadel dan Seatpost' },
        { id: 'cat-pedal', nama: 'Pedal' },
        { id: 'cat-lampu', nama: 'Lampu dan Aksesori' },
        { id: 'cat-perkakas', nama: 'Perkakas' },
        { id: 'cat-pelumas', nama: 'Pelumas' },
      ];
      await database.categories.bulkPut(categories);

      // 4. Suppliers (4 suppliers in different cities with full addresses)
      const suppliers: Pemasok[] = [
        {
          id: 'sup-1',
          nama: 'CV Roda Jaya Nusantara',
          kategoriDipasok: ['Ban dan Ban Dalam', 'Rantai dan Gir'],
          kontakWA: '081221004455',
          alamat: {
            jalan: 'Jl. Soekarno Hatta No. 318, Ruko Permata Blok B2',
            kota: 'Kota Bandung',
            provinsi: 'Jawa Barat',
            kodePos: '40265',
          },
          petaUrl: 'https://maps.google.com/?q=Bandung+Soekarno+Hatta',
          leadTimeHari: 2,
          syaratBayar: 'Tempo 14 Hari',
          catatanKualitas: 'Stok ban & rantai lengkap, pengiriman cepat area Jawa Barat.',
          aktif: true,
        },
        {
          id: 'sup-2',
          nama: 'PT Kayuh Mandiri Semesta',
          kategoriDipasok: ['Rem', 'Setang dan Handle', 'Sadel dan Seatpost'],
          kontakWA: '081390112233',
          alamat: {
            jalan: 'Jl. Majapahit Km 7 No. 88',
            kota: 'Kota Semarang',
            provinsi: 'Jawa Tengah',
            kodePos: '50192',
          },
          petaUrl: 'https://maps.google.com/?q=Semarang+Majapahit',
          leadTimeHari: 4,
          syaratBayar: 'Cash on Delivery (COD)',
          catatanKualitas: 'Kualitas kampas rem dan sadel konsisten, jarang cacat.',
          aktif: true,
        },
        {
          id: 'sup-3',
          nama: 'UD Bintang Pedal Timur',
          kategoriDipasok: ['Pedal', 'Lampu dan Aksesori', 'Perkakas'],
          kontakWA: '081552334466',
          alamat: {
            jalan: 'Jl. Rungkut Industri III No. 45',
            kota: 'Kota Surabaya',
            provinsi: 'Jawa Timur',
            kodePos: '60293',
          },
          leadTimeHari: 5,
          syaratBayar: 'Transfer Sebelum Kirim',
          catatanKualitas: 'Harga grosir kompetitif untuk pedal dan aksesori lampu USB.',
          aktif: true,
        },
        {
          id: 'sup-4',
          nama: 'Sentra Pelumas & Perawatan Prima',
          kategoriDipasok: ['Pelumas', 'Perkakas'],
          kontakWA: '081188776655',
          alamat: {
            jalan: 'Jl. Daan Mogot Km 11 No. 21A',
            kota: 'Jakarta Barat',
            provinsi: 'DKI Jakarta',
            kodePos: '11710',
          },
          leadTimeHari: 3,
          syaratBayar: 'Tempo 7 Hari',
          catatanKualitas: 'Distributor resmi pelumas rantai dan degreaser.',
          aktif: true,
        },
      ];
      await database.suppliers.bulkPut(suppliers);

      // 5. Realistic Catalog (50+ products across 9 categories with variants, low-stock, out-of-stock, dead-stock, and brand-new items)
      interface SeedSpec {
        kode: string;
        nama: string;
        merek: string;
        cat: string;
        satuan: string;
        min: number;
        rak: string;
        sup: string;
        ageDays: number;
        lastSoldDaysAgo?: number; // undefined = never sold
        varians: {
          label: string;
          compat?: string;
          beli: number;
          jual: number;
          grosir?: number;
          minGrosir?: number;
          stok: number;
          barcode: string;
        }[];
      }

      const specs: SeedSpec[] = [
        // Ban dan Ban Dalam
        {
          kode: 'BAN-001',
          nama: 'Ban Luar Sepeda Gunung Kenda',
          merek: 'Kenda',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 5,
          rak: 'A1',
          sup: 'sup-1',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: '26 x 2.10', compat: 'Velg 26 inci MTB standar', beli: 68000, jual: 95000, grosir: 88000, minGrosir: 4, stok: 14, barcode: '899100100001' },
            { label: '27.5 x 2.10', compat: 'Velg 27.5 inci (650B) MTB', beli: 75000, jual: 105000, grosir: 97000, minGrosir: 4, stok: 3, barcode: '899100100002' },
            { label: '29 x 2.10', compat: 'Velg 29 inci / 700c lebar', beli: 82000, jual: 115000, grosir: 107000, minGrosir: 4, stok: 8, barcode: '899100100003' },
          ],
        },
        {
          kode: 'BAN-002',
          nama: 'Ban Dalam Presta Swallow',
          merek: 'Swallow',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 8,
          rak: 'A2',
          sup: 'sup-1',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: '26 x 1.95/2.125 Presta', compat: 'Pentil kecil (Presta 48mm)', beli: 21000, jual: 32000, grosir: 28000, minGrosir: 5, stok: 4, barcode: '899100100004' },
            { label: '27.5 x 1.95/2.125 Presta', compat: 'Pentil kecil (Presta 48mm)', beli: 23000, jual: 35000, grosir: 31000, minGrosir: 5, stok: 18, barcode: '899100100005' },
          ],
        },
        {
          kode: 'BAN-003',
          nama: 'Ban Dalam Pentil Motor (Schrader)',
          merek: 'Deli Tire',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 8,
          rak: 'A2',
          sup: 'sup-1',
          ageDays: 140,
          lastSoldDaysAgo: 2,
          varians: [
            { label: '20 x 1.75/2.125', compat: 'Sepeda lipat & BMX 20 inci', beli: 18000, jual: 28000, grosir: 25000, minGrosir: 5, stok: 22, barcode: '899100100006' },
            { label: '26 x 1.95/2.125', compat: 'Pentil besar standar pompa motor', beli: 20000, jual: 30000, grosir: 27000, minGrosir: 5, stok: 2, barcode: '899100100007' },
          ],
        },
        {
          kode: 'BAN-004',
          nama: 'Ban Luar Road Bike 700c',
          merek: 'Maxxis',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 4,
          rak: 'A3',
          sup: 'sup-1',
          ageDays: 120,
          lastSoldDaysAgo: 3,
          varians: [
            { label: '700 x 25c', compat: 'Road bike / balap rim sempit', beli: 145000, jual: 195000, stok: 0, barcode: '899100100008' },
            { label: '700 x 28c', compat: 'Road bike / hybrid / gravel ringan', beli: 155000, jual: 205000, stok: 6, barcode: '899100100009' },
          ],
        },
        {
          kode: 'BAN-005',
          nama: 'Ban Luar Sepeda Lipat Tanwall',
          merek: 'CST',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 4,
          rak: 'A3',
          sup: 'sup-1',
          ageDays: 100,
          lastSoldDaysAgo: 4,
          varians: [
            { label: '20 x 1.50 (406)', compat: 'Sepeda lipat 20 inci standar 406', beli: 85000, jual: 120000, stok: 9, barcode: '899100100010' },
            { label: '16 x 1.50 (349)', compat: 'Sepeda lipat 16 plus (349)', beli: 92000, jual: 130000, stok: 3, barcode: '899100100011' },
          ],
        },
        {
          kode: 'BAN-006',
          nama: 'Rim Tape Pelindung Velg',
          merek: 'Zefal',
          cat: 'cat-ban',
          satuan: 'pcs',
          min: 6,
          rak: 'A4',
          sup: 'sup-1',
          ageDays: 110,
          lastSoldDaysAgo: 72,
          varians: [
            { label: '26 / 27.5 inci (20mm)', compat: 'Melindungi ban dalam dari ujung jari-jari', beli: 12000, jual: 22000, stok: 15, barcode: '899100100012' },
          ],
        },

        // Rantai dan Gir
        {
          kode: 'RNT-001',
          nama: 'Rantai Sepeda Shimano HG',
          merek: 'Shimano',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 5,
          rak: 'B1',
          sup: 'sup-1',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: '8 Speed', compat: 'Cocok untuk sproket 6/7/8 speed', beli: 78000, jual: 110000, grosir: 102000, minGrosir: 3, stok: 11, barcode: '899100100013' },
            { label: '9 Speed', compat: 'Cocok untuk sproket 9 speed', beli: 105000, jual: 145000, grosir: 135000, minGrosir: 3, stok: 3, barcode: '899100100014' },
            { label: '10 Speed', compat: 'Cocok untuk drivetrain 10 speed (MTB/Road)', beli: 145000, jual: 195000, grosir: 182000, minGrosir: 3, stok: 2, barcode: '899100100015' },
            { label: '11 Speed', compat: 'Khusus 11 speed (sudah termasuk quick link)', beli: 195000, jual: 260000, stok: 5, barcode: '899100100016' },
          ],
        },
        {
          kode: 'RNT-002',
          nama: 'Sambungan Rantai Missing Link',
          merek: 'KMC',
          cat: 'cat-rantai',
          satuan: 'pasang',
          min: 10,
          rak: 'B1',
          sup: 'sup-1',
          ageDays: 130,
          lastSoldDaysAgo: 2,
          varians: [
            { label: '8 Speed', compat: 'Rantai 6/7/8 speed', beli: 9000, jual: 18000, grosir: 15000, minGrosir: 5, stok: 28, barcode: '899100100017' },
            { label: '9/10 Speed', compat: 'Pilih sesuai lebar rantai', beli: 14000, jual: 25000, grosir: 22000, minGrosir: 5, stok: 7, barcode: '899100100018' },
          ],
        },
        {
          kode: 'RNT-003',
          nama: 'Gir Belakang Cassette Sprocket',
          merek: 'Sunshine',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 3,
          rak: 'B2',
          sup: 'sup-1',
          ageDays: 120,
          lastSoldDaysAgo: 5,
          varians: [
            { label: '8 Speed 11-32T', compat: 'Hub cassette model selongsong (bukan ulir)', beli: 115000, jual: 160000, stok: 6, barcode: '899100100019' },
            { label: '10 Speed 11-42T', compat: 'MTB dengan RD long cage', beli: 185000, jual: 245000, stok: 4, barcode: '899100100020' },
          ],
        },
        {
          kode: 'RNT-004',
          nama: 'Gir Ulir Freewheel 7 Speed',
          merek: 'Shimano Tourney',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 4,
          rak: 'B2',
          sup: 'sup-1',
          ageDays: 130,
          lastSoldDaysAgo: 6,
          varians: [
            { label: '7 Speed 14-28T', compat: 'Hub model drat / ulir', beli: 72000, jual: 105000, stok: 9, barcode: '899100100021' },
          ],
        },
        {
          kode: 'RNT-005',
          nama: 'Crankset Single Chainring 48T',
          merek: 'Prowheel',
          cat: 'cat-rantai',
          satuan: 'set',
          min: 3,
          rak: 'B3',
          sup: 'sup-1',
          ageDays: 95,
          lastSoldDaysAgo: 68,
          varians: [
            { label: '48T Kotak (Square Taper)', compat: 'Sepeda lipat & fixie BB kotak', beli: 140000, jual: 195000, stok: 4, barcode: '899100100022' },
          ],
        },
        {
          kode: 'RNT-006',
          nama: 'Rear Derailleur (RD) Tourney TY300',
          merek: 'Shimano',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 3,
          rak: 'B3',
          sup: 'sup-1',
          ageDays: 115,
          lastSoldDaysAgo: 4,
          varians: [
            { label: '6/7 Speed Baut Langsung', compat: 'Frame dengan anting RD baut', beli: 95000, jual: 135000, stok: 5, barcode: '899100100023' },
          ],
        },

        // Rem
        {
          kode: 'REM-001',
          nama: 'Kampas Rem Cakram Mekanik/Hidrolik',
          merek: 'Shimano B01S',
          cat: 'cat-rem',
          satuan: 'pasang',
          min: 8,
          rak: 'C1',
          sup: 'sup-2',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: 'Resin Kotak (MT200/TX805)', compat: 'Kaliper Shimano MT200, M315, TX805', beli: 22000, jual: 38000, grosir: 33000, minGrosir: 4, stok: 4, barcode: '899100100024' },
            { label: 'Semi Metalik Bulat', compat: 'Kaliper mekanik Zoom / Tektro Novela', beli: 18000, jual: 32000, grosir: 28000, minGrosir: 4, stok: 16, barcode: '899100100025' },
          ],
        },
        {
          kode: 'REM-002',
          nama: 'Kampas Rem V-Brake Karet',
          merek: 'Jagwire',
          cat: 'cat-rem',
          satuan: 'pasang',
          min: 6,
          rak: 'C1',
          sup: 'sup-2',
          ageDays: 130,
          lastSoldDaysAgo: 3,
          varians: [
            { label: '70mm Baut Lurus', compat: 'Velg alloy MTB/Lipat rem V-brake', beli: 14000, jual: 25000, grosir: 22000, minGrosir: 4, stok: 19, barcode: '899100100026' },
            { label: '55mm Road Caliper', compat: 'Rem U-brake sepeda balap', beli: 19000, jual: 32000, stok: 0, barcode: '899100100027' },
          ],
        },
        {
          kode: 'REM-003',
          nama: 'Piringan Rotor Cakram 6 Baut',
          merek: 'Tektro',
          cat: 'cat-rem',
          satuan: 'pcs',
          min: 4,
          rak: 'C2',
          sup: 'sup-2',
          ageDays: 120,
          lastSoldDaysAgo: 8,
          varians: [
            { label: '160 mm', compat: 'Standar MTB depan/belakang 6-bolt', beli: 55000, jual: 85000, stok: 9, barcode: '899100100028' },
            { label: '180 mm', compat: 'Butuh adaptor kaliper 180mm', beli: 68000, jual: 105000, stok: 5, barcode: '899100100029' },
          ],
        },
        {
          kode: 'REM-004',
          nama: 'Kabel Kawat Rem Dalam Stainless',
          merek: 'Polygon',
          cat: 'cat-rem',
          satuan: 'pcs',
          min: 10,
          rak: 'C2',
          sup: 'sup-2',
          ageDays: 140,
          lastSoldDaysAgo: 2,
          varians: [
            { label: 'MTB Kepala Palu (1.7m)', compat: 'Tuas rem MTB & sepeda lipat', beli: 8000, jual: 15000, grosir: 12000, minGrosir: 5, stok: 32, barcode: '899100100030' },
          ],
        },
        {
          kode: 'REM-005',
          nama: 'Set Rem Hidrolik MT200 Depan-Belakang',
          merek: 'Shimano',
          cat: 'cat-rem',
          satuan: 'set',
          min: 2,
          rak: 'C3',
          sup: 'sup-2',
          ageDays: 90,
          lastSoldDaysAgo: 12,
          varians: [
            { label: 'Kiri Depan / Kanan Belakang', compat: 'Sudah terisi oli mineral, tinggal pasang', beli: 420000, jual: 540000, stok: 3, barcode: '899100100031' },
          ],
        },
        {
          kode: 'REM-006',
          nama: 'Minyak Rem Mineral Oil 60 ml',
          merek: 'Shimano',
          cat: 'cat-rem',
          satuan: 'botol',
          min: 4,
          rak: 'C3',
          sup: 'sup-2',
          ageDays: 100,
          lastSoldDaysAgo: 15,
          varians: [
            { label: '60 ml', compat: 'Khusus sistem rem hidrolik Shimano/Tektro', beli: 48000, jual: 72000, stok: 7, barcode: '899100100032' },
          ],
        },

        // Setang dan Handle
        {
          kode: 'STG-001',
          nama: 'Handle Grip Karet Empuk Lock-On',
          merek: 'Rockbros',
          cat: 'cat-setang',
          satuan: 'pasang',
          min: 5,
          rak: 'D1',
          sup: 'sup-2',
          ageDays: 140,
          lastSoldDaysAgo: 2,
          varians: [
            { label: 'Hitam Standar', compat: 'Diameter setang 22.2 mm (MTB/Lipat)', beli: 26000, jual: 45000, grosir: 40000, minGrosir: 3, stok: 12, barcode: '899100100033' },
            { label: 'Hitam-Oranye Ergonomis', compat: 'Dengan sandaran telapak tangan', beli: 35000, jual: 58000, stok: 4, barcode: '899100100034' },
          ],
        },
        {
          kode: 'STG-002',
          nama: 'Bar Tape Balap Anti Slip EVA',
          merek: 'Gub',
          cat: 'cat-setang',
          satuan: 'set',
          min: 4,
          rak: 'D1',
          sup: 'sup-2',
          ageDays: 110,
          lastSoldDaysAgo: 9,
          varians: [
            { label: 'Hitam Karbon', compat: 'Untuk dropbar road bike / gravel', beli: 38000, jual: 65000, stok: 7, barcode: '899100100035' },
          ],
        },
        {
          kode: 'STG-003',
          nama: 'Setang Flat Bar Alloy 720mm',
          merek: 'Entity',
          cat: 'cat-setang',
          satuan: 'pcs',
          min: 3,
          rak: 'D2',
          sup: 'sup-2',
          ageDays: 110,
          lastSoldDaysAgo: 75,
          varians: [
            { label: 'Oversize 31.8 mm', compat: 'Stem oversize 31.8 mm', beli: 95000, jual: 140000, stok: 5, barcode: '899100100036' },
          ],
        },
        {
          kode: 'STG-004',
          nama: 'Stem Pendek MTB Alloy',
          merek: 'Wake',
          cat: 'cat-setang',
          satuan: 'pcs',
          min: 3,
          rak: 'D2',
          sup: 'sup-2',
          ageDays: 100,
          lastSoldDaysAgo: 18,
          varians: [
            { label: '45mm (31.8)', compat: 'Steerer fork 28.6 mm, setang 31.8 mm', beli: 62000, jual: 95000, stok: 6, barcode: '899100100037' },
          ],
        },
        {
          kode: 'STG-005',
          nama: 'Bel Sepeda Mini Aluminium Nyaring',
          merek: 'Cateye',
          cat: 'cat-setang',
          satuan: 'pcs',
          min: 6,
          rak: 'D3',
          sup: 'sup-3',
          ageDays: 130,
          lastSoldDaysAgo: 3,
          varians: [
            { label: 'Hitam Matte', compat: 'Setang 22.2 - 31.8 mm', beli: 15000, jual: 28000, grosir: 24000, minGrosir: 4, stok: 15, barcode: '899100100038' },
          ],
        },

        // Sadel dan Seatpost
        {
          kode: 'SDL-001',
          nama: 'Sadel Nyaman Gel Lebar',
          merek: 'Velo Plush',
          cat: 'cat-sadel',
          satuan: 'pcs',
          min: 4,
          rak: 'E1',
          sup: 'sup-2',
          ageDays: 140,
          lastSoldDaysAgo: 2,
          varians: [
            { label: 'Lebar Empuk (City/Lipat)', compat: 'Rel standar clamp baut', beli: 68000, jual: 105000, grosir: 95000, minGrosir: 3, stok: 8, barcode: '899100100039' },
            { label: 'Sport Ramping (MTB)', compat: 'Dengan lubang sirkulasi udara tengah', beli: 72000, jual: 112000, stok: 3, barcode: '899100100040' },
          ],
        },
        {
          kode: 'SDL-002',
          nama: 'Cover Sarung Sadel Busa Gel',
          merek: 'West Biking',
          cat: 'cat-sadel',
          satuan: 'pcs',
          min: 6,
          rak: 'E1',
          sup: 'sup-2',
          ageDays: 130,
          lastSoldDaysAgo: 1,
          varians: [
            { label: 'Ukuran Standar MTB', compat: 'Cocok untuk hampir semua sadel sport', beli: 22000, jual: 38000, grosir: 33000, minGrosir: 4, stok: 2, barcode: '899100100041' },
          ],
        },
        {
          kode: 'SDL-003',
          nama: 'Seatpost Alloy Panjang 350mm',
          merek: 'United',
          cat: 'cat-sadel',
          satuan: 'pcs',
          min: 4,
          rak: 'E2',
          sup: 'sup-2',
          ageDays: 120,
          lastSoldDaysAgo: 14,
          varians: [
            { label: '27.2 mm', compat: 'Ukur diameter dalam frame sebelum pasang', beli: 52000, jual: 80000, stok: 7, barcode: '899100100042' },
            { label: '31.6 mm', compat: 'Umum untuk frame MTB modern', beli: 55000, jual: 85000, stok: 5, barcode: '899100100043' },
            { label: '33.9 mm (Lipat)', compat: 'Khusus sepeda lipat panjang 550mm', beli: 78000, jual: 115000, stok: 4, barcode: '899100100044' },
          ],
        },
        {
          kode: 'SDL-004',
          nama: 'Clamp Seatpost Quick Release',
          merek: 'Pacific',
          cat: 'cat-sadel',
          satuan: 'pcs',
          min: 5,
          rak: 'E2',
          sup: 'sup-2',
          ageDays: 95,
          lastSoldDaysAgo: 65,
          varians: [
            { label: '31.8 mm', compat: 'Untuk seatpost 27.2 mm', beli: 11000, jual: 22000, stok: 12, barcode: '899100100045' },
          ],
        },

        // Pedal
        {
          kode: 'PDL-001',
          nama: 'Pedal Alloy Bearing Anti Selip',
          merek: 'Promend',
          cat: 'cat-pedal',
          satuan: 'pasang',
          min: 4,
          rak: 'F1',
          sup: 'sup-3',
          ageDays: 135,
          lastSoldDaysAgo: 2,
          varians: [
            { label: 'As Besar 9/16 (MTB/Lipat)', compat: 'Ulir standar sepeda dewasa (14mm)', beli: 68000, jual: 105000, grosir: 95000, minGrosir: 3, stok: 10, barcode: '899100100046' },
            { label: 'Lipat (Folding)', compat: 'Bisa dilipat ke dalam untuk sepeda lipat', beli: 58000, jual: 90000, stok: 4, barcode: '899100100047' },
          ],
        },
        {
          kode: 'PDL-002',
          nama: 'Pedal Plastik Nylon Lebar',
          merek: 'Wellgo',
          cat: 'cat-pedal',
          satuan: 'pasang',
          min: 6,
          rak: 'F1',
          sup: 'sup-3',
          ageDays: 140,
          lastSoldDaysAgo: 4,
          varians: [
            { label: 'As Besar 9/16', compat: 'Crank MTB / City / Lipat', beli: 26000, jual: 42000, grosir: 36000, minGrosir: 4, stok: 15, barcode: '899100100048' },
            { label: 'As Kecil 1/2 (Anak/BMX)', compat: 'Crank tipe one-piece / sepeda anak', beli: 20000, jual: 34000, stok: 8, barcode: '899100100049' },
          ],
        },
        {
          kode: 'PDL-003',
          nama: 'Pedal Cleat MTB SPD',
          merek: 'Shimano M520',
          cat: 'cat-pedal',
          satuan: 'pasang',
          min: 2,
          rak: 'F2',
          sup: 'sup-3',
          ageDays: 100,
          lastSoldDaysAgo: 80,
          varians: [
            { label: 'Hitam + Cleat SM-SH51', compat: 'Khusus sepatu sepeda cleat 2-baut', beli: 310000, jual: 415000, stok: 3, barcode: '899100100050' },
          ],
        },

        // Lampu dan Aksesori
        {
          kode: 'LMP-001',
          nama: 'Lampu Depan USB Rechargeable 400 Lumen',
          merek: 'Rockbros',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 5,
          rak: 'G1',
          sup: 'sup-3',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: '400 Lumen Hitam', compat: 'Braket karet universal setang 22-35mm', beli: 55000, jual: 88000, grosir: 80000, minGrosir: 3, stok: 3, barcode: '899100100051' },
            { label: '800 Lumen Aluminium', compat: 'Tahan hujan IPX6 + kabel Type-C', beli: 95000, jual: 145000, stok: 7, barcode: '899100100052' },
          ],
        },
        {
          kode: 'LMP-002',
          nama: 'Lampu Belakang LED Kedip USB',
          merek: 'Raypal',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 6,
          rak: 'G1',
          sup: 'sup-3',
          ageDays: 140,
          lastSoldDaysAgo: 2,
          varians: [
            { label: 'Merah-Putih USB', compat: 'Pasang di seatpost segala ukuran', beli: 21000, jual: 36000, grosir: 31000, minGrosir: 4, stok: 14, barcode: '899100100053' },
          ],
        },
        {
          kode: 'AKS-001',
          nama: 'Tempat Botol Minum (Bottle Cage)',
          merek: 'Topeak',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 6,
          rak: 'G2',
          sup: 'sup-3',
          ageDays: 130,
          lastSoldDaysAgo: 3,
          varians: [
            { label: 'Plastik Ringan Hitam', compat: 'Sudah termasuk 2 baut L frame', beli: 16000, jual: 28000, grosir: 24000, minGrosir: 5, stok: 20, barcode: '899100100054' },
          ],
        },
        {
          kode: 'AKS-002',
          nama: 'Botol Minum Sepeda 650ml',
          merek: 'Polygon',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 5,
          rak: 'G2',
          sup: 'sup-3',
          ageDays: 120,
          lastSoldDaysAgo: 5,
          varians: [
            { label: '650ml Hitam-Biru', compat: 'BPA Free, pas di bottle cage standar', beli: 24000, jual: 40000, stok: 11, barcode: '899100100055' },
          ],
        },
        {
          kode: 'AKS-003',
          nama: 'Kunci Gembok Kabel Sepeda 4 Digit',
          merek: 'Polygon',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 4,
          rak: 'G3',
          sup: 'sup-3',
          ageDays: 120,
          lastSoldDaysAgo: 6,
          varians: [
            { label: 'Panjang 120 cm', compat: 'Kombinasi angka bisa diatur ulang', beli: 38000, jual: 62000, stok: 8, barcode: '899100100056' },
          ],
        },
        {
          kode: 'AKS-004',
          nama: 'Standar Samping Sepeda Adjustable',
          merek: 'United',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 4,
          rak: 'G3',
          sup: 'sup-3',
          ageDays: 115,
          lastSoldDaysAgo: 7,
          varians: [
            { label: '20 - 29 inci Alloy', compat: 'Jepit chainstay belakang dengan karet pelindung', beli: 36000, jual: 58000, stok: 9, barcode: '899100100057' },
          ],
        },
        {
          kode: 'AKS-005',
          nama: 'Tas Segitiga Frame Anti Air',
          merek: 'Rockbros',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 4,
          rak: 'G4',
          sup: 'sup-3',
          ageDays: 15, // BARU (< 60 hari, belum pernah terjual -> TIDAK boleh ditandai Tidak Laku!)
          lastSoldDaysAgo: undefined,
          varians: [
            { label: '1.5 Liter Hitam', compat: 'Pasang dengan strap velcro di top tube', beli: 52000, jual: 85000, stok: 10, barcode: '899100100058' },
          ],
        },
        {
          kode: 'AKS-006',
          nama: 'Speedometer Sepeda Kabel Klasik',
          merek: 'Sundding',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 3,
          rak: 'G4',
          sup: 'sup-3',
          ageDays: 125,
          lastSoldDaysAgo: 88,
          varians: [
            { label: 'LCD Monokrom', compat: 'Sensor magnet di jari-jari roda depan', beli: 42000, jual: 70000, stok: 6, barcode: '899100100059' },
          ],
        },

        // Perkakas
        {
          kode: 'PRK-001',
          nama: 'Kunci L Lipat Multitool 16-in-1',
          merek: 'Bike Hand',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 4,
          rak: 'H1',
          sup: 'sup-3',
          ageDays: 140,
          lastSoldDaysAgo: 3,
          varians: [
            { label: '16 Fungsi Baja', compat: 'Kunci L 2-6mm, obeng, kunci pas', beli: 45000, jual: 75000, stok: 9, barcode: '899100100060' },
          ],
        },
        {
          kode: 'PRK-002',
          nama: 'Alat Tambal Ban Darurat + Congkelan',
          merek: 'Red Sun',
          cat: 'cat-perkakas',
          satuan: 'set',
          min: 8,
          rak: 'H1',
          sup: 'sup-3',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: 'Isi 12 Karet + Lem + 2 Congkelan', compat: 'Praktis dibawa di tas sadel', beli: 12000, jual: 24000, grosir: 20000, minGrosir: 5, stok: 17, barcode: '899100100061' },
          ],
        },
        {
          kode: 'PRK-003',
          nama: 'Pompa Mini Portable + Braket',
          merek: 'Giyo',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 4,
          rak: 'H2',
          sup: 'sup-3',
          ageDays: 130,
          lastSoldDaysAgo: 4,
          varians: [
            { label: 'Dual Valve (Presta & Schrader)', compat: 'Maksimal 100 PSI, ringan dibawa gowes', beli: 58000, jual: 92000, stok: 6, barcode: '899100100062' },
          ],
        },
        {
          kode: 'PRK-004',
          nama: 'Pemotong Rantai Sepeda (Chain Cutter)',
          merek: 'Toopre',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 3,
          rak: 'H2',
          sup: 'sup-4',
          ageDays: 110,
          lastSoldDaysAgo: 11,
          varians: [
            { label: '7-11 Speed', compat: 'Bisa untuk semua rantai 7 hingga 11 speed', beli: 38000, jual: 65000, stok: 5, barcode: '899100100063' },
          ],
        },
        {
          kode: 'PRK-005',
          nama: 'Kunci Ruji / Jari-Jari Bulat 8 Ukuran',
          merek: 'Icetoolz',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 3,
          rak: 'H3',
          sup: 'sup-4',
          ageDays: 100,
          lastSoldDaysAgo: undefined, // umur > 60 hari & belum pernah terjual -> Tidak Laku!
          varians: [
            { label: '8 Slot (10G-15G)', compat: 'Untuk menyetel kelurusan velg', beli: 22000, jual: 38000, stok: 7, barcode: '899100100064' },
          ],
        },
        {
          kode: 'PRK-006',
          nama: 'Pompa Lantai Berdiri Dengan Meteran PSI',
          merek: 'United',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 3,
          rak: 'H3',
          sup: 'sup-3',
          ageDays: 20, // baru < 60 hari
          lastSoldDaysAgo: 5,
          varians: [
            { label: 'Tabung Besi 160 PSI', compat: 'Kepala pompa otomatis Presta/Schrader', beli: 110000, jual: 165000, stok: 4, barcode: '899100100065' },
          ],
        },

        // Pelumas
        {
          kode: 'PLM-001',
          nama: 'Pelumas Rantai Sepeda Dry Lube 100 ml',
          merek: 'Finish Line',
          cat: 'cat-pelumas',
          satuan: 'botol',
          min: 6,
          rak: 'I1',
          sup: 'sup-4',
          ageDays: 140,
          lastSoldDaysAgo: 1,
          varians: [
            { label: '100 ml (Cuaca Kering)', compat: 'Tidak mudah menarik debu jalanan', beli: 34000, jual: 55000, grosir: 49000, minGrosir: 4, stok: 3, barcode: '899100100066' },
            { label: '60 ml Mini', compat: 'Ukuran ringkas mudah dibawa touring', beli: 24000, jual: 39000, stok: 12, barcode: '899100100067' },
          ],
        },
        {
          kode: 'PLM-002',
          nama: 'Pelumas Rantai Wet Lube 100 ml',
          merek: 'Finish Line',
          cat: 'cat-pelumas',
          satuan: 'botol',
          min: 5,
          rak: 'I1',
          sup: 'sup-4',
          ageDays: 135,
          lastSoldDaysAgo: 2,
          varians: [
            { label: '100 ml (Musim Hujan)', compat: 'Tahan cipratan air dan lumpur', beli: 36000, jual: 58000, grosir: 52000, minGrosir: 4, stok: 9, barcode: '899100100068' },
          ],
        },
        {
          kode: 'PLM-003',
          nama: 'Cairan Pembersih Rantai Degreaser 250 ml',
          merek: 'Zefal',
          cat: 'cat-pelumas',
          satuan: 'botol',
          min: 4,
          rak: 'I2',
          sup: 'sup-4',
          ageDays: 120,
          lastSoldDaysAgo: 4,
          varians: [
            { label: '250 ml Spray', compat: 'Melarutkan kerak oli rantai dan sproket', beli: 42000, jual: 68000, stok: 7, barcode: '899100100069' },
          ],
        },
        {
          kode: 'PLM-004',
          nama: 'Gemuk Bearing Sepeda Anti Air 100 gr',
          merek: 'Motorex',
          cat: 'cat-pelumas',
          satuan: 'pot',
          min: 4,
          rak: 'I2',
          sup: 'sup-4',
          ageDays: 130,
          lastSoldDaysAgo: 7,
          varians: [
            { label: '100 gr Pot', compat: 'Untuk hub roda, bottom bracket, dan headset', beli: 38000, jual: 62000, stok: 6, barcode: '899100100070' },
          ],
        },
        {
          kode: 'PLM-005',
          nama: 'Cairan Anti Bocor Tubeless Sealant 250 ml',
          merek: 'Stan NoTubes',
          cat: 'cat-pelumas',
          satuan: 'botol',
          min: 3,
          rak: 'I3',
          sup: 'sup-4',
          ageDays: 95,
          lastSoldDaysAgo: 70,
          varians: [
            { label: '250 ml', compat: 'Khusus ban & velg tubeless ready', beli: 78000, jual: 118000, stok: 5, barcode: '899100100071' },
          ],
        },
      ];

      // Add extra everyday items to cross 50+ distinct products
      const extraSpecs: SeedSpec[] = [
        {
          kode: 'BAN-007',
          nama: 'Pentil Tubeless Alloy Sepasang',
          merek: 'Risk',
          cat: 'cat-ban',
          satuan: 'pasang',
          min: 4,
          rak: 'A4',
          sup: 'sup-1',
          ageDays: 80,
          lastSoldDaysAgo: 10,
          varians: [{ label: '48 mm Hitam', compat: 'Lubang velg Presta', beli: 28000, jual: 48000, stok: 9, barcode: '899100100072' }],
        },
        {
          kode: 'RNT-007',
          nama: 'Anting RD Universal Alloy',
          merek: 'Union',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 4,
          rak: 'B4',
          sup: 'sup-1',
          ageDays: 90,
          lastSoldDaysAgo: 15,
          varians: [{ label: 'Tipe Standar MTB', compat: 'Pengaman frame saat sepeda jatuh', beli: 22000, jual: 38000, stok: 8, barcode: '899100100073' }],
        },
        {
          kode: 'REM-007',
          nama: 'Tuas Rem Alloy Sepasang',
          merek: 'Tektro',
          cat: 'cat-rem',
          satuan: 'pasang',
          min: 4,
          rak: 'C4',
          sup: 'sup-2',
          ageDays: 100,
          lastSoldDaysAgo: 12,
          varians: [{ label: 'V-Brake / Cakram Mekanik', compat: 'Setang 22.2 mm', beli: 42000, jual: 68000, stok: 6, barcode: '899100100074' }],
        },
        {
          kode: 'STG-006',
          nama: 'Spion Sepeda Lipat Cembung',
          merek: 'Hafny',
          cat: 'cat-setang',
          satuan: 'pcs',
          min: 4,
          rak: 'D3',
          sup: 'sup-3',
          ageDays: 85,
          lastSoldDaysAgo: 14,
          varians: [{ label: 'Ujung Setang Kanan/Kiri', compat: 'Ujung handle grip berlubang 16-22mm', beli: 46000, jual: 75000, stok: 7, barcode: '899100100075' }],
        },
        {
          kode: 'SDL-005',
          nama: 'Tas Bawah Sadel Anti Hujan',
          merek: 'Roswheel',
          cat: 'cat-sadel',
          satuan: 'pcs',
          min: 4,
          rak: 'E3',
          sup: 'sup-3',
          ageDays: 80,
          lastSoldDaysAgo: 9,
          varians: [{ label: '1.0 Liter Hitam', compat: 'Muat ban dalam cadangan & multitool', beli: 38000, jual: 62000, stok: 8, barcode: '899100100076' }],
        },
        {
          kode: 'PDL-004',
          nama: 'Reflektor Mata Kucing Pedal',
          merek: 'CatEye',
          cat: 'cat-pedal',
          satuan: 'set',
          min: 5,
          rak: 'F2',
          sup: 'sup-3',
          ageDays: 100,
          lastSoldDaysAgo: 64,
          varians: [{ label: 'Isi 4 pcs Kuning', compat: 'Pedal lubang baut standar', beli: 10000, jual: 18000, stok: 14, barcode: '899100100077' }],
        },
        {
          kode: 'AKS-007',
          nama: 'Helm Sepeda Ventilasi Ringan',
          merek: 'Cairbull',
          cat: 'cat-lampu',
          satuan: 'pcs',
          min: 3,
          rak: 'G5',
          sup: 'sup-3',
          ageDays: 95,
          lastSoldDaysAgo: 8,
          varians: [
            { label: 'Ukuran M (54-58 cm)', compat: 'Dengan pengatur lingkar kepala', beli: 135000, jual: 195000, stok: 4, barcode: '899100100078' },
            { label: 'Ukuran L (58-62 cm)', compat: 'Dengan pengatur lingkar kepala', beli: 135000, jual: 195000, stok: 3, barcode: '899100100079' },
          ],
        },
        {
          kode: 'AKS-008',
          nama: 'Sarung Tangan Sepeda Half Finger',
          merek: 'Rockbros',
          cat: 'cat-lampu',
          satuan: 'pasang',
          min: 5,
          rak: 'G5',
          sup: 'sup-3',
          ageDays: 90,
          lastSoldDaysAgo: 4,
          varians: [
            { label: 'Size M', compat: 'Bantalan telapak gel antiselip', beli: 36000, jual: 58000, stok: 9, barcode: '899100100080' },
            { label: 'Size L', compat: 'Bantalan telapak gel antiselip', beli: 36000, jual: 58000, stok: 6, barcode: '899100100081' },
          ],
        },
        {
          kode: 'PRK-007',
          nama: 'Sikat Pembersih Rantai 3 Sisi',
          merek: 'Park Tool Style',
          cat: 'cat-perkakas',
          satuan: 'pcs',
          min: 5,
          rak: 'H4',
          sup: 'sup-4',
          ageDays: 100,
          lastSoldDaysAgo: 3,
          varians: [{ label: 'Biru Bulu Keras', compat: 'Membersihkan rantai tanpa dilepas', beli: 14000, jual: 26000, stok: 12, barcode: '899100100082' }],
        },
        {
          kode: 'PLM-006',
          nama: 'Cairan Pengkilap Frame Sepeda Matte/Gloss',
          merek: 'Muc-Off',
          cat: 'cat-pelumas',
          satuan: 'botol',
          min: 4,
          rak: 'I3',
          sup: 'sup-4',
          ageDays: 75,
          lastSoldDaysAgo: 16,
          varians: [{ label: '250 ml', compat: 'Aman untuk cat frame alloy maupun karbon', beli: 54000, jual: 85000, stok: 5, barcode: '899100100083' }],
        },
        {
          kode: 'BAN-008',
          nama: 'Jari-Jari Stainless Hitam + Nipple',
          merek: 'Pillar',
          cat: 'cat-ban',
          satuan: 'ikat',
          min: 4,
          rak: 'A5',
          sup: 'sup-1',
          ageDays: 110,
          lastSoldDaysAgo: 20,
          varians: [
            { label: '26 inci (260mm) isi 36', compat: 'Untuk 1 roda 36 hole', beli: 45000, jual: 72000, stok: 6, barcode: '899100100084' },
            { label: '27.5 inci (272mm) isi 36', compat: 'Untuk 1 roda 36 hole', beli: 48000, jual: 75000, stok: 5, barcode: '899100100085' },
          ],
        },
        {
          kode: 'RNT-008',
          nama: 'Shifter Operan Kanan 8 Speed',
          merek: 'Shimano Altus M315',
          cat: 'cat-rantai',
          satuan: 'pcs',
          min: 3,
          rak: 'B4',
          sup: 'sup-1',
          ageDays: 105,
          lastSoldDaysAgo: 11,
          varians: [{ label: '8 Speed Trigger Kanan', compat: 'Untuk RD Shimano 8 speed', beli: 115000, jual: 160000, stok: 4, barcode: '899100100086' }],
        },
      ];

      const allSpecs = [...specs, ...extraSpecs];
      const products: Barang[] = [];
      const variants: Varian[] = [];
      const supplierPrices: HargaPemasok[] = [];

      allSpecs.forEach((spec, pIdx) => {
        const barangId = `brg-${String(pIdx + 1).padStart(3, '0')}`;
        const createdAt = isoDaysAgo(spec.ageDays, 9, 0);
        const lastSoldAt =
          spec.lastSoldDaysAgo !== undefined ? isoDaysAgo(spec.lastSoldDaysAgo, 14, 30) : undefined;

        products.push({
          id: barangId,
          kodeBarang: spec.kode,
          barcode: spec.varians[0]?.barcode,
          nama: spec.nama,
          merek: spec.merek,
          kategoriId: spec.cat,
          fotoUrl: resolveProductImage(undefined, spec.kode, spec.cat) ?? `category:${spec.cat}`,
          satuan: spec.satuan,
          aktif: true,
          batasMinStok: spec.min,
          lokasiRak: spec.rak,
          createdAt,
          lastSoldAt,
        });

        spec.varians.forEach((v, vIdx) => {
          const varianId = `var-${String(pIdx + 1).padStart(3, '0')}-${vIdx + 1}`;
          variants.push({
            id: varianId,
            barangId,
            label: v.label,
            catatanKompatibilitas: v.compat,
            hargaBeli: v.beli,
            hargaJual: v.jual,
            hargaGrosir: v.grosir,
            minQtyGrosir: v.minGrosir,
            stok: v.stok,
            barcode: v.barcode,
          });
          supplierPrices.push({
            id: `hp-${varianId}`,
            pemasokId: spec.sup,
            varianId,
            hargaBeli: v.beli,
            updatedAt: isoDaysAgo(30, 10, 0),
          });
        });
      });

      await database.products.bulkPut(products);
      await database.variants.bulkPut(variants);
      await database.supplierPrices.bulkPut(supplierPrices);

      // 6. Weekly Shift Schedules (Senin s/d Minggu minggu ini)
      const schedules: JadwalShift[] = [];
      for (let offset = -2; offset <= 4; offset++) {
        const tgl = dateKeyOffset(offset);
        schedules.push({
          id: `sch-budi-${offset}`,
          userId: 'usr-kasir-1',
          tanggal: tgl,
          namaShift: 'Pagi',
          mulai: SHIFT_PRESETS.Pagi.mulai,
          selesai: SHIFT_PRESETS.Pagi.selesai,
        });
        schedules.push({
          id: `sch-siti-${offset}`,
          userId: 'usr-kasir-2',
          tanggal: tgl,
          namaShift: 'Siang',
          mulai: SHIFT_PRESETS.Siang.mulai,
          selesai: SHIFT_PRESETS.Siang.selesai,
        });
        // Pak Hendra tidak dijadwalkan hari ini (offset === 0) agar penguji bisa melihat peringatan "di luar jadwal"
        if (offset !== 0) {
          schedules.push({
            id: `sch-hendra-${offset}`,
            userId: 'usr-kasir-3',
            tanggal: tgl,
            namaShift: 'Sore',
            mulai: SHIFT_PRESETS.Sore.mulai,
            selesai: SHIFT_PRESETS.Sore.selesai,
          });
        }
      }
      await database.schedules.bulkPut(schedules);

      // 7. Historical Shifts + 90-day Transactions (for daily, monthly MoM, top 25% restock, dead stock)
      const shifts: Shift[] = [
        {
          id: 'shf-hist-1',
          userId: 'usr-kasir-1',
          userName: 'Budi Santoso',
          bukaAt: isoDaysAgo(1, 8, 0),
          kasAwal: 250000,
          tutupAt: isoDaysAgo(1, 14, 5),
          kasAkhirDihitung: 865000,
          kasSeharusnya: 865000,
          selisih: 0,
        },
      ];
      await database.shifts.bulkPut(shifts);

      // Pick fast-moving variants (indices matching low-stock & popular items for restock recommendations)
      const popularVariantIds = [
        'var-001-2', // Ban Luar 27.5 x 2.10 (stok 3, min 5 -> Perlu Restok!)
        'var-002-1', // Ban Dalam 26 Presta (stok 4, min 8 -> Perlu Restok!)
        'var-003-2', // Ban Dalam Schrader 26 (stok 2, min 8 -> Perlu Restok!)
        'var-007-2', // Rantai 9 Speed (stok 3, min 5 -> Perlu Restok!)
        'var-007-3', // Rantai 10 Speed (stok 2, min 5 -> Perlu Restok!)
        'var-013-1', // Kampas Rem Resin (stok 4, min 8 -> Perlu Restok!)
        'var-025-1', // Cover Sadel Gel (stok 2, min 6 -> Perlu Restok!)
        'var-031-1', // Lampu Depan 400 Lumen (stok 3, min 5 -> Perlu Restok!)
        'var-044-1', // Pelumas Dry Lube 100ml (stok 3, min 6 -> Perlu Restok!)
        'var-001-1', // Ban Luar 26 x 2.10 (aman)
        'var-008-1', // Missing Link 8 speed (aman)
        'var-016-1', // Kabel Rem Stainless (aman)
        'var-019-1', // Handle Grip Hitam (aman)
        'var-028-1', // Pedal Alloy (aman)
        'var-039-1', // Alat Tambal Ban (aman)
      ];

      const variantById = new Map(variants.map((v) => [v.id, v]));
      const productById = new Map(products.map((p) => [p.id, p]));

      const transactions: Transaksi[] = [];
      const methods: PaymentMethod[] = ['tunai', 'tunai', 'qris', 'transfer'];

      let trxCounter = 1;
      for (let daysAgo = 85; daysAgo >= 0; daysAgo--) {
        // Generate 2-4 transactions per day, with today having 3 completed transactions so dashboard/daily report is rich
        const countToday = daysAgo === 0 ? 3 : daysAgo % 3 === 0 ? 3 : 2;
        for (let k = 0; k < countToday; k++) {
          const hour = 9 + k * 2;
          const vId1 = popularVariantIds[(daysAgo + k) % popularVariantIds.length];
          const vId2 = popularVariantIds[(daysAgo + k + 5) % popularVariantIds.length];
          const v1 = variantById.get(vId1);
          const v2 = variantById.get(vId2);
          if (!v1 || !v2) continue;

          const p1 = productById.get(v1.barangId)!;
          const p2 = productById.get(v2.barangId)!;
          const qty1 = (daysAgo + k) % 3 === 0 ? 2 : 1;
          const qty2 = 1;

          const items = [
            {
              varianId: v1.id,
              barangId: p1.id,
              kodeBarang: p1.kodeBarang,
              namaBarang: p1.nama,
              varianLabel: v1.label,
              qty: qty1,
              hargaSatuan: v1.hargaJual,
              hargaBeliSnapshot: v1.hargaBeli,
              isGrosir: false,
              subtotal: qty1 * v1.hargaJual,
            },
            {
              varianId: v2.id,
              barangId: p2.id,
              kodeBarang: p2.kodeBarang,
              namaBarang: p2.nama,
              varianLabel: v2.label,
              qty: qty2,
              hargaSatuan: v2.hargaJual,
              hargaBeliSnapshot: v2.hargaBeli,
              isGrosir: false,
              subtotal: qty2 * v2.hargaJual,
            },
          ];

          const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
          const metode = methods[(daysAgo + k) % methods.length];
          const kasir = (daysAgo + k) % 2 === 0 ? users[1] : users[2];
          const nomor = `TRX-${String(trxCounter++).padStart(4, '0')}`;

          transactions.push({
            id: `trx-seed-${nomor}`,
            nomor,
            shiftId: daysAgo === 1 ? 'shf-hist-1' : `shf-seed-${daysAgo}`,
            kasirId: kasir.id,
            kasirNama: kasir.nama,
            items,
            diskon: 0,
            pajak: 0,
            subtotal,
            total: subtotal,
            metode,
            dibayar: metode === 'tunai' ? Math.ceil(subtotal / 50000) * 50000 : subtotal,
            kembalian: metode === 'tunai' ? Math.ceil(subtotal / 50000) * 50000 - subtotal : 0,
            status: 'selesai',
            syncStatus: 'tersinkron',
            createdAt: isoDaysAgo(daysAgo, hour, 15 + k * 10),
          });
        }
      }

      await database.transactions.bulkPut(transactions);

      // 8. Historical Barang Masuk (for monthly total purchases & supplier details)
      const barangMasukList: BarangMasuk[] = [
        {
          id: 'bm-seed-1',
          pemasokId: 'sup-1',
          tanggal: dateKeyOffset(-12),
          items: [
            { varianId: 'var-001-1', qty: 15, hargaBeli: 68000 },
            { varianId: 'var-002-2', qty: 20, hargaBeli: 23000 },
          ],
          totalNilai: 15 * 68000 + 20 * 23000,
          dicatatOleh: 'Nafila (Admin)',
          catatan: 'Restok rutin bulanan ban luar & dalam',
          createdAt: isoDaysAgo(12, 11, 0),
        },
        {
          id: 'bm-seed-2',
          pemasokId: 'sup-2',
          tanggal: dateKeyOffset(-7),
          items: [
            { varianId: 'var-013-2', qty: 20, hargaBeli: 18000 },
            { varianId: 'var-024-1', qty: 10, hargaBeli: 68000 },
          ],
          totalNilai: 20 * 18000 + 10 * 68000,
          dicatatOleh: 'Nafila (Admin)',
          catatan: 'Pengiriman tepat waktu via ekspedisi',
          createdAt: isoDaysAgo(7, 13, 30),
        },
        {
          id: 'bm-seed-3',
          pemasokId: 'sup-3',
          tanggal: dateKeyOffset(-40),
          items: [{ varianId: 'var-032-1', qty: 20, hargaBeli: 21000 }],
          totalNilai: 20 * 21000,
          dicatatOleh: 'Nafila (Admin)',
          catatan: 'Stok bulan lalu',
          createdAt: isoDaysAgo(40, 10, 0),
        },
      ];
      await database.barangMasuk.bulkPut(barangMasukList);

      // 9. Stock History sample
      const stockHist: RiwayatStok[] = [
        {
          id: 'sh-seed-1',
          waktu: isoDaysAgo(12, 11, 0),
          varianId: 'var-001-1',
          barangId: 'brg-001',
          barangNama: 'Ban Luar Sepeda Gunung Kenda',
          varianLabel: '26 x 2.10',
          jenis: 'masuk',
          perubahan: 15,
          stokSebelum: 0,
          stokSesudah: 15,
          referensiId: 'bm-seed-1',
          keterangan: 'Barang Masuk dari CV Roda Jaya Nusantara',
          olehUserId: 'usr-admin-1',
          olehNama: 'Nafila (Admin)',
        },
      ];
      await database.stockHistory.bulkPut(stockHist);

      // 10. Pending Void/Retur Request (so Admin Dashboard badge is immediately informative)
      const latestTrx = transactions[transactions.length - 2];
      if (latestTrx) {
        const pendingVoid: PengajuanVoidRetur = {
          id: 'vr-seed-1',
          transaksiId: latestTrx.id,
          transaksiNomor: latestTrx.nomor,
          transaksiTotal: latestTrx.total,
          metodeBayar: latestTrx.metode,
          jenis: 'retur',
          alasan: 'Salah ukuran / tidak cocok di sepeda pelanggan',
          catatan: 'Pelanggan salah ukur ban, minta tukar di transaksi baru',
          diajukanOleh: 'usr-kasir-1',
          diajukanOlehNama: 'Budi Santoso',
          diajukanAt: isoDaysAgo(0, 11, 20),
          status: 'menunggu',
        };
        await database.voidRequests.put(pendingVoid);
      }

      // 11. Initial Activity Log
      const initialLog: LogAktivitas = {
        id: 'log-seed-1',
        waktu: isoDaysAgo(1, 8, 0),
        userId: 'usr-kasir-1',
        userNama: 'Budi Santoso',
        aksi: 'BUKA_SHIFT',
        target: 'Shift Pagi',
        sesudah: 'Kas Awal Rp 250.000',
      };
      await database.activityLogs.put(initialLog);
    },
  );
}

/**
 * Generates >= 2,000 products in memory for search performance verification (NFR Section 6 & 20).
 */
export function generateBenchmarkProducts(count = 2200): {
  id: string;
  kodeBarang: string;
  barcode: string;
  nama: string;
  merek: string;
  kategoriId: string;
  varianLabel: string;
}[] {
  const cats = [
    'cat-ban',
    'cat-rantai',
    'cat-rem',
    'cat-setang',
    'cat-sadel',
    'cat-pedal',
    'cat-lampu',
    'cat-perkakas',
    'cat-pelumas',
  ];
  const brands = ['Shimano', 'Kenda', 'Rockbros', 'United', 'Polygon', 'Tektro', 'Zefal'];
  const list = [];
  for (let i = 1; i <= count; i++) {
    list.push({
      id: `bench-${i}`,
      kodeBarang: `BNC-${String(i).padStart(4, '0')}`,
      barcode: `8999000${String(i).padStart(6, '0')}`,
      nama: `Onderdil Sepeda Seri ${i} Komponen Presisi`,
      merek: brands[i % brands.length],
      kategoriId: cats[i % cats.length],
      varianLabel: `${26 + (i % 3)} inci`,
    });
  }
  return list;
}


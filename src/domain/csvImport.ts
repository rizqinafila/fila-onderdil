export interface CsvProductRow {
  kodeBarang: string;
  barcode?: string;
  nama: string;
  merek: string;
  kategori: string;
  satuan: string;
  batasMinStok: number;
  lokasiRak?: string;
  varianLabel: string;
  catatanKompatibilitas?: string;
  hargaBeli: number;
  hargaJual: number;
  hargaGrosir?: number;
  minQtyGrosir?: number;
  stok: number;
}

export function parseCatalogCsv(csvText: string): {
  rows: CsvProductRow[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows: [], errors: ['CSV harus berisi header dan minimal 1 baris data.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const required = ['kodeBarang', 'nama', 'kategori', 'varianLabel', 'hargaBeli', 'hargaJual', 'stok'];
  for (const req of required) {
    if (!headers.includes(req)) {
      return { rows: [], errors: [`Kolom wajib "${req}" tidak ditemukan pada header CSV.`] };
    }
  }

  const rows: CsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] ?? '';
    });

    const hargaBeli = Number.parseInt(record.hargaBeli || '0', 10);
    const hargaJual = Number.parseInt(record.hargaJual || '0', 10);
    const stok = Number.parseInt(record.stok || '0', 10);
    const batasMinStok = Number.parseInt(record.batasMinStok || '5', 10);

    if (!record.kodeBarang || !record.nama || !record.varianLabel) {
      errors.push(`Baris ${i + 1}: kodeBarang, nama, dan varianLabel wajib diisi.`);
      continue;
    }
    if (!Number.isInteger(hargaBeli) || hargaBeli < 0 || !Number.isInteger(hargaJual) || hargaJual <= 0) {
      errors.push(`Baris ${i + 1}: hargaBeli / hargaJual tidak valid.`);
      continue;
    }

    rows.push({
      kodeBarang: record.kodeBarang,
      barcode: record.barcode || undefined,
      nama: record.nama,
      merek: record.merek || 'Umum',
      kategori: record.kategori || 'Lampu dan Aksesori',
      satuan: record.satuan || 'pcs',
      batasMinStok: Number.isInteger(batasMinStok) && batasMinStok >= 0 ? batasMinStok : 5,
      lokasiRak: record.lokasiRak || undefined,
      varianLabel: record.varianLabel,
      catatanKompatibilitas: record.catatanKompatibilitas || undefined,
      hargaBeli,
      hargaJual,
      hargaGrosir: record.hargaGrosir ? Number.parseInt(record.hargaGrosir, 10) : undefined,
      minQtyGrosir: record.minQtyGrosir ? Number.parseInt(record.minQtyGrosir, 10) : undefined,
      stok: Number.isInteger(stok) && stok >= 0 ? stok : 0,
    });
  }

  return { rows, errors };
}


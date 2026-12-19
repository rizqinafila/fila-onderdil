import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatRupiah } from '../domain/money';
import type {
  ProductSalesRank,
  ReportDaily,
  ReportMonthly,
  Role,
} from '../domain/types';
import { AppError, DEFAULT_ERROR_MESSAGES } from '../lib/errors';

function assertAdminExport(role?: Role): void {
  if (role !== 'admin') {
    throw new AppError('FORBIDDEN', DEFAULT_ERROR_MESSAGES.FORBIDDEN);
  }
}

export function exportDailyReportPdf(
  report: ReportDaily,
  storeName: string,
  role?: Role,
): void {
  assertAdminExport(role);
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text(`Laporan Penjualan Harian — ${storeName}`, 14, 18);
  doc.setFontSize(11);
  doc.text(`Tanggal: ${report.tanggal}`, 14, 26);
  doc.text(
    `Omzet: ${formatRupiah(report.omzet)}   |   Transaksi: ${report.jumlahTransaksi}   |   Rata-rata: ${formatRupiah(report.rataRataTransaksi)}`,
    14,
    33,
  );

  autoTable(doc, {
    startY: 40,
    head: [['Nama Barang', 'Varian', 'Terjual', 'Omzet']],
    body: report.perBarang.map((b) => [b.nama, b.varianLabel, String(b.qty), formatRupiah(b.omzet)]),
  });

  doc.save(`laporan-harian-${report.tanggal}.pdf`);
}

export function exportDailyReportExcel(report: ReportDaily, role?: Role): void {
  assertAdminExport(role);
  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet([
    {
      Tanggal: report.tanggal,
      Omzet: report.omzet,
      'Jumlah Transaksi': report.jumlahTransaksi,
      'Rata-rata Transaksi': report.rataRataTransaksi,
    },
  ]);
  const wsItems = XLSX.utils.json_to_sheet(
    report.perBarang.map((b) => ({
      'Nama Barang': b.nama,
      Varian: b.varianLabel,
      'Jumlah Terjual': b.qty,
      Omzet: b.omzet,
    })),
  );
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');
  XLSX.utils.book_append_sheet(wb, wsItems, 'Per Barang');
  XLSX.writeFile(wb, `laporan-harian-${report.tanggal}.xlsx`);
}

export function exportMonthlyReportPdf(
  report: ReportMonthly,
  storeName: string,
  role?: Role,
): void {
  assertAdminExport(role);
  const doc = new jsPDF();
  const bulanStr = String(report.bulan).padStart(2, '0');
  doc.setFontSize(15);
  doc.text(`Laporan Penjualan Bulanan — ${storeName}`, 14, 18);
  doc.setFontSize(11);
  doc.text(
    `Periode: ${bulanStr}/${report.tahun}${report.isInProgress ? ' (Belum selesai)' : ''}`,
    14,
    26,
  );
  doc.text(`Omzet: ${formatRupiah(report.omzet)}  |  Laba Kotor: ${formatRupiah(report.labaKotor)}`, 14, 33);
  doc.text(
    `Pembelian Barang: ${formatRupiah(report.totalPembelian)}  |  Bulan Lalu: ${formatRupiah(report.pembandingBulanLalu.omzetBulanLalu)}`,
    14,
    40,
  );

  autoTable(doc, {
    startY: 47,
    head: [['Kategori', 'Terjual', 'Omzet', 'Laba Kotor']],
    body: report.perKategori.map((c) => [
      c.kategoriNama,
      String(c.qty),
      formatRupiah(c.omzet),
      formatRupiah(c.laba),
    ]),
  });

  doc.save(`laporan-bulanan-${report.tahun}-${bulanStr}.pdf`);
}

export function exportMonthlyReportExcel(report: ReportMonthly, role?: Role): void {
  assertAdminExport(role);
  const bulanStr = String(report.bulan).padStart(2, '0');
  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet([
    {
      Periode: `${bulanStr}/${report.tahun}`,
      Status: report.isInProgress ? 'Belum selesai' : 'Selesai',
      Omzet: report.omzet,
      'Jumlah Transaksi': report.jumlahTransaksi,
      'Total Pembelian': report.totalPembelian,
      'Harga Modal Terjual': report.totalHargaModal,
      'Laba Kotor': report.labaKotor,
      'Omzet Bulan Lalu': report.pembandingBulanLalu.omzetBulanLalu,
      'Selisih Nominal': report.pembandingBulanLalu.selisihNominal,
    },
  ]);
  const wsCat = XLSX.utils.json_to_sheet(
    report.perKategori.map((c) => ({
      Kategori: c.kategoriNama,
      'Barang Terjual': c.qty,
      Omzet: c.omzet,
      'Laba Kotor': c.laba,
    })),
  );
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');
  XLSX.utils.book_append_sheet(wb, wsCat, 'Per Kategori');
  XLSX.writeFile(wb, `laporan-bulanan-${report.tahun}-${bulanStr}.xlsx`);
}

export function exportProductSalesPdf(
  title: string,
  items: ProductSalesRank[],
  role?: Role,
): void {
  assertAdminExport(role);
  const doc = new jsPDF();
  doc.setFontSize(14);
  doc.text(`Data Barang Laku — ${title}`, 14, 18);
  autoTable(doc, {
    startY: 26,
    head: [['Kode Barang', 'Nama Barang', 'Varian', 'Terjual', 'Omzet', 'Laba', 'Stok']],
    body: items.slice(0, 60).map((r) => [
      r.kodeBarang,
      r.namaBarang,
      r.varianLabel,
      String(r.qtyTerjual),
      formatRupiah(r.omzet),
      formatRupiah(r.laba),
      String(r.stok),
    ]),
  });
  doc.save(`data-barang-laku.pdf`);
}

export function exportProductSalesExcel(items: ProductSalesRank[], role?: Role): void {
  assertAdminExport(role);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    items.map((r) => ({
      'Kode Barang': r.kodeBarang,
      'Nama Barang': r.namaBarang,
      Varian: r.varianLabel,
      Kategori: r.kategoriNama,
      'Barang Terjual': r.qtyTerjual,
      Omzet: r.omzet,
      Laba: r.laba,
      Stok: r.stok,
      'Status Tidak Laku': r.isTidakLaku ? 'Ya (>60 hari)' : 'Tidak',
    })),
  );
  XLSX.utils.book_append_sheet(wb, ws, 'Barang Laku');
  XLSX.writeFile(wb, `data-barang-laku.xlsx`);
}


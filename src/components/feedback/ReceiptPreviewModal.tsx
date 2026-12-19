import * as Dialog from '@radix-ui/react-dialog';
import { MessageCircle, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { formatRupiah } from '../../domain/money';
import type { StoreSettings, Transaksi } from '../../domain/types';
import { buildWhatsAppUrl, isValidIndonesianWhatsApp } from '../../lib/whatsapp';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export function ReceiptPreviewModal({
  open,
  onOpenChange,
  transaksi,
  settings,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaksi: Transaksi;
  settings: StoreSettings;
}) {
  const [waPhone, setWaPhone] = useState('');
  const [waError, setWaError] = useState<string | null>(null);
  const [printInfo, setPrintInfo] = useState<string | null>(null);

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      setPrintInfo(
        'Printer thermal tidak terdeteksi langsung. Gunakan pratinjau di layar atau kirim struk lewat WhatsApp.',
      );
    }
  };

  const handleSendWa = () => {
    if (!isValidIndonesianWhatsApp(waPhone)) {
      setWaError('Nomor WhatsApp harus format Indonesia yang valid (mis. 081234567890).');
      return;
    }
    setWaError(null);
    const lines = transaksi.items.map(
      (i) => `• ${i.namaBarang} (${i.varianLabel}) ${i.qty}x = ${formatRupiah(i.subtotal)}`,
    );
    const text = [
      `*${settings.namaToko}*`,
      `No: ${transaksi.nomor}`,
      `Tanggal: ${new Date(transaksi.createdAt).toLocaleString('id-ID')}`,
      `Kasir: ${transaksi.kasirNama}`,
      '---',
      ...lines,
      '---',
      `Subtotal: ${formatRupiah(transaksi.subtotal)}`,
      transaksi.diskon > 0 ? `Diskon: -${formatRupiah(transaksi.diskon)}` : null,
      transaksi.pajak > 0 ? `Pajak: ${formatRupiah(transaksi.pajak)}` : null,
      `*Total: ${formatRupiah(transaksi.total)}*`,
      `Metode: ${transaksi.metode.toUpperCase()}`,
      settings.footerStruk,
    ]
      .filter(Boolean)
      .join('\n');

    window.open(buildWhatsAppUrl(waPhone, text), '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold text-text">
              Pratinjau Struk Thermal (58 mm — Simulasi)
            </Dialog.Title>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Tutup pratinjau struk"
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl hover:bg-primary-50"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            id="thermal-receipt-print"
            className="mx-auto mt-4 w-[240px] rounded-lg border border-dashed border-border bg-white p-4 font-mono text-xs text-gray-900 shadow-sm"
          >
            <div className="text-center">
              <div className="text-sm font-bold">{settings.namaToko}</div>
              <div className="text-[11px]">{settings.alamatToko}</div>
              <div className="text-[11px]">Telp: {settings.teleponToko}</div>
              {settings.headerStruk && <div className="mt-1 italic">{settings.headerStruk}</div>}
            </div>
            <div className="my-2 border-t border-dashed border-gray-400" />
            <div className="flex justify-between">
              <span>No: {transaksi.nomor}</span>
              <span>{transaksi.metode.toUpperCase()}</span>
            </div>
            <div>Waktu: {new Date(transaksi.createdAt).toLocaleString('id-ID')}</div>
            <div>Kasir: {transaksi.kasirNama}</div>
            {transaksi.pelanggan && <div>Pelanggan: {transaksi.pelanggan}</div>}
            <div className="my-2 border-t border-dashed border-gray-400" />
            <div className="space-y-1.5">
              {transaksi.items.map((item) => (
                <div key={item.varianId}>
                  <div className="font-semibold">
                    {item.namaBarang} ({item.varianLabel})
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {item.qty} x {formatRupiah(item.hargaSatuan)}
                      {item.isGrosir ? ' (Grosir)' : ''}
                    </span>
                    <span>{formatRupiah(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="my-2 border-t border-dashed border-gray-400" />
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatRupiah(transaksi.subtotal)}</span>
            </div>
            {transaksi.diskon > 0 && (
              <div className="flex justify-between">
                <span>Diskon</span>
                <span>-{formatRupiah(transaksi.diskon)}</span>
              </div>
            )}
            {transaksi.pajak > 0 && (
              <div className="flex justify-between">
                <span>Pajak</span>
                <span>{formatRupiah(transaksi.pajak)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between text-sm font-bold">
              <span>TOTAL</span>
              <span>{formatRupiah(transaksi.total)}</span>
            </div>
            {transaksi.metode === 'tunai' && (
              <>
                <div className="flex justify-between">
                  <span>Tunai</span>
                  <span>{formatRupiah(transaksi.dibayar ?? transaksi.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaksi.kembalian ?? 0)}</span>
                </div>
              </>
            )}
            <div className="my-2 border-t border-dashed border-gray-400" />
            <div className="text-center text-[11px]">{settings.footerStruk}</div>
          </div>

          {printInfo && (
            <p className="mt-3 rounded-lg bg-warning-50 p-3 text-sm text-warning-700">
              {printInfo}
            </p>
          )}

          <div className="mt-5 space-y-3 border-t border-border pt-4">
            <Input
              label="Kirim Struk ke WhatsApp Pelanggan (Opsional)"
              placeholder="Contoh: 081234567890"
              value={waPhone}
              onChange={(e) => {
                setWaPhone(e.target.value);
                setWaError(null);
              }}
              error={waError ?? undefined}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Tutup
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={handleSendWa}>
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Kirim WhatsApp</span>
                </Button>
                <Button type="button" variant="primary" onClick={handlePrint}>
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Cetak Struk</span>
                </Button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}


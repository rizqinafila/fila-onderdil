import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { StockStatusBadge } from '../../components/ui/StatusBadge';
import type { BarangKasirView, Transaksi } from '../../domain/types';
import { LoginPage } from '../../features/login/LoginPage';
import { PembayaranPage } from '../../features/payment/PembayaranPage';
import { VarianModal } from '../../features/sales/VarianModal';
import { AppError, DEFAULT_ERROR_MESSAGES } from '../../lib/errors';
import { api } from '../../services/mockAdapter';
import { useCartStore } from '../../stores/cartStore';
import { useShiftStore } from '../../stores/shiftStore';

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute layout/contrast styles like a real browser
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('UI Components & Accessibility (axe-core)', () => {
  it('LoginPage renders Username and Kata Sandi inputs with accessible toggle and zero axe violations', async () => {
    const qc = new QueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const usernameInp = screen.getByLabelText('Username');
    const passwordInp = screen.getByLabelText('Kata Sandi');
    const submitBtn = screen.getByRole('button', { name: 'Masuk' });

    expect(usernameInp).toBeInTheDocument();
    expect(passwordInp).toHaveAttribute('type', 'password');
    expect(submitBtn).toBeDisabled();

    await userEvent.type(usernameInp, 'nafila');
    await userEvent.type(passwordInp, 'admin123');
    expect(submitBtn).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Lihat kata sandi' }));
    expect(passwordInp).toHaveAttribute('type', 'text');

    await expectNoAxeViolations(container);

    // Switch to Tambah Akun Baru mode: Kasir-only + Email Kasir wajib ada, tanpa opsi Admin/Pemilik
    await userEvent.click(screen.getByRole('button', { name: 'Tambah Akun Baru' }));
    expect(screen.getByLabelText('Nama Lengkap *')).toBeInTheDocument();
    expect(screen.getByLabelText('Email Kasir *')).toBeInTheDocument();
    expect(screen.queryByLabelText('Peran Akun *')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Kirim Kode OTP ke Pemilik Toko' }),
    ).toBeDisabled();
    await expectNoAxeViolations(container);

    // Return to login and switch to Lupa Kata Sandi mode and verify accessibility
    await userEvent.click(screen.getByRole('button', { name: 'Kembali' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lupa Kata Sandi?' }));
    const forgotUserInp = screen.getByLabelText('Username Akun *');
    expect(forgotUserInp).toHaveValue('nafila');
    expect(
      screen.getByRole('button', { name: 'Kirim Kode OTP ke Email Akun' }),
    ).toBeEnabled();
    await userEvent.clear(forgotUserInp);
    expect(
      screen.getByRole('button', { name: 'Kirim Kode OTP ke Email Akun' }),
    ).toBeDisabled();
    await expectNoAxeViolations(container);
  });

  it('StockStatusBadge always renders icon + text (never color-only)', async () => {
    const { container } = render(
      <div>
        <StockStatusBadge status="aman" stok={12} />
        <StockStatusBadge status="menipis" stok={3} />
        <StockStatusBadge status="habis" stok={0} />
      </div>,
    );
    expect(screen.getByText('Aman (12)')).toBeInTheDocument();
    expect(screen.getByText('Stok Menipis (3)')).toBeInTheDocument();
    expect(screen.getByText('Habis (0)')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('VarianModal keeps Add to Cart disabled until variant is selected', async () => {
    const barang: BarangKasirView = {
      id: 'b1',
      kodeBarang: 'BAN-001',
      nama: 'Ban Luar Kenda',
      merek: 'Kenda',
      kategoriId: 'cat-ban',
      kategoriNama: 'Ban dan Ban Dalam',
      fotoUrl: 'category:cat-ban',
      satuan: 'pcs',
      aktif: true,
      batasMinStok: 5,
      createdAt: new Date().toISOString(),
      totalStok: 8,
      statusStok: 'aman',
      varians: [
        {
          id: 'v1',
          barangId: 'b1',
          label: '27.5 x 2.10',
          catatanKompatibilitas: 'Velg 27.5 inci MTB',
          hargaJual: 105000,
          stok: 8,
        },
      ],
    };

    const onAdd = vi.fn();
    render(
      <VarianModal
        barang={barang}
        open={true}
        onOpenChange={vi.fn()}
        onAddToCart={onAdd}
        onRequestOverride={vi.fn()}
      />,
    );

    const addBtn = screen.getByRole('button', { name: 'Tambah ke Keranjang' });
    expect(addBtn).toBeDisabled();

    await userEvent.click(screen.getByText('27.5 x 2.10'));
    expect(addBtn).toBeEnabled();
    await userEvent.click(addBtn);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('ConfirmModal renders clear Cancel and Confirm buttons', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmModal
        open={true}
        onOpenChange={vi.fn()}
        title="Batalkan transaksi #0042?"
        description="Stok akan dikembalikan."
        confirmLabel="Ya, Batalkan"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Batalkan transaksi #0042?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ya, Batalkan' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('PembayaranPage simulates QRIS success and failure cleanly with zero axe violations', async () => {
    const settingsSpy = vi.spyOn(api.settings, 'get').mockResolvedValue({
      id: 'default',
      namaToko: 'Toko Sepeda Maju Jaya',
      alamatToko: 'Jl. Ahmad Yani No. 142',
      teleponToko: '0812-3456-7890',
      emailPemilik: 'pemilik@tokosepedamajujaya.id',
      headerStruk: 'Header',
      footerStruk: 'Footer',
      pajakAktif: false,
      pajakPersen: 11,
      metodeAktif: { tunai: true, qris: true, transfer: true },
    });
    const salesSpy = vi.spyOn(api.sales, 'buatTransaksi').mockImplementation(async (ctx) => {
      if (ctx.simulateQrisFail) {
        throw new AppError('QRIS_GAGAL', DEFAULT_ERROR_MESSAGES.QRIS_GAGAL);
      }
      return {
        id: 'trx-qris-1',
        nomor: 'TRX-0099',
        shiftId: 'shift-test-1',
        kasirId: 'usr-kasir-1',
        kasirNama: 'Budi Santoso',
        items: [],
        subtotal: 95000,
        diskon: 0,
        pajak: 0,
        total: 95000,
        metode: 'qris',
        dibayar: 95000,
        kembalian: 0,
        status: 'selesai',
        syncStatus: 'tersinkron',
        createdAt: new Date().toISOString(),
      } satisfies Transaksi;
    });

    try {
      useShiftStore.setState({
        activeShift: {
          id: 'shift-test-1',
          userId: 'usr-kasir-1',
          userName: 'Budi Santoso',
          kasAwal: 100000,
          bukaAt: new Date().toISOString(),
          selisih: 0,
        },
      });
      useCartStore.setState({
        items: [
          {
            varianId: 'v1',
            barangId: 'b1',
            kodeBarang: 'BAN-001',
            namaBarang: 'Ban Luar Kenda',
            varianLabel: '26 x 2.10',
            fotoUrl: '/images/products/ban-mtb.jpg',
            satuan: 'pcs',
            hargaJual: 95000,
            stokTersedia: 10,
            qty: 1,
          },
        ],
        diskon: { type: 'nominal', value: 0 },
        catatan: '',
        pelanggan: '',
      });

      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const { container } = render(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/kasir/pembayaran']}>
            <Routes>
              <Route path="/kasir/pembayaran" element={<PembayaranPage />} />
              <Route path="/kasir/sukses" element={<div>Halaman Sukses Transaksi</div>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );

      await userEvent.click(screen.getByRole('button', { name: 'QRIS (Simulasi)' }));
      const successBtn = screen.getByRole('button', { name: 'Simulasi QRIS Berhasil' });
      const failBtn = screen.getByRole('button', { name: 'Simulasi QRIS Tidak Berhasil' });
      expect(successBtn).toBeInTheDocument();
      expect(failBtn).toBeInTheDocument();
      await expectNoAxeViolations(container);

      // Uji simulasi QRIS tidak berhasil -> masuk layar gagal QRIS -> coba lagi -> simulasi berhasil
      await userEvent.click(failBtn);
      await waitFor(() => {
        expect(screen.getByText('Pembayaran QRIS Belum Berhasil')).toBeInTheDocument();
      });
      expect(salesSpy).toHaveBeenCalledWith(
        expect.objectContaining({ simulateQrisFail: true }),
        expect.objectContaining({ metode: 'qris' }),
      );
      await expectNoAxeViolations(container);

      await userEvent.click(screen.getByRole('button', { name: 'Coba QRIS Lagi' }));
      await userEvent.click(screen.getByRole('button', { name: 'Simulasi QRIS Berhasil' }));
      await waitFor(() => {
        expect(screen.getByText('Halaman Sukses Transaksi')).toBeInTheDocument();
      });
      expect(salesSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ simulateQrisFail: false }),
        expect.objectContaining({ metode: 'qris' }),
      );
    } finally {
      settingsSpy.mockRestore();
      salesSpy.mockRestore();
    }
  });

  it('PembayaranPage simulates Transfer success and failure cleanly with zero axe violations', async () => {
    const settingsSpy = vi.spyOn(api.settings, 'get').mockResolvedValue({
      id: 'default',
      namaToko: 'Toko Sepeda Maju Jaya',
      alamatToko: 'Jl. Ahmad Yani No. 142',
      teleponToko: '0812-3456-7890',
      emailPemilik: 'pemilik@tokosepedamajujaya.id',
      headerStruk: 'Header',
      footerStruk: 'Footer',
      pajakAktif: false,
      pajakPersen: 11,
      metodeAktif: { tunai: true, qris: true, transfer: true },
    });
    const salesSpy = vi.spyOn(api.sales, 'buatTransaksi').mockImplementation(async (ctx) => {
      if (ctx.simulateTransferFail) {
        throw new AppError('TRANSFER_GAGAL', DEFAULT_ERROR_MESSAGES.TRANSFER_GAGAL);
      }
      return {
        id: 'trx-trf-1',
        nomor: 'TRX-0100',
        shiftId: 'shift-test-1',
        kasirId: 'usr-kasir-1',
        kasirNama: 'Budi Santoso',
        items: [],
        subtotal: 95000,
        diskon: 0,
        pajak: 0,
        total: 95000,
        metode: 'transfer',
        channelTransfer: 'Transfer Bank BCA',
        dibayar: 95000,
        kembalian: 0,
        status: 'selesai',
        syncStatus: 'tersinkron',
        createdAt: new Date().toISOString(),
      } satisfies Transaksi;
    });

    try {
      useShiftStore.setState({
        activeShift: {
          id: 'shift-test-1',
          userId: 'usr-kasir-1',
          userName: 'Budi Santoso',
          kasAwal: 100000,
          bukaAt: new Date().toISOString(),
          selisih: 0,
        },
      });
      useCartStore.setState({
        items: [
          {
            varianId: 'v1',
            barangId: 'b1',
            kodeBarang: 'BAN-001',
            namaBarang: 'Ban Luar Kenda',
            varianLabel: '26 x 2.10',
            fotoUrl: '/images/products/ban-mtb.jpg',
            satuan: 'pcs',
            hargaJual: 95000,
            stokTersedia: 10,
            qty: 1,
          },
        ],
        diskon: { type: 'nominal', value: 0 },
        catatan: '',
        pelanggan: '',
      });

      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const { container } = render(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/kasir/pembayaran']}>
            <Routes>
              <Route path="/kasir/pembayaran" element={<PembayaranPage />} />
              <Route path="/kasir/sukses" element={<div>Halaman Sukses Transaksi</div>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );

      await userEvent.click(screen.getByRole('button', { name: 'Transfer / E-Wallet' }));
      const successBtn = screen.getByRole('button', { name: 'Simulasi Transfer Berhasil' });
      const failBtn = screen.getByRole('button', { name: 'Simulasi Transfer Tidak Berhasil' });
      expect(successBtn).toBeInTheDocument();
      expect(failBtn).toBeInTheDocument();
      await expectNoAxeViolations(container);

      await userEvent.click(failBtn);
      await waitFor(() => {
        expect(screen.getByText('Pembayaran Transfer Belum Berhasil')).toBeInTheDocument();
      });
      expect(salesSpy).toHaveBeenCalledWith(
        expect.objectContaining({ simulateTransferFail: true }),
        expect.objectContaining({ metode: 'transfer' }),
      );
      await expectNoAxeViolations(container);

      await userEvent.click(screen.getByRole('button', { name: 'Coba Transfer Lagi' }));
      await userEvent.click(screen.getByRole('button', { name: 'Simulasi Transfer Berhasil' }));
      await waitFor(() => {
        expect(screen.getByText('Halaman Sukses Transaksi')).toBeInTheDocument();
      });
      expect(salesSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ simulateTransferFail: false }),
        expect.objectContaining({ metode: 'transfer' }),
      );
    } finally {
      settingsSpy.mockRestore();
      salesSpy.mockRestore();
    }
  });
});

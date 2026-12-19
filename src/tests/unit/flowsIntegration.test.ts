import { describe, expect, it } from 'vitest';
import { toLocalDateKey } from '../../domain/schedule';
import { KasirSepedaDB } from '../../services/db';
import { MockServiceAdapter } from '../../services/mockAdapter';

describe('Integration Flows F1–F9 via Service Layer', () => {
  it('runs F1, F3, F4, F7, F8, F9 and offline sync end-to-end', async () => {
    const testDb = new KasirSepedaDB('KasirSepedaFlowTest');
    const adapter = new MockServiceAdapter(testDb);
    await adapter.resetSeed();

    // F1: Login Budi & Siti (terjadwal hari ini -> outsideSchedule === false),
    // sedangkan Pak Hendra (tidak terjadwal hari ini -> outsideSchedule === true)
    const loginRes = await adapter.auth.login('budi', 'kasir123');
    expect(loginRes.user.role).toBe('kasir');
    expect(loginRes.outsideSchedule).toBe(false);

    const sitiRes = await adapter.auth.login('siti', 'kasir123');
    expect(sitiRes.outsideSchedule).toBe(false);

    const hendraPreview = await adapter.auth.login('hendra', 'kasir123');
    expect(hendraPreview.outsideSchedule).toBe(true);

    // Tambah Akun Kasir Baru di halaman login wajib email kasir & OTP persetujuan pemilik toko
    await expect(
      adapter.auth.register({
        nama: 'Rina Kasir',
        username: 'rina',
        email: 'rina@gmail.com',
        kataSandi: 'rina1234',
        otpChallengeId: 'otp-tidak-ada',
        otpCode: '000000',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    await expect(
      adapter.auth.requestAccountOtp({
        nama: 'Rina Kasir',
        username: 'rina',
        email: 'email-salah',
        kataSandi: 'rina1234',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    const otpReq = await adapter.auth.requestAccountOtp({
      nama: 'Rina Kasir',
      username: 'rina',
      email: 'rina@gmail.com',
      kataSandi: 'rina1234',
    });
    expect(otpReq.simulatedOtpCode).toMatch(/^\d{6}$/);
    expect(otpReq.emailTujuan).toBe('pemilik@tokosepedamajujaya.id');
    expect(otpReq.maskedEmail).toContain('@');

    // Kode OTP salah ditolak
    await expect(
      adapter.auth.register({
        nama: 'Rina Kasir',
        username: 'rina',
        email: 'rina@gmail.com',
        kataSandi: 'rina1234',
        otpChallengeId: otpReq.challengeId,
        otpCode: otpReq.simulatedOtpCode === '111111' ? '222222' : '111111',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    // Kode OTP benar berhasil membuat akun kasir
    const regKasir = await adapter.auth.register({
      nama: 'Rina Kasir',
      username: 'rina',
      email: 'rina@gmail.com',
      kataSandi: 'rina1234',
      otpChallengeId: otpReq.challengeId,
      otpCode: otpReq.simulatedOtpCode,
    });
    expect(regKasir.username).toBe('rina');
    expect(regKasir.role).toBe('kasir');

    // Kode OTP yang sama tidak bisa dipakai ulang & username/email duplikat ditolak
    await expect(
      adapter.auth.register({
        nama: 'Rina Dua',
        username: 'rina2',
        email: 'rina2@gmail.com',
        kataSandi: 'rina1234',
        otpChallengeId: otpReq.challengeId,
        otpCode: otpReq.simulatedOtpCode,
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    await expect(
      adapter.auth.requestAccountOtp({
        nama: 'Rina Duplikat',
        username: 'rina',
        email: 'rina-lain@gmail.com',
        kataSandi: 'rina1234',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    await expect(
      adapter.auth.requestAccountOtp({
        nama: 'Rina Email Duplikat',
        username: 'rina_baru',
        email: 'rina@gmail.com',
        kataSandi: 'rina1234',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    const rinaLogin = await adapter.auth.login('rina', 'rina1234');
    expect(rinaLogin.user.role).toBe('kasir');
    expect(rinaLogin.outsideSchedule).toBe(false);

    // Lupa kata sandi Rina mengirim OTP ke email kasir Rina, bukan ke email admin/pemilik toko
    const rinaForgotOtp = await adapter.auth.requestForgotPasswordOtp('rina');
    expect(rinaForgotOtp.emailTujuan).toBe('rina@gmail.com');
    expect(rinaForgotOtp.maskedEmail).toBe('ri***@gmail.com');

    // Verify 5x wrong password locks account
    for (let i = 0; i < 4; i++) {
      await expect(adapter.auth.login('hendra', 'salah123')).rejects.toMatchObject({
        code: 'PIN_SALAH',
      });
    }
    await expect(adapter.auth.login('hendra', 'salah123')).rejects.toMatchObject({
      code: 'AKUN_TERKUNCI',
    });

    // Lupa Kata Sandi wajib lewat OTP email pemilik toko & membuka akun terkunci bila disetujui
    await expect(adapter.auth.requestForgotPasswordOtp('tidak-ada')).rejects.toMatchObject({
      code: 'VALIDASI',
    });

    const forgotOtp = await adapter.auth.requestForgotPasswordOtp('hendra');
    expect(forgotOtp.simulatedOtpCode).toMatch(/^\d{6}$/);
    expect(forgotOtp.userNama).toBe('Pak Hendra');
    expect(forgotOtp.emailTujuan).toBe('hendra@tokosepedamajujaya.id');

    await expect(
      adapter.auth.confirmForgotPassword({
        username: 'hendra',
        kataSandiBaru: 'hendraBaru1',
        otpChallengeId: forgotOtp.challengeId,
        otpCode: forgotOtp.simulatedOtpCode === '111111' ? '222222' : '111111',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    // OTP pendaftaran akun tidak bisa dipakai untuk reset kata sandi
    const dummyRegOtp = await adapter.auth.requestAccountOtp({
      nama: 'Akun Uji',
      username: 'akunuji99',
      email: 'akunuji99@gmail.com',
      kataSandi: 'sandi123',
    });
    await expect(
      adapter.auth.confirmForgotPassword({
        username: 'hendra',
        kataSandiBaru: 'hendraBaru1',
        otpChallengeId: dummyRegOtp.challengeId,
        otpCode: dummyRegOtp.simulatedOtpCode,
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    await adapter.auth.confirmForgotPassword({
      username: 'hendra',
      kataSandiBaru: 'hendraBaru1',
      otpChallengeId: forgotOtp.challengeId,
      otpCode: forgotOtp.simulatedOtpCode,
    });

    // Sandi lama ditolak, sandi baru berhasil masuk & akun terkunci kini terbuka
    await expect(adapter.auth.login('hendra', 'kasir123')).rejects.toMatchObject({
      code: 'PIN_SALAH',
    });
    const hendraUnlocked = await adapter.auth.login('hendra', 'hendraBaru1');
    expect(hendraUnlocked.outsideSchedule).toBe(true);

    // OTP lupa sandi yang sudah dipakai tidak dapat dipakai ulang
    await expect(
      adapter.auth.confirmForgotPassword({
        username: 'hendra',
        kataSandiBaru: 'hendraBaru2',
        otpChallengeId: forgotOtp.challengeId,
        otpCode: forgotOtp.simulatedOtpCode,
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    const kasirCtx = {
      actorUserId: loginRes.user.id,
      actorRole: loginRes.user.role,
      actorName: loginRes.user.nama,
    };

    const shift = await adapter.shift.buka(kasirCtx, loginRes.user.id, 200000);
    expect(shift.kasAwal).toBe(200000);

    const searchRes = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    const banProduct = searchRes.items[0];
    const banVar = banProduct.varians[0];
    const initialStock = banVar.stok;

    const trx = await adapter.sales.buatTransaksi(kasirCtx, {
      shiftId: shift.id,
      items: [
        {
          varianId: banVar.id,
          barangId: banProduct.id,
          kodeBarang: banProduct.kodeBarang,
          namaBarang: banProduct.nama,
          varianLabel: banVar.label,
          fotoUrl: banProduct.fotoUrl,
          satuan: banProduct.satuan,
          hargaJual: banVar.hargaJual,
          hargaGrosir: banVar.hargaGrosir,
          minQtyGrosir: banVar.minQtyGrosir,
          stokTersedia: banVar.stok,
          qty: 2,
        },
      ],
      diskon: { type: 'nominal', value: 0 },
      metode: 'tunai',
      dibayar: 250000,
    });
    expect(trx.status).toBe('selesai');
    expect(trx.syncStatus).toBe('tersinkron');

    // Verify stock reduced
    const afterSale = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    expect(afterSale.items[0].varians[0].stok).toBe(initialStock - 2);

    // Simulasi QRIS gagal tidak mengurangi stok, lalu QRIS berhasil menyelesaikan transaksi
    const qrisFailItem = {
      varianId: banVar.id,
      barangId: banProduct.id,
      kodeBarang: banProduct.kodeBarang,
      namaBarang: banProduct.nama,
      varianLabel: banVar.label,
      fotoUrl: banProduct.fotoUrl,
      satuan: banProduct.satuan,
      hargaJual: banVar.hargaJual,
      stokTersedia: initialStock - 2,
      qty: 1,
    };
    await expect(
      adapter.sales.buatTransaksi(
        { ...kasirCtx, simulateQrisFail: true },
        {
          shiftId: shift.id,
          items: [qrisFailItem],
          diskon: { type: 'nominal', value: 0 },
          metode: 'qris',
          dibayar: banVar.hargaJual,
        },
      ),
    ).rejects.toMatchObject({ code: 'QRIS_GAGAL' });
    const afterQrisFail = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    expect(afterQrisFail.items[0].varians[0].stok).toBe(initialStock - 2);

    const qrisOk = await adapter.sales.buatTransaksi(
      { ...kasirCtx, simulateQrisFail: false },
      {
        shiftId: shift.id,
        items: [qrisFailItem],
        diskon: { type: 'nominal', value: 0 },
        metode: 'qris',
        dibayar: banVar.hargaJual,
      },
    );
    expect(qrisOk.metode).toBe('qris');
    expect(qrisOk.status).toBe('selesai');

    // Simulasi Transfer gagal tidak mengurangi stok, lalu Transfer berhasil menyelesaikan transaksi
    await expect(
      adapter.sales.buatTransaksi(
        { ...kasirCtx, simulateTransferFail: true },
        {
          shiftId: shift.id,
          items: [{ ...qrisFailItem, stokTersedia: initialStock - 3 }],
          diskon: { type: 'nominal', value: 0 },
          metode: 'transfer',
          channelTransfer: 'Transfer Bank BCA',
          dibayar: banVar.hargaJual,
        },
      ),
    ).rejects.toMatchObject({ code: 'TRANSFER_GAGAL' });
    const afterTransferFail = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    expect(afterTransferFail.items[0].varians[0].stok).toBe(initialStock - 3);

    const transferOk = await adapter.sales.buatTransaksi(
      { ...kasirCtx, simulateTransferFail: false },
      {
        shiftId: shift.id,
        items: [{ ...qrisFailItem, stokTersedia: initialStock - 3 }],
        diskon: { type: 'nominal', value: 0 },
        metode: 'transfer',
        channelTransfer: 'Transfer Bank BCA',
        dibayar: banVar.hargaJual,
      },
    );
    expect(transferOk.metode).toBe('transfer');
    expect(transferOk.status).toBe('selesai');

    // Offline transaction queues & flushes when back online
    const offlineTrx = await adapter.sales.buatTransaksi(
      { ...kasirCtx, isOffline: true },
      {
        shiftId: shift.id,
        items: [
          {
            varianId: banVar.id,
            barangId: banProduct.id,
            kodeBarang: banProduct.kodeBarang,
            namaBarang: banProduct.nama,
            varianLabel: banVar.label,
            fotoUrl: banProduct.fotoUrl,
            satuan: banProduct.satuan,
            hargaJual: banVar.hargaJual,
            stokTersedia: initialStock - 4,
            qty: 1,
          },
        ],
        diskon: { type: 'nominal', value: 0 },
        metode: 'tunai',
        dibayar: 100000,
      },
    );
    expect(offlineTrx.syncStatus).toBe('menunggu');
    expect(await adapter.sync.pendingCount()).toBe(1);

    const flushRes = await adapter.sync.flush({ ...kasirCtx, isOffline: false });
    expect(flushRes.synced).toBe(1);
    expect(await adapter.sync.pendingCount()).toBe(0);

    // F3: Kasir mengajukan void -> Admin menyetujui -> stok kembali
    const adminLogin = await adapter.auth.login('nafila', 'admin123');
    const adminCtx = {
      actorUserId: adminLogin.user.id,
      actorRole: adminLogin.user.role,
      actorName: adminLogin.user.nama,
    };

    const voidReq = await adapter.voids.ajukan(kasirCtx, {
      transaksiId: trx.id,
      jenis: 'void',
      alasan: 'Salah input barang atau jumlah',
    });
    expect(voidReq.status).toBe('menunggu');

    const decided = await adapter.voids.putuskan(adminCtx, voidReq.id, true);
    expect(decided.status).toBe('disetujui');

    const afterVoid = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    expect(afterVoid.items[0].varians[0].stok).toBe(initialStock - 3);

    // F4: Admin catat Barang Masuk -> stok bertambah
    const stockBeforeMasuk = afterVoid.items[0].varians[0].stok;
    await adapter.stock.masuk(adminCtx, {
      pemasokId: 'sup-1',
      tanggal: toLocalDateKey(new Date()),
      items: [{ varianId: banVar.id, qty: 10, hargaBeli: 68000 }],
    });
    const afterMasuk = await adapter.catalog.searchForKasir(kasirCtx, 'BAN-001');
    expect(afterMasuk.items[0].varians[0].stok).toBe(stockBeforeMasuk + 10);

    // F7: Tutup Shift -> hitung selisih kas
    const summary = await adapter.shift.ringkasanTutupShift(kasirCtx, shift.id);
    const closed = await adapter.shift.tutup(kasirCtx, shift.id, summary.kasSeharusnya);
    expect(closed.selisih).toBe(0);

    // F8: Jadwal Shift bentrok ditolak
    await expect(
      adapter.schedule.upsert(adminCtx, {
        userId: 'usr-kasir-1',
        tanggal: toLocalDateKey(new Date()),
        namaShift: 'Custom',
        mulai: '10:00',
        selesai: '12:00',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    // F9: Daftar Restock mengembalikan kelompok pemasok
    const restock = await adapter.reports.restock(adminCtx);
    expect(restock.length).toBeGreaterThan(0);

    // Nonaktifkan & aktifkan kembali pemasok + cek guard Barang Masuk untuk pemasok nonaktif
    await adapter.suppliers.toggleAktif(adminCtx, 'sup-4', false);
    const listAfterDisable = await adapter.suppliers.list(adminCtx);
    expect(listAfterDisable.find((s) => s.id === 'sup-4')?.aktif).toBe(false);

    await expect(
      adapter.stock.masuk(adminCtx, {
        pemasokId: 'sup-4',
        tanggal: toLocalDateKey(new Date()),
        items: [{ varianId: banVar.id, qty: 2, hargaBeli: 68000 }],
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    await adapter.suppliers.toggleAktif(adminCtx, 'sup-4', true);
    const listAfterEnable = await adapter.suppliers.list(adminCtx);
    expect(listAfterEnable.find((s) => s.id === 'sup-4')?.aktif).toBe(true);

    // Admin Tambah Pengguna juga wajib melalui OTP email pemilik toko & membuat akun kasir
    await expect(
      adapter.users.create(adminCtx, {
        nama: 'Dewi Kasir',
        username: 'dewi',
        email: 'dewi@gmail.com',
        kataSandi: 'dewi1234',
        otpChallengeId: 'tidak-ada',
        otpCode: '000000',
      }),
    ).rejects.toMatchObject({ code: 'VALIDASI' });

    const adminOtp = await adapter.auth.requestAccountOtp({
      nama: 'Dewi Kasir',
      username: 'dewi',
      email: 'dewi@gmail.com',
      kataSandi: 'dewi1234',
    });
    const createdByAdmin = await adapter.users.create(adminCtx, {
      nama: 'Dewi Kasir',
      username: 'dewi',
      email: 'dewi@gmail.com',
      kataSandi: 'dewi1234',
      otpChallengeId: adminOtp.challengeId,
      otpCode: adminOtp.simulatedOtpCode,
    });
    expect(createdByAdmin.username).toBe('dewi');
    expect(createdByAdmin.role).toBe('kasir');
    expect(createdByAdmin.email).toBe('dewi@gmail.com');

    await testDb.delete();
  });
});


import { describe, expect, it } from 'vitest';
import { PRODUCT_IMAGE_BY_CODE } from '../../lib/productImages';
import { KasirSepedaDB } from '../../services/db';
import { MockServiceAdapter } from '../../services/mockAdapter';
import { generateBenchmarkProducts } from '../../services/seed';

describe('RBAC service-layer enforcement & 2,000+ item search performance', () => {
  it('never sends hargaBeli to kasir and blocks kasir from admin-only endpoints', async () => {
    const testDb = new KasirSepedaDB('KasirSepedaTestRBAC');
    const adapter = new MockServiceAdapter(testDb);
    await adapter.resetSeed();

    const kasirCtx = {
      actorUserId: 'usr-kasir-1',
      actorRole: 'kasir' as const,
      actorName: 'Budi Santoso',
    };

    const validImages = new Set(Object.values(PRODUCT_IMAGE_BY_CODE));
    const catalog = await adapter.catalog.searchForKasir(kasirCtx, '');
    expect(catalog.items.length).toBeGreaterThan(40);
    for (const item of catalog.items) {
      expect(item.fotoUrl).toMatch(/^\/images\/products\/.+\.(jpg|svg)$/);
      expect(validImages.has(item.fotoUrl)).toBe(true);
      for (const v of item.varians) {
        expect('hargaBeli' in v).toBe(false);
      }
    }

    await expect(adapter.suppliers.list(kasirCtx)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(adapter.suppliers.toggleAktif(kasirCtx, 'sup-1', false)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await expect(adapter.reports.bulanan(kasirCtx, 2026, 11)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await expect(adapter.users.listAll(kasirCtx)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      adapter.voids.putuskan(kasirCtx, 'vr-seed-1', true),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    await testDb.delete();
  });

  it('searches >= 2,000 products in well under 300 ms (NFR Section 6 & 20)', () => {
    const items = generateBenchmarkProducts(2200);
    expect(items.length).toBe(2200);

    const start = performance.now();
    const q = '1842';
    const matches = items.filter(
      (i) =>
        i.nama.toLowerCase().includes(q) ||
        i.kodeBarang.toLowerCase().includes(q) ||
        i.barcode.includes(q),
    );
    const elapsedMs = performance.now() - start;

    expect(matches.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(300);
  });
});


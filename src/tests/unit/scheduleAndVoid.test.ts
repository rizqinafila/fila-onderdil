import { describe, expect, it } from 'vitest';
import { hasScheduleConflict, validateScheduleTimes } from '../../domain/schedule';
import { computeVoidReturStockEffects } from '../../domain/voidRetur';
import type { JadwalShift } from '../../domain/types';

describe('domain/schedule', () => {
  const existing: JadwalShift[] = [
    {
      id: 's1',
      userId: 'u1',
      tanggal: '2026-11-24',
      namaShift: 'Pagi',
      mulai: '08:00',
      selesai: '14:00',
    },
  ];

  it('detects overlapping shifts for the same employee on the same date', () => {
    expect(
      hasScheduleConflict(existing, {
        userId: 'u1',
        tanggal: '2026-11-24',
        namaShift: 'Siang',
        mulai: '13:00',
        selesai: '19:00',
      }),
    ).not.toBeNull();
  });

  it('allows adjacent shifts, different days, different employees, or editing self', () => {
    // Adjacent 14:00-20:00
    expect(
      hasScheduleConflict(existing, {
        userId: 'u1',
        tanggal: '2026-11-24',
        namaShift: 'Sore',
        mulai: '14:00',
        selesai: '20:00',
      }),
    ).toBeNull();

    // Different employee
    expect(
      hasScheduleConflict(existing, {
        userId: 'u2',
        tanggal: '2026-11-24',
        namaShift: 'Pagi',
        mulai: '08:00',
        selesai: '14:00',
      }),
    ).toBeNull();

    // Edit same schedule id
    expect(
      hasScheduleConflict(existing, {
        id: 's1',
        userId: 'u1',
        tanggal: '2026-11-24',
        namaShift: 'Pagi',
        mulai: '08:30',
        selesai: '14:00',
      }),
    ).toBeNull();
  });

  it('rejects end time <= start time', () => {
    expect(validateScheduleTimes('14:00', '14:00').ok).toBe(false);
    expect(validateScheduleTimes('15:00', '14:00').ok).toBe(false);
    expect(validateScheduleTimes('08:00', '14:00').ok).toBe(true);
  });
});

describe('domain/voidRetur', () => {
  const items = [{ varianId: 'v1', qty: 3 }];

  it('restores stock on approved void', () => {
    expect(computeVoidReturStockEffects(items, 'void')).toEqual([
      { varianId: 'v1', deltaQty: 3, reason: 'void' },
    ]);
  });

  it('restores stock on retur only when disposition is kembalikan, not rusak (Q-004)', () => {
    expect(computeVoidReturStockEffects(items, 'retur', 'kembalikan')).toEqual([
      { varianId: 'v1', deltaQty: 3, reason: 'retur_kembalikan' },
    ]);
    expect(computeVoidReturStockEffects(items, 'retur', 'rusak')).toEqual([
      { varianId: 'v1', deltaQty: 0, reason: 'retur_rusak' },
    ]);
  });
});


import type { JadwalShift } from './types';

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return -1;
  const h = Number.parseInt(parts[0], 10);
  const m = Number.parseInt(parts[1], 10);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return -1;
  }
  return h * 60 + m;
}

export function validateScheduleTimes(mulai: string, selesai: string): {
  ok: boolean;
  error?: string;
} {
  const startMin = timeToMinutes(mulai);
  const endMin = timeToMinutes(selesai);
  if (startMin < 0 || endMin < 0) {
    return { ok: false, error: 'Format jam shift harus HH:mm.' };
  }
  if (endMin <= startMin) {
    return { ok: false, error: 'Jam selesai harus lebih besar daripada jam mulai.' };
  }
  return { ok: true };
}

export function hasScheduleConflict(
  existingSchedules: JadwalShift[],
  candidate: Omit<JadwalShift, 'id'> & { id?: string },
): JadwalShift | null {
  const candStart = timeToMinutes(candidate.mulai);
  const candEnd = timeToMinutes(candidate.selesai);
  if (candStart < 0 || candEnd <= candStart) return null;

  for (const item of existingSchedules) {
    if (candidate.id && item.id === candidate.id) continue;
    if (item.userId !== candidate.userId) continue;
    if (item.tanggal !== candidate.tanggal) continue;

    const itemStart = timeToMinutes(item.mulai);
    const itemEnd = timeToMinutes(item.selesai);
    if (itemStart < 0 || itemEnd <= itemStart) continue;

    // Overlap occurs when startA < endB && startB < endA (adjacent 08:00-14:00 & 14:00-20:00 is allowed)
    if (candStart < itemEnd && itemStart < candEnd) {
      return item;
    }
  }
  return null;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function findTodaySchedule(
  schedules: JadwalShift[],
  userId: string,
  nowDate = new Date(),
): JadwalShift | null {
  const today = toLocalDateKey(nowDate);
  const todayShifts = schedules
    .filter((s) => s.userId === userId && s.tanggal === today)
    .sort((a, b) => timeToMinutes(a.mulai) - timeToMinutes(b.mulai));
  if (todayShifts.length === 0) return null;

  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const activeOrUpcoming = todayShifts.find((s) => timeToMinutes(s.selesai) >= nowMin);
  return activeOrUpcoming ?? todayShifts[0];
}

export function isWithinShiftSchedule(
  schedule: JadwalShift | null,
  nowDate = new Date(),
  graceMinutes = 15,
): boolean {
  if (!schedule) return false;
  const today = toLocalDateKey(nowDate);
  if (schedule.tanggal !== today) return false;
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const start = timeToMinutes(schedule.mulai) - graceMinutes;
  const end = timeToMinutes(schedule.selesai) + graceMinutes;
  return nowMin >= start && nowMin <= end;
}


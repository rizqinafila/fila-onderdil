import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History, KeyRound, MailCheck, Plus, Power, ShieldCheck, Unlock, Users, X } from 'lucide-react';
import { useState } from 'react';
import { OwnerOtpPreviewCard } from '../../components/feedback/OwnerOtpPreviewCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input } from '../../components/ui/Input';
import { GenericBadge } from '../../components/ui/StatusBadge';
import { isAccountLocked } from '../../domain/pin';
import type { UserAdminView } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import type { OtpRequestResult } from '../../services/contracts';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

export function PenggunaPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [tab, setTab] = useState<'pengguna' | 'log'>('pengguna');
  const [addOpen, setAddOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    nama: '',
    username: '',
    email: '',
    kataSandi: '',
  });
  const [otpChallenge, setOtpChallenge] = useState<OtpRequestResult | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);
  const [pinTarget, setPinTarget] = useState<UserAdminView | null>(null);
  const [newPin, setNewPin] = useState('');
  const [toggleTarget, setToggleTarget] = useState<UserAdminView | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data: users = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.users.listAll(ctx),
  });

  const { data: logs = [], isLoading: loadingLogs } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: () => api.users.listLogs(ctx),
    enabled: tab === 'log',
  });

  const handleRequestUserOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreatingUser(true);
    try {
      const challenge = await api.auth.requestAccountOtp(newUser);
      setOtpChallenge(challenge);
      setOtpCode('');
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    } finally {
      setCreatingUser(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setFormError(null);
    setCreatingUser(true);
    try {
      await api.users.create(ctx, {
        ...newUser,
        otpChallengeId: otpChallenge.challengeId,
        otpCode,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: ['karyawan-aktif'] });
      pushToast('success', `Pengguna "${newUser.nama}" disetujui & berhasil ditambahkan.`);
      setAddOpen(false);
      setOtpChallenge(null);
      setOtpCode('');
      setNewUser({ nama: '', username: '', email: '', kataSandi: '' });
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    } finally {
      setCreatingUser(false);
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    setFormError(null);
    try {
      await api.auth.resetPassword(ctx, pinTarget.id, newPin);
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      pushToast('success', `Kata sandi untuk ${pinTarget.nama} berhasil diatur ulang.`);
      setPinTarget(null);
      setNewPin('');
    } catch (err) {
      setFormError(toFriendlyError(err).message);
    }
  };

  const handleUnlock = async (u: UserAdminView) => {
    await api.users.unlockAccount(ctx, u.id);
    await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    pushToast('success', `Kunci akun ${u.nama} dibuka.`);
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    try {
      await api.users.toggleAktif(ctx, toggleTarget.id, !toggleTarget.aktif);
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: ['karyawan-aktif'] });
      pushToast(
        'info',
        `${toggleTarget.nama} ${toggleTarget.aktif ? 'dinonaktifkan' : 'diaktifkan'}.`,
      );
      setToggleTarget(null);
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Manajemen Pengguna & Log Aktivitas</h1>
          <p className="text-base text-text-muted">
            Kelola akun karyawan, atur ulang PIN, buka akun terkunci, dan pantau audit log.
          </p>
        </div>
        {tab === 'pengguna' && (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setFormError(null);
              setOtpChallenge(null);
              setOtpCode('');
              setAddOpen(true);
            }}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Tambah Pengguna</span>
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant={tab === 'pengguna' ? 'secondary' : 'outline'}
          onClick={() => setTab('pengguna')}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Daftar Pengguna</span>
        </Button>
        <Button
          type="button"
          variant={tab === 'log' ? 'secondary' : 'outline'}
          onClick={() => setTab('log')}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span>Log Aktivitas</span>
        </Button>
      </div>

      {tab === 'pengguna' && (
        <>
          {isLoading && <SkeletonList rows={3} />}
          {error && (
            <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
          )}
          {!isLoading && !error && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {users.map((u) => {
                const locked = isAccountLocked(u.terkunciSampai);
                return (
                  <Card key={u.id} className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-lg font-bold text-text">{u.nama}</div>
                        <div className="text-sm font-semibold text-text-muted">
                          @{u.username} • {u.role === 'admin' ? 'ADMIN' : 'KASIR'}
                        </div>
                        {u.email && <div className="text-xs text-text-muted mt-0.5">{u.email}</div>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <GenericBadge
                          tone={u.aktif ? 'success' : 'muted'}
                          icon={u.aktif ? 'check' : 'minus'}
                          text={u.aktif ? 'Aktif' : 'Nonaktif'}
                        />
                        {locked && (
                          <GenericBadge tone="danger" icon="error" text="Terkunci" />
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setFormError(null);
                          setNewPin('');
                          setPinTarget(u);
                        }}
                      >
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>Atur Ulang Kata Sandi</span>
                      </Button>

                      {locked && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleUnlock(u)}
                        >
                          <Unlock className="h-4 w-4" aria-hidden="true" />
                          <span>Buka Kunci</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setToggleTarget(u)}
                      >
                        <Power className="h-4 w-4" aria-hidden="true" />
                        <span>{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'log' && (
        <Card className="p-0 overflow-x-auto">
          {loadingLogs ? (
            <div className="p-4">
              <SkeletonList rows={4} />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Belum Ada Log Aktivitas"
                description="Semua perubahan harga, stok, pembatalan, dan shift akan tercatat di sini."
              />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-bg text-text-muted">
                <tr>
                  <th className="p-3.5">Waktu</th>
                  <th className="p-3.5">Pelaku</th>
                  <th className="p-3.5">Aksi</th>
                  <th className="p-3.5">Target</th>
                  <th className="p-3.5">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3.5 whitespace-nowrap text-text-muted">
                      {new Date(l.waktu).toLocaleString('id-ID')}
                    </td>
                    <td className="p-3.5 font-semibold">{l.userNama}</td>
                    <td className="p-3.5 font-bold text-primary-700">{l.aksi}</td>
                    <td className="p-3.5">{l.target}</td>
                    <td className="p-3.5 text-text-muted">
                      {l.sebelum && l.sesudah
                        ? `${l.sebelum} → ${l.sesudah}`
                        : l.sesudah ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* Modal Tambah Pengguna (Wajib OTP Email Pemilik Toko) */}
      <Dialog.Root
        open={addOpen}
        onOpenChange={(v) => {
          setAddOpen(v);
          if (!v) {
            setOtpChallenge(null);
            setOtpCode('');
            setFormError(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Dialog.Title className="text-lg font-bold">
                {otpChallenge ? 'Verifikasi OTP Pemilik Toko' : 'Tambah Akun Kasir Baru'}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Tutup modal pengguna"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {!otpChallenge ? (
              <form onSubmit={(e) => void handleRequestUserOtp(e)} className="mt-4 space-y-4">
                {formError && (
                  <div role="alert" className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                    {formError}
                  </div>
                )}
                <Input
                  label="Nama Karyawan *"
                  value={newUser.nama}
                  onChange={(e) => setNewUser((u) => ({ ...u, nama: e.target.value }))}
                />
                <Input
                  label="Username (huruf kecil tanpa spasi) *"
                  value={newUser.username}
                  placeholder="Contoh: rina.kasir"
                  onChange={(e) =>
                    setNewUser((u) => ({
                      ...u,
                      username: e.target.value.toLowerCase().replace(/\s+/g, ''),
                    }))
                  }
                />
                <Input
                  label="Email Kasir *"
                  type="email"
                  value={newUser.email}
                  placeholder="Contoh: rina@tokosepedamajujaya.id"
                  hint="Digunakan untuk pengiriman kode OTP bila kasir lupa kata sandi. Peran akun otomatis sebagai Kasir."
                  onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                />
                <Input
                  label="Kata Sandi (minimal 6 karakter) *"
                  type="password"
                  value={newUser.kataSandi}
                  onChange={(e) => setNewUser((u) => ({ ...u, kataSandi: e.target.value }))}
                />
                <div className="flex justify-between gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                    Batal
                  </Button>
                  <Button type="submit" variant="primary" disabled={creatingUser}>
                    <MailCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{creatingUser ? 'Mengirim...' : 'Kirim Kode OTP ke Pemilik Toko'}</span>
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={(e) => void handleCreateUser(e)} className="mt-4 space-y-4">
                <p className="text-sm text-text-muted">
                  Kode OTP dikirim ke email pemilik toko <strong>{otpChallenge.maskedEmail}</strong>.
                </p>

                <OwnerOtpPreviewCard
                  recipientEmail={otpChallenge.emailTujuan}
                  accountNama={newUser.nama}
                  accountUsername={newUser.username}
                  accountEmail={newUser.email}
                  accountRole="kasir"
                  otpCode={otpChallenge.simulatedOtpCode}
                />

                {formError && (
                  <div role="alert" className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                    {formError}
                  </div>
                )}

                <Input
                  label="Kode OTP 6 Digit *"
                  inputMode="numeric"
                  autoFocus
                  placeholder="Contoh: 123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />

                <div className="flex justify-between gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setOtpChallenge(null);
                      setOtpCode('');
                      setFormError(null);
                    }}
                  >
                    Ubah Data
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={creatingUser || otpCode.length !== 6}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{creatingUser ? 'Memverifikasi...' : 'Verifikasi & Simpan Pengguna'}</span>
                  </Button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Modal Reset PIN */}
      <Dialog.Root
        open={Boolean(pinTarget)}
        onOpenChange={(v) => {
          if (!v) setPinTarget(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl">
            <Dialog.Title className="text-lg font-bold">
              Atur Ulang Kata Sandi — {pinTarget?.nama}
            </Dialog.Title>
            <form onSubmit={(e) => void handleResetPin(e)} className="mt-4 space-y-4">
              {formError && (
                <div role="alert" className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                  {formError}
                </div>
              )}
              <Input
                label="Kata Sandi Baru (minimal 6 karakter) *"
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
              <div className="flex justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setPinTarget(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary">
                  Simpan Kata Sandi
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onOpenChange={(v) => {
          if (!v) setToggleTarget(null);
        }}
        title={toggleTarget?.aktif ? 'Nonaktifkan Akun?' : 'Aktifkan Akun?'}
        description={`Akun ${toggleTarget?.nama ?? ''} ${
          toggleTarget?.aktif
            ? 'tidak akan muncul di layar login.'
            : 'akan dapat digunakan untuk masuk kembali.'
        }`}
        confirmLabel={toggleTarget?.aktif ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        confirmVariant={toggleTarget?.aktif ? 'danger' : 'primary'}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}


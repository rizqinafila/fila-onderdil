import * as Dialog from '@radix-ui/react-dialog';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { toFriendlyError } from '../../lib/errors';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export function SessionExpiredModal() {
  const user = useAuthStore((s) => s.user);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const reauthenticate = useAuthStore((s) => s.reauthenticate);
  const logout = useAuthStore((s) => s.logout);

  const [kataSandi, setKataSandi] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!user || !sessionExpired) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.auth.login(user.username, kataSandi);
      setKataSandi('');
      reauthenticate(res.sesi.token, res.sesi.expiresAt);
    } catch (err) {
      setError(toFriendlyError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={true}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-accent-600">
            <Lock className="h-6 w-6" aria-hidden="true" />
            <Dialog.Title className="text-xl font-bold text-text">
              Sesi Berakhir
            </Dialog.Title>
          </div>
          <Dialog.Description className="mt-2 text-base text-text-muted">
            Sesi untuk <strong>{user.nama}</strong> (@{user.username}) berakhir karena tidak ada aktivitas. Masukkan kata sandi untuk lanjut tanpa kehilangan keranjang.
          </Dialog.Description>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <Input
              type="password"
              label="Kata Sandi"
              placeholder="Masukkan kata sandi Anda"
              value={kataSandi}
              onChange={(e) => setKataSandi(e.target.value)}
              error={error ?? undefined}
              autoFocus
            />

            <div className="flex items-center justify-between gap-3">
              <Button type="button" variant="outline" onClick={logout}>
                Ganti Pengguna
              </Button>
              <Button type="submit" variant="primary" disabled={loading || !kataSandi}>
                {loading ? 'Memeriksa...' : 'Lanjutkan Sesi'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

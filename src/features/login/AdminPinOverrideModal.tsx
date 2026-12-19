import * as Dialog from '@radix-ui/react-dialog';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { toFriendlyError } from '../../lib/errors';
import { api } from '../../services/mockAdapter';

export function AdminPinOverrideModal({
  open,
  onOpenChange,
  itemName,
  onApproved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemName: string;
  onApproved: (adminId: string, adminName: string) => void;
}) {
  const [username, setUsername] = useState('nafila');
  const [kataSandi, setKataSandi] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.auth.verifyAdminOverride(username, kataSandi);
      setKataSandi('');
      onApproved(res.admin.id, res.admin.nama);
      onOpenChange(false);
    } catch (err) {
      setError(toFriendlyError(err).message);
      setKataSandi('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setKataSandi('');
          setError(null);
        }
        onOpenChange(v);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-2xl">
          <div className="flex items-center gap-2.5 text-accent-600">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            <Dialog.Title className="text-lg font-bold text-text">
              Izin Admin Jual Barang Habis
            </Dialog.Title>
          </div>
          <Dialog.Description className="mt-1.5 text-base text-text-muted">
            Stok <strong>{itemName}</strong> tercatat 0 (Habis). Minta Admin memasukkan username dan kata sandi untuk mengizinkan penjualan.
          </Dialog.Description>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-danger-700/30 bg-danger-50 p-3 text-sm font-semibold text-danger-700"
            >
              {error}
            </p>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <Input
              label="Username Admin"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: nafila"
            />
            <Input
              label="Kata Sandi Admin"
              type="password"
              value={kataSandi}
              onChange={(e) => setKataSandi(e.target.value)}
              placeholder="Masukkan kata sandi admin"
              autoFocus
            />
            <div className="flex items-center justify-between gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={loading || !username.trim() || !kataSandi}
              >
                {loading ? 'Memeriksa...' : 'Izinkan Penjualan'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

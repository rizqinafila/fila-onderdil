import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState, SkeletonList } from '../../components/ui/FeedbackStates';
import { Input } from '../../components/ui/Input';
import type { StoreSettings } from '../../domain/types';
import { toFriendlyError } from '../../lib/errors';
import { useServiceContext } from '../../lib/useServiceContext';
import { api } from '../../services/mockAdapter';
import { useUiStore } from '../../stores/uiStore';

export function PengaturanPage() {
  const ctx = useServiceContext();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const {
    data: settings,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['store-settings'],
    queryFn: () => api.settings.get(),
  });

  const [form, setForm] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  if (isLoading || !form) return <SkeletonList rows={4} />;
  if (error) {
    return (
      <ErrorState message={toFriendlyError(error).message} onRetry={() => void refetch()} />
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.settings.update(ctx, form);
      await queryClient.invalidateQueries({ queryKey: ['store-settings'] });
      pushToast('success', 'Pengaturan toko berhasil disimpan.');
    } catch (err) {
      pushToast('error', toFriendlyError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Pengaturan Toko</h1>
        <p className="text-base text-text-muted">
          Atur identitas toko, tampilan struk, pajak opsional (PPN), dan metode pembayaran aktif.
        </p>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
        <Card className="space-y-4 p-6">
          <h2 className="text-lg font-bold text-text">Identitas Toko & Struk</h2>
          <Input
            label="Nama Toko"
            value={form.namaToko}
            onChange={(e) => setForm({ ...form, namaToko: e.target.value })}
          />
          <Input
            label="Alamat Toko"
            value={form.alamatToko}
            onChange={(e) => setForm({ ...form, alamatToko: e.target.value })}
          />
          <Input
            label="Telepon / WhatsApp Toko"
            value={form.teleponToko}
            onChange={(e) => setForm({ ...form, teleponToko: e.target.value })}
          />
          <Input
            label="Email Pemilik Toko (Persetujuan OTP Akun Kasir Baru)"
            type="email"
            value={form.emailPemilik}
            onChange={(e) => setForm({ ...form, emailPemilik: e.target.value })}
            hint="Setiap pendaftaran akun kasir baru wajib disetujui lewat OTP yang dikirim ke email ini. Reset sandi kasir dikirim ke email kasir masing-masing."
          />
          <Input
            label="Kalimat Atas Struk (Header)"
            value={form.headerStruk}
            onChange={(e) => setForm({ ...form, headerStruk: e.target.value })}
          />
          <Input
            label="Kalimat Bawah Struk (Footer)"
            value={form.footerStruk}
            onChange={(e) => setForm({ ...form, footerStruk: e.target.value })}
          />
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="text-lg font-bold text-text">Pajak & Metode Pembayaran</h2>

          <label className="flex items-center justify-between rounded-xl border border-border p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-text">Aktifkan Pajak (PPN)</div>
              <div className="text-sm text-text-muted">Default nonaktif (Q-006).</div>
            </div>
            <input
              type="checkbox"
              className="h-5 w-5 accent-accent-600"
              checked={form.pajakAktif}
              onChange={(e) => setForm({ ...form, pajakAktif: e.target.checked })}
            />
          </label>

          {form.pajakAktif && (
            <Input
              label="Persentase Pajak (%)"
              type="number"
              min={0}
              max={100}
              value={form.pajakPersen}
              onChange={(e) =>
                setForm({
                  ...form,
                  pajakPersen: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                })
              }
            />
          )}

          <div className="space-y-2 pt-2">
            <div className="text-sm font-bold text-text">Metode Pembayaran Aktif</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['tunai', 'qris', 'transfer'] as const).map((m) => (
                <label
                  key={m}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-border px-3.5 cursor-pointer"
                >
                  <span className="font-semibold uppercase">{m}</span>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-accent-600"
                    checked={form.metodeAktif[m]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        metodeAktif: { ...form.metodeAktif, [m]: e.target.checked },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="text-sm font-bold text-text">Tema Tampilan</div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={theme === 'light' ? 'secondary' : 'outline'}
                onClick={() => setTheme('light')}
              >
                Mode Terang (Wajib)
              </Button>
              <Button
                type="button"
                variant={theme === 'dark' ? 'secondary' : 'outline'}
                onClick={() => setTheme('dark')}
              >
                Mode Gelap (Opsional)
              </Button>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="lg" disabled={saving}>
            <Save className="h-5 w-5" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}


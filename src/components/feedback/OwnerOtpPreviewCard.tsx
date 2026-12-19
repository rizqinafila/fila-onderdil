import { Check, Copy, Mail } from 'lucide-react';
import { useState } from 'react';
import type { Role } from '../../domain/types';
import { Button } from '../ui/Button';

export function OwnerOtpPreviewCard({
  recipientEmail,
  accountNama,
  accountUsername,
  accountEmail,
  accountRole,
  otpCode,
  title = 'Simulasi Kotak Masuk Email Pemilik Toko (Mode Demo)',
  subject = 'Persetujuan Pembuatan Akun Kasir Baru',
  detailLabel = 'Permintaan akun',
  otpLabel = 'Kode OTP Pemilik Toko',
}: {
  recipientEmail: string;
  accountNama: string;
  accountUsername: string;
  accountEmail?: string;
  accountRole: Role;
  otpCode: string;
  title?: string;
  subject?: string;
  detailLabel?: string;
  otpLabel?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(otpCode);
    } catch {
      // clipboard fallback ignored in non-HTTPS contexts
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-primary-700/30 bg-primary-50/70 p-4 space-y-2.5 text-sm">
      <div className="flex items-center gap-2 font-bold text-primary-700">
        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <div className="space-y-0.5 text-text-muted">
        <div>
          Kepada: <strong className="text-text">{recipientEmail}</strong>
        </div>
        <div>
          Subjek: <strong className="text-text">{subject}</strong>
        </div>
        <div>
          {detailLabel}: <strong className="text-text">{accountNama}</strong> (@
          {accountUsername} • {accountRole === 'admin' ? 'Admin' : 'Kasir'}
          {accountEmail ? ` • ${accountEmail}` : ''})
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5">
        <div>
          <div className="text-xs text-text-muted">{otpLabel}</div>
          <div className="text-2xl font-extrabold tracking-[0.25em] text-primary-700 tabular-nums">
            {otpCode}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleCopy()}
          className="!min-h-[40px] !px-3 text-xs"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-success-700" aria-hidden="true" />
              <span>Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Salin Kode OTP</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}


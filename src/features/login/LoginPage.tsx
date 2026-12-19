import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useReducer, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OwnerOtpPreviewCard } from '../../components/feedback/OwnerOtpPreviewCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Input } from '../../components/ui/Input';
import {
  getOtpRemainingSeconds,
  OTP_RESEND_COOLDOWN_SECONDS,
} from '../../domain/otp';
import { getRemainingLockoutSeconds, loginReducer } from '../../domain/pin';
import { toFriendlyError } from '../../lib/errors';
import type {
  ForgotPasswordOtpResult,
  OtpRequestResult,
  VerifyPinResult,
} from '../../services/contracts';
import { api } from '../../services/mockAdapter';
import { useAuthStore } from '../../stores/authStore';
import { useShiftStore } from '../../stores/shiftStore';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const loadForUser = useShiftStore((s) => s.loadForUser);

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginState, dispatch] = useReducer(loginReducer, { status: 'idle' });
  const [countdownSec, setCountdownSec] = useState(0);
  const [outsidePrompt, setOutsidePrompt] = useState<VerifyPinResult | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Register + Owner Email OTP state (Kasir only)
  const [regForm, setRegForm] = useState({
    nama: '',
    username: '',
    email: '',
    kataSandi: '',
    konfirmasiSandi: '',
  });
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<OtpRequestResult | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpRemainingSec, setOtpRemainingSec] = useState(0);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  // Forgot Password + Owner Email OTP state
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotOtpChallenge, setForgotOtpChallenge] = useState<ForgotPasswordOtpResult | null>(
    null,
  );
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotOtpRemainingSec, setForgotOtpRemainingSec] = useState(0);
  const [forgotResendCooldownSec, setForgotResendCooldownSec] = useState(0);

  useEffect(() => {
    if (loginState.status !== 'locked') {
      setCountdownSec(0);
      return;
    }
    const tick = () => {
      const rem = getRemainingLockoutSeconds(loginState.terkunciSampai);
      setCountdownSec(rem);
      if (rem <= 0) {
        dispatch({ type: 'UNLOCK_EXPIRED' });
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [loginState]);

  useEffect(() => {
    if (!otpChallenge) {
      setOtpRemainingSec(0);
      return;
    }
    const tick = () => {
      setOtpRemainingSec(getOtpRemainingSeconds(otpChallenge.expiresAt));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [otpChallenge]);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = setTimeout(() => setResendCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldownSec]);

  useEffect(() => {
    if (!forgotOtpChallenge) {
      setForgotOtpRemainingSec(0);
      return;
    }
    const tick = () => {
      setForgotOtpRemainingSec(getOtpRemainingSeconds(forgotOtpChallenge.expiresAt));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [forgotOtpChallenge]);

  useEffect(() => {
    if (forgotResendCooldownSec <= 0) return;
    const timer = setTimeout(() => setForgotResendCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [forgotResendCooldownSec]);

  const finishLogin = async (res: VerifyPinResult) => {
    setSession({
      user: res.user,
      token: res.sesi.token,
      expiresAt: res.sesi.expiresAt,
      todaySchedule: res.todaySchedule,
    });
    if (res.user.role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    const activeShift = await loadForUser(res.user.id);
    if (!activeShift) {
      navigate('/buka-shift', { replace: true });
    } else {
      navigate('/kasir', { replace: true });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !kataSandi) return;
    setSuccessMsg(null);
    dispatch({ type: 'SUBMIT_PIN' });
    try {
      const res = await api.auth.login(username, kataSandi);
      dispatch({ type: 'PIN_SUCCESS' });
      setKataSandi('');
      if (res.outsideSchedule && res.user.role === 'kasir') {
        setOutsidePrompt(res);
        return;
      }
      await finishLogin(res);
    } catch (err) {
      const friendly = toFriendlyError(err);
      setKataSandi('');
      if (friendly.code === 'AKUN_TERKUNCI') {
        const fallbackUnlock = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        dispatch({
          type: 'ACCOUNT_LOCKED',
          terkunciSampai: fallbackUnlock,
          message: friendly.message,
        });
      } else {
        const remMatch = friendly.message.match(/Sisa (\d+)/);
        const rem = remMatch ? Number.parseInt(remMatch[1], 10) : 1;
        dispatch({
          type: 'PIN_WRONG',
          remainingAttempts: rem,
          message: friendly.message,
        });
      }
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setRegError(null);
    if (regForm.kataSandi !== regForm.konfirmasiSandi) {
      setRegError('Konfirmasi kata sandi tidak sama dengan kata sandi.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await api.auth.requestAccountOtp({
        nama: regForm.nama,
        username: regForm.username,
        email: regForm.email,
        kataSandi: regForm.kataSandi,
      });
      setOtpChallenge(res);
      setOtpCode('');
      setResendCooldownSec(OTP_RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setRegError(toFriendlyError(err).message);
    } finally {
      setRegLoading(false);
    }
  };

  const handleVerifyOtpAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setRegError(null);
    setRegLoading(true);
    try {
      const created = await api.auth.register({
        nama: regForm.nama,
        username: regForm.username,
        email: regForm.email,
        kataSandi: regForm.kataSandi,
        otpChallengeId: otpChallenge.challengeId,
        otpCode,
      });
      setUsername(created.username);
      setKataSandi('');
      setRegForm({
        nama: '',
        username: '',
        email: '',
        kataSandi: '',
        konfirmasiSandi: '',
      });
      setOtpChallenge(null);
      setOtpCode('');
      dispatch({ type: 'RESET' });
      setSuccessMsg(
        `Akun Kasir @${created.username} disetujui pemilik toko & berhasil dibuat. Silakan masuk.`,
      );
      setMode('login');
    } catch (err) {
      setRegError(toFriendlyError(err).message);
    } finally {
      setRegLoading(false);
    }
  };

  const handleRequestForgotOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setForgotError(null);
    setForgotLoading(true);
    try {
      const res = await api.auth.requestForgotPasswordOtp(forgotUsername);
      setForgotOtpChallenge(res);
      setForgotOtpCode('');
      setForgotResendCooldownSec(OTP_RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setForgotError(toFriendlyError(err).message);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleConfirmForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotOtpChallenge) return;
    setForgotError(null);
    if (forgotNewPassword.trim().length < 6) {
      setForgotError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Konfirmasi kata sandi baru tidak sama dengan kata sandi baru.');
      return;
    }

    setForgotLoading(true);
    try {
      const cleanUsername = forgotUsername.trim().toLowerCase();
      await api.auth.confirmForgotPassword({
        username: cleanUsername,
        kataSandiBaru: forgotNewPassword,
        otpChallengeId: forgotOtpChallenge.challengeId,
        otpCode: forgotOtpCode,
      });
      setUsername(cleanUsername);
      setKataSandi('');
      setForgotUsername('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setShowForgotPassword(false);
      setForgotOtpChallenge(null);
      setForgotOtpCode('');
      dispatch({ type: 'RESET' });
      setSuccessMsg(
        `Kata sandi akun @${cleanUsername} berhasil diperbarui. Silakan masuk dengan kata sandi baru.`,
      );
      setMode('login');
    } catch (err) {
      setForgotError(toFriendlyError(err).message);
    } finally {
      setForgotLoading(false);
    }
  };

  const formatMmSs = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-700 text-white shadow-soft">
            <Bike className="h-9 w-9" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-extrabold text-text">KasirSepeda</h1>
          <p className="text-base text-text-muted">
            Toko Onderdil Sepeda Maju Jaya —{' '}
            {mode === 'login'
              ? 'Masuk dengan username dan kata sandi Anda'
              : mode === 'register'
                ? 'Pendaftaran Akun Kasir (Persetujuan OTP Pemilik Toko)'
                : 'Pembaruan Kata Sandi dengan OTP Email Akun'}
          </p>
        </div>

        {mode === 'login' ? (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">Masuk ke Sistem</h2>
              <p className="mt-1 text-sm text-text-muted">
                Halaman Kasir atau Admin akan terbuka otomatis sesuai akun Anda.
              </p>
            </div>

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-success-700/30 bg-success-50 p-3.5 text-sm font-semibold text-success-700"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {loginState.status === 'wrong' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-700/30 bg-danger-50 p-3.5 text-sm font-semibold text-danger-700"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{loginState.message}</span>
              </div>
            )}

            {loginState.status === 'locked' && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-danger-700/30 bg-danger-50 p-4 text-center text-danger-700"
              >
                <Lock className="mx-auto h-7 w-7" aria-hidden="true" />
                <div className="text-base font-bold">Akun Terkunci Sementara</div>
                <p className="text-sm">{loginState.message}</p>
                <div className="text-2xl font-extrabold tabular-nums">
                  {formatMmSs(countdownSec)}
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Input
                label="Username"
                autoComplete="username"
                autoFocus
                placeholder="Contoh: nafila atau budi"
                value={username}
                disabled={loginState.status === 'verifying'}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (loginState.status === 'locked') {
                    dispatch({ type: 'RESET' });
                  }
                }}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inp-login-password" className="text-sm font-semibold text-text">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="inp-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={kataSandi}
                    disabled={loginState.status === 'verifying'}
                    onChange={(e) => setKataSandi(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-border bg-surface pl-3.5 pr-12 py-2.5 text-base text-text placeholder:text-text-muted/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-text-muted hover:bg-primary-50"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={
                  loginState.status === 'verifying' ||
                  loginState.status === 'locked' ||
                  !username.trim() ||
                  !kataSandi
                }
              >
                <LogIn className="h-5 w-5" aria-hidden="true" />
                <span>{loginState.status === 'verifying' ? 'Memeriksa...' : 'Masuk'}</span>
              </Button>
            </form>

            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => {
                  setRegError(null);
                  setSuccessMsg(null);
                  setOtpChallenge(null);
                  setOtpCode('');
                  setMode('register');
                }}
              >
                <UserPlus className="h-5 w-5" aria-hidden="true" />
                <span>Tambah Akun Baru</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                fullWidth
                onClick={() => {
                  setForgotUsername(username.trim().toLowerCase());
                  setForgotNewPassword('');
                  setForgotConfirmPassword('');
                  setShowForgotPassword(false);
                  setForgotError(null);
                  setSuccessMsg(null);
                  setForgotOtpChallenge(null);
                  setForgotOtpCode('');
                  setMode('forgot');
                }}
              >
                <KeyRound className="h-5 w-5" aria-hidden="true" />
                <span>Lupa Kata Sandi?</span>
              </Button>
            </div>

            <div className="rounded-xl bg-primary-50 p-3.5 text-sm text-primary-700 space-y-1">
              <div className="font-bold">Akun Demo Simulasi:</div>
              <div>
                • <strong>Admin:</strong> username <code>nafila</code> / sandi <code>admin123</code>
              </div>
              <div>
                • <strong>Kasir:</strong> username <code>budi</code> atau <code>siti</code> / sandi{' '}
                <code>kasir123</code>
              </div>
              <div>
                • <strong>Kasir (di luar jadwal):</strong> username <code>hendra</code> / sandi{' '}
                <code>kasir123</code>
              </div>
            </div>
          </Card>
        ) : mode === 'register' ? !otpChallenge ? (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">Tambah Akun Kasir Baru (Langkah 1/2)</h2>
              <p className="mt-1 text-sm text-text-muted">
                Pembuatan akun kasir baru wajib disetujui lewat kode OTP ke email pemilik toko.
              </p>
            </div>

            {regError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-700/30 bg-danger-50 p-3.5 text-sm font-semibold text-danger-700"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{regError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-4">
              <Input
                label="Nama Lengkap *"
                autoFocus
                placeholder="Contoh: Rina Kurnia"
                value={regForm.nama}
                onChange={(e) => setRegForm((f) => ({ ...f, nama: e.target.value }))}
              />

              <Input
                label="Username (huruf kecil tanpa spasi) *"
                placeholder="Contoh: rina.kasir"
                value={regForm.username}
                onChange={(e) =>
                  setRegForm((f) => ({
                    ...f,
                    username: e.target.value.toLowerCase().replace(/\s+/g, ''),
                  }))
                }
              />

              <Input
                label="Email Kasir *"
                type="email"
                autoComplete="email"
                placeholder="Contoh: rina@tokosepedamajujaya.id"
                hint="Dipakai untuk mengirim kode OTP jika suatu saat lupa kata sandi."
                value={regForm.email}
                onChange={(e) => setRegForm((f) => ({ ...f, email: e.target.value.trimStart() }))}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inp-reg-password" className="text-sm font-semibold text-text">
                  Kata Sandi (minimal 6 karakter) *
                </label>
                <div className="relative">
                  <input
                    id="inp-reg-password"
                    type={showRegPassword ? 'text' : 'password'}
                    placeholder="Minimal 6 karakter"
                    value={regForm.kataSandi}
                    onChange={(e) => setRegForm((f) => ({ ...f, kataSandi: e.target.value }))}
                    className="min-h-[48px] w-full rounded-xl border border-border bg-surface pl-3.5 pr-12 py-2.5 text-base text-text placeholder:text-text-muted/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((v) => !v)}
                    aria-label={
                      showRegPassword ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-text-muted hover:bg-primary-50"
                  >
                    {showRegPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Input
                label="Konfirmasi Kata Sandi *"
                type={showRegPassword ? 'text' : 'password'}
                placeholder="Ulangi kata sandi"
                value={regForm.konfirmasiSandi}
                onChange={(e) => setRegForm((f) => ({ ...f, konfirmasiSandi: e.target.value }))}
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setRegError(null);
                    setMode('login');
                  }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali</span>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={
                    regLoading ||
                    !regForm.nama.trim() ||
                    !regForm.username.trim() ||
                    !regForm.email.trim() ||
                    !regForm.kataSandi ||
                    !regForm.konfirmasiSandi
                  }
                >
                  <MailCheck className="h-5 w-5" aria-hidden="true" />
                  <span>{regLoading ? 'Mengirim...' : 'Kirim Kode OTP ke Pemilik Toko'}</span>
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">
                Verifikasi OTP Pemilik Toko (Langkah 2/2)
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Kode OTP 6 digit telah dikirim ke email pemilik toko{' '}
                <strong>{otpChallenge.maskedEmail}</strong>. Berlaku{' '}
                <strong className="tabular-nums">{formatMmSs(otpRemainingSec)}</strong>.
              </p>
            </div>

            <OwnerOtpPreviewCard
              recipientEmail={otpChallenge.emailTujuan}
              accountNama={regForm.nama}
              accountUsername={regForm.username}
              accountEmail={regForm.email}
              accountRole="kasir"
              otpCode={otpChallenge.simulatedOtpCode}
            />

            {regError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-700/30 bg-danger-50 p-3.5 text-sm font-semibold text-danger-700"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{regError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleVerifyOtpAndCreate(e)} className="space-y-4">
              <Input
                label="Masukkan Kode OTP 6 Digit *"
                inputMode="numeric"
                autoFocus
                placeholder="Contoh: 123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />

              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={regLoading || resendCooldownSec > 0}
                  onClick={() => void handleRequestOtp()}
                  className="text-sm"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {resendCooldownSec > 0
                      ? `Kirim Ulang (${resendCooldownSec}d)`
                      : 'Kirim Ulang OTP'}
                  </span>
                </Button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setRegError(null);
                    setOtpChallenge(null);
                    setOtpCode('');
                  }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Ubah Data</span>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={regLoading || otpCode.length !== 6}
                >
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  <span>{regLoading ? 'Memverifikasi...' : 'Verifikasi & Buat Akun'}</span>
                </Button>
              </div>
            </form>
          </Card>
        ) : !forgotOtpChallenge ? (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">Lupa Kata Sandi (Langkah 1/2)</h2>
              <p className="mt-1 text-sm text-text-muted">
                Masukkan username akun Anda. Kode OTP pembaruan kata sandi akan dikirim ke email
                yang terdaftar pada akun tersebut.
              </p>
            </div>

            {forgotError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-700/30 bg-danger-50 p-3.5 text-sm font-semibold text-danger-700"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{forgotError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleRequestForgotOtp(e)} className="space-y-4">
              <Input
                label="Username Akun *"
                autoFocus
                placeholder="Contoh: budi atau nafila"
                value={forgotUsername}
                onChange={(e) =>
                  setForgotUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))
                }
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setForgotError(null);
                    setMode('login');
                  }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali</span>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={forgotLoading || !forgotUsername.trim()}
                >
                  <MailCheck className="h-5 w-5" aria-hidden="true" />
                  <span>{forgotLoading ? 'Mengirim...' : 'Kirim Kode OTP ke Email Akun'}</span>
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">
                Konfirmasi OTP &amp; Sandi Baru (Langkah 2/2)
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Kode OTP 6 digit telah dikirim ke email akun{' '}
                <strong>{forgotOtpChallenge.maskedEmail}</strong> ({forgotOtpChallenge.userNama} •
                @{forgotUsername}). Berlaku{' '}
                <strong className="tabular-nums">{formatMmSs(forgotOtpRemainingSec)}</strong>.
              </p>
            </div>

            <OwnerOtpPreviewCard
              title="Simulasi Kotak Masuk Email Akun (Mode Demo)"
              recipientEmail={forgotOtpChallenge.emailTujuan}
              accountNama={forgotOtpChallenge.userNama}
              accountUsername={forgotUsername}
              accountEmail={forgotOtpChallenge.emailTujuan}
              accountRole={forgotOtpChallenge.userRole}
              otpCode={forgotOtpChallenge.simulatedOtpCode}
              subject="Kode OTP Pembaruan Kata Sandi"
              detailLabel="Akun yang diperbarui"
              otpLabel="Kode OTP Pembaruan Sandi"
            />

            {forgotError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-700/30 bg-danger-50 p-3.5 text-sm font-semibold text-danger-700"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{forgotError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleConfirmForgotPassword(e)} className="space-y-4">
              <Input
                label="Masukkan Kode OTP 6 Digit *"
                inputMode="numeric"
                autoFocus
                placeholder="Contoh: 123456"
                value={forgotOtpCode}
                onChange={(e) =>
                  setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />

              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={forgotLoading || forgotResendCooldownSec > 0}
                  onClick={() => void handleRequestForgotOtp()}
                  className="text-sm"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {forgotResendCooldownSec > 0
                      ? `Kirim Ulang (${forgotResendCooldownSec}d)`
                      : 'Kirim Ulang OTP'}
                  </span>
                </Button>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inp-forgot-password" className="text-sm font-semibold text-text">
                  Kata Sandi Baru (minimal 6 karakter) *
                </label>
                <div className="relative">
                  <input
                    id="inp-forgot-password"
                    type={showForgotPassword ? 'text' : 'password'}
                    placeholder="Minimal 6 karakter"
                    value={forgotNewPassword}
                    onChange={(e) => setForgotNewPassword(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-border bg-surface pl-3.5 pr-12 py-2.5 text-base text-text placeholder:text-text-muted/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword((v) => !v)}
                    aria-label={
                      showForgotPassword
                        ? 'Sembunyikan kata sandi baru'
                        : 'Lihat kata sandi baru'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-text-muted hover:bg-primary-50"
                  >
                    {showForgotPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Input
                label="Konfirmasi Kata Sandi Baru *"
                type={showForgotPassword ? 'text' : 'password'}
                placeholder="Ulangi kata sandi baru"
                value={forgotConfirmPassword}
                onChange={(e) => setForgotConfirmPassword(e.target.value)}
              />

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setForgotError(null);
                    setForgotOtpChallenge(null);
                    setForgotOtpCode('');
                  }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Ganti Username</span>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={
                    forgotLoading ||
                    forgotOtpCode.length !== 6 ||
                    !forgotNewPassword ||
                    !forgotConfirmPassword
                  }
                >
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {forgotLoading ? 'Memverifikasi...' : 'Verifikasi & Simpan Sandi Baru'}
                  </span>
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>

      {/* Q-003: Peringatan login di luar jadwal shift (konfirmasi, tidak diblokir) */}
      <ConfirmModal
        open={Boolean(outsidePrompt)}
        onOpenChange={(open) => {
          if (!open) setOutsidePrompt(null);
        }}
        title="Masuk di Luar Jadwal Shift"
        description={
          outsidePrompt?.todaySchedule
            ? `Jadwal Anda hari ini adalah ${outsidePrompt.todaySchedule.mulai}–${outsidePrompt.todaySchedule.selesai}. Tetap lanjutkan masuk sekarang?`
            : 'Anda tidak memiliki jadwal shift pada jam ini hari ini. Tetap lanjutkan masuk sebagai kasir?'
        }
        confirmLabel="Ya, Tetap Masuk"
        cancelLabel="Batal"
        onConfirm={async () => {
          const pending = outsidePrompt;
          setOutsidePrompt(null);
          if (pending) await finishLogin(pending);
        }}
      />
    </div>
  );
}
